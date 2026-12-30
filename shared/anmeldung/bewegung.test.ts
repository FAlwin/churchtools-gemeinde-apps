import { describe, expect, it } from 'vitest';
import {
  absagePlan,
  bescheidMail,
  dazuPlan,
  familiePlan,
  mailtoLink,
  nachrueckPlan,
  type NachlassWahl,
  type NachrueckPlan,
} from './bewegung';
import { anmeldungenAus, type ListenAnmeldung } from './liste';
import { nachpruefen, pruefMitgliederAus } from './nachpruefung';
import { euroText } from './preis';
import { aufschluesselungMitHand } from './zahlung';
import { antworten } from './senden.testdaten';
import { e, mitglieder, stand, STICHTAG } from './liste.testdaten';
import type { MitgliedRoh } from './liste';
import type { OeffentlicheEinstellungen } from './formular';

/**
 * Nachrücken und Absagen planen (A7-3). Die Anmeldung kommt aus dem, was das Formular schreibt (`liste.testdaten.ts`:
 * zwei Kinder, 6 € je Kind mit Platz); die Pläne werden danach „geschrieben“ und mit Liste und Nachprüfung nachgelesen –
 * so prüft der Test, dass Plan, Liste und Nachprüfung dieselbe Regel haben.
 */
const HEUTE = '2026-10-19';
const JONAS = 10;
const LENA = 11;

function anmeldung(x: OeffentlicheEinstellungen, roh: MitgliedRoh[]): ListenAnmeldung {
  return anmeldungenAus(x, stand(roh), STICHTAG)[0];
}

/** Schreibt Felder bei einer Person der Testdaten – wie `PATCH /groups/{id}/members/{personId}`. */
function setze(roh: MitgliedRoh[], personId: number, felder: Record<number, string | null>) {
  const m = roh.find((y) => y.personId === personId)!;
  for (const [id, wert] of Object.entries(felder)) {
    const f = m.fields!.find((y) => Number(y.id) === Number(id));
    if (f) f.value = wert;
    else m.fields!.push({ id: Number(id), value: wert });
  }
}

describe('Nachrücken', () => {
  it('Lena wartet, Jonas hat Platz → eigene Zahlung über 6 €; danach stimmt die Nachprüfung', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    const a = anmeldung(x, roh);
    const plan = nachrueckPlan(
      x,
      a,
      LENA,
      { belegt: 1, max: 10, wartende: [{ personId: LENA, name: 'Lena Beispiel' }] },
      HEUTE,
    );
    expect([plan.anheben, plan.vorher, plan.zahlung?.art, plan.zahlung?.betragCent]).toEqual([
      null,
      [],
      'eigene',
      600,
    ]);
    expect(plan.zahlung?.aufschluesselung.split('\n')[0]).toBe('Nachgerückt am 19.10.2026');

    // „Geschrieben“: Lena aktiv, mit eigener Zahlung.
    roh.find((y) => y.personId === LENA)!.groupMemberStatus = 'active';
    setze(roh, LENA, {
      [x.ctFelder.betrag]: '6,00 €',
      [x.ctFelder.aufschluesselung]: plan.zahlung!.aufschluesselung,
    });
    const nachher = anmeldung(x, roh);
    expect(nachher.zahlungen.map((z) => [z.name, z.wofuer, z.betragCent, z.offen])).toEqual([
      ['Jonas', 'anmeldung', 600, true],
      ['Lena', 'nachgerueckt', 600, true],
    ]);
    expect(nachher.betragCent).toBe(1200);
    // Jonas bleibt die erste Person (Kontakt, Unterschrift) – Lenas eigene Zahlung ändert daran nichts.
    expect(nachher.zahlungBei).toBe(JONAS);
    // Auch wenn ChurchTools Lena vor Jonas liefert.
    expect(anmeldung(x, [...roh].reverse()).zahlungBei).toBe(JONAS);
    const n = nachpruefen(x, pruefMitgliederAus(x, stand(roh)), {
      belegt: 2,
      wartend: 0,
      max: 10,
    });
    expect(n.betraege).toEqual([]);
  });

  it('voll → die Grenze muss um eins steigen; wer vorher dran wäre, steht im Plan', () => {
    const x = e();
    const a = anmeldung(x, mitglieder('AAAAAA', [true, false], JONAS));
    const plan = nachrueckPlan(
      x,
      a,
      LENA,
      {
        belegt: 10,
        max: 10,
        wartende: [
          { personId: 99, name: 'Max Lang' },
          { personId: LENA, name: 'Lena Beispiel' },
        ],
      },
      HEUTE,
    );
    expect([plan.anheben, plan.vorher]).toEqual([{ personen: { von: 10, auf: 11 } }, ['Max Lang']]);
  });

  it('alle warteten → die Nachgerückte trägt die Zahlung der Anmeldung (neu gerechnet)', () => {
    const x = e();
    const a = anmeldung(x, mitglieder('AAAAAA', [false, false], JONAS));
    expect(a.zahlungBei).toBe(JONAS);
    const plan = nachrueckPlan(x, a, JONAS, { belegt: 0, max: 10, wartende: [] }, HEUTE);
    expect(plan.zahlung).toMatchObject({ art: 'anmeldung', personId: JONAS, betragCent: 600 });
    expect(plan.zahlung!.aufschluesselung).toMatch(
      /Gesamt: 6,00 €\nLena Beispiel: Warteliste – Betrag folgt beim Nachrücken\nJonas Beispiel: nachgerückt am 19\.10\.2026$/,
    );
  });

  it('kostenlos → keine Zahlung; wer nicht wartet, kann nicht nachrücken', () => {
    const x = e();
    x.preis.grundpreis.betragCent = 0;
    const a = anmeldung(x, mitglieder('AAAAAA', [true, false], JONAS));
    expect(
      nachrueckPlan(x, a, LENA, { belegt: 1, max: null, wartende: [] }, HEUTE).zahlung,
    ).toBeNull();
    expect(() =>
      nachrueckPlan(x, a, JONAS, { belegt: 1, max: null, wartende: [] }, HEUTE),
    ).toThrow();
  });
});

