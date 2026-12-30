import { describe, expect, it } from 'vitest';
import {
  ANMELDE_NR_SEIT,
  abgesagteIds,
  anmeldungenAus,
  antwortText,
  antwortZeilen,
  listenZahlen,
  ohneFormular,
} from './liste';
import { unterschriftLesen } from './unterschrift';
import { STRICHE } from './senden.testdaten';
import { BEZAHLT, STICHTAG, absage, ctSeite, dazu, e, mitglieder, stand } from './liste.testdaten';

/**
 * Liste der Anmeldungen (A7-1). Die Mitglieder entstehen aus dem, was das Formular schickt (`liste.testdaten.ts` über
 * `anmeldungAufbauen`) – nicht aus handgeschriebenen Feldern: So prüft der Test, dass die Liste liest, was das Formular
 * schreibt.
 */
describe('Eine Anmeldung, zwei Kinder (wie das Formular sie schreibt)', () => {
  it('eine Zeile: Kontakt, Nr., erste Person zuerst, Alter am ersten Tag, Betrag', () => {
    const [x] = anmeldungenAus(e(), stand(mitglieder('AAAAAA', [true, true], 10)), STICHTAG);
    expect([x.wer, x.nr, x.email, x.betragCent, x.zahlungOffen, x.bezahlt]).toEqual([
      'Maria Beispiel',
      'AAAAAA',
      'maria@beispiel.test',
      1200,
      true,
      false,
    ]);
    expect(x.personen.map((p) => [p.vor, p.alter, p.status])).toEqual([
      ['Jonas', 9, 'aktiv'],
      ['Lena', 7, 'aktiv'],
    ]);
  });

  it('Antworten: einmal oben (Erziehungsberechtigte, Unterschrift mit Strichen), je Person (Auswahl als Text)', () => {
    const x = e();
    const [a] = anmeldungenAus(x, stand(mitglieder('AAAAAA', [true, true], 10)), STICHTAG);
    const oben = antwortZeilen(x.formular.anmeldung, a.einmal, x.ctFelder);
    expect(oben.find((z) => z.frage === 'Erziehungsberechtigte')?.text).toMatch(
      /^Maria Beispiel, 0151 111\nTom Beispiel/,
    );
    const sign = oben.find((z) => z.striche);
    expect(sign?.text).toBe('✓ Maria Beispiel, 17.10.2026');
    expect(unterschriftLesen(sign!.striche!)).toEqual(unterschriftLesen(STRICHE));
    const [jonas, lena] = a.personen.map((p) =>
      antwortZeilen(x.formular.person, p.werte, x.ctFelder),
    );
    expect(jonas.map((z) => [z.frage, z.text])).toContainEqual([
      'Dürfen Fotos veröffentlicht werden?',
      'Ja',
    ]);
    expect(lena.map((z) => [z.frage, z.text])).toContainEqual([
      'Dürfen Fotos veröffentlicht werden?',
      'Nein',
    ]);
    expect(lena.some((z) => z.frage.startsWith('Allergien'))).toBe(false);
  });

  it('zweites Kind auf der Warteliste: Betrag nur für das erste, Zahlen', () => {
    const x = e();
    const liste = anmeldungenAus(x, stand(mitglieder('AAAAAA', [true, false], 10)), STICHTAG);
    expect(liste[0].betragCent).toBe(600);
    expect(liste[0].personen.map((p) => [p.vor, p.status, p.warteplatz])).toEqual([
      ['Jonas', 'aktiv', null],
      ['Lena', 'wartet', 1],
    ]);
    expect(listenZahlen(x, liste)).toEqual({
      belegt: 1,
      wartend: 1,
      nachzuegler: 1,
      angefragt: 0,
      haelt: false,
      anmeldungen: 1,
      kostet: true,
      offenCent: 600,
      offen: 1,
      eingegangenCent: 0,
    });
  });

  it('bezahlt (bei der ersten Person) → nicht offen, eingegangen', () => {
    const x = e();
    const liste = anmeldungenAus(
      x,
      stand(mitglieder('AAAAAA', [true, true], 10, { bezahlt: true })),
      STICHTAG,
    );
    expect([liste[0].bezahlt, liste[0].bezahltAm, liste[0].zahlart, liste[0].zahlungOffen]).toEqual(
      [true, '2026-10-18', 'Bar', false],
    );
    // Geschrieben wird bei der ersten Person (A7-2).
    expect(liste[0].zahlungBei).toBe(10);
    expect(listenZahlen(x, liste)).toMatchObject({ offen: 0, offenCent: 0, eingegangenCent: 1200 });
  });
});

