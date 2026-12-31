import { describe, expect, it } from 'vitest';
import { absagePlan, type AbsagePlan } from './bewegung';
import {
  bestaetigenPlan,
  betragOffen,
  betragRichtigstellen,
  darfDazu,
  type BestaetigenPlan,
} from './bestaetigen';
import type { OeffentlicheEinstellungen } from './formular';
import { anmeldungenAus, einmalFelder, type ListenAnmeldung, type MitgliedRoh } from './liste';
import { nachpruefen, pruefMitgliederAus } from './nachpruefung';
import { euroText } from './preis';
import { anmeldetagAus, aufschluesselungMitHand, vonHandBetrag } from './zahlung';
import { BEZAHLT, STICHTAG, absage, e as testE } from './liste.testdaten';
import {
  JONAS,
  LOTTE,
  MIRIAM,
  TAG,
  familie,
  preise,
  setze,
  stand,
  verlauf,
} from './familie.testdaten';

/**
 * **Die Beispieltabelle aus dem Plan** (H3, `familie.testdaten.ts`). Jeder Plan wird „geschrieben“ und mit Liste und
 * Nachprüfung nachgelesen: So hat alles dieselbe Regel.
 */
const VOR: Record<number, string> = { [MIRIAM]: 'Miriam', [JONAS]: 'Jonas', [LOTTE]: 'Lotte' };
const HEUTE = '2026-10-20';
const FREI = { belegt: 0, max: null, wartend: 0 };
const lies = (x: OeffentlicheEinstellungen, roh: MitgliedRoh[]): ListenAnmeldung =>
  anmeldungenAus(x, stand(roh, verlauf), STICHTAG)[0];
const befunde = (x: OeffentlicheEinstellungen, roh: MitgliedRoh[]) => {
  const st = stand(roh, verlauf);
  return nachpruefen(
    x,
    pruefMitgliederAus(x, st),
    { belegt: 0, wartend: 0, max: null },
    anmeldungenAus(x, st, STICHTAG),
  ).betraege;
};

/** Übergabe wie in der Erweiterung: alles Einmalige zur neuen Person, bei der alten leeren. */
function uebergeben(x: OeffentlicheEinstellungen, roh: MitgliedRoh[], von: number, an: number) {
  const quelle = roh.find((y) => y.personId === von)!;
  for (const id of [...einmalFelder(x), BEZAHLT]) {
    const f = quelle.fields!.find((y) => Number(y.id) === id);
    setze(roh, an, { [id]: (f?.value as string) ?? null });
    if (f) f.value = null;
  }
}
function schreibe(x: OeffentlicheEinstellungen, roh: MitgliedRoh[], plan: BestaetigenPlan) {
  const { betrag, aufschluesselung } = x.ctFelder;
  if (plan.haupt) {
    if (typeof plan.haupt.von === 'number') uebergeben(x, roh, plan.haupt.von, plan.haupt.personId);
    setze(roh, plan.haupt.personId, {
      [betrag]: euroText(plan.haupt.betragCent),
      [aufschluesselung]: plan.haupt.aufschluesselung,
      [BEZAHLT]: plan.haupt.bezahlt ? '1' : '0',
    });
  }
  for (const s of plan.schritte) {
    if (s.zahlung)
      setze(roh, s.personId, {
        [betrag]: euroText(s.zahlung.betragCent),
        [aufschluesselung]: s.zahlung.aufschluesselung,
      });
    roh.find((y) => y.personId === s.personId)!.groupMemberStatus = 'active';
  }
}
function schreibeAbsage(x: OeffentlicheEinstellungen, roh: MitgliedRoh[], plan: AbsagePlan) {
  if (plan.uebergabeAn !== null)
    uebergeben(x, roh, plan.personen.at(-1)!.personId, plan.uebergabeAn);
  if (plan.haupt)
    setze(roh, plan.haupt.personId, {
      [x.ctFelder.betrag]: euroText(plan.haupt.betragCent),
      [x.ctFelder.aufschluesselung]: plan.haupt.aufschluesselung,
    });
  for (const p of plan.personen)
    roh.splice(
      roh.findIndex((y) => y.personId === p.personId),
      1,
    );
}
/** Beträge je Person, bei der einer steht. */
const steht = (a: ListenAnmeldung) =>
  Object.fromEntries(
    a.zahlungen
      .filter((z) => z.betragCent !== null)
      .map((z) => [VOR[z.personId!], z.betragCent! / 100]),
  );