describe('Alle nachrücken lassen', () => {
  const frei = { belegt: 0, max: 10, wartende: [] };
  const zahlungen = (p: NachrueckPlan) =>
    [p, ...p.weitere].map((s) => [s.personId, s.zahlung?.art, s.zahlung?.betragCent]);
  it('alle warteten → eine Zahlung für alle bei der ersten, und was bei einem Abbruch gälte', () => {
    const x = e();
    const a = anmeldung(x, mitglieder('AAAAAA', [false, false], JONAS));
    const p = familiePlan(x, a, frei, HEUTE);
    expect(zahlungen(p)).toEqual([
      [JONAS, 'anmeldung', 1200],
      [LENA, undefined, undefined],
    ]);
    expect(p.zahlungTeilweise.map((z) => z.betragCent)).toEqual([600]);
    expect(p.dazu).toEqual({ personen: 2, anmeldungen: 1 });
    expect(p.zahlung!.aufschluesselung).toMatch(
      /Jonas Beispiel: nachgerückt.*\nLena Beispiel: nach/,
    );
    expect(p.zahlung!.aufschluesselung).not.toMatch(/Warteliste/);
    expect(p.zahlungTeilweise[0].aufschluesselung).toMatch(/Lena Beispiel: Warteliste/);
  });

  it('hat die erste schon einen Platz → jede bekommt dieselbe Zahlung wie einzeln nacheinander (Geschwisterrabatt)', () => {
    const x = mitRabatt();
    // Erst ab dem dritten Kind: Für die Zweite allein gilt er nicht, für die Dritte nach ihr schon.
    x.preis.anpassungen[0].abKind = 3;
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    const mia = structuredClone(roh[1]);
    mia.personId = 12;
    mia.waitinglistPosition = 2;
    const a = anmeldung(x, [...roh, mia]);
    a.personen[2].geburtstag = a.personen[1].geburtstag;
    const p = familiePlan(x, a, frei, HEUTE);
    expect(p.dazu).toEqual({ personen: 2, anmeldungen: 0 });
    // Einzeln nacheinander: erst Lena, dann (Lena hat einen Platz) die dritte.
    const einzeln = [nachrueckPlan(x, a, LENA, frei, HEUTE)];
    const danach = {
      ...a,
      personen: a.personen.map((y) =>
        y.personId === LENA ? { ...y, status: 'aktiv' as const } : y,
      ),
    };
    einzeln.push(nachrueckPlan(x, danach, 12, frei, HEUTE));
    expect(zahlungen(p)).toEqual(einzeln.flatMap(zahlungen));
    expect(p.zahlung!.betragCent).toBeGreaterThan(p.weitere[0].zahlung!.betragCent);
    expect(p.zahlungTeilweise).toEqual([]);
  });

  it('wer die Zahlung trägt, kommt zuerst – auch mit späterem Warteplatz', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [false, false], JONAS);
    roh[0].waitinglistPosition = 5;
    expect(familiePlan(x, anmeldung(x, roh), frei, HEUTE).personId).toBe(JONAS);
  });

  it('die Grenze steigt gleich um die fehlende Zahl; übersprungen sind nur Fremde', () => {
    const x = e();
    const a = anmeldung(x, mitglieder('AAAAAA', [false, false], JONAS));
    const wartende = [
      { personId: JONAS, name: 'Jonas' },
      { personId: 99, name: 'Max Lang' },
      { personId: LENA, name: 'Lena' },
      { personId: 98, name: 'Später' },
    ];
    const p = familiePlan(x, a, { belegt: 9, max: 10, wartende }, HEUTE);
    expect([p.anheben, p.vorher]).toEqual([{ personen: { von: 10, auf: 11 } }, ['Max Lang']]);
  });

  it('eine fertige Mail für alle – im Plural, mit der Summe', () => {
    const x = e();
    const a = anmeldung(x, mitglieder('AAAAAA', [false, false], JONAS));
    const m = bescheidMail(x, {
      art: 'nachgerueckt',
      veranstaltung: 'Kinderfreizeit',
      x: a,
      person: a.personen[0],
      weitere: [a.personen[1]],
      betragCent: 1200,
      rueckzahlungCent: 0,
      heute: HEUTE,
    });
    expect(m.betreff).toBe('Kinderfreizeit: Jonas und Lena haben einen Platz');
    expect(m.text).toMatch(/Für Jonas und Lena sind Plätze frei geworden – sie sind jetzt bei/);
    expect(m.text).toMatch(/12,00 €/);
  });
});