describe('Verlauf: Anmeldetag und Absagen', () => {
  it('Anmeldetag aus dem Verlauf – nicht das Eintrittsdatum (beim Nachrücken neu gesetzt)', () => {
    const st = stand(mitglieder('AAAAAA', [true, true], 10), [
      dazu(10, '2026-10-17'),
      dazu(11, '2026-10-17'),
    ]);
    expect(st.mitglieder.map((m) => m.angemeldetAm)).toEqual(['2026-10-17', '2026-10-17']);
    // Ohne Verlauf bleibt nur das Eintrittsdatum.
    expect(stand(mitglieder('AAAAAA', [true, true], 10)).mitglieder[0].angemeldetAm).toBe(
      '2026-10-19',
    );
  });

  it('die erste Person hat abgesagt → das Einmalige kommt aus dem Verlauf, Absage dabei', () => {
    const x = e();
    const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
    const st = stand(
      [lena],
      [dazu(10, '2026-10-17'), dazu(11, '2026-10-17'), absage(jonas, '2026-10-18', 10)],
    );
    expect(abgesagteIds([absage(jonas, '2026-10-18', 10)], [lena])).toEqual([10]);
    const [a] = anmeldungenAus(x, st, STICHTAG);
    expect([a.wer, a.betragCent, a.einmalAusVerlauf, a.personen.map((p) => p.vor)]).toEqual([
      'Maria Beispiel',
      1200,
      true,
      ['Lena'],
    ]);
    // Die Zahlung steht bei niemandem mehr in der Gruppe – nicht still bei Lena schreiben (A7-2).
    expect(a.zahlungBei).toBeNull();
    expect(a.abgesagt.map((b) => [b.name, b.am, b.selbst, b.warVorher])).toEqual([
      ['Jonas Beispiel', '2026-10-18', true, 'aktiv'],
    ]);
    expect(antwortZeilen(x.formular.anmeldung, a.einmal, x.ctFelder).some((z) => z.striche)).toBe(
      true,
    );
  });

  it('vom Team entfernt; wer danach wieder dabei ist, gilt nicht als abgesagt', () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
    const st = stand(
      [jonas],
      [absage(lena, '2026-10-18', 1), absage(jonas, '2026-10-18', 1), dazu(10, '2026-10-19')],
    );
    expect(st.absagen.map((b) => [b.personId, b.selbst])).toEqual([[11, false]]);
  });
});

describe('Beendet, aber noch in der Liste von ChurchTools (Enddatum gesetzt, Status bleibt)', () => {
  it('zählt wie eine Absage: Name und Zahlung bleiben sichtbar, der Platz ist frei', () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, true], 10);
    const st = stand([{ ...jonas, memberEndDate: '2026-10-20' }, lena], [dazu(10, '2026-10-17')]);
    expect(st.mitglieder.map((m) => m.personId)).toEqual([11]);
    const [a] = anmeldungenAus(e(), st, STICHTAG);
    expect([a.wer, a.betragCent, a.einmalAusVerlauf, a.zahlungBei]).toEqual([
      'Maria Beispiel',
      1200,
      true,
      null,
    ]);
    expect(a.personen.map((p) => p.vor)).toEqual(['Lena']);
    expect(a.abgesagt.map((b) => [b.name, b.am, b.selbst, b.warVorher, b.angemeldetAm])).toEqual([
      ['Jonas Beispiel', '2026-10-20', false, 'aktiv', '2026-10-17'],
    ]);
  });

  it('wer schon einmal abgesagt hatte und jetzt beendet ist, steht nur einmal bei den Absagen; Wartende bleiben wartend', () => {
    const [jonas, lena] = mitglieder('AAAAAA', [true, false], 10);
    const st = stand(
      [
        { ...jonas, memberEndDate: '2026-10-20' },
        { ...lena, memberEndDate: '2026-10-20' },
      ],
      [dazu(10, '2026-10-17'), absage(jonas, '2026-10-18', 10), dazu(10, '2026-10-19')],
    );
    expect(st.mitglieder).toEqual([]);
    expect(st.absagen.map((b) => [b.personId, b.am, b.warVorher])).toEqual([
      [10, '2026-10-20', 'aktiv'],
      [11, '2026-10-20', 'wartet'],
    ]);
  });
});