/** Nacheinander bestätigen; gibt nach jedem Mal, was wo steht. Die Nachprüfung hat nie etwas auszusetzen. */
function nacheinander(x: OeffentlicheEinstellungen, cent: number, ...runden: number[][]) {
  const roh = familie(x, cent, 'requested', 'requested', 'requested');
  return runden.map((ids) => {
    const plan = bestaetigenPlan(x, lies(x, roh), ids, FREI, HEUTE);
    schreibe(x, roh, plan);
    const a = lies(x, roh);
    expect(befunde(x, roh)).toEqual([]);
    expect(betragOffen(x, a)).toBe(false);
    expect(a.wer).toBe('Maria Beispiel');
    return steht(a);
  });
}

describe('Beispieltabelle', () => {
  it('alle drei bestätigt: 310 € bei Miriam, nichts wird geschrieben', () => {
    const x = preise();
    const a = lies(x, familie(x, 31000, 'requested', 'requested', 'requested'));
    const plan = bestaetigenPlan(x, a, [MIRIAM, JONAS, LOTTE], FREI, HEUTE);
    expect([plan.haupt, plan.betragCent, plan.hauptFuer.map((p) => p.vor)]).toEqual([
      null,
      31000,
      ['Miriam', 'Jonas', 'Lotte'],
    ]);
    // Die Person mit dem Betrag zuletzt.
    expect(plan.schritte.map((s) => s.personId)).toEqual([JONAS, LOTTE, MIRIAM]);
    expect(nacheinander(x, 31000, [MIRIAM, JONAS, LOTTE])).toEqual([{ Miriam: 310 }]);
  });

  it('Miriam und Jonas zuerst: 240 € bei Miriam; Lotte später 70 €', () => {
    expect(nacheinander(preise(), 31000, [MIRIAM, JONAS], [LOTTE])).toEqual([
      { Miriam: 240 },
      { Miriam: 240, Lotte: 70 },
    ]);
  });

  it('Jonas und Lotte zuerst: 160 € bei Jonas; Miriam später 150 €', () => {
    expect(nacheinander(preise(), 31000, [JONAS, LOTTE], [MIRIAM])).toEqual([
      { Jonas: 160 },
      { Jonas: 160, Miriam: 150 },
    ]);
  });

  it('zwei auf einmal später: jede ihren eigenen Betrag, der Rabatt gilt weiter', () => {
    expect(nacheinander(preise(), 31000, [MIRIAM], [JONAS, LOTTE])).toEqual([
      { Miriam: 150 },
      { Miriam: 150, Jonas: 90, Lotte: 70 },
    ]);
  });

  it('Preis je Anmeldung: ganz bei der ersten, die anderen nichts – das Feld bleibt leer', () => {
    expect(nacheinander(preise('anmeldung'), 10000, [JONAS], [MIRIAM, LOTTE])).toEqual([
      { Jonas: 100 },
      { Jonas: 100 },
    ]);
  });

  it('Lotte abgelehnt, bevor jemand bestätigt ist: 240 € bei Miriam; danach alle bestätigen ändert nichts', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    const plan = absagePlan(x, lies(x, roh), LOTTE, HEUTE);
    expect([plan.uebergabeAn, plan.haupt?.betragCent, plan.hatPlatz]).toEqual([null, 24000, false]);
    schreibeAbsage(x, roh, plan);
    expect(befunde(x, roh)).toEqual([]);
    const danach = bestaetigenPlan(x, lies(x, roh), [MIRIAM, JONAS], FREI, HEUTE);
    expect([danach.haupt, danach.betragCent]).toEqual([null, 24000]);
  });

  it('Lotte abgelehnt, nachdem Miriam und Jonas bestätigt sind: bleibt 240 €, „angefragt“ verschwindet', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    schreibe(x, roh, bestaetigenPlan(x, lies(x, roh), [MIRIAM, JONAS], FREI, HEUTE));
    expect(lies(x, roh).aufschluesselung).toContain('Lotte Beispiel: angefragt');
    const plan = absagePlan(x, lies(x, roh), LOTTE, HEUTE);
    expect(plan.haupt?.betragCent).toBe(24000);
    expect(plan.haupt?.aufschluesselung).not.toContain('Lotte Beispiel: angefragt');
    schreibeAbsage(x, roh, plan);
    expect([steht(lies(x, roh)), befunde(x, roh)]).toEqual([{ Miriam: 240 }, []]);
  });
});