/** Lena rückt nach: Status und Zahlung wie `nachrueckenLassen` sie schreibt. */
const lenaRuecktNach = (x: OeffentlicheEinstellungen, roh: MitgliedRoh[], bezahlt = false) =>
  ruecktNach(x, roh, LENA, bezahlt);
const miaRuecktNach = (x: OeffentlicheEinstellungen, roh: MitgliedRoh[]) =>
  ruecktNach(x, roh, MIA, false);
function ruecktNach(
  x: OeffentlicheEinstellungen,
  roh: MitgliedRoh[],
  wer: number,
  bezahlt: boolean,
) {
  const plan = nachrueckPlan(
    x,
    anmeldung(x, roh),
    wer,
    { belegt: 0, max: 10, wartende: [] },
    HEUTE,
  );
  const m = roh.find((y) => y.personId === wer)!;
  m.groupMemberStatus = 'active';
  m.waitinglistPosition = null;
  setze(roh, wer, {
    [x.ctFelder.betrag]: euroText(plan.zahlung!.betragCent),
    [x.ctFelder.aufschluesselung]: plan.zahlung!.aufschluesselung,
    [x.ctFelder.bezahlt]: bezahlt ? '1' : '0',
    [x.ctFelder.bezahltAm]: bezahlt ? '2026-10-20' : null,
    [x.ctFelder.zahlart]: bezahlt ? 'PayPal' : null,
  });
  return plan;
}

/** „Betrag ändern“ – wie `betragAendern` es schreibt. */
function vonHand(x: OeffentlicheEinstellungen, roh: MitgliedRoh[], personId: number, cent: number) {
  const alt = roh
    .find((y) => y.personId === personId)!
    .fields!.find((f) => Number(f.id) === x.ctFelder.aufschluesselung)!.value as string;
  setze(roh, personId, {
    [x.ctFelder.betrag]: euroText(cent),
    [x.ctFelder.aufschluesselung]: aufschluesselungMitHand(alt, cent, HEUTE),
  });
}
const befunde = (x: OeffentlicheEinstellungen, roh: MitgliedRoh[]) =>
  nachpruefen(x, pruefMitgliederAus(x, stand(roh)), { belegt: 2, wartend: 0, max: 10 }).betraege;

describe('Ein Nachlass von Hand wird nicht nachgefordert', () => {
  it('Jonas zahlt von Hand 3 € statt 6 € → Lena rückt für 6 € nach, nicht für 9 €', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    vonHand(x, roh, JONAS, 300);
    const plan = lenaRuecktNach(x, roh);
    expect(plan.zahlung!.aufschluesselung.split('\n')).toEqual([
      'Nachgerückt am 19.10.2026',
      'Anmeldung mit Lena: 12,00 €',
      'Anmeldung ohne Lena: 6,00 €',
      'Für Lena: 6,00 €',
    ]);
    expect(anmeldung(x, roh).betragCent).toBe(900);
    expect(befunde(x, roh)).toEqual([]);
  });

  it('Person dazu: ebenso', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    vonHand(x, roh, JONAS, 300);
    const neu = { vor: 'Paul', geburtstag: '2018-04-03' };
    expect(dazuPlan(x, anmeldung(x, roh), neu, true, HEUTE).zahlung?.betragCent).toBe(600);
  });

  it('Lenas eigene Zahlung von Hand gesenkt → Jonas (erste Person) rückt für 6 € nach; kein Befund', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [false, false], JONAS);
    lenaRuecktNach(x, roh);
    vonHand(x, roh, LENA, 300);
    // Schon Lenas Nachlass allein ist kein Befund.
    expect(befunde(x, roh)).toEqual([]);
    const plan = nachrueckPlan(
      x,
      anmeldung(x, roh),
      JONAS,
      { belegt: 1, max: 10, wartende: [] },
      HEUTE,
    );
    expect(plan.zahlung).toMatchObject({ art: 'anmeldung', betragCent: 600, beginntOffen: true });
    expect(plan.zahlung!.aufschluesselung).toMatch(/Gesamt: 12,00 €\nDavon hier: 6,00 €\n/);
    roh.find((y) => y.personId === JONAS)!.groupMemberStatus = 'active';
    setze(roh, JONAS, {
      [x.ctFelder.betrag]: '6,00 €',
      [x.ctFelder.aufschluesselung]: plan.zahlung!.aufschluesselung,
    });
    expect(befunde(x, roh)).toEqual([]);
  });

  it('Gegenprobe: ein abweichender Betrag ohne Vermerk „von Hand“ bleibt ein Befund', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    lenaRuecktNach(x, roh);
    setze(roh, LENA, { [x.ctFelder.betrag]: '3,00 €' });
    expect(befunde(x, roh)).toHaveLength(1);
  });

  it('Geschwisterrabatt steckt in der eigenen Zahlung', () => {
    const x = mitRabatt();
    const roh = mitglieder('AAAAAA', [false, false], JONAS);
    const a = anmeldung(x, roh);
    const lena = nachrueckPlan(x, a, LENA, { belegt: 0, max: 10, wartende: [] }, HEUTE);
    expect(lena.zahlung?.betragCent).toBe(600);
    lenaRuecktNach(x, roh);
    const jonas = nachrueckPlan(
      x,
      anmeldung(x, roh),
      JONAS,
      { belegt: 1, max: 10, wartende: [] },
      HEUTE,
    );
    expect(jonas.zahlung?.betragCent).toBe(400);
  });
});

