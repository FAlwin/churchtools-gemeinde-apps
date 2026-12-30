import { describe, expect, it } from 'vitest';
import { absagePlan, nachrueckPlan, zurueckPlan } from './bewegung';
import { anmeldungenAus, type ListenAnmeldung, type MitgliedRoh, type VerlaufRoh } from './liste';
import { nachpruefen, pruefMitgliederAus } from './nachpruefung';
import {
  anmeldetagAus,
  anmeldetagBehalten,
  anmeldetagZeile,
  aufschluesselungMitHand,
  dazuKopf,
  eigeneZahlungArt,
  istEigeneZahlung,
  nachlassVonHand,
  nachrueckKopf,
  vonHandBetrag,
} from './zahlung';
import type { Anpassung } from './preis';
import {
  FELDER,
  HEUTE,
  STICHTAG,
  absage,
  dazu,
  e,
  mitglieder,
  stand as standAus,
} from './liste.testdaten';

/**
 * H3: der Tag der Anmeldung in der Aufschlüsselung. Bestätigt die Leitung, steht er sonst nur im Verlauf – und den liest ein
 * Mitarbeiter nicht. Der Text kommt überall aus dem, was das Formular schreibt (`anmeldungAufbauen`).
 */
const SPAETER = '2026-10-25';
const PLAETZE = { belegt: 2, wartend: 0, max: null };
const FREI = { belegt: 0, max: null, wartende: [] };
const FRUEHBUCHER: Anpassung = {
  bezeichnung: 'Frühbucher',
  bedingung: 'fruehbucher',
  art: 'rabatt',
  bis: '',
  abKind: 0,
  einheit: 'euro',
  wert: 200,
  gilt: 'anmeldung',
};
const auf = e().ctFelder.aufschluesselung;
const betrag = e().ctFelder.betrag;
const feld = (m: MitgliedRoh, id: number) => m.fields!.find((f) => f.id === id);
const setze = (m: MitgliedRoh, id: number, value: string) => {
  const f = feld(m, id);
  if (f) f.value = value;
  else m.fields!.push({ id, value });
};
const text = (m: MitgliedRoh) => String(feld(m, auf)?.value);

describe('Schreiben und Lesen', () => {
  it('nur wenn die Leitung bestätigt, und nur bei der ersten Person', () => {
    const [a, b] = mitglieder('AAAAAA', [true, true], 10, { anfrage: true });
    expect(text(a).split('\n')).toEqual([
      ...text(mitglieder('AAAAAA', [true, true], 10)[0]).split('\n'),
      'Anmeldung vom 17.10.2026',
    ]);
    expect(anmeldetagAus(text(a))).toBe(HEUTE);
    expect(feld(b, auf)).toBeUndefined();
    expect(anmeldetagAus(text(mitglieder('AAAAAA', [true, true], 10)[0]))).toBeNull();
  });

  it('kein Tag, den es nicht gibt, und nichts, was nur so ähnlich aussieht', () => {
    for (const x of [
      'Anmeldung vom 31.02.2027',
      'Anmeldung vom 99.99.2027',
      'Anmeldung vom 01.02.2027: 5,00 €',
      'Anmeldung vom 1.2.2027',
      '',
      null,
      undefined,
    ])
      expect(anmeldetagAus(x), String(x)).toBeNull();
    expect(anmeldetagBehalten('Gesamt: 5,00 €')).toEqual([]);
  });
});