describe('Einzelfälle', () => {
  it('neu gerechnet: Der Tag der Anmeldung bleibt stehen, auch bei der Übergabe', () => {
    const x = preise();
    const a = lies(x, familie(x, 31000, 'requested', 'requested', 'requested'));
    for (const ids of [[MIRIAM, JONAS], [JONAS]]) {
      const h = bestaetigenPlan(x, a, ids, FREI, HEUTE).haupt!;
      expect(anmeldetagAus(h.aufschluesselung)).toBe(TAG);
      expect(h.von).toBe(ids.includes(MIRIAM) ? null : MIRIAM);
    }
  });

  it('Betrag von Hand: alle bestätigt → bleibt; ein Teil → die Rechnung gilt, bis etwas anderes eingetragen wird', () => {
    const x = preise();
    const roh = familie(x, 25000, 'requested', 'requested', 'requested');
    const auf = lies(x, roh).aufschluesselung;
    setze(roh, MIRIAM, { [x.ctFelder.aufschluesselung]: aufschluesselungMitHand(auf, 25000, TAG) });
    const a = lies(x, roh);
    expect(bestaetigenPlan(x, a, [MIRIAM, JONAS, LOTTE], FREI, HEUTE)).toMatchObject({
      haupt: null,
      betragCent: 25000,
      vonHandCent: null,
    });
    const teil = bestaetigenPlan(x, a, [MIRIAM, JONAS], FREI, HEUTE);
    expect(teil).toMatchObject({ betragCent: 24000, gerechnetCent: 24000, vonHandCent: 25000 });
    expect(vonHandBetrag(teil.haupt!.aufschluesselung)).toBeNull();
    const eigen = bestaetigenPlan(x, a, [MIRIAM, JONAS], FREI, HEUTE, 20000);
    expect(eigen).toMatchObject({ betragCent: 20000, gerechnetCent: 24000 });
    expect(vonHandBetrag(eigen.haupt!.aufschluesselung)).toBe(20000);
  });

  it('schon bezahlt bleibt bezahlt, die später Bestätigte ist offen', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    schreibe(x, roh, bestaetigenPlan(x, lies(x, roh), [MIRIAM, JONAS], FREI, HEUTE));
    setze(roh, MIRIAM, { [BEZAHLT]: '1' });
    const plan = bestaetigenPlan(x, lies(x, roh), [LOTTE], FREI, HEUTE);
    expect([plan.haupt, plan.schritte[0].zahlung]).toMatchObject([
      null,
      { art: 'eigene', beginntOffen: true, betragCent: 7000 },
    ]);
    schreibe(x, roh, plan);
    expect(lies(x, roh).zahlungen.map((z) => [z.name, z.wofuer, z.offen])).toEqual([
      ['Miriam', 'anmeldung', false],
      ['Lotte', 'bestaetigt', true],
    ]);
  });

  it('Preise seit der Anfrage geändert: beim Teil gesagt, bei allen gilt der alte Betrag', () => {
    const x = { ...preise(), preiseGeaendert: '2026-10-18' };
    const a = lies(x, familie(x, 29900, 'requested', 'requested', 'requested'));
    expect(bestaetigenPlan(x, a, [MIRIAM], FREI, HEUTE).preiseGeaendert).toBe(true);
    expect(bestaetigenPlan(x, a, [MIRIAM, JONAS, LOTTE], FREI, HEUTE)).toMatchObject({
      preiseGeaendert: false,
      betragCent: 29900,
    });
  });

  it('wer wartet, steckt nicht im Betrag und bleibt auf der Warteliste stehen', () => {
    const x = preise();
    const a = lies(x, familie(x, 24000, 'requested', 'requested', 'waiting'));
    const h = bestaetigenPlan(x, a, [JONAS], FREI, HEUTE).haupt!;
    expect(h).toMatchObject({ personId: JONAS, betragCent: 9000 });
    expect(h.aufschluesselung).toContain('Lotte Beispiel: Warteliste');
    expect(h.aufschluesselung).toContain('Miriam Beispiel: angefragt');
  });

  it('kostenlos: nur der Status, nichts wird übergeben', () => {
    const x = testE();
    x.preis = { ...x.preis, grundpreis: { ...x.preis.grundpreis, betragCent: 0 } };
    const a = lies(x, familie(x, 0, 'requested', 'requested', 'requested'));
    const plan = bestaetigenPlan(x, a, [JONAS], FREI, HEUTE);
    expect([plan.haupt, plan.betragCent, plan.schritte.map((s) => s.zahlung)]).toEqual([
      null,
      null,
      [null],
    ]);
    expect(betragOffen(x, lies(x, familie(x, 0, 'active', 'requested', 'requested')))).toBe(false);
  });

  it('nur wer angefragt hat', () => {
    const x = preise();
    const a = lies(x, familie(x, 31000, 'active', 'requested', 'requested'));
    expect(() => bestaetigenPlan(x, a, [MIRIAM], FREI, HEUTE)).toThrow(/nicht angefragt/);
  });
});