/** 2 € weniger ab dem zweiten Kind. */
function mitRabatt() {
  const x = e();
  x.preis.anpassungen = [
    {
      art: 'rabatt',
      bezeichnung: 'Geschwister',
      bedingung: 'abKind',
      abKind: 2,
      bis: '',
      einheit: 'euro',
      wert: 200,
      gilt: 'person',
    },
  ];
  return x;
}

describe('Die erste Person sagt ab, die Übrige hat schon eine eigene Zahlung', () => {
  // [Jonas hat Platz, Anmeldung bezahlt, Lena bezahlt] → [bezahlt danach, Tag, Zahlart, Rückzahlung]
  it.each([
    [true, false, false, [false, null, null, 0]],
    [true, true, false, [true, '2026-10-18', 'Bar', 0]],
    [true, false, true, [true, '2026-10-20', 'PayPal', 0]],
    [true, true, true, [true, '2026-10-20', 'PayPal', 600]],
    [false, false, false, [false, null, null, 0]],
    [false, true, false, [false, null, null, 0]],
    [false, false, true, [true, '2026-10-20', 'PayPal', 0]],
    [false, true, true, [true, '2026-10-20', 'PayPal', 0]],
  ] as const)(
    'Jonas mit Platz: %s, seine Zahlung bezahlt: %s, Lenas bezahlt: %s',
    (platz, hauptBezahlt, lenaBezahlt, erwartet) => {
      const x = e();
      const roh = mitglieder('AAAAAA', [platz, false], JONAS, { bezahlt: hauptBezahlt });
      lenaRuecktNach(x, roh, lenaBezahlt);
      const { haupt, uebergabeAn } = absagePlan(x, anmeldung(x, roh), JONAS, HEUTE);
      const z = haupt!.stand!;
      expect([uebergabeAn, haupt!.betragCent, z.teilbezahltCent]).toEqual([LENA, 600, 0]);
      expect([z.bezahlt, z.bezahltAm, z.zahlart, haupt!.rueckzahlungCent]).toEqual(erwartet);
    },
  );

  it('weniger bezahlt als jetzt nötig (Rabatt fällt weg) → offen, der bezahlte Teil steht dabei', () => {
    const x = mitRabatt();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    expect(lenaRuecktNach(x, roh, true).zahlung?.betragCent).toBe(400);
    const h = absagePlan(x, anmeldung(x, roh), JONAS, HEUTE).haupt!;
    expect([h.betragCent, h.vorherCent, h.stand]).toEqual([
      600,
      1000,
      { bezahlt: false, bezahltAm: null, zahlart: null, teilbezahltCent: 400 },
    ]);
    expect(h.aufschluesselung).toMatch(/ – schon bezahlt 4,00 €, noch offen 2,00 €$/);
  });

  it('Jonas wartete, Lenas Betrag war von Hand gesenkt → er bleibt, kein Befund', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [false, false], JONAS);
    lenaRuecktNach(x, roh);
    vonHand(x, roh, LENA, 300);
    const h = absagePlan(x, anmeldung(x, roh), JONAS, HEUTE).haupt!;
    expect(h.betragCent).toBe(300);
    const rest = roh.filter((y) => y.personId !== JONAS);
    setze(rest, LENA, {
      [x.ctFelder.betrag]: '3,00 €',
      [x.ctFelder.aufschluesselung]: h.aufschluesselung,
    });
    // Jetzt die Zahlung der Anmeldung, keine „eigene“ mehr.
    expect(anmeldung(x, rest).zahlungen.map((z) => [z.name, z.wofuer, z.betragCent])).toEqual([
      ['Lena', 'anmeldung', 300],
    ]);
    expect(befunde(x, rest)).toEqual([]);
  });

  it('inzwischen kostenlos → Lenas Zahlung bleibt trotzdem stehen', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    lenaRuecktNach(x, roh, true);
    x.preis.grundpreis.betragCent = 0;
    const h = absagePlan(x, anmeldung(x, roh), JONAS, HEUTE).haupt!;
    expect([h.betragCent, h.stand!.bezahlt]).toEqual([600, true]);
  });
});

