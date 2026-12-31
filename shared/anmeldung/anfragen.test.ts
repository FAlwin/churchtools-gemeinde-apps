import { describe, expect, it } from 'vitest';
import {
  angefragtText,
  anfrageRegelAus,
  belegtPlatz,
  hatAnfrage,
  ohneAngefragte,
  zaehltImBetrag,
} from './anfragen';
import { anmeldungenAus, type MitgliedRoh, type VerlaufRoh } from './liste';
import { listenZahlen } from './listenZahlen';
import { nachpruefen, pruefMitgliederAus } from './nachpruefung';
import { rundmailEmpfaenger } from './rundmail';
import { personSumme, personZeilen, summe } from './tabelle';
import { alleAngemeldeten, belegungAus, belegungZahlen } from './uebersicht';
import { personenText, statusText } from './zellTexte';
import { STICHTAG, dazu, e, mitglieder, stand } from './liste.testdaten';

/** H3: „Leitung bestätigt jede Anmeldung“ – die Mitglieder kommen aus dem, was das Formular schreibt. */
const mitStatus = (roh: MitgliedRoh[], ...status: string[]) =>
  roh.map((m, i) => ({ ...m, groupMemberStatus: status[i], waitinglistPosition: null }));
/** A: eine bestätigt, eine angefragt. B: beide angefragt. C: beide bestätigt. */
const lage = () => [
  ...mitStatus(mitglieder('AAAAAA', [true, true], 10), 'active', 'requested'),
  ...mitStatus(mitglieder('BBBBBB', [true, true], 20), 'requested', 'requested'),
  ...mitglieder('CCCCCC', [true, true], 30),
];
const liste = (roh = lage()) => anmeldungenAus(e(), stand(roh), STICHTAG);

describe('Regel aus den Einstellungen der Gruppe', () => {
  it('nur `autoAccept: false` schaltet das Bestätigen ein; fehlt es, ist man sofort dabei', () => {
    expect(anfrageRegelAus({ autoAccept: false })).toEqual({ an: true, haelt: false });
    expect(anfrageRegelAus({ autoAccept: true })).toEqual({ an: false, haelt: false });
    expect(anfrageRegelAus({})).toEqual({ an: false, haelt: false });
    expect(anfrageRegelAus(null)).toEqual({ an: false, haelt: false });
  });

  it('ob eine Anfrage den Platz hält, gilt auch, wenn der Schalter schon wieder aus ist', () => {
    const s = { autoAccept: true, statusesCountedTowardsSeats: ['active', 'requested'] };
    expect(anfrageRegelAus(s)).toEqual({ an: false, haelt: true });
    expect(anfrageRegelAus({ statusesCountedTowardsSeats: ['active'] }).haelt).toBe(false);
  });

  it('einen Platz belegen Bestätigte immer, Angefragte nach der Regel, Wartende nie', () => {
    expect(
      (['aktiv', 'angefragt', 'wartet', 'sonst'] as const).map((s) => belegtPlatz(s, true)),
    ).toEqual([true, true, false, false]);
    expect(belegtPlatz('angefragt', false)).toBe(false);
  });
});