describe('Teil bestätigt, aber der Betrag gilt noch für alle (in ChurchTools bestätigt, abgebrochen)', () => {
  it.each([
    ['Miriam trägt ihn und ist bestätigt', ['active', 'requested', 'requested'], { Miriam: 150 }],
    ['Jonas ist bestätigt, Miriam nicht', ['requested', 'active', 'requested'], { Jonas: 90 }],
  ] as const)('%s: richtigstellen, danach bestätigen – nichts doppelt', (_n, status, richtig) => {
    const x = preise();
    const roh = familie(x, 31000, ...status);
    expect(betragOffen(x, lies(x, roh))).toBe(true);
    const plan = betragRichtigstellen(x, lies(x, roh), FREI, HEUTE)!;
    expect(plan.schritte).toEqual([]);
    schreibe(x, roh, plan);
    expect([steht(lies(x, roh)), betragOffen(x, lies(x, roh)), befunde(x, roh)]).toEqual([
      richtig,
      false,
      [],
    ]);
    const offene = [MIRIAM, JONAS, LOTTE].filter(
      (id) => roh.find((m) => m.personId === id)!.groupMemberStatus === 'requested',
    );
    schreibe(x, roh, bestaetigenPlan(x, lies(x, roh), offene, FREI, HEUTE));
    expect([lies(x, roh).betragCent, befunde(x, roh)]).toEqual([31000, []]);
  });

  it('ohne Richtigstellen die Übrigen bestätigt: Der Betrag vom Absenden stimmt wieder', () => {
    const x = preise();
    const roh = familie(x, 31000, 'active', 'requested', 'requested');
    const plan = bestaetigenPlan(x, lies(x, roh), [JONAS, LOTTE], FREI, HEUTE);
    expect([plan.haupt, plan.schritte.map((s) => s.zahlung)]).toEqual([null, [null, null]]);
  });

  it('nur Lotte dazu: eine Zahlung für Miriam und Lotte, Jonas steht als angefragt da', () => {
    const x = preise();
    const roh = familie(x, 31000, 'active', 'requested', 'requested');
    schreibe(x, roh, bestaetigenPlan(x, lies(x, roh), [LOTTE], FREI, HEUTE));
    expect([steht(lies(x, roh)), befunde(x, roh)]).toEqual([{ Miriam: 240 }, []]);
  });

  it('Jonas ist bestätigt, jetzt kommt Lotte, Miriam bleibt offen: Der Betrag für beide geht mit Lottes Mail raus', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'active', 'requested');
    schreibe(x, roh, bestaetigenPlan(x, lies(x, roh), [LOTTE], FREI, HEUTE));
    expect([steht(lies(x, roh)), befunde(x, roh)]).toEqual([{ Lotte: 160 }, []]);
  });

  it('jemand hat schon eine eigene Zahlung: Ihr Anteil zählt nicht doppelt', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'active', 'requested');
    setze(roh, JONAS, {
      [x.ctFelder.betrag]: '90,00 €',
      [x.ctFelder.aufschluesselung]: 'Nachgerückt am 19.10.2026',
    });
    const plan = bestaetigenPlan(x, lies(x, roh), [MIRIAM, LOTTE], FREI, HEUTE);
    expect(plan.hauptFuer.map((p) => p.vor)).toEqual(['Miriam', 'Lotte']);
    expect(plan.haupt?.aufschluesselung).toContain('Davon hier: 220,00 €');
    schreibe(x, roh, plan);
    expect([steht(lies(x, roh)), befunde(x, roh)]).toEqual([{ Miriam: 220, Jonas: 90 }, []]);
  });

  it('abgebrochen, bevor Miriam mit dem Betrag dran war: „Noch einmal“ ergibt dasselbe', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    const plan = bestaetigenPlan(x, lies(x, roh), [MIRIAM, JONAS], FREI, HEUTE);
    schreibe(x, roh, { ...plan, schritte: plan.schritte.slice(0, 1) });
    expect(betragOffen(x, lies(x, roh))).toBe(true);
    const nochmal = bestaetigenPlan(x, lies(x, roh), [MIRIAM], FREI, HEUTE);
    schreibe(x, roh, nochmal);
    expect([steht(lies(x, roh)), befunde(x, roh)]).toEqual([{ Miriam: 240 }, []]);
    // Oder gleich alle: 310 €, nicht 240 €.
    const roh2 = familie(x, 31000, 'requested', 'requested', 'requested');
    schreibe(x, roh2, { ...plan, schritte: plan.schritte.slice(0, 1) });
    schreibe(x, roh2, bestaetigenPlan(x, lies(x, roh2), [MIRIAM, LOTTE], FREI, HEUTE));
    expect([steht(lies(x, roh2)), befunde(x, roh2)]).toEqual([{ Miriam: 310 }, []]);
  });

  it('schon alles bezahlt: Zu viel steht als Rückzahlung da, zu wenig macht die Zahlung wieder offen', () => {
    const x = preise();
    const roh = familie(x, 31000, 'active', 'requested', 'requested');
    setze(roh, MIRIAM, { [BEZAHLT]: '1' });
    const h = betragRichtigstellen(x, lies(x, roh), FREI, HEUTE)!.haupt;
    expect(h).toMatchObject({ betragCent: 15000, bezahlt: true, gezahltCent: 31000 });
    expect(h.aufschluesselung).toContain('Rückzahlung 160,00 € offen');
    setze(roh, MIRIAM, { [x.ctFelder.betrag]: '100,00 €' });
    const offen = betragRichtigstellen(x, lies(x, roh), FREI, HEUTE)!.haupt;
    expect(offen).toMatchObject({ bezahlt: false, bezahltAm: null });
    expect(offen.aufschluesselung).toContain('Schon bezahlt 100,00 €, noch offen 50,00 €');
  });

  it('die erste Person hat sich über den Link abgemeldet: Der Betrag kommt aus dem Verlauf zu einer Bestätigten', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    const weg = roh.shift()!;
    const a = anmeldungenAus(
      x,
      stand(roh, [...verlauf, absage(weg, '2026-10-19', MIRIAM)]),
      STICHTAG,
    )[0];
    expect(a.zahlungBei).toBeNull();
    // Miriams 150 € stecken noch in den 310 € – sie zählen nicht mehr mit.
    const h = bestaetigenPlan(x, a, [JONAS, LOTTE], FREI, HEUTE).haupt!;
    expect(h).toMatchObject({ von: 'verlauf', personId: JONAS, betragCent: 16000 });
  });

  it('Lotte hat sich über den Link abgemeldet: neu gerechnet; ohne Verlauf wenigstens gesagt', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    const lotte = roh.pop()!;
    const mit = anmeldungenAus(
      x,
      stand(roh, [...verlauf, absage(lotte, '2026-10-19', LOTTE)]),
      STICHTAG,
    )[0];
    expect(bestaetigenPlan(x, mit, [MIRIAM, JONAS], FREI, HEUTE)).toMatchObject({
      betragCent: 24000,
      haupt: { personId: MIRIAM, von: null },
      abweichungCent: null,
    });
    // Mitarbeiter lesen den Verlauf nicht: Der Betrag bleibt, das Fenster nennt den nach den Regeln.
    expect(bestaetigenPlan(x, lies(x, roh), [MIRIAM, JONAS], FREI, HEUTE)).toMatchObject({
      betragCent: 31000,
      haupt: null,
      abweichungCent: 24000,
    });
  });
});