/** Drei Kinder zu 6 €, die ersten `zusammen` in der Zahlung der Anmeldung, der Rest wartet. */
const MIA = 12;
function dreiKinder(zusammen: number, extra: { bezahlt?: boolean } = {}) {
  const a = antworten();
  a.personen.push({ ...a.personen[1] });
  return mitglieder(
    'AAAAAA',
    [0, 1, 2].map((i) => i < zusammen),
    JONAS,
    { ...extra, antworten: a },
  );
}

describe('Betrag von Hand beim Absagen (Alwin, 30.12.2026)', () => {
  /** Schreibt den Plan wie `absagenLassen` und gibt die Übrigen zurück. */
  const absagen = (
    x: OeffentlicheEinstellungen,
    roh: MitgliedRoh[],
    wer: number,
    wahl?: NachlassWahl,
  ) => {
    const plan = absagePlan(x, anmeldung(x, roh), wer, HEUTE, wahl);
    const h = plan.haupt!;
    const rest = structuredClone(roh).filter((y) => y.personId !== wer);
    const f = x.ctFelder;
    const alt = roh.find((y) => y.personId === wer)!.fields!;
    setze(rest, h.personId, {
      ...(plan.uebergabeAn === null
        ? {}
        : Object.fromEntries(
            alt.filter((y) => y.value).map((y) => [Number(y.id), y.value as string]),
          )),
      [f.betrag]: euroText(h.betragCent),
      [f.aufschluesselung]: h.aufschluesselung,
      ...(h.stand ? { [f.bezahlt]: h.stand.bezahlt ? '1' : '0' } : {}),
    });
    return { h, rest, zahlungen: anmeldung(x, rest).zahlungen.map((z) => [z.name, z.betragCent]) };
  };

  it.each([
    ['Nachlass', 800, 'behalten', 200],
    ['Nachlass', 800, 'ohne', 600],
    ['Aufschlag', 1500, 'behalten', 900],
    ['Aufschlag', 1500, 'ohne', 600],
    ['Nachlass größer als der Rest, nie unter 0 €', 100, 'behalten', 0],
    ['Nachlass größer als der Rest', 100, 'ohne', 600],
    ['ganz erlassen', 0, 'behalten', 0],
  ] as const)('%s: 12 € → %i Cent, %s → %i Cent', (_, hand, wahl, neu) => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], JONAS);
    vonHand(x, roh, JONAS, hand);
    // Egal, ob die erste Person absagt oder die andere.
    for (const wer of [LENA, JONAS]) {
      const { h, rest } = absagen(x, roh, wer, wahl);
      expect(h.nachlass).toEqual({
        cent: 1200 - hand,
        bleibt: wahl === 'behalten',
        behaltenCent: Math.max(0, 600 - (1200 - hand)),
        ohneCent: 600,
      });
      expect([h.betragCent, h.vorherCent]).toEqual([neu, hand]);
      expect(befunde(x, rest)).toEqual([]);
    }
  });

  it('vorgewählt ist „behalten“; ohne Betrag von Hand gibt es keine Frage', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], JONAS);
    expect(absagen(x, roh, LENA).h).not.toHaveProperty('nachlass');
    vonHand(x, roh, JONAS, 800);
    expect(absagen(x, roh, LENA).h.betragCent).toBe(200);
    // Von Hand genau der Betrag nach den Regeln: nichts zu fragen.
    vonHand(x, roh, JONAS, 1200);
    expect(absagen(x, roh, LENA).h).not.toHaveProperty('nachlass');
  });

  it('die Aufschlüsselung sagt, was war und was gilt', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], JONAS);
    vonHand(x, roh, JONAS, 800);
    expect(absagen(x, roh, LENA).h.aufschluesselung.split('\n').slice(-3)).toEqual([
      'Gesamt: 12,00 €',
      'Abgesagt am 19.10.2026: Lena Beispiel – Zahlung der Anmeldung nach den Regeln jetzt 6,00 €, Nachlass 4,00 € bleibt',
      'Von Hand geändert am 19.10.2026: 2,00 €',
    ]);
    expect(absagen(x, roh, LENA, 'ohne').h.aufschluesselung.split('\n').slice(-2)).toEqual([
      'Gesamt: 12,00 €',
      'Abgesagt am 19.10.2026: Lena Beispiel – Zahlung der Anmeldung jetzt 6,00 €, Nachlass 4,00 € entfällt',
    ]);
  });

  it('sagt danach noch jemand ab, gilt derselbe Nachlass weiter – oder ist wirklich weg', () => {
    const x = e();
    const roh = dreiKinder(3);
    vonHand(x, roh, JONAS, 1500);
    const erst = absagen(x, roh, MIA).rest;
    expect(absagen(x, erst, LENA).h).toMatchObject({ betragCent: 300, nachlass: { cent: 300 } });
    const ohne = absagen(x, roh, MIA, 'ohne').rest;
    expect(absagen(x, ohne, LENA).h).not.toHaveProperty('nachlass');
    // Auch, wenn der Betrag nach den Regeln zufällig so hoch ist wie der von Hand davor.
    vonHand(x, roh, JONAS, 1200);
    expect(absagen(x, absagen(x, roh, MIA, 'ohne').rest, LENA).h).not.toHaveProperty('nachlass');
  });

  it('Preise seitdem geändert: Es bleibt der Nachlass, den das Team gegeben hat', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], JONAS);
    vonHand(x, roh, JONAS, 800);
    x.preis.grundpreis.betragCent = 1000;
    expect(absagen(x, roh, LENA).h.nachlass).toMatchObject({
      cent: 400,
      behaltenCent: 600,
      ohneCent: 1000,
    });
  });

  it.each([
    // [Betrag von Hand, Wahl] → [neuer Betrag, Rückzahlung, bezahlt bleibt, schon bezahlt]
    [800, 'behalten', 200, 600, undefined],
    [800, 'ohne', 600, 200, undefined],
    [1500, 'behalten', 900, 600, undefined],
    [1500, 'ohne', 600, 900, undefined],
    // Nur 2 € bezahlt, ohne Nachlass sind es 6 €: wieder offen.
    [200, 'behalten', 0, 200, undefined],
    [200, 'ohne', 600, 0, { bezahlt: false, teilbezahltCent: 200 }],
    [0, 'ohne', 600, 0, { bezahlt: false, teilbezahltCent: 0 }],
  ] as const)('schon bezahlt: %i Cent von Hand, %s', (hand, wahl, neu, rueck, st) => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], JONAS, { bezahlt: true });
    vonHand(x, roh, JONAS, hand);
    for (const wer of [LENA, JONAS]) {
      const { h } = absagen(x, roh, wer, wahl);
      expect([h.betragCent, h.rueckzahlungCent]).toEqual([neu, rueck]);
      if (st) expect(h.stand).toMatchObject({ ...st, bezahltAm: null, zahlart: null });
      else expect(h.stand).toBeUndefined();
    }
  });

  it.each([
    ['gesenkt', 300],
    ['erhöht', 900],
  ])(
    'eigene Zahlung eines Geschwisters von Hand %s: die der Anmeldung ändert sich dadurch nicht',
    (_, hand) => {
      const x = e();
      const roh = dreiKinder(2);
      miaRuecktNach(x, roh);
      vonHand(x, roh, MIA, hand);
      const { h, rest, zahlungen } = absagen(x, roh, LENA);
      // Keine Frage: Mias Betrag bleibt, wie er ist.
      expect(h).not.toHaveProperty('nachlass');
      expect(zahlungen).toEqual([
        ['Jonas', 600],
        ['Lena', hand],
      ]);
      expect(befunde(x, rest)).toEqual([]);
    },
  );

  it('auf beiden: gefragt wird nur nach der Zahlung der Anmeldung', () => {
    const x = e();
    const roh = dreiKinder(2);
    miaRuecktNach(x, roh);
    vonHand(x, roh, MIA, 300);
    vonHand(x, roh, JONAS, 800);
    expect(absagen(x, roh, LENA).zahlungen).toEqual([
      ['Jonas', 200],
      ['Lena', 300],
    ]);
    expect(absagen(x, roh, LENA, 'ohne').zahlungen).toEqual([
      ['Jonas', 600],
      ['Lena', 300],
    ]);
    // Sagt Mia mit ihrer eigenen Zahlung ab, bleibt bei der Anmeldung alles stehen.
    expect(absagen(x, roh, MIA).h).toMatchObject({
      betragCent: 800,
      nachlass: { behaltenCent: 800, ohneCent: 1200 },
    });
  });

  it('beide Zahlungen kommen zusammen: Der Nachlass der Absagenden geht mit ihr, der eigene bleibt – ohne Frage', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    lenaRuecktNach(x, roh);
    vonHand(x, roh, JONAS, 300);
    const ohneEigenen = absagen(x, roh, JONAS);
    expect(ohneEigenen.h).not.toHaveProperty('nachlass');
    expect(ohneEigenen.h.betragCent).toBe(600);
    vonHand(x, roh, LENA, 400);
    const { h, rest } = absagen(x, roh, JONAS);
    expect(h).not.toHaveProperty('nachlass');
    expect(h.betragCent).toBe(400);
    expect(h.aufschluesselung).toMatch(/nach den Regeln jetzt 6,00 €, Nachlass 2,00 € bleibt/);
    expect(befunde(x, rest)).toEqual([]);
  });

  it('bleibt nur jemand auf der Warteliste, gibt es nichts zu fragen – auch keinen Aufschlag', () => {
    const x = e();
    for (const hand of [300, 900]) {
      const roh = mitglieder('AAAAAA', [true, false], JONAS);
      vonHand(x, roh, JONAS, hand);
      const { h } = absagen(x, roh, JONAS);
      expect([h.betragCent, h.nachlass]).toEqual([0, undefined]);
    }
  });

  it('rückte die erste Person erst später nach, zählt ihr eigener Teil – nicht die Summe der Anmeldung', () => {
    const x = e();
    const roh = dreiKinder(0);
    miaRuecktNach(x, roh);
    ruecktNach(x, roh, JONAS, false);
    ruecktNach(x, roh, LENA, false);
    vonHand(x, roh, JONAS, 400);
    const z = anmeldung(x, roh).zahlungen.find((y) => y.personId === JONAS)!;
    expect(z.aufschluesselung).toMatch(/Gesamt: 12,00 €\nDavon hier: 6,00 €/);
    expect(absagen(x, roh, LENA).h.nachlass).toMatchObject({ cent: 200, behaltenCent: 400 });
  });

  it('Betrag danach direkt in ChurchTools geändert: Der Vermerk gilt nicht mehr, gerechnet wird wie bisher', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], JONAS);
    vonHand(x, roh, JONAS, 800);
    setze(roh, JONAS, { [x.ctFelder.betrag]: '5,00 €' });
    const { h } = absagen(x, roh, LENA);
    expect([h.betragCent, h.nachlass]).toEqual([600, undefined]);
  });

  it('wer wartet, sagt ab: Der Betrag von Hand bleibt ohne Frage', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    vonHand(x, roh, JONAS, 300);
    const { h, rest } = absagen(x, roh, LENA);
    expect([h.betragCent, h.nachlass]).toEqual([300, undefined]);
    expect(befunde(x, rest)).toEqual([]);
  });
});