describe('Verlauf: Rückgängig und neue Anmeldung (A7-3, gemessen 19.10.2026)', () => {
  it('vom Team wieder aufgenommen (gleiche Sekunde, nach der Nummer geordnet) → keine Absage, Anmeldetag bleibt', () => {
    const [jonas] = mitglieder('AAAAAA', [true, true], 10);
    const st = stand(
      [jonas],
      [
        // ChurchTools liefert die neuesten zuerst – Wieder-Aufnehmen (id 3) vor dem Entfernen (id 2).
        dazu(10, '2026-10-19', { origin: 'default', zeit: '11:46:30', id: 3 }),
        absage(jonas, '2026-10-19', 1, { zeit: '11:46:30', id: 2 }),
        dazu(10, '2026-10-17', { id: 1 }),
      ],
    );
    expect(st.absagen).toEqual([]);
    expect(st.mitglieder[0].angemeldetAm).toBe('2026-10-17');
    // Über das Formular gekommen – das Wieder-Aufnehmen durch das Team macht es nicht zu „von Hand“.
    expect(st.mitglieder[0].vonHand).toBe(false);
  });

  it('vom Team eingetragen (A7-4) → „von Hand“, an der Anmeldung über die erste Person', () => {
    const roh = mitglieder('AAAAAA', [true, false], 10);
    const st = stand(roh, [dazu(10, '2026-10-22', { origin: 'default' }), dazu(11, '2026-10-17')]);
    expect(st.mitglieder.map((m) => m.vonHand)).toEqual([true, false]);
    expect(anmeldungenAus(e(), st, STICHTAG)[0].vonHand).toBe(true);
    expect(anmeldungenAus(e(), stand(roh, [dazu(10, '2026-10-17')]), STICHTAG)[0].vonHand).toBe(
      false,
    );
    // Abgesagt, später von Hand mit neuer Nr. angemeldet (echt geprüft 22.10.2026) → neuer Tag, „von Hand“.
    const [nora] = mitglieder('NEU001', [false], 10);
    const alt = absage(mitglieder('ALT001', [true], 10)[0], '2026-10-19', 1, { id: 2 });
    const zurueck = stand(
      [nora],
      [
        {
          ...dazu(10, '2026-10-22', { origin: 'default', id: 3 }),
          current: { membershipStatus: 'waiting', fields: { 'Anmelde-Nr.': 'NEU001' } },
        },
        alt,
        dazu(10, '2026-10-17', { id: 1 }),
      ],
    );
    expect([zurueck.mitglieder[0].angemeldetAm, zurueck.mitglieder[0].vonHand]).toEqual([
      '2026-10-22',
      true,
    ]);
    // Mit derselben Nr. (Rückgängig nach einer Absage, A7-3) bleibt der alte Tag.
    const gleich = stand(
      [nora],
      [
        {
          ...dazu(10, '2026-10-22', { origin: 'default', id: 3 }),
          current: { membershipStatus: 'waiting', fields: { 'Anmelde-Nr.': 'ALT001' } },
        },
        alt,
        dazu(10, '2026-10-17', { id: 1 }),
      ],
    );
    expect([gleich.mitglieder[0].angemeldetAm, gleich.mitglieder[0].vonHand]).toEqual([
      '2026-10-17',
      false,
    ]);
    // Von Hand, abgesagt, dann selbst über das Formular neu angemeldet → nicht mehr „von Hand“.
    const neu = stand(roh, [
      dazu(10, '2026-10-22', { origin: 'sign-up', zeit: '12:00:00', id: 3 }),
      absage(roh[0], '2026-10-21', 1, { id: 2 }),
      dazu(10, '2026-10-20', { origin: 'default', id: 1 }),
    ]);
    expect([neu.mitglieder[0].vonHand, neu.mitglieder[0].angemeldetAm]).toEqual([
      false,
      '2026-10-22',
    ]);
  });

  it('in derselben Sekunde abgesagt und neu über das Formular angemeldet → neuer Anmeldetag (nach der Nummer)', () => {
    const [jonas] = mitglieder('AAAAAA', [true, true], 10);
    const st = stand(
      [jonas],
      [
        dazu(10, '2026-10-19', { zeit: '11:46:30', id: 3 }),
        absage(jonas, '2026-10-19', 10, { zeit: '11:46:30', id: 2 }),
        dazu(10, '2026-10-17', { id: 1 }),
      ],
    );
    expect(st.mitglieder[0].angemeldetAm).toBe('2026-10-19');
  });

  it('nach einer Absage neu über das Formular angemeldet → neuer Anmeldetag', () => {
    const [jonas] = mitglieder('AAAAAA', [true, true], 10);
    const st = stand(
      [jonas],
      [
        dazu(10, '2026-10-19', { id: 3 }),
        absage(jonas, '2026-10-18', 10, { id: 2 }),
        dazu(10, '2026-10-17', { id: 1 }),
      ],
    );
    expect(st.mitglieder[0].angemeldetAm).toBe('2026-10-19');
  });
});