describe('Ablehnen', () => {
  it('alle auf einmal: nichts zu schreiben, wer den Betrag trägt, geht zuletzt', () => {
    const x = preise();
    const a = lies(x, familie(x, 31000, 'requested', 'requested', 'requested'));
    const plan = absagePlan(x, a, [MIRIAM, JONAS, LOTTE], HEUTE);
    expect(plan).toMatchObject({ haupt: null, uebergabeAn: null, letzte: true, hatPlatz: false });
    expect(plan.personen.map((p) => p.personId)).toEqual([JONAS, LOTTE, MIRIAM]);
    expect(plan.name).toBe('Jonas Beispiel, Lotte Beispiel und Miriam Beispiel');
  });

  it('die erste Person abgelehnt: Kontakt und Betrag gehen an die nächste Angefragte, nicht an die Wartende', () => {
    const x = preise();
    const roh = familie(x, 24000, 'requested', 'waiting', 'requested');
    const plan = absagePlan(x, lies(x, roh), MIRIAM, HEUTE);
    expect([plan.uebergabeAn, plan.haupt?.betragCent]).toEqual([LOTTE, 9000]);
  });

  it('die letzte Bestätigte sagt ab, Lotte ist noch angefragt: Der Betrag gilt dann für Lotte', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    schreibe(x, roh, bestaetigenPlan(x, lies(x, roh), [MIRIAM, JONAS], FREI, HEUTE));
    schreibeAbsage(x, roh, absagePlan(x, lies(x, roh), JONAS, HEUTE));
    expect(steht(lies(x, roh))).toEqual({ Miriam: 150 });
    const plan = absagePlan(x, lies(x, roh), MIRIAM, HEUTE);
    expect([plan.uebergabeAn, plan.haupt?.betragCent]).toEqual([LOTTE, 9000]);
    expect(plan.haupt?.aufschluesselung).not.toContain('Lotte Beispiel: angefragt');
    schreibeAbsage(x, roh, plan);
    expect([steht(lies(x, roh)), befunde(x, roh)]).toEqual([{ Lotte: 90 }, []]);
    // Und danach bestätigt: Der Betrag bleibt.
    expect(bestaetigenPlan(x, lies(x, roh), [LOTTE], FREI, HEUTE)).toMatchObject({
      haupt: null,
      betragCent: 9000,
    });
  });

  it('Nachlass von Hand: dieselbe Frage wie beim Absagen', () => {
    const x = preise();
    const roh = familie(x, 29000, 'requested', 'requested', 'requested');
    setze(roh, MIRIAM, {
      [x.ctFelder.aufschluesselung]: aufschluesselungMitHand('Gesamt: 310,00 €', 29000, TAG),
    });
    const a = lies(x, roh);
    expect(absagePlan(x, a, LOTTE, HEUTE).haupt?.nachlass).toMatchObject({
      cent: 2000,
      behaltenCent: 22000,
      ohneCent: 24000,
    });
  });
});