describe('Absagen', () => {
  it('Lena (mit Platz) sagt ab → Zahlung der Anmeldung 12 € → 6 €, Zeile in der Aufschlüsselung', () => {
    const x = e();
    const plan = absagePlan(
      x,
      anmeldung(x, mitglieder('AAAAAA', [true, true], JONAS)),
      LENA,
      HEUTE,
    );
    expect(plan.uebergabeAn).toBeNull();
    expect(plan.haupt).toMatchObject({
      personId: JONAS,
      betragCent: 600,
      vorherCent: 1200,
      rueckzahlungCent: 0,
    });
    expect(plan.haupt!.aufschluesselung.split('\n').at(-1)).toBe(
      'Abgesagt am 19.10.2026: Lena Beispiel – Zahlung der Anmeldung jetzt 6,00 €',
    );
  });

  it('schon bezahlt → Rückzahlung steht dabei', () => {
    const x = e();
    const a = anmeldung(x, mitglieder('AAAAAA', [true, true], JONAS, { bezahlt: true }));
    const plan = absagePlan(x, a, LENA, HEUTE);
    expect(plan.haupt?.rueckzahlungCent).toBe(600);
    expect(plan.haupt!.aufschluesselung).toMatch(/Rückzahlung 6,00 € offen$/);
  });

  it('die erste Person sagt ab → Übergabe an die nächste, mit neuer Zahlung', () => {
    const x = e();
    const plan = absagePlan(
      x,
      anmeldung(x, mitglieder('AAAAAA', [true, true], JONAS)),
      JONAS,
      HEUTE,
    );
    expect([plan.uebergabeAn, plan.haupt?.personId, plan.haupt?.betragCent]).toEqual([
      LENA,
      LENA,
      600,
    ]);
  });

  it('wer wartet, sagt ab → Betrag bleibt, die Zeile „Warteliste“ bekommt ihre Absage; die letzte Person (bezahlt) → alles zurück', () => {
    const x = e();
    const wartend = absagePlan(
      x,
      anmeldung(x, mitglieder('AAAAAA', [true, false], JONAS)),
      LENA,
      HEUTE,
    ).haupt!;
    expect([wartend.personId, wartend.betragCent, wartend.vorherCent]).toEqual([JONAS, 600, 600]);
    expect(wartend.aufschluesselung.split('\n').slice(-2)).toEqual([
      'Lena Beispiel: Warteliste – Betrag folgt beim Nachrücken',
      'Abgesagt am 19.10.2026: Lena Beispiel',
    ]);
    // Ohne gemeldeten Betrag wird nichts geschrieben (sonst stünde dort plötzlich „0,00 €“).
    const ohneBetrag = mitglieder('AAAAAA', [true, false], JONAS);
    setze(ohneBetrag, JONAS, { [x.ctFelder.betrag]: null });
    expect(absagePlan(x, anmeldung(x, ohneBetrag), LENA, HEUTE).haupt).toBeNull();
    const roh = mitglieder('AAAAAA', [true, true], JONAS, { bezahlt: true });
    const nurJonas = roh.filter((y) => y.personId === JONAS);
    const plan = absagePlan(x, anmeldung(x, nurJonas), JONAS, HEUTE);
    expect([plan.letzte, plan.haupt, plan.rueckzahlungOhneRestCent]).toEqual([true, null, 1200]);
  });

  it('nach dem Absagen stimmt die Nachprüfung (geschrieben wie geplant)', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, true], JONAS);
    const plan = absagePlan(x, anmeldung(x, roh), LENA, HEUTE);
    const rest = roh.filter((y) => y.personId !== LENA);
    setze(rest, JONAS, {
      [x.ctFelder.betrag]: '6,00 €',
      [x.ctFelder.aufschluesselung]: plan.haupt!.aufschluesselung,
    });
    const n = nachpruefen(x, pruefMitgliederAus(x, stand(rest)), {
      belegt: 1,
      wartend: 0,
      max: 10,
    });
    expect(n.betraege).toEqual([]);
  });
});