describe('Sonderfälle', () => {
  it('ohne Anmelde-Nr. (vor dem 17.10.2026): jede Person für sich', () => {
    const liste = anmeldungenAus(e(), stand(mitglieder(undefined, [true, true], 10)), STICHTAG);
    expect(liste.map((x) => [x.schluessel, x.nr, x.personen.length, x.betragCent])).toEqual([
      // Gleicher Tag → nach Namen: „Lena Beispiel“ vor „Maria Beispiel“ (Kontakt der ersten Person).
      ['p11', null, 1, null],
      ['p10', null, 1, 1200],
    ]);
  });

  it('Leitung zählt nicht; nicht angekreuzt ist keine Antwort', () => {
    const roh = mitglieder('AAAAAA', [true, true], 10);
    roh.push({ ...roh[0], personId: 1, groupTypeRoleId: 35 });
    const st = stand(roh);
    expect(st.mitglieder.map((m) => m.personId)).toEqual([10, 11]);
    expect(st.mitglieder[0].werte[BEZAHLT]).toBeUndefined();
  });

  it('kostenlos → nie „Zahlung offen“', () => {
    const x = e();
    x.preis.grundpreis.betragCent = 0;
    const liste = anmeldungenAus(x, stand(mitglieder('AAAAAA', [true, true], 10)), STICHTAG);
    expect([liste[0].zahlungOffen, listenZahlen(x, liste).kostet]).toEqual([false, false]);
  });
});

describe('Antwort als Text (Fenster und Druckliste, A8)', () => {
  const feld = (typ: 'check' | 'text' | 'info' | 'multi', antworten: string[] = []) => ({
    id: 'q',
    art: 'eigen' as const,
    typ,
    frage: 'Frage',
    hilfe: '',
    zustand: 'freiwillig' as const,
    antworten,
  });
  it('angekreuzt → „ja“, Text bleibt, ohne Antwort oder ohne eigene Spalte → nichts', () => {
    expect(antwortText(feld('check'), { 7: '1' }, { q: 7 })).toBe('ja');
    expect(antwortText(feld('text'), { 7: 'Hallo' }, { q: 7 })).toBe('Hallo');
    expect(antwortText(feld('text'), {}, { q: 7 })).toBeNull();
    expect(antwortText(feld('info'), { 7: 'x' }, { q: 7 })).toBeNull();
  });
  it('Mehrfachauswahl mit „ · “ getrennt – ist eine Antwort unbekannt, bleibt der Text aus ChurchTools', () => {
    const f = feld('multi', ['Fr, 14.05.', 'Sa, 15.05.', 'So, 16.05.']);
    expect(antwortText(f, { 7: 'Fr, 14.05., So, 16.05.' }, { q: 7 })).toBe(
      'Fr, 14.05. · So, 16.05.',
    );
    expect(antwortText(f, { 7: 'Sa, 15.05.' }, { q: 7 })).toBe('Sa, 15.05.');
    // „Do, 13.05.“ gibt es im Formular nicht mehr – lieber schwer lesbar als still verschwunden.
    expect(antwortText(f, { 7: 'Do, 13.05., Fr, 14.05.' }, { q: 7 })).toBe(
      'Do, 13.05., Fr, 14.05.',
    );
  });
});

describe('ohneFormular – an der Erweiterung vorbei angemeldet (E120)', () => {
  const welche = (
    x: ReturnType<typeof e>,
    roh: Parameters<typeof stand>[0],
    verlauf: Parameters<typeof stand>[1] = [],
  ) =>
    anmeldungenAus(x, stand(roh, verlauf), STICHTAG).map((a) => [
      a.personen[0].personId,
      ohneFormular(x, a),
    ]);

  it('über das Formular (mit Anmelde-Nr.) nie – über die CT-Seite (gemessen: ohne Nr.) immer', () => {
    expect(
      welche(
        e(),
        [...mitglieder('AAAAAA', [true, true], 10), ctSeite(30)],
        [dazu(30, '2026-12-11')],
      ),
    ).toEqual([
      [10, false],
      [30, true],
    ]);
  });

  it('Stichtag der Anmelde-Nr.: am Tag selbst zählt es, am Tag davor nicht (ältere Anmeldungen ohne Nr.)', () => {
    expect(ANMELDE_NR_SEIT).toBe('2026-10-17');
    // Früher Angemeldete stehen zuerst (Reihenfolge der Liste).
    expect(welche(e(), [ctSeite(30, '2026-10-17'), ctSeite(31, '2026-10-16')])).toEqual([
      [31, false],
      [30, true],
    ]);
  });

  it('Veranstaltung ohne Feld „Anmelde-Nr.“ (vor A6-5a angelegt): nie – dort schreibt auch das Formular keine', () => {
    const x = e();
    const { nr, ...ohneNr } = x.ctFelder;
    expect(nr).toBeDefined();
    x.ctFelder = ohneNr;
    expect(welche(x, [ctSeite(30)])).toEqual([[30, false]]);
  });

  it('auch ohne Verlauf (Start liest keinen): Anmeldetag = Eintrittsdatum', () => {
    expect(welche(e(), [ctSeite(30)])).toEqual([[30, true]]);
  });
});