describe('Grenze', () => {
  const x = preise();
  const a = () => lies(x, familie(x, 31000, 'requested', 'requested', 'requested'));

  it('gezählt werden nur Bestätigte: reicht es nicht, steigt sie um genau so viele', () => {
    const voll = { belegt: 4, max: 5, wartend: 0 };
    expect(bestaetigenPlan(x, a(), [MIRIAM], voll, HEUTE).anheben).toBeNull();
    expect(bestaetigenPlan(x, a(), [MIRIAM, JONAS, LOTTE], voll, HEUTE).anheben).toEqual({
      personen: { von: 5, auf: 7 },
    });
  });

  it('eine Anmeldung zählt einmal: Ist schon jemand bestätigt, kommt keine dazu', () => {
    expect(bestaetigenPlan(x, a(), [MIRIAM], FREI, HEUTE).dazu).toEqual({
      personen: 1,
      anmeldungen: 1,
    });
    const teil = lies(x, familie(x, 31000, 'active', 'requested', 'requested'));
    expect(bestaetigenPlan(x, teil, [JONAS], FREI, HEUTE).dazu).toEqual({
      personen: 1,
      anmeldungen: 0,
    });
  });
});

describe('Person dazu und Zurückholen', () => {
  it('erst, wenn jemand bestätigt ist und der Betrag nur für die Bestätigten gilt', () => {
    const x = preise();
    const roh = familie(x, 31000, 'requested', 'requested', 'requested');
    expect(darfDazu(x, lies(x, roh))).toBe(false);
    expect(darfDazu(x, lies(x, familie(x, 31000, 'active', 'requested', 'requested')))).toBe(false);
    schreibe(x, roh, bestaetigenPlan(x, lies(x, roh), [MIRIAM], FREI, HEUTE));
    expect(darfDazu(x, lies(x, roh))).toBe(true);
    expect(darfDazu(x, lies(x, familie(x, 31000, 'active', 'active', 'active')))).toBe(true);
  });

  it('kostet nichts → immer', () => {
    const x = testE();
    x.preis = { ...x.preis, grundpreis: { ...x.preis.grundpreis, betragCent: 0 } };
    const a = lies(x, familie(x, 0, 'requested', 'requested', 'requested'));
    expect(darfDazu(x, a)).toBe(true);
  });
});