describe('Welcher Tag gilt', () => {
  const tage = (verlauf: VerlaufRoh[], anfrage = true, start: string | null = '2026-10-25') => {
    const roh = mitglieder('AAAAAA', [true, true], 10, { anfrage }).map((m) => ({
      ...m,
      memberStartDate: start,
    }));
    const st = standAus(roh, verlauf);
    return [anmeldungenAus(e(), st, STICHTAG)[0].angemeldetAm, pruefMitgliederAus(e(), st)[0].seit];
  };

  it('der Verlauf zuerst: Die Zeile kommt vom Gast', () => {
    expect(tage([dazu(10, '2026-10-20'), dazu(11, '2026-10-20')])).toEqual([
      '2026-10-20',
      '2026-10-20',
    ]);
  });

  it('ohne Verlauf die Zeile – Liste und Nachprüfung gleich; auch bei Angefragten ohne Eintrittsdatum', () => {
    expect(tage([])).toEqual([HEUTE, HEUTE]);
    expect(tage([], true, null)).toEqual([HEUTE, HEUTE]);
  });

  it('ohne beides das Eintrittsdatum, wie bisher', () => {
    expect(tage([], false)).toEqual(['2026-10-25', '2026-10-25']);
  });

  it('auch bei einer Absage, die noch in der Gruppe steht oder nur im Verlauf', () => {
    const roh = mitglieder('AAAAAA', [true, true], 10, { anfrage: true });
    const vorgemerkt = [{ ...roh[0], groupMemberStatus: 'to_delete' }, roh[1]];
    expect(standAus(vorgemerkt).absagen[0].angemeldetAm).toBe(HEUTE);
    expect(standAus([roh[1]], [absage(roh[0], SPAETER, 10)]).absagen[0].angemeldetAm).toBe(HEUTE);
  });

  it('Frühbucher: Ein Mitarbeiter ohne Verlauf sieht nach dem Bestätigen denselben Betrag wie beim Absenden', () => {
    const frueh = () => {
      const x = e();
      x.preis.anpassungen = [{ ...FRUEHBUCHER, bis: HEUTE }];
      return x;
    };
    const pruefe = (anfrage: boolean) => {
      const roh = mitglieder('AAAAAA', [true, true], 10, { anfrage }).map((m) => ({
        ...m,
        memberStartDate: '2026-10-25',
      }));
      setze(roh[0], betrag, '10,00 €');
      const st = standAus(roh);
      return nachpruefen(frueh(), pruefMitgliederAus(frueh(), st), PLAETZE).betraege;
    };
    expect(pruefe(true)).toEqual([]);
    // Ohne die Zeile zählte der Tag der Bestätigung – der Frühbucher wäre weg.
    expect(pruefe(false)).toMatchObject([{ gemeldetCent: 1000, sollCent: 1200 }]);
  });
});

/**
 * **Die Zeile stört niemanden, der die Aufschlüsselung liest.** Dieselbe Lage einmal mit und einmal ohne sie: Alles, was
 * Liste, Nachprüfung, Absagen, Nachrücken und Zurückholen daraus machen, muss bis auf die Zeile selbst gleich sein.
 */