describe('Zählen', () => {
  it('hält eine Anfrage ihren Platz, zählen Person und Anmeldung mit', () => {
    expect(listenZahlen(e(), liste(), true)).toMatchObject({
      belegt: 6,
      angefragt: 3,
      anmeldungen: 3,
      wartend: 0,
      haelt: true,
    });
  });

  it('hält sie keinen, zählen nur Bestätigte – Angefragte stehen für sich, nicht als Wartende', () => {
    expect(listenZahlen(e(), liste())).toMatchObject({
      belegt: 3,
      angefragt: 3,
      anmeldungen: 2,
      wartend: 0,
      haelt: false,
    });
  });

  it('zu zahlen hat erst, wer bestätigt ist: Anmeldung B ist nicht „offen“', () => {
    expect(liste().map((x) => [x.nr, x.zahlungOffen])).toEqual([
      ['AAAAAA', true],
      ['BBBBBB', false],
      ['CCCCCC', true],
    ]);
  });

  it('Startseite zählt gleich, und Angefragte gehören zu allen Angemeldeten', () => {
    const begrenzt = { ...e(), begrenzung: { anmeldungen: 5, personen: null } };
    const b = belegungAus(lage(), begrenzt, new Set(), STICHTAG, { haelt: true });
    expect(b).toMatchObject({ aktiv: 3, angefragt: 3, haelt: true, anmeldungen: 3 });
    expect([belegungZahlen(b).belegt, alleAngemeldeten(b)]).toEqual([6, 6]);
    const nein = belegungAus(lage(), e(), new Set(), STICHTAG);
    expect([belegungZahlen(nein).belegt, alleAngemeldeten(nein)]).toEqual([3, 6]);
  });

  it('Startseite: gezählt werden Anmeldungen, und der Tag der ältesten kommt aus „Anmeldung vom …“', () => {
    expect(belegungAus(mitglieder('CCCCCC', [true], 30), e(), new Set())).not.toHaveProperty(
      'anfragen',
    );
    const roh = [
      ...mitStatus(
        mitglieder('AAAAAA', [true, true], 10, { anfrage: true }),
        'active',
        'requested',
      ),
      ...mitStatus(mitglieder('BBBBBB', [true, true], 20), 'requested', 'requested'),
    ].map((m) => ({ ...m, memberStartDate: null }) as MitgliedRoh);
    // Wann B angefragt hat, steht ohne die Zeile nur im Verlauf.
    expect(belegungAus(roh, e(), new Set()).anfragen).toEqual({ n: 2, seit: '2026-10-17' });
  });

  it('Text neben der Zahl: „davon“, wenn sie schon drinsteckt, sonst „dazu“', () => {
    expect(angefragtText({ angefragt: 5, haelt: true })).toBe('davon 5 angefragt');
    expect(angefragtText({ angefragt: 5, haelt: false })).toBe('dazu 5 angefragt');
    expect(angefragtText({ angefragt: 0, haelt: true })).toBeNull();
  });
});

describe('Wer im Betrag zählt', () => {
  it('die Bestätigten; ist noch niemand bestätigt, die Angefragten; Wartende nie', () => {
    const zaehlt = (...status: ('aktiv' | 'angefragt' | 'wartet')[]) => {
      const reihe = status.map((x) => ({ status: x }));
      return reihe.map(zaehltImBetrag(reihe));
    };
    expect(zaehlt('aktiv', 'angefragt', 'wartet')).toEqual([true, false, false]);
    expect(zaehlt('angefragt', 'angefragt', 'wartet')).toEqual([true, true, false]);
    expect(zaehlt('wartet')).toEqual([false]);
  });

  it('Nachprüfung: alle angefragt → der Betrag vom Absenden stimmt; ein Teil bestätigt → „gilt noch für alle“', () => {
    const pruefe = (roh: MitgliedRoh[]) => {
      const st = stand(roh, [dazu(10, '2026-10-17'), dazu(11, '2026-10-17')]);
      return nachpruefen(
        e(),
        pruefMitgliederAus(e(), st),
        { belegt: 0, wartend: 0, max: null },
        anmeldungenAus(e(), st, STICHTAG),
      );
    };
    const roh = mitglieder('AAAAAA', [true, true], 10);
    const alle = pruefe(mitStatus(roh, 'requested', 'requested'));
    expect([alle.geprueft, alle.betraege]).toEqual([1, []]);
    const teil = pruefe(mitStatus(roh, 'active', 'requested')).betraege;
    expect(teil).toMatchObject([{ grund: 'teil', nr: 'AAAAAA' }]);
    expect(teil[0].sollCent).toBeLessThan(teil[0].gemeldetCent!);
    expect(pruefe(roh).betraege).toEqual([]);
  });
});