describe('Mail', () => {
  it('nachgerückt: Betrag, Frist, Bankdaten, Verwendungszweck mit Nachnamen; Link mit Empfänger', () => {
    const x = e();
    x.bezahlung = { ...x.bezahlung, kontoinhaber: 'Gemeinde e.V.', iban: 'XXTEST', fristTage: 14 };
    x.kontakt = 'freizeit@gemeinde.test';
    const a = anmeldung(x, mitglieder('AAAAAA', [true, false], JONAS));
    const m = bescheidMail(x, {
      art: 'nachgerueckt',
      veranstaltung: 'Kinderfreizeit',
      x: a,
      person: { vor: 'Lena', nach: 'Beispiel' },
      betragCent: 600,
      rueckzahlungCent: 0,
      heute: HEUTE,
    });
    expect(m.an).toBe('maria@beispiel.test');
    expect(m.betreff).toBe('Kinderfreizeit: Lena hat einen Platz');
    expect(m.text).toMatch(/^Hallo Maria Beispiel,\n/);
    expect(m.text).toMatch(
      /Bitte überweise 6,00 € bis zum 02\.11\.2026:\nKontoinhaber: Gemeinde e\.V\./,
    );
    expect(m.text).toMatch(
      /Verwendungszweck: Beispiel\n\nBei Fragen: freizeit@gemeinde\.test\n\nViele Grüße\neuer Team von „Kinderfreizeit“$/,
    );
    expect(mailtoLink(m)).toMatch(
      /^mailto:maria%40beispiel\.test\?subject=Kinderfreizeit%3A%20Lena/,
    );
  });

  it('nachgerückt mit festem Zahlungsziel: das Datum – oder „gleich“, wenn es vorbei ist', () => {
    const x = e();
    x.bezahlung = { ...x.bezahlung, iban: 'XXTEST', fristTage: 0, fristAm: '2026-11-10' };
    const text = (heute: string) =>
      bescheidMail(x, {
        art: 'nachgerueckt',
        veranstaltung: 'Kinderfreizeit',
        x: anmeldung(x, mitglieder('AAAAAA', [true, false], JONAS)),
        person: { vor: 'Lena', nach: 'Beispiel' },
        betragCent: 600,
        rueckzahlungCent: 0,
        heute,
      }).text;
    expect(text('2026-11-10')).toMatch(/Bitte überweise 6,00 € bis zum 10\.11\.2026:/);
    expect(text('2026-11-11')).toMatch(/Bitte überweise 6,00 € gleich:/);
  });

  it('ohne Bankverbindung ein Satz statt Kontodaten; abgesagt mit Rückzahlung', () => {
    const x = e();
    const a = anmeldung(x, mitglieder('AAAAAA', [true, true], JONAS));
    const basis = {
      veranstaltung: 'Kinderfreizeit',
      x: a,
      person: { vor: 'Lena', nach: 'Beispiel' },
      heute: HEUTE,
    };
    expect(
      bescheidMail(x, { ...basis, art: 'nachgerueckt', betragCent: 600, rueckzahlungCent: 0 }).text,
    ).toMatch(/Der Betrag: 6,00 €\. Wie ihr bezahlt, sagen wir euch noch\./);
    const ab = bescheidMail(x, { ...basis, art: 'abgesagt', betragCent: 0, rueckzahlungCent: 600 });
    expect(ab.betreff).toBe('Kinderfreizeit: Absage für Lena');
    expect(ab.text).toMatch(/Bereits bezahlte 6,00 € überweisen wir euch zurück\./);
  });
});