describe('Die anderen Leser der Aufschlüsselung', () => {
  const ohneZeile = <T>(x: T): T =>
    JSON.parse(JSON.stringify(x).replaceAll(`\\n${anmeldetagZeile(HEUTE)}`, '')) as T;
  const verlauf = [dazu(10, HEUTE), dazu(11, HEUTE)];

  /** Je Lage: die Mitglieder, danach verändert wie im Betrieb. */
  const LAGEN: Record<string, (anfrage: boolean) => MitgliedRoh[]> = {
    'beide mit Platz': (anfrage) => mitglieder('AAAAAA', [true, true], 10, { anfrage }),
    bezahlt: (anfrage) => mitglieder('AAAAAA', [true, true], 10, { anfrage, bezahlt: true }),
    'eine wartet': (anfrage) => mitglieder('AAAAAA', [true, false], 10, { anfrage }),
    'beide warten': (anfrage) => mitglieder('AAAAAA', [false, false], 10, { anfrage }),
    'Betrag von Hand gesenkt': (anfrage) => {
      const roh = mitglieder('AAAAAA', [true, true], 10, { anfrage, bezahlt: true });
      setze(roh[0], auf, aufschluesselungMitHand(text(roh[0]), 900, SPAETER));
      setze(roh[0], betrag, '9,00 €');
      return roh;
    },
    'nachgerückt mit eigener Zahlung': (anfrage) => {
      const roh = mitglieder('AAAAAA', [true, false], 10, { anfrage });
      const x = anmeldungenAus(e(), standAus(roh, verlauf), STICHTAG)[0];
      const z = nachrueckPlan(e(), x, 11, FREI, SPAETER).zahlung!;
      setze(roh[1], auf, z.aufschluesselung);
      setze(roh[1], betrag, '6,00 €');
      roh[1].groupMemberStatus = 'active';
      return roh;
    },
  };

  const alles = (roh: MitgliedRoh[]) => {
    const st = standAus(roh, verlauf);
    const liste = anmeldungenAus(e(), st, STICHTAG);
    const x: ListenAnmeldung = liste[0];
    return {
      liste,
      nachpruefung: nachpruefen(e(), pruefMitgliederAus(e(), st), PLAETZE, liste),
      nachlass: x.zahlungen.map(nachlassVonHand),
      absagen: [10, 11].flatMap((id) =>
        (['behalten', 'ohne'] as const).map((wahl) => absagePlan(e(), x, id, SPAETER, wahl)),
      ),
      nachruecken: x.personen
        .filter((p) => p.status === 'wartet')
        .map((p) => nachrueckPlan(e(), x, p.personId, FREI, SPAETER)),
    };
  };

  it.each(Object.keys(LAGEN))('%s: alles gleich bis auf die Zeile', (name) => {
    const mit = alles(LAGEN[name](true));
    expect(JSON.stringify(mit)).toContain(anmeldetagZeile(HEUTE));
    expect(ohneZeile(mit)).toEqual(alles(LAGEN[name](false)));
  });

  it('von Hand: Betrag und Nachlass werden gelesen, die Zeile bleibt – auch beim zweiten Mal', () => {
    const roh = LAGEN['Betrag von Hand gesenkt'](true);
    expect(vonHandBetrag(text(roh[0]))).toBe(900);
    expect(nachlassVonHand({ betragCent: 900, aufschluesselung: text(roh[0]) })).toBe(300);
    expect(anmeldetagAus(aufschluesselungMitHand(text(roh[0]), 800, SPAETER))).toBe(HEUTE);
  });

  it('eigene Zahlung: Die Zeile macht keine daraus und nimmt keine weg', () => {
    const zeile = anmeldetagZeile(HEUTE);
    expect(istEigeneZahlung(zeile)).toBe(false);
    expect(istEigeneZahlung(text(mitglieder('A', [false, false], 10, { anfrage: true })[0]))).toBe(
      false,
    );
    expect(eigeneZahlungArt(`${nachrueckKopf(HEUTE)}\n${zeile}`)).toBe('nachgerueckt');
    expect(eigeneZahlungArt(`${dazuKopf(HEUTE)}\n${zeile}`)).toBe('dazu');
  });
});

describe('Beim Neuschreiben bleibt die Zeile', () => {
  const x = (roh: MitgliedRoh[]) => anmeldungenAus(e(), standAus(roh), STICHTAG)[0];

  it('Nachrücken, wenn alle warteten (die Zahlung der Anmeldung wird neu gerechnet)', () => {
    const plan = nachrueckPlan(
      e(),
      x(mitglieder('AAAAAA', [false, false], 10, { anfrage: true })),
      10,
      FREI,
      SPAETER,
    );
    expect(plan.zahlung!.art).toBe('anmeldung');
    expect(anmeldetagAus(plan.zahlung!.aufschluesselung)).toBe(HEUTE);
  });

  it('Absagen der ersten Person: geht mit der Zahlung an die andere', () => {
    const plan = absagePlan(
      e(),
      x(mitglieder('AAAAAA', [true, true], 10, { anfrage: true })),
      10,
      SPAETER,
    );
    expect(plan.uebergabeAn).toBe(11);
    expect(anmeldetagAus(plan.haupt!.aufschluesselung)).toBe(HEUTE);
  });

  it('Zurückholen, wenn niemand mehr da ist', () => {
    const roh = mitglieder('AAAAAA', [true, true], 10, { anfrage: true });
    const st = standAus([], [absage(roh[0], SPAETER, 10)]);
    const plan = zurueckPlan(e(), st.absagen[0], [], FELDER, true, SPAETER);
    expect(anmeldetagAus(plan.zahlung!.aufschluesselung)).toBe(HEUTE);
    // Der letzte Satz bleibt „Zurückgeholt am …“, und eine eigene Zahlung wird es nicht.
    expect(plan.zahlung!.aufschluesselung.split('\n').at(-1)).toMatch(/^Zurückgeholt am /);
    expect(istEigeneZahlung(plan.zahlung!.aufschluesselung)).toBe(false);
  });
});