describe('Listen', () => {
  it('ohne Angefragte: halb bestätigte Anmeldungen bleiben mit den Bestätigten, reine Anfragen fallen weg', () => {
    expect(ohneAngefragte(liste()).map((x) => x.personen.map((p) => p.personId))).toEqual([
      [10],
      [30, 31],
    ]);
    expect(liste().map(hatAnfrage)).toEqual([true, true, false]);
  });

  it('Rundmail an alle: nur Anmeldungen mit jemandem, der dabei ist oder wartet; „angefragt“ erreicht die Anfragen', () => {
    const mails = (f: 'alle' | 'angefragt' | 'warte') => {
      const mitMail = liste().map((x) => ({
        ...x,
        personen: x.personen.map((p) => ({ ...p, email: `p${p.personId}@beispiel.test` })),
      }));
      return rundmailEmpfaenger(mitMail, f).an.map((a) => a.nr);
    };
    expect(mails('alle')).toEqual(['AAAAAA', 'CCCCCC']);
    expect(mails('angefragt')).toEqual(['AAAAAA', 'BBBBBB']);
    expect(mails('warte')).toEqual([]);
  });

  it('Texte: „angefragt“ hinter dem Namen, Bestätigte ohne Zusatz', () => {
    const [a] = liste();
    expect(personenText(a)).toMatch(/^Jonas \d+, Lena \d+ \(angefragt\)$/);
    expect(a.personen.map(statusText)).toEqual(['Platz', 'angefragt']);
  });

  it('Summen: Angefragte stehen getrennt; im Reiter „Angefragt“ zählen sie selbst, und es ist nichts zu zahlen', () => {
    const alle = liste();
    expect(summe(e(), 'personen', alle)).toEqual({ text: '3 Personen', klein: '+ 3 angefragt' });
    expect(personSumme(e(), 'vor', personZeilen(alle))).toEqual({
      text: '3 Personen',
      klein: '+ 3 angefragt',
    });
    const nur = [alle[1]];
    expect(summe(e(), 'personen', nur)).toEqual({ text: '2 Personen' });
    expect(summe(e(), 'betrag', nur)).toBeNull();
    expect(summe(e(), 'betrag', alle)).not.toBeNull();
  });
});

describe('Absage über den Link: erst zum Löschen vorgemerkt (`to_delete`)', () => {
  const schritt = (
    am: string,
    von: string | null,
    nach: string | null,
    wer: number,
    felder: Record<string, unknown> | null = null,
  ): VerlaufRoh => ({
    memberId: 11,
    origin: 'default',
    previous: { membershipStatus: von, fields: felder },
    current: { membershipStatus: nach, fields: null },
    meta: { createdDate: `${am}T10:00:00Z`, createdPerson: { id: wer } },
  });
  const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
  const vorgemerkt = { ...lena, groupMemberStatus: 'to_delete' };

  it('steht noch in der Gruppe: eine Absage mit Tag, keine Teilnehmerin – ihr Platz ist frei', () => {
    const st = stand(
      [jonas, vorgemerkt],
      [dazu(11, '2026-10-17'), schritt('2026-10-19', 'requested', 'to_delete', 11)],
    );
    expect(st.mitglieder.map((m) => m.personId)).toEqual([10]);
    expect(st.absagen).toMatchObject([
      {
        personId: 11,
        am: '2026-10-19',
        selbst: true,
        warVorher: 'angefragt',
        angemeldetAm: '2026-10-17',
      },
    ]);
    expect(listenZahlen(e(), anmeldungenAus(e(), st, STICHTAG), true).belegt).toBe(1);
  });

  it('auch eine schon Bestätigte: Sie war mit Platz dabei', () => {
    const st = stand([vorgemerkt], [schritt('2026-10-19', 'active', 'to_delete', 11)]);
    expect(st.absagen).toMatchObject([{ warVorher: 'aktiv', selbst: true }]);
  });

  it('Verlauf nicht lesbar: trotzdem eine Absage, nur ohne Tag', () => {
    const st = stand([vorgemerkt]);
    expect([st.mitglieder, st.absagen.map((a) => [a.am, a.selbst])]).toEqual([[], [['', true]]]);
  });

  it('vom Ablauf danach ganz entfernt: Es bleibt ihre Absage vom ersten Tag, mit den letzten Antworten', () => {
    const st = stand(
      [jonas],
      [
        dazu(11, '2026-10-17'),
        schritt('2026-10-19', 'requested', 'to_delete', 11),
        schritt('2026-10-20', 'to_delete', null, 1, { 'Anmelde-Nr.': 'AAAAAA' }),
      ],
    );
    expect(st.absagen).toMatchObject([
      { personId: 11, am: '2026-10-19', selbst: true, warVorher: 'angefragt' },
    ]);
    expect(Object.values(st.absagen[0].werte)).toContain('AAAAAA');
  });

  it('nur noch das Entfernen im Verlauf (das Davor fehlt): Vorgemerkt hat nur der Link – also „selbst“', () => {
    const st = stand([jonas], [schritt('2026-10-20', 'to_delete', null, 1)]);
    expect(st.absagen).toMatchObject([{ am: '2026-10-20', selbst: true }]);
  });

  it('vom Team abgelehnt oder entfernt: nicht „selbst“', () => {
    const st = stand([jonas], [schritt('2026-10-19', 'requested', null, 1)]);
    expect(st.absagen).toMatchObject([{ selbst: false, warVorher: 'angefragt' }]);
  });
});
