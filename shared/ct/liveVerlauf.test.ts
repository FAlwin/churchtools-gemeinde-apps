import { describe, expect, it } from 'vitest';
import {
  liveLage,
  liveListe,
  liveStandAus,
  kontoSek,
  type LivePunkt,
  type LiveStand,
} from './liveAgenda';
import {
  abweichungen,
  ausgenommen,
  dauerJePunkt,
  ausnahmenEnthalten,
  ausnahmenZusammenfuehren,
  ausnahmeSetzen,
  beginnJePunkt,
  enthaelt,
  korrekturenEnthalten,
  korrekturenZusammenfuehren,
  korrekturSetzen,
  nachgetragen,
  nachtragenVorschau,
  gelaufenJePunkt,
  FEHLKLICK_MS,
  UEBERLANG_MS,
  gelesenUebernehmen,
  hatWechsel,
  laeufeAus,
  nachzutragen,
  prognose,
  resetWechsel,
  termintagBeginn,
  warumPunkte,
  wechselAus,
  wechselBeiKlick,
  wirksamerStand,
  zusammenfuehren,
  type Wechsel,
} from './liveVerlauf';
import type { CtAgendaItem } from './typen';

const EVENT = 216;
const T0 = Date.parse('2027-03-07T09:00:00Z');
const MIN = 60_000;

/** Fünf Punkte à 5 Minuten (Plan 09:00–09:25) – wie `liveListe` sie aus dem Ablauf von ChurchTools macht. */
const ITEMS: CtAgendaItem[] = ['A', 'B', 'C', 'D', 'E'].map((titel, i) => ({
  id: 100 + i,
  title: titel,
  type: 'text',
  duration: 300,
  startTimes: { [String(EVENT)]: new Date(T0 + i * 5 * MIN).toISOString() },
}));
const liste: LivePunkt[] = liveListe(ITEMS, EVENT);
const ENDE = liste.length + 1;

/** Ein Stand von ChurchTools – über `liveStandAus`, also mit den Antworten, wie ChurchTools sie liefert. */
function standVon(
  stelle: number | null,
  zeit: number | null,
  zusatz = 0,
  jetzt = zeit ?? T0,
): LiveStand {
  return liveStandAus({
    pos_id: stelle === null ? null : String(stelle),
    switchdate: zeit === null ? null : new Date(zeit).toISOString(),
    addseconds: String(zusatz),
    currentTime: jetzt,
  }) as LiveStand;
}

/**
 * Eine Sitzung am Mischpult: Jeder `klick` schaltet auf eine Stelle, `nach` Sekunden nach dem vorigen Klick, und hält fest,
 * was `wechselBeiKlick` verlangt – samt Ausgleich, wie die Live-Ansicht es schreibt. Die Wechsel entstehen so aus den
 * Erzeugern, nicht aus handgeschriebenen Literalen.
 */
function sitzung(start = T0) {
  let verlauf: Wechsel[] = [];
  let stand: LiveStand | null = null;
  let t = start;
  const s = {
    get verlauf() {
      return verlauf;
    },
    get stand() {
      return stand;
    },
    get zeit() {
      return t;
    },
    klick(ziel: number, nachSek: number) {
      t += nachSek * 1000;
      const neu = standVon(ziel, t);
      const wirksam = wirksamerStand(stand, laeufeAus(verlauf).laeufe);
      const k = wechselBeiKlick(verlauf, liste, stand, wirksam?.zusatzSek ?? 0, neu);
      let neue = k.neue;
      let gesetzt = neu;
      if (k.fortsetzung) {
        const f = k.fortsetzung;
        neue = neue.map((w) =>
          w.zeit === t && w.stelle === ziel ? { ...w, ausgleich: f.ausgleich } : w,
        );
        gesetzt = standVon(ziel, t, f.ausgleich);
      }
      verlauf = zusammenfuehren(verlauf, neue);
      stand = gesetzt;
      return k;
    },
    /** „Neu starten“: der Wechsel am Stand wird zum normalen, CT bekommt Zusatzzeit 0 zurück. */
    neuStarten() {
      if (!stand || stand.stelle === null || stand.seit === null) throw new Error('kein Stand');
      const { stelle, seit } = stand;
      verlauf = zusammenfuehren(verlauf, [
        { ...(verlauf.find((w) => w.zeit === seit && w.stelle === stelle) as Wechsel), neu: true },
      ]);
      stand = standVon(stelle, seit, 0);
    },
    /** Der Stand nach `nachSek` weiteren Sekunden – `liveLage` zeigt dann, was die Anzeige zeigt. */
    lage(nachSek = 0, art: 'immer-uhr' | 'klicken' = 'klicken') {
      const jetzt = t + nachSek * 1000;
      const eff = wirksamerStand(stand, laeufeAus(verlauf).laeufe);
      return { lage: liveLage(liste, eff, jetzt, art), jetzt, eff };
    },
  };
  return s;
}

const stellen = (v: readonly Wechsel[]) => v.map((w) => w.stelle);

describe('zusammenfuehren – kein Doppel, nichts geht verloren', () => {
  const a = wechselAus(liste, 1, T0);
  const b = wechselAus(liste, 2, T0 + 300_000, 12);

  it('gleicher switchdate und gleiche Stelle = derselbe Wechsel, auch aus beiden Richtungen', () => {
    expect(zusammenfuehren([a, b], [b])).toEqual([a, b]);
    expect(zusammenfuehren([b], [a, b])).toEqual([a, b]);
    expect(zusammenfuehren([a, a], [a])).toHaveLength(1);
  });

  it('sortiert nach Zeit; gleiche Zeit, andere Stelle sind zwei Wechsel', () => {
    expect(zusammenfuehren([b], [a]).map((w) => w.zeit)).toEqual([T0, T0 + 300_000]);
    expect(zusammenfuehren([a], [{ ...a, stelle: 2 }])).toHaveLength(2);
  });

  it('Felder, die nur eine Seite kennt, bleiben; „neu“ und „ausgleich“ gehen nie verloren', () => {
    const gepflegt = { ...b, ausgleich: -40 };
    expect(zusammenfuehren([gepflegt], [b])[0]).toMatchObject({ ausgleich: -40, zusatzDavor: 12 });
    expect(zusammenfuehren([b], [gepflegt])[0]).toMatchObject({ ausgleich: -40, zusatzDavor: 12 });
    expect(zusammenfuehren([{ ...b, neu: true }], [b])[0].neu).toBe(true);
    expect(zusammenfuehren([b], [{ ...b, neu: true }])[0].neu).toBe(true);
  });

  it('enthaelt: gleicher Wechsel mit allen gesetzten Feldern, „neu“ nur, wenn es dasteht', () => {
    expect(enthaelt([a, b], [b])).toBe(true);
    expect(enthaelt([a], [b])).toBe(false);
    expect(enthaelt([{ ...b, zusatzDavor: 99 }], [b])).toBe(false);
    expect(enthaelt([b], [{ ...b, ausgleich: 5 }])).toBe(false);
    expect(enthaelt([b], [{ ...b, neu: true }])).toBe(false);
    expect(enthaelt([{ ...b, neu: true }], [b])).toBe(true);
  });

  it('hatWechsel prüft Zeit UND Stelle', () => {
    expect(hatWechsel([a], T0, 1)).toBe(true);
    expect(hatWechsel([a], T0, 2)).toBe(false);
    expect(hatWechsel([a], T0 + 1000, 1)).toBe(false);
  });
});

describe('gelesenUebernehmen – was fehlt, steht wieder aus', () => {
  const a = wechselAus(liste, 1, T0);
  const b = { ...wechselAus(liste, 2, T0 + 300_000, 12), ausgleich: -40 };
  const c = wechselAus(liste, 3, T0 + 600_000);

  it('alles gelesen: vereint, nichts aus', () => {
    expect(gelesenUebernehmen([a, b], [a, b, c])).toEqual({ alle: [a, b, c], ausstehend: [] });
  });

  it('Bekanntes fehlt im Gelesenen (überschrieben): steht wieder aus – samt Ausgleich', () => {
    expect(gelesenUebernehmen([a, b], [a, c])).toEqual({ alle: [a, b, c], ausstehend: [b] });
  });

  it('gelesen ohne den Ausgleich: der Wechsel steht aus, bis der Ausgleich dasteht', () => {
    const ohne = wechselAus(liste, 2, T0 + 300_000, 12);
    expect(gelesenUebernehmen([b], [ohne]).ausstehend).toEqual([b]);
  });
});

describe('wechselAus', () => {
  it('Punkt-ID und Titel kommen aus der Liste – bei „nicht gestartet“ und „Ende“ keine', () => {
    expect(wechselAus(liste, 2, T0)).toEqual({
      stelle: 2,
      punktId: liste[1].id,
      titel: 'B',
      zeit: T0,
    });
    expect(wechselAus(liste, 0, T0)).toMatchObject({ punktId: null, titel: '' });
    expect(wechselAus(liste, ENDE, T0)).toMatchObject({ punktId: null, titel: '' });
  });
});

describe('laeufeAus – normaler Verlauf', () => {
  it('jeder Wechsel schließt den vorigen Lauf; der letzte läuft', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 300);
    s.klick(3, 290);
    const { laeufe, uebersprungen } = laeufeAus(s.verlauf);
    expect(laeufe.map((l) => [l.stelle, l.seit, l.bis])).toEqual([
      [1, T0, T0 + 300_000],
      [2, T0 + 300_000, T0 + 590_000],
      [3, T0 + 590_000, null],
    ]);
    expect(uebersprungen).toEqual([]);
  });

  it('die Zusatzzeit beim Verlassen kommt aus dem nächsten Wechsel', () => {
    const s = sitzung();
    s.klick(1, 0);
    // Zwei Minuten dazu, dann weiter: der Wechsel trägt „zusatzDavor“.
    const neu = standVon(2, T0 + 400_000);
    const k = wechselBeiKlick(s.verlauf, liste, s.stand, 120, neu);
    const l = laeufeAus(zusammenfuehren(s.verlauf, k.neue)).laeufe;
    expect(l[0].zusatzSek).toBe(120);
  });

  it('die Reihenfolge der Eingabe spielt keine Rolle', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 100);
    s.klick(3, 100);
    expect(laeufeAus([...s.verlauf].reverse())).toEqual(laeufeAus(s.verlauf));
  });
});

describe('laeufeAus – Fehlklick (A19)', () => {
  it('Weiter, nach 10 s wieder Zurück: der Punkt läuft mit seiner alten Zeit weiter', () => {
    const s = sitzung();
    s.klick(2, 0);
    const beginnB = s.zeit;
    s.klick(3, 120); // B hat 2 Minuten gedauert, Weiter auf C
    s.klick(2, 10); // … doch ein Fehlklick: Zurück auf B
    const { laeufe, uebersprungen } = laeufeAus(s.verlauf);
    expect(laeufe).toHaveLength(1);
    expect(laeufe[0]).toMatchObject({ stelle: 2, seit: beginnB, bis: null, fortgesetzt: true });
    // Der kurze Stopp auf C zählt nicht – er steht für den Rückblick als „übersprungen“ da.
    expect(stellen(uebersprungen)).toEqual([3]);
  });

  it('Zurück, nach 5 s wieder Weiter (andersherum): der Punkt, bei dem man war, läuft weiter', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 200);
    const beginnB = s.zeit;
    s.klick(1, 200); // B lief schon 200 s – Zurück auf A (A war schon einmal dran)
    s.klick(2, 5); // Weiter: B wieder
    const { laeufe, uebersprungen } = laeufeAus(s.verlauf);
    expect(laeufe.map((l) => l.stelle)).toEqual([1, 2]);
    expect(laeufe[1]).toMatchObject({ seit: beginnB, bis: null, fortgesetzt: true });
    // A ist nur einmal gelaufen (die 200 Sekunden davor); der Stopp bei 5 s zählt nicht.
    expect(laeufe[0].bis).toBe(beginnB);
    expect(stellen(uebersprungen)).toEqual([1]);
  });

  it('war B vor dem Zurück selbst nur ein Fehlklick, bleibt A der Punkt, bei dem man war', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 200);
    s.klick(1, 5); // B lief nur 5 s – Zurück auf A: A läuft weiter
    expect(laeufeAus(s.verlauf).laeufe).toMatchObject([{ stelle: 1, seit: T0, fortgesetzt: true }]);
  });

  it('mehrere Schritte: C, D und wieder zurück auf B – alles dazwischen unter 30 s', () => {
    const s = sitzung();
    s.klick(2, 0);
    const beginnB = s.zeit;
    s.klick(3, 100);
    s.klick(4, 8);
    s.klick(3, 6); // C: Fortsetzung von C
    s.klick(2, 4); // B: Fortsetzung von B
    const { laeufe, uebersprungen } = laeufeAus(s.verlauf);
    expect(laeufe).toHaveLength(1);
    expect(laeufe[0]).toMatchObject({ stelle: 2, seit: beginnB, fortgesetzt: true });
    expect(uebersprungen.map((w) => w.stelle).sort()).toEqual([3, 3, 4]);
  });

  it('ab genau 30 Sekunden dazwischen ist es ein normaler Wechsel', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 100);
    s.klick(2, FEHLKLICK_MS / 1000); // C war genau 30 s dran
    const { laeufe } = laeufeAus(s.verlauf);
    expect(laeufe.map((l) => [l.stelle, l.fortgesetzt])).toEqual([
      [2, false],
      [3, false],
      [2, false],
    ]);
  });

  it('29 Sekunden zählen noch als Fehlklick', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 100);
    s.klick(2, 29);
    expect(laeufeAus(s.verlauf).laeufe).toHaveLength(1);
  });

  it('ein einziger langer Stopp dazwischen macht es normal – auch wenn die anderen kurz waren', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 100);
    s.klick(4, 5); // C: 5 s
    s.klick(5, 40); // D: 40 s
    s.klick(2, 5); // zurück auf B: dazwischen lag D mit 40 s
    expect(laeufeAus(s.verlauf).laeufe.map((l) => l.stelle)).toEqual([2, 3, 4, 5, 2]);
  });

  it('auf einen Punkt, der noch nie dran war, gibt es nichts fortzusetzen', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 100);
    s.klick(3, 5);
    expect(laeufeAus(s.verlauf).laeufe.map((l) => [l.stelle, l.fortgesetzt])).toEqual([
      [1, false],
      [2, false],
      [3, false],
    ]);
  });

  it('„nicht gestartet“ (Stelle 0) wird nie fortgesetzt', () => {
    const s = sitzung();
    s.klick(0, 0);
    s.klick(1, 5);
    s.klick(0, 5);
    expect(laeufeAus(s.verlauf).laeufe.map((l) => l.fortgesetzt)).toEqual([false, false, false]);
  });

  it('das „Ende“ ist ein Stopp wie jeder: Weiter bis Ende, gleich Zurück auf den letzten Punkt', () => {
    const s = sitzung();
    s.klick(5, 0);
    const beginnE = s.zeit;
    s.klick(ENDE, 200);
    s.klick(5, 3);
    expect(laeufeAus(s.verlauf).laeufe).toMatchObject([
      { stelle: 5, seit: beginnE, fortgesetzt: true },
    ]);
  });

  it('„Neu starten“: der Punkt beginnt einen neuen Lauf, die kurzen Stopps dazwischen bleiben übersprungen', () => {
    const s = sitzung();
    s.klick(2, 0);
    const beginnB = s.zeit;
    s.klick(3, 100);
    s.klick(2, 10);
    expect(laeufeAus(s.verlauf).laeufe).toHaveLength(1);
    s.neuStarten();
    const { laeufe, uebersprungen } = laeufeAus(s.verlauf);
    expect(laeufe.map((l) => [l.stelle, l.fortgesetzt])).toEqual([
      [2, false],
      [2, false],
    ]);
    // Der frühere Lauf endet mit dem ersten kurzen Stopp, der neue beginnt mit dem Rückkehr-Wechsel.
    expect(laeufe[0]).toMatchObject({ seit: beginnB, bis: beginnB + 100_000 });
    expect(laeufe[1]).toMatchObject({ seit: s.zeit, bis: null });
    expect(stellen(uebersprungen)).toEqual([3]);
  });

  it('„Neu starten“: der übersprungene Punkt hat danach weder ± noch „Warum“, der Zielpunkt zählt beide Läufe', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 200); // A: 200 s, B beginnt
    s.klick(3, 2); // Fehlklick auf C (2 s)
    s.klick(2, 2);
    s.neuStarten();
    s.klick(4, 120); // B: 2 + 2 + 120 s? nein – zwei Läufe: 2 s und 120 s
    const a = abweichungen(
      liste,
      laeufeAus(s.verlauf).laeufe,
      s.zeit + 1000,
      s.stand?.stelle ?? null,
    );
    expect(a.get(liste[2].id)).toBeUndefined();
    expect(warumPunkte(liste, a).map((x) => x.punkt.title)).not.toContain('C');
    expect(a.get(liste[1].id)?.sek).toBe(300 - 2 - 120);
  });

  it('nach einem Fehlklick zählt der nächste Wechsel wieder normal', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 100);
    s.klick(2, 10);
    s.klick(3, 60);
    expect(laeufeAus(s.verlauf).laeufe.map((l) => l.stelle)).toEqual([2, 3]);
  });

  it('zweimal hintereinander versehentlich – der Punkt bleibt der alte', () => {
    const s = sitzung();
    s.klick(2, 0);
    const beginnB = s.zeit;
    s.klick(3, 100);
    s.klick(2, 5);
    s.klick(3, 5);
    s.klick(2, 5);
    const { laeufe } = laeufeAus(s.verlauf);
    expect(laeufe).toHaveLength(1);
    expect(laeufe[0].seit).toBe(beginnB);
  });
});

describe('wechselBeiKlick – was ein Klick festhält', () => {
  it('der erste Klick hält nur den neuen Wechsel fest', () => {
    const k = wechselBeiKlick([], liste, null, 0, standVon(1, T0));
    expect(k.neue).toEqual([wechselAus(liste, 1, T0)]);
    expect(k.fortsetzung).toBeNull();
  });

  it('fehlt der verlassene Punkt im Verlauf, kommt er mit (das Gerät war nicht dabei)', () => {
    const vorher = standVon(2, T0 + 300_000);
    const k = wechselBeiKlick([], liste, vorher, 0, standVon(3, T0 + 500_000));
    expect(k.neue.map((w) => [w.stelle, w.zeit])).toEqual([
      [2, T0 + 300_000],
      [3, T0 + 500_000],
    ]);
    expect(k.neue[1].zusatzDavor).toBe(0);
  });

  it('kein Wechsel (gleiche Stelle und gleicher switchdate, z. B. ±1 Min) → nichts festhalten', () => {
    const vorher = standVon(2, T0);
    expect(
      wechselBeiKlick([wechselAus(liste, 2, T0)], liste, vorher, 0, standVon(2, T0, 60)),
    ).toEqual({
      neue: [],
      fortsetzung: null,
    });
  });

  it('ohne Zeitpunkt oder Stelle (nie gestartet) nichts', () => {
    expect(wechselBeiKlick([], liste, null, 0, standVon(null, null)).neue).toEqual([]);
  });

  it('Fehlklick: Ausgleich = alte Zusatzzeit − schon gelaufene Sekunden', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 120); // B lief 120 s
    // B hatte beim Verlassen 60 s Zusatzzeit (zusatzDavor am Wechsel auf C)
    const vorher = s.stand;
    const mitZusatz = zusammenfuehren(
      s.verlauf.filter((w) => w.stelle !== 3),
      [{ ...(s.verlauf.find((w) => w.stelle === 3) as Wechsel), zusatzDavor: 60 }],
    );
    const k = wechselBeiKlick(mitZusatz, liste, vorher, 0, standVon(2, s.zeit + 10_000));
    // Beginn von B war T0; der Klick zurück kommt bei T0 + 130 s → 130 s gelaufen, 60 s Zusatz → 60 − 130 = −70.
    expect(k.fortsetzung).toEqual({ seit: T0, zusatzSek: 60, ausgleich: -70 });
  });

  it('die Rückkehr zeigt auch ohne Ausgleich (Schreiben gescheitert) nur die Rechnung – kein Ausgleich im Wechsel', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 100);
    const k = wechselBeiKlick(s.verlauf, liste, s.stand, 0, standVon(2, s.zeit + 10_000));
    expect(k.fortsetzung).not.toBeNull();
    expect(k.neue[k.neue.length - 1].ausgleich).toBeUndefined();
  });
});

describe('wirksamerStand – was CT zeigt, bereinigt um Fehlklick und Ausgleich', () => {
  it('ohne Fortsetzung bleibt der Stand, wie er ist', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 100);
    const eff = wirksamerStand(s.stand, laeufeAus(s.verlauf).laeufe);
    expect(eff).toEqual(s.stand);
  });

  it('ohne Stand oder ohne Verlauf bleibt es beim Stand', () => {
    expect(wirksamerStand(null, [])).toBeNull();
    const st = standVon(2, T0 + 5);
    expect(wirksamerStand(st, [])).toBe(st);
    const nie = standVon(null, null);
    expect(wirksamerStand(nie, laeufeAus([wechselAus(liste, 1, T0)]).laeufe)).toBe(nie);
  });

  it('nach dem Fehlklick: früherer Beginn, Zusatzzeit von damals – der Ausgleich in CT ist herausgerechnet', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 120);
    s.klick(2, 10);
    const eff = wirksamerStand(s.stand, laeufeAus(s.verlauf).laeufe);
    expect(eff).toMatchObject({ stelle: 2, seit: T0, zusatzSek: 0 });
    // CT selbst steht auf dem neuen switchdate mit Ausgleich in addseconds.
    expect(s.stand?.seit).toBe(T0 + 130_000);
    expect(s.stand?.zusatzSek).toBe(-130);
  });

  it('„+1 Min“ nach der Rückkehr kommt dazu – genau eine Minute', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 120);
    s.klick(2, 10);
    const roh = s.stand as LiveStand;
    const plus = { ...roh, zusatzSek: roh.zusatzSek + 60 };
    expect(wirksamerStand(plus, laeufeAus(s.verlauf).laeufe)?.zusatzSek).toBe(60);
  });

  it('gescheiterter Ausgleich (CT steht auf 0, Wechsel ohne „ausgleich“): unsere Zeit stimmt trotzdem', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 120);
    // Rückkehr auf B, CT-Schreiben des Ausgleichs scheitert: im Verlauf steht kein „ausgleich“, CT hat addseconds 0.
    const neu = standVon(2, s.zeit + 10_000, 0);
    const k = wechselBeiKlick(s.verlauf, liste, s.stand, 0, neu);
    const verlauf = zusammenfuehren(s.verlauf, k.neue);
    expect(wirksamerStand(neu, laeufeAus(verlauf).laeufe)).toMatchObject({
      seit: T0,
      zusatzSek: 0,
    });
  });

  it('die Restzeit läuft weiter, als wäre man nie weg gewesen – und CT (mit Ausgleich) zeigt dieselbe', () => {
    const s = sitzung();
    s.klick(2, 0); // B beginnt bei T0, Dauer 300 s
    s.klick(3, 120);
    s.klick(2, 10); // zurück bei T0 + 130 s
    const { lage, eff } = s.lage(50); // T0 + 180 s: 120 s Rest
    expect(lage).toMatchObject({ art: 'laeuft', stelle: 2, restSek: 120, dauerSek: 300 });
    // Was die CT-Live-Agenda aus dem rohen Stand rechnet: Dauer + addseconds − (jetzt − switchdate).
    const roh = s.stand as LiveStand;
    const ct = 300 + roh.zusatzSek - (s.zeit + 50_000 - (roh.seit as number)) / 1000;
    expect(ct).toBe(120);
    expect(eff?.seit).toBe(T0);
  });

  it('das Zeitkonto ist dasselbe wie ohne Fehlklick', () => {
    const glatt = sitzung();
    glatt.klick(2, 0);
    const mit = sitzung();
    mit.klick(2, 0);
    mit.klick(3, 120);
    mit.klick(2, 10);
    const a = kontoSek(liste[1], glatt.stand?.seit as number, T0 + 200_000);
    const b = kontoSek(liste[1], mit.lage(70).eff?.seit as number, T0 + 200_000);
    expect(b).toBe(a);
  });

  it('gehört der Stand nicht zum letzten Lauf (Verlauf veraltet), bleibt er roh', () => {
    const s = sitzung();
    s.klick(2, 0);
    s.klick(3, 120);
    s.klick(2, 10);
    const anders = standVon(4, s.zeit + 60_000);
    expect(wirksamerStand(anders, laeufeAus(s.verlauf).laeufe)).toBe(anders);
  });
});

describe('abweichungen – ± je Punkt (A14)', () => {
  it('geplante minus gelaufene Dauer: früher = Plus, überzogen = Minus', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 260); // A: 40 s gespart
    s.klick(3, 340); // B: 40 s überzogen
    s.klick(4, 300); // C: genau im Plan
    const a = abweichungen(
      liste,
      laeufeAus(s.verlauf).laeufe,
      s.zeit + 10_000,
      s.stand?.stelle ?? null,
    );
    expect(a.get(liste[0].id)).toEqual({ sek: 40, laeuft: false });
    expect(a.get(liste[1].id)).toEqual({ sek: -40, laeuft: false });
    expect(a.get(liste[2].id)).toEqual({ sek: 0, laeuft: false });
    expect(Object.is(a.get(liste[2].id)?.sek, -0)).toBe(false);
  });

  it('der laufende Punkt fehlt, solange er in der Zeit ist, und kommt mit seinem Minus, sobald er überzieht', () => {
    const s = sitzung();
    s.klick(1, 0);
    expect(
      abweichungen(liste, laeufeAus(s.verlauf).laeufe, T0 + 100_000, s.stand?.stelle ?? null).size,
    ).toBe(0);
    expect(
      abweichungen(liste, laeufeAus(s.verlauf).laeufe, T0 + 300_000, s.stand?.stelle ?? null).size,
    ).toBe(0);
    expect(
      abweichungen(liste, laeufeAus(s.verlauf).laeufe, T0 + 345_000, s.stand?.stelle ?? null).get(
        liste[0].id,
      ),
    ).toEqual({
      sek: -45,
      laeuft: true,
    });
  });

  it('„−1 / +1 Min“ ändert das ± nicht (gerechnet gegen den ursprünglichen Plan)', () => {
    const s = sitzung();
    s.klick(1, 0);
    const k = wechselBeiKlick(s.verlauf, liste, s.stand, 120, standVon(2, T0 + 280_000));
    const a = abweichungen(
      liste,
      laeufeAus(zusammenfuehren(s.verlauf, k.neue)).laeufe,
      T0 + 290_000,
      2,
    );
    expect(a.get(liste[0].id)?.sek).toBe(20);
  });

  it('Fehlklick: die kurzen Stopps zählen nicht, der Punkt zählt von seinem ersten Beginn an', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 100); // A: 100 s
    s.klick(3, 200); // B: 200 s
    s.klick(2, 8); // Fehlklick auf C, zurück auf B
    s.klick(3, 90); // B insgesamt 200 + 8 + 90 = 298 s, dann C regulär
    const a = abweichungen(
      liste,
      laeufeAus(s.verlauf).laeufe,
      s.zeit + 5_000,
      s.stand?.stelle ?? null,
    );
    expect(a.get(liste[1].id)?.sek).toBe(2);
    // C lief nur die 8 s des Fehlklicks – und zählt dafür nicht: sein Lauf beginnt erst mit dem regulären Wechsel.
    expect(a.get(liste[2].id)).toBeUndefined();
  });

  it('ein Punkt, der zweimal dran war (normaler Wechsel), zählt beide Läufe zusammen', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 100);
    s.klick(1, 60); // B 60 s, zurück auf A (60 s ≥ 30 → normaler Wechsel)
    s.klick(2, 100); // A noch einmal 100 s
    const a = abweichungen(
      liste,
      laeufeAus(s.verlauf).laeufe,
      s.zeit + 5_000,
      s.stand?.stelle ?? null,
    );
    expect(a.get(liste[0].id)?.sek).toBe(300 - 200);
  });

  it('weggelassene Punkte und Lieder ohne Dauer haben kein ±', () => {
    const mit = liveListe(
      [
        ITEMS[0],
        { ...ITEMS[1], startTimes: { [String(EVENT)]: null } },
        {
          ...ITEMS[2],
          duration: 0,
          song: { title: 'Lied', songId: 1, arrangementId: 1 } as CtAgendaItem['song'],
        },
      ],
      EVENT,
    );
    const laeufe = laeufeAus([
      wechselAus(mit, 1, T0),
      wechselAus(mit, 2, T0 + 100_000),
      wechselAus(mit, 3, T0 + 200_000),
      wechselAus(mit, 4, T0 + 300_000),
    ]).laeufe;
    const a = abweichungen(mit, laeufe, T0 + 400_000, 4);
    expect([...a.keys()]).toEqual([mit[0].id]);
  });

  it('nur Punkte vor der aktuellen Stelle: ein Punkt, der noch kommt, hat kein ±, auch wenn er schon einmal kurz lief', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 100);
    s.klick(3, 40); // C läuft 40 s (kein Fehlklick) …
    s.klick(2, 100); // … dann ein echtes Zurück auf B (normaler Wechsel, B nicht fortgesetzt)
    const a = abweichungen(
      liste,
      laeufeAus(s.verlauf).laeufe,
      s.zeit + 1000,
      s.stand?.stelle ?? null,
    );
    expect(a.get(liste[2].id)).toBeUndefined();
    expect(warumPunkte(liste, a).map((x) => x.punkt.title)).toEqual(['A']);
  });

  it('ohne Stelle („nicht gestartet“) gibt es kein ±; bei „Ende“ haben alle erledigten eins', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(ENDE, 100);
    const l = laeufeAus(s.verlauf).laeufe;
    expect(abweichungen(liste, l, s.zeit + 1000, null).size).toBe(0);
    expect(abweichungen(liste, l, s.zeit + 1000, ENDE).get(liste[0].id)?.sek).toBe(200);
  });

  it('Läufe ohne Punkt („nicht gestartet“, „Ende“) werden nicht gezählt', () => {
    const s = sitzung();
    s.klick(0, 0);
    s.klick(1, 10);
    s.klick(ENDE, 500);
    const a = abweichungen(
      liste,
      laeufeAus(s.verlauf).laeufe,
      s.zeit + 1000,
      s.stand?.stelle ?? null,
    );
    expect([...a.keys()]).toEqual([liste[0].id]);
  });
});

describe('warumPunkte – die drei größten Abweichungen', () => {
  function abw(sekunden: number[]) {
    const s = sitzung();
    let t = 0;
    sekunden.forEach((dauerPlan, i) => {
      s.klick(i + 1, i === 0 ? 0 : t);
      t = dauerPlan;
    });
    s.klick(sekunden.length + 1, t);
    return abweichungen(liste, laeufeAus(s.verlauf).laeufe, s.zeit + 1000, s.stand?.stelle ?? null);
  }

  it('nach Betrag, egal ob Plus oder Minus; höchstens drei', () => {
    // Läufe: A 260 s (+40), B 380 s (−80), C 290 s (+10), D 400 s (−100) – E noch nicht dran
    const a = abw([260, 380, 290, 400]);
    const w = warumPunkte(liste, a);
    expect(w.map((x) => [x.punkt.title, x.sek])).toEqual([
      ['D', -100],
      ['B', -80],
      ['A', 40],
    ]);
  });

  it('nichts, wenn alles im Plan ist; bei Gleichstand der frühere Punkt', () => {
    expect(warumPunkte(liste, abw([300, 300]))).toEqual([]);
    const gleich = warumPunkte(liste, abw([250, 350]));
    expect(gleich.map((x) => x.punkt.title)).toEqual(['A', 'B']);
  });

  it('der überziehende laufende Punkt gehört dazu', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 290);
    const a = abweichungen(
      liste,
      laeufeAus(s.verlauf).laeufe,
      s.zeit + 400_000,
      s.stand?.stelle ?? null,
    );
    expect(warumPunkte(liste, a).map((x) => [x.punkt.title, x.sek])).toEqual([
      ['B', -100],
      ['A', 10],
    ]);
  });
});

describe('prognose – „Ende voraussichtlich“ (A14)', () => {
  it('Plan-Ende minus Zeitkonto, auf die Minute', () => {
    const planEnde = T0 + 25 * MIN;
    expect(prognose(liste, 0)).toEqual({ ende: planEnde, plan: planEnde, konto: 0 });
    expect(prognose(liste, 20)?.ende).toBe(planEnde); // 20 s gespart → 08:24:40 → Minute 25
    expect(prognose(liste, -380)).toMatchObject({ ende: planEnde + 6 * MIN, konto: -380 });
    expect(prognose(liste, 135)?.ende).toBe(planEnde - 2 * MIN);
  });

  it('ohne Konto oder ohne Plan-Zeit keine Prognose', () => {
    expect(prognose(liste, null)).toBeNull();
    expect(prognose([], 10)).toBeNull();
  });

  it('passt zur Lage: Konto der Anzeige in die Prognose', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 360); // A hat 60 s überzogen → Rückstand
    const { lage } = s.lage(0);
    if (lage.art !== 'laeuft' || lage.konto === null) throw new Error('keine Lage');
    expect(lage.konto).toBe(-60);
    expect(prognose(liste, lage.konto)?.ende).toBe(T0 + 26 * MIN);
  });
});

describe('nachzutragen – was ein offenes Gerät aus CT nachträgt', () => {
  it('ein Wechsel in CT, der im Verlauf fehlt, wird nachgetragen – mit Punkt und Zusatzzeit davor', () => {
    const st = standVon(3, T0 + 600_000);
    expect(nachzutragen([wechselAus(liste, 2, T0 + 300_000)], liste, st, 45)).toEqual({
      stelle: 3,
      punktId: liste[2].id,
      titel: 'C',
      zeit: T0 + 600_000,
      zusatzDavor: 45,
    });
  });

  it('gleicher switchdate und gleiche Stelle = kein Doppel', () => {
    const st = standVon(3, T0 + 600_000);
    expect(nachzutragen([wechselAus(liste, 3, T0 + 600_000)], liste, st)).toBeNull();
  });

  it('nichts ohne Stand, ohne Stelle oder ohne switchdate', () => {
    expect(nachzutragen([], liste, null)).toBeNull();
    expect(nachzutragen([], liste, standVon(null, null))).toBeNull();
  });
});

describe('Lied-Merkmal am Wechsel (L4-4, T5)', () => {
  const MIT_LIED = liveListe(
    [
      { id: 1, title: 'Begrüßung', type: 'text', duration: 300 },
      {
        id: 2,
        title: 'Halleluja',
        type: 'song',
        duration: 300,
        song: { title: 'Halleluja', songId: 7, arrangementId: 8 },
      },
    ] as CtAgendaItem[],
    EVENT,
  );

  it('der Wechsel auf ein Lied trägt `lied`, ein anderer Punkt nicht', () => {
    expect(wechselAus(MIT_LIED, 2, T0).lied).toBe(true);
    expect('lied' in wechselAus(MIT_LIED, 1, T0)).toBe(false);
    expect('lied' in wechselAus(MIT_LIED, 3, T0)).toBe(false);
  });

  it('zusammenführen behält das Merkmal, auch wenn nur eine Seite es kennt', () => {
    const alt = { ...wechselAus(MIT_LIED, 2, T0) };
    delete alt.lied;
    expect(zusammenfuehren([alt], [wechselAus(MIT_LIED, 2, T0)])[0].lied).toBe(true);
    expect(zusammenfuehren([wechselAus(MIT_LIED, 2, T0)], [alt])[0].lied).toBe(true);
  });

  it('ein Stand ohne das Merkmal „enthält“ den Wechsel mit Merkmal noch nicht (er wird ergänzt)', () => {
    const alt = { ...wechselAus(MIT_LIED, 2, T0) };
    delete alt.lied;
    expect(enthaelt([alt], [wechselAus(MIT_LIED, 2, T0)])).toBe(false);
    expect(enthaelt([wechselAus(MIT_LIED, 2, T0)], [alt])).toBe(true);
  });

  it('der Lauf weiß, dass er ein Lied ist – auch nach einer Fehlklick-Rückkehr', () => {
    const v = [
      wechselAus(MIT_LIED, 2, T0),
      wechselAus(MIT_LIED, 1, T0 + 300_000),
      wechselAus(MIT_LIED, 2, T0 + 310_000),
    ];
    const { laeufe } = laeufeAus(v);
    expect(laeufe).toHaveLength(1);
    expect(laeufe[0]).toMatchObject({ fortgesetzt: true, lied: true });
  });

  it('der Wechsel auf ein Lied trägt auch, welches Lied (ID und Name) – ein anderer Punkt nicht (21.12.2026)', () => {
    expect(wechselAus(MIT_LIED, 2, T0)).toMatchObject({ liedId: 7, liedName: 'Halleluja' });
    expect('liedId' in wechselAus(MIT_LIED, 1, T0)).toBe(false);
    expect('liedName' in wechselAus(MIT_LIED, 1, T0)).toBe(false);
  });

  it('zusammenführen behält Lied-ID und Name, auch wenn nur eine Seite sie kennt', () => {
    const alt: Wechsel = { ...wechselAus(MIT_LIED, 2, T0) };
    delete alt.liedId;
    delete alt.liedName;
    for (const z of [
      zusammenfuehren([alt], [wechselAus(MIT_LIED, 2, T0)]),
      zusammenfuehren([wechselAus(MIT_LIED, 2, T0)], [alt]),
    ]) {
      expect(z[0]).toMatchObject({ liedId: 7, liedName: 'Halleluja' });
    }
  });

  it('fehlende Lied-ID oder fehlender Name im Stand sind kein Grund zum Nachtragen – nur eine ANDERE ID', () => {
    // Ein älterer Schreiber (alte Brücke) oder die Überlänge lassen sie weg; sonst würde jede Minute neu geschrieben.
    const ohneId: Wechsel = { ...wechselAus(MIT_LIED, 2, T0) };
    delete ohneId.liedId;
    const ohneName: Wechsel = { ...wechselAus(MIT_LIED, 2, T0) };
    delete ohneName.liedName;
    expect(enthaelt([ohneId], [wechselAus(MIT_LIED, 2, T0)])).toBe(true);
    expect(enthaelt([ohneName], [wechselAus(MIT_LIED, 2, T0)])).toBe(true);
    expect(enthaelt([{ ...ohneName, liedId: 8 }], [wechselAus(MIT_LIED, 2, T0)])).toBe(false);
  });

  it('der Lauf weiß, welches Lied – auch wenn erst die Fehlklick-Rückkehr es mitbringt', () => {
    const erster: Wechsel = { ...wechselAus(MIT_LIED, 2, T0) };
    delete erster.liedId;
    delete erster.liedName;
    const { laeufe } = laeufeAus([
      erster,
      wechselAus(MIT_LIED, 1, T0 + 300_000),
      wechselAus(MIT_LIED, 2, T0 + 310_000),
    ]);
    expect(laeufe).toHaveLength(1);
    expect(laeufe[0]).toMatchObject({ fortgesetzt: true, liedId: 7, liedName: 'Halleluja' });
    expect(laeufeAus([wechselAus(MIT_LIED, 2, T0)]).laeufe[0]).toMatchObject({ liedId: 7 });
  });

  it('ein normaler Punkt ist kein Lied', () => {
    const { laeufe } = laeufeAus([
      wechselAus(MIT_LIED, 1, T0),
      wechselAus(MIT_LIED, 2, T0 + 60_000),
    ]);
    expect(laeufe.map((l) => l.lied)).toEqual([false, true]);
  });
});

describe('gelaufenJePunkt – die eine Rechnung hinter ±, Rückblick und Ø', () => {
  it('summiert die wirksamen Läufe je Punkt-ID, Fehlklick-Stopps zählen nicht', () => {
    const v = [
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + 295_000),
      wechselAus(liste, 1, T0 + 300_000), // Fehlklick: nach 5 s zurück
      wechselAus(liste, 2, T0 + 400_000),
    ];
    const g = gelaufenJePunkt(laeufeAus(v).laeufe, T0 + 500_000);
    expect(g.get(liste[0].id)).toEqual({ ms: 400_000, laeuft: false, gemessen: true });
    expect(g.get(liste[1].id)).toEqual({ ms: 100_000, laeuft: true, gemessen: true });
  });

  it('`abweichungen` rechnet mit denselben Zahlen', () => {
    const v = [wechselAus(liste, 1, T0), wechselAus(liste, 2, T0 + 400_000)];
    const laeufe = laeufeAus(v).laeufe;
    const g = gelaufenJePunkt(laeufe, T0 + 400_000);
    const a = abweichungen(liste, laeufe, T0 + 400_000, 2);
    expect(a.get(liste[0].id)?.sek).toBe(
      Math.round(liste[0].dauerSek - g.get(liste[0].id)!.ms / 1000),
    );
  });
});

describe('Ausnahmen – aus dem Schnitt nehmen (A9)', () => {
  it('nimmt einen Punkt oder den Termin heraus und wieder hinein', () => {
    const a = ausnahmeSetzen(ausnahmeSetzen([], 101, true, 1000), null, true, 1001);
    expect(ausgenommen(a)).toEqual({ termin: true, punkte: new Set([101]) });
    const b = ausnahmeSetzen(ausnahmeSetzen(a, 101, false, 2000), null, false, 2001);
    expect(ausgenommen(b)).toEqual({ termin: false, punkte: new Set() });
  });

  it('die Rücknahme gewinnt auch bei nachgehender Uhr (sie ist sicher neuer)', () => {
    const aus = ausnahmeSetzen([], 101, true, 5000);
    const zurueck = ausnahmeSetzen(aus, 101, false, 1000);
    expect(zurueck.find((x) => x.punkt === 101)?.zeit).toBeGreaterThan(5000);
    expect(ausgenommen(ausnahmenZusammenfuehren(aus, zurueck)).punkte.size).toBe(0);
    expect(ausgenommen(ausnahmenZusammenfuehren(zurueck, aus)).punkte.size).toBe(0);
  });

  it('zusammenführen: zwei Geräte verlieren sich nichts – verschiedene Punkte bleiben beide', () => {
    const a = ausnahmeSetzen([], 101, true, 1000);
    const b = ausnahmeSetzen([], 102, true, 1000);
    expect(ausgenommen(ausnahmenZusammenfuehren(a, b)).punkte).toEqual(new Set([101, 102]));
  });

  it('dieselbe Markierung zweimal ist keine Doppelung', () => {
    const a = ausnahmeSetzen([], 101, true, 1000);
    expect(ausnahmenZusammenfuehren(a, a)).toHaveLength(1);
  });

  it('bei gleichem Zeitpunkt gewinnt „heraus“', () => {
    const aus = [{ punkt: 101, zeit: 1000, aus: true }];
    const rein = [{ punkt: 101, zeit: 1000, aus: false }];
    expect(ausgenommen(ausnahmenZusammenfuehren(rein, aus)).punkte.has(101)).toBe(true);
    expect(ausgenommen(ausnahmenZusammenfuehren(aus, rein)).punkte.has(101)).toBe(true);
  });

  it('enthalten: eine neuere Markierung desselben Punkts genügt, eine ältere nicht', () => {
    const neu = { punkt: 101, zeit: 2000, aus: false };
    expect(ausnahmenEnthalten([{ punkt: 101, zeit: 3000, aus: true }], [neu])).toBe(true);
    expect(ausnahmenEnthalten([{ punkt: 101, zeit: 1000, aus: true }], [neu])).toBe(false);
    expect(ausnahmenEnthalten([], [neu])).toBe(false);
    expect(ausnahmenEnthalten([neu], [neu])).toBe(true);
    expect(ausnahmenEnthalten([], [])).toBe(true);
  });
});

// ── Start nur am Termintag, Zurücksetzen, nicht gemessene Läufe (Alwin 03.12.2026) ─────────────────────────────────────

describe('termintagBeginn – 0:00 Uhr Ortszeit der Gemeinde', () => {
  it('rechnet in der Zeitzone der Gemeinde, nicht in der des Geräts – auch mit Sommer- und Winterzeit', () => {
    expect(new Date(termintagBeginn('2026-11-29', 'Europe/Berlin')).toISOString()).toBe(
      '2026-11-28T23:00:00.000Z',
    );
    expect(new Date(termintagBeginn('2026-07-12', 'Europe/Berlin')).toISOString()).toBe(
      '2026-07-11T22:00:00.000Z',
    );
    expect(new Date(termintagBeginn('2026-11-29', 'UTC')).toISOString()).toBe(
      '2026-11-29T00:00:00.000Z',
    );
  });
});

describe('laeufeAus – Zurücksetzen (reset)', () => {
  it('ein Wechsel mit reset verwirft alle Läufe und die übersprungenen davor', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 100);
    s.klick(3, 5); // Fehlklick-Kandidat: B nur 5 s
    s.klick(2, 5); // zurück auf B → C steht unter „übersprungen“
    expect(laeufeAus(s.verlauf).uebersprungen.length).toBeGreaterThan(0);
    const reset = resetWechsel(s.verlauf, s.stand, standVon(0, s.zeit + 1000), s.zeit + 1000);
    const { laeufe, uebersprungen } = laeufeAus(zusammenfuehren(s.verlauf, [reset]));
    expect(uebersprungen).toEqual([]);
    expect(laeufe.map((l) => l.stelle)).toEqual([0]);
    expect(laeufe[0].bis).toBeNull();
  });

  it('danach zählt nur, was nach dem Reset kam – ± ohne die Wechsel davor', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 100); // A: 100 s
    const reset = resetWechsel(s.verlauf, s.stand, standVon(0, s.zeit + 1000), s.zeit + 1000);
    const nachher = [
      wechselAus(liste, 1, reset.zeit + 60_000),
      wechselAus(liste, 2, reset.zeit + 360_000),
    ];
    const laeufe = laeufeAus(zusammenfuehren(zusammenfuehren(s.verlauf, [reset]), nachher)).laeufe;
    const a = abweichungen(liste, laeufe, reset.zeit + 400_000, 2);
    expect(a.get(liste[0].id)?.sek).toBe(0); // A: 300 s geplant, 300 s gelaufen – die 100 s von vorher zählen nicht
  });

  it('der Reset steht vor Wechseln mit gleichem Zeitpunkt nicht – resetWechsel liegt immer NACH allem Bekannten', () => {
    const v = [wechselAus(liste, 1, T0), wechselAus(liste, 2, T0 + 5000)];
    // CT nennt denselben switchdate wie der letzte Wechsel (oder keinen): der Reset kommt trotzdem danach.
    expect(resetWechsel(v, standVon(2, T0 + 5000), standVon(0, T0 + 5000), 0).zeit).toBe(T0 + 5001);
    expect(resetWechsel(v, standVon(2, T0 + 5000), standVon(0, null), 0).zeit).toBe(T0 + 5001);
    expect(resetWechsel(v, null, standVon(0, T0 + 90_000), 0).zeit).toBe(T0 + 90_000);
    const r = resetWechsel(v, null, standVon(0, T0 + 5000), 0);
    expect(laeufeAus(zusammenfuehren(v, [r])).laeufe.map((l) => l.stelle)).toEqual([0]);
  });

  it('„reset“ geht beim Zusammenführen nie verloren und gehört zu „enthält“', () => {
    const r = resetWechsel([], null, standVon(0, T0), T0);
    const ohneVermerk: Wechsel = { ...r };
    delete ohneVermerk.reset;
    expect(zusammenfuehren([r], [ohneVermerk])[0].reset).toBe(true);
    expect(zusammenfuehren([ohneVermerk], [r])[0].reset).toBe(true);
    expect(enthaelt([ohneVermerk], [r])).toBe(false);
    expect(enthaelt([r], [ohneVermerk])).toBe(true);
    expect(enthaelt(zusammenfuehren([ohneVermerk], [r]), [r])).toBe(true);
  });
});

describe('laeufeAus – nicht gemessen', () => {
  const TAG_BEGINN = Date.parse('2027-03-07T00:00:00Z');
  const STUNDE = 60 * MIN;

  it('vorTermin: ein Lauf, der vor 0:00 des Termintags begann, zählt nicht – ohne `ab` wird nichts gefiltert', () => {
    const v = [
      wechselAus(liste, 1, TAG_BEGINN - 2 * STUNDE), // 22:00 am Vortag, 2 h dran (also weder überlang noch durchgeklickt)
      wechselAus(liste, 2, TAG_BEGINN),
      wechselAus(liste, 3, TAG_BEGINN + 5 * MIN),
    ];
    const mit = laeufeAus(v, { ab: TAG_BEGINN }).laeufe;
    expect(mit.map((l) => l.nichtGemessen)).toEqual(['vorTermin', undefined, undefined]);
    expect(laeufeAus(v).laeufe.map((l) => l.nichtGemessen)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    // Genau um 0:00 begonnen zählt (nicht davor).
    expect(mit[1].seit).toBe(TAG_BEGINN);
  });

  it('vorTermin: der Lauf, der vor `ab` begann und danach noch lief, zählt auch ab `ab` nicht als gemessen', () => {
    const v = [
      wechselAus(liste, 1, TAG_BEGINN - 10 * MIN),
      wechselAus(liste, 2, TAG_BEGINN + 20 * MIN),
    ];
    const laeufe = laeufeAus(v, { ab: TAG_BEGINN }).laeufe;
    expect(laeufe[0].nichtGemessen).toBe('vorTermin');
    const a = abweichungen(liste, laeufe, TAG_BEGINN + 25 * MIN, 2);
    expect(a.has(liste[0].id)).toBe(false);
  });

  it('vorTermin gilt auch für den laufenden Lauf', () => {
    const v = [wechselAus(liste, 1, TAG_BEGINN - STUNDE)];
    expect(laeufeAus(v, { ab: TAG_BEGINN }).laeufe[0]).toMatchObject({
      bis: null,
      nichtGemessen: 'vorTermin',
    });
  });

  it('ueberlang: länger als 3 h UND länger als das 4-Fache der Plan-Dauer – ohne Plan-Dauer nur die 3 h', () => {
    const v = [
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + UEBERLANG_MS + MIN), // A: 3 h 1 min bei 5 min Plan
      wechselAus(liste, 3, T0 + UEBERLANG_MS + 10 * MIN),
    ];
    expect(laeufeAus(v, { liste }).laeufe.map((l) => l.nichtGemessen)).toEqual([
      'ueberlang',
      undefined,
      undefined,
    ]);
    expect(laeufeAus(v).laeufe[0].nichtGemessen).toBe('ueberlang');
    // Genau 3 h sind noch nicht überlang.
    const genau = [wechselAus(liste, 1, T0), wechselAus(liste, 2, T0 + UEBERLANG_MS)];
    expect(laeufeAus(genau, { liste }).laeufe[0].nichtGemessen).toBeUndefined();
  });

  it('ueberlang: ein langer Punkt mit langer Plan-Dauer ist unter dem 4-Fachen noch gemessen', () => {
    const lang: LivePunkt[] = liste.map((p, i) => (i === 0 ? { ...p, dauerSek: 3600 } : p)); // 1 h Plan → 4 h Grenze
    const v = [wechselAus(lang, 1, T0), wechselAus(lang, 2, T0 + 3.5 * STUNDE)];
    expect(laeufeAus(v, { liste: lang }).laeufe[0].nichtGemessen).toBeUndefined();
    expect(laeufeAus(v).laeufe[0].nichtGemessen).toBe('ueberlang'); // ohne Plan-Dauer: nur die 3 h
    const zuLang = [wechselAus(lang, 1, T0), wechselAus(lang, 2, T0 + 4 * STUNDE + MIN)];
    expect(laeufeAus(zuLang, { liste: lang }).laeufe[0].nichtGemessen).toBe('ueberlang');
  });

  it('ueberlang: ein weggelassener Punkt oder ein Lied ohne Dauer hat keine Plan-Dauer – dann gelten die 3 h', () => {
    const ohnePlan: LivePunkt[] = liste.map((p, i) =>
      i === 0 ? { ...p, liedOhneDauer: true } : p,
    );
    const v = [wechselAus(ohnePlan, 1, T0), wechselAus(ohnePlan, 2, T0 + 4 * STUNDE)];
    expect(laeufeAus(v, { liste: ohnePlan }).laeufe[0].nichtGemessen).toBe('ueberlang');
  });

  it('durchgeklickt: abgeschlossen, unter 30 s, nicht per Fehlklick fortgesetzt', () => {
    const v = [
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + 10 * MIN),
      wechselAus(liste, 3, T0 + 10 * MIN + 29_000), // B: 29 s
      wechselAus(liste, 4, T0 + 10 * MIN + 29_000 + FEHLKLICK_MS), // C: genau 30 s → gemessen
    ];
    expect(laeufeAus(v).laeufe.map((l) => l.nichtGemessen)).toEqual([
      undefined,
      'durchgeklickt',
      undefined,
      undefined,
    ]);
  });

  it('durchgeklickt: der laufende Lauf nie, auch nicht gleich nach dem Wechsel', () => {
    const v = [wechselAus(liste, 1, T0), wechselAus(liste, 2, T0 + 10 * MIN)];
    expect(laeufeAus(v).laeufe[1]).toMatchObject({ bis: null });
    expect(laeufeAus(v).laeufe[1].nichtGemessen).toBeUndefined();
  });

  it('durchgeklickt: ein per Fehlklick-Regel fortgesetzter Lauf zählt (auch ohne Lauf über 30 s dazwischen)', () => {
    const s = sitzung();
    s.klick(1, 0);
    s.klick(2, 10); // A: 10 s
    s.klick(1, 5); // zurück auf A nach 5 s → A läuft weiter (Fortsetzung)
    s.klick(2, 5); // A insgesamt 20 s – kürzer als 30 s, aber fortgesetzt, also kein Durchklicken
    const { laeufe } = laeufeAus(s.verlauf);
    expect(laeufe[0].fortgesetzt).toBe(true);
    expect(laeufe[0].bis! - laeufe[0].seit).toBeLessThan(FEHLKLICK_MS);
    expect(laeufe[0].nichtGemessen).toBeUndefined();
  });

  it('der Rest der Rechnung sieht den Lauf wie bisher: wirksamerStand und Fehlklick-Regel kennen auch nicht gemessene Läufe', () => {
    const v = [wechselAus(liste, 1, T0 - 3 * STUNDE * 24), wechselAus(liste, 2, T0)];
    const { laeufe } = laeufeAus(v, { ab: T0 - STUNDE, liste });
    expect(laeufe).toHaveLength(2);
    expect(laeufe[0]).toMatchObject({ nichtGemessen: 'vorTermin', bis: T0 });
  });
});

describe('gelaufenJePunkt / abweichungen – nicht gemessene Punkte', () => {
  it('ein Punkt ohne gemessenen Lauf hat kein ± und `gemessen: false`; „Gelaufen“ bleibt stehen', () => {
    const v = [
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + 10_000), // A: 10 s, durchgeklickt
      wechselAus(liste, 3, T0 + 400_000), // B: 390 s, gemessen
    ];
    const laeufe = laeufeAus(v).laeufe;
    const g = gelaufenJePunkt(laeufe, T0 + 500_000);
    expect(g.get(liste[0].id)).toEqual({ ms: 10_000, laeuft: false, gemessen: false });
    expect(g.get(liste[1].id)).toMatchObject({ ms: 390_000, gemessen: true });
    const a = abweichungen(liste, laeufe, T0 + 500_000, 3);
    expect(a.has(liste[0].id)).toBe(false);
    expect(a.get(liste[1].id)?.sek).toBe(300 - 390);
    expect(warumPunkte(liste, a).map((x) => x.punkt.id)).toEqual([liste[1].id]);
  });

  it('hat ein Punkt einen gemessenen und einen nicht gemessenen Lauf, zählt der „vor dem Termintag“ nicht mit (ein „durchgeklickter“ schon, siehe „Neu starten“)', () => {
    const TAG = T0 - 12 * 60 * MIN;
    // A: erst vor dem Termintag (vorTermin, 2 h), später noch einmal 100 s.
    const v = [
      wechselAus(liste, 1, TAG - 2 * 60 * MIN),
      wechselAus(liste, 2, TAG),
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + 100_000),
    ];
    const laeufe = laeufeAus(v, { ab: TAG }).laeufe;
    const g = gelaufenJePunkt(laeufe, T0 + 200_000);
    expect(g.get(liste[0].id)).toMatchObject({ ms: 100_000, gemessen: true });
  });
});

describe('dauerJePunkt – Dauer je Punkt in der Live-Liste (Alwin 07.12.2026)', () => {
  const stand = (stelle: number | null, seit: number | null) => standVon(stelle, seit);

  it('nicht gestartet: jeder Punkt zeigt seine geplante Dauer', () => {
    const d = dauerJePunkt(liste, [], T0, null);
    expect([...d.values()]).toEqual(liste.map(() => ({ art: 'plan', planSek: 300 })));
  });

  it('läuft: erledigt mit gelaufener Zeit und ±, der laufende mit gelaufener Zeit, der Rest nach Plan', () => {
    const v = [wechselAus(liste, 1, T0), wechselAus(liste, 2, T0 + 360_000)];
    const laeufe = laeufeAus(v).laeufe;
    const d = dauerJePunkt(liste, laeufe, T0 + 480_000, stand(2, T0 + 360_000));
    expect(d.get(liste[0].id)).toEqual({
      art: 'gelaufen',
      planSek: 300,
      gelaufenSek: 360,
      pm: -60,
      gemessen: true,
      nachgetragen: false,
    });
    expect(d.get(liste[1].id)).toEqual({ art: 'laeuft', planSek: 300, gelaufenSek: 120 });
    expect(d.get(liste[2].id)).toEqual({ art: 'plan', planSek: 300 });
  });

  it('der laufende Punkt hat auch beim Überziehen kein ± (A14) – nur die gelaufene Zeit', () => {
    const v = [wechselAus(liste, 1, T0)];
    const d = dauerJePunkt(liste, laeufeAus(v).laeufe, T0 + 400_000, stand(1, T0));
    expect(d.get(liste[0].id)).toEqual({ art: 'laeuft', planSek: 300, gelaufenSek: 400 });
  });

  it('ohne Lauf im Verlauf zählt der laufende Punkt ab dem Stand von ChurchTools', () => {
    const d = dauerJePunkt(liste, [], T0 + 90_000, stand(1, T0));
    expect(d.get(liste[0].id)).toEqual({ art: 'laeuft', planSek: 300, gelaufenSek: 90 });
  });

  it('nicht gemessen (durchgeklickt): gelaufene Zeit ohne ±', () => {
    const v = [wechselAus(liste, 1, T0), wechselAus(liste, 2, T0 + 10_000)];
    const d = dauerJePunkt(liste, laeufeAus(v).laeufe, T0 + 20_000, stand(2, T0 + 10_000));
    expect(d.get(liste[0].id)).toEqual({
      art: 'gelaufen',
      planSek: 300,
      gelaufenSek: 10,
      pm: null,
      gemessen: false,
      nachgetragen: false,
    });
  });

  it('Ende: alle erledigt; weggelassene Punkte und Lieder ohne Dauer haben keinen Eintrag', () => {
    const items: CtAgendaItem[] = [
      ...ITEMS.slice(0, 2),
      {
        id: 200,
        title: 'Lied',
        type: 'song',
        duration: 0,
        song: { songId: 1, arrangementId: 5, title: 'Treu' },
        startTimes: { [String(EVENT)]: new Date(T0 + 10 * MIN).toISOString() },
      } as CtAgendaItem,
      { ...ITEMS[2], startTimes: { [String(EVENT)]: null } },
    ];
    const l = liveListe(items, EVENT);
    expect(l.map((p) => [p.liedOhneDauer, p.weggelassen])).toEqual([
      [false, false],
      [false, false],
      [true, false],
      [false, true],
    ]);
    const v = [
      wechselAus(l, 1, T0),
      wechselAus(l, 2, T0 + 300_000),
      wechselAus(l, 5, T0 + 500_000),
    ];
    const d = dauerJePunkt(l, laeufeAus(v).laeufe, T0 + 600_000, stand(5, T0 + 500_000));
    expect([...d.keys()]).toEqual([l[0].id, l[1].id]);
    expect(d.get(l[1].id)).toMatchObject({ art: 'gelaufen', gelaufenSek: 200, pm: 100 });
  });
});

// ── Dauer nachtragen (Alwin 21.12.2026: „die Punkte davor rücken“) ─────────────────────────────────────────────────────

describe('Korrekturen – zusammenführen, zurücknehmen, enthalten', () => {
  const B = liste[1].id;
  const C = liste[2].id;

  it('je Punkt gilt die neueste; die Rücknahme (`null`) nimmt sie heraus', () => {
    const a = korrekturSetzen([], B, 240, 1000);
    const b = korrekturSetzen([a], B, 180, 2000);
    expect(nachgetragen(korrekturenZusammenfuehren([a], [b]))).toEqual(new Map([[B, 180]]));
    const z = korrekturSetzen([a, b], B, null, 3000);
    expect(nachgetragen(korrekturenZusammenfuehren([a, b], [z])).size).toBe(0);
  });

  it('die neue Korrektur ist sicher neuer – auch wenn die Uhr dieses Geräts nachgeht', () => {
    const alt = korrekturSetzen([], B, 240, 5000);
    const neu = korrekturSetzen([alt], B, 60, 1000);
    expect(neu.zeit).toBe(5001);
    expect(nachgetragen(korrekturenZusammenfuehren([neu], [alt]))).toEqual(new Map([[B, 60]]));
    expect(nachgetragen(korrekturenZusammenfuehren([alt], [neu]))).toEqual(new Map([[B, 60]]));
  });

  it('zwei Geräte: verschiedene Punkte bleiben beide; gleicher Zeitpunkt: auf jedem Gerät dasselbe Ergebnis', () => {
    const b = korrekturSetzen([], B, 240, 1000);
    const c = korrekturSetzen([], C, 90, 1000);
    expect(nachgetragen(korrekturenZusammenfuehren([b], [c]))).toEqual(
      new Map([
        [B, 240],
        [C, 90],
      ]),
    );
    const kurz = { punkt: B, zeit: 1000, sek: 60 };
    const lang = { punkt: B, zeit: 1000, sek: 240 };
    const weg = { punkt: B, zeit: 1000, sek: null };
    expect(korrekturenZusammenfuehren([kurz], [lang, weg])).toEqual([lang]);
    expect(korrekturenZusammenfuehren([weg, lang], [kurz])).toEqual([lang]);
    expect(korrekturenZusammenfuehren([b], [b])).toHaveLength(1);
  });

  it('Sekunden werden ganzzahlig festgehalten', () => {
    expect(korrekturSetzen([], B, 239.6, 1000).sek).toBe(240);
  });

  it('enthalten: eine neuere Korrektur desselben Punkts genügt, eine ältere nicht', () => {
    const neu = { punkt: B, zeit: 2000, sek: 120 };
    expect(korrekturenEnthalten([{ punkt: B, zeit: 3000, sek: null }], [neu])).toBe(true);
    expect(korrekturenEnthalten([{ punkt: B, zeit: 1000, sek: 120 }], [neu])).toBe(false);
    expect(korrekturenEnthalten([{ punkt: B, zeit: 2000, sek: 60 }], [neu])).toBe(false);
    expect(korrekturenEnthalten([neu], [neu])).toBe(true);
    expect(korrekturenEnthalten([], [neu])).toBe(false);
    expect(korrekturenEnthalten([], [])).toBe(true);
  });
});

describe('laeufeAus – nachgetragene Dauer: die Punkte davor rücken', () => {
  const [A, B, C, D] = liste.map((p) => p.id);
  /** Der Fall vom 20.12.2026: B wurde nicht weitergeklickt, im Verlauf steht er mit 0:01. */
  const v = [
    wechselAus(liste, 1, T0),
    wechselAus(liste, 2, T0 + 600_000), // A lief 10 Min (eigentlich 5 A + 5 B)
    wechselAus(liste, 3, T0 + 601_000), // B: 1 s – durchgeklickt
    wechselAus(liste, 4, T0 + 901_000), // C: 5 Min, D läuft
  ];
  const kor = (punkt: number, sek: number | null) => [korrekturSetzen([], punkt, sek, T0)];
  const lauf = (ls: ReturnType<typeof laeufeAus>['laeufe'], id: number) =>
    ls.find((l) => l.punktId === id) as (typeof ls)[number];

  it('ohne Korrektur: wie geklickt (B durchgeklickt, nicht gemessen)', () => {
    const ls = laeufeAus(v).laeufe;
    expect(lauf(ls, B).nichtGemessen).toBe('durchgeklickt');
    expect(lauf(ls, B).nachgetragen).toBeUndefined();
  });

  it('B = 5 Min: B behält sein Ende, beginnt früher; A rückt mit (Dauer bleibt), C und D bleiben, wie geklickt', () => {
    const ls = laeufeAus(v, { korrekturen: kor(B, 300) }).laeufe;
    expect(lauf(ls, B)).toMatchObject({
      seit: T0 + 301_000,
      bis: T0 + 601_000,
      nachgetragen: true,
    });
    expect(lauf(ls, B).nichtGemessen).toBeUndefined();
    expect(lauf(ls, A)).toMatchObject({ seit: T0 - 299_000, bis: T0 + 301_000 });
    expect(lauf(ls, A).nachgetragen).toBeUndefined();
    expect(lauf(ls, C)).toMatchObject({ seit: T0 + 601_000, bis: T0 + 901_000 });
    expect(lauf(ls, D)).toMatchObject({ seit: T0 + 901_000, bis: null });
  });

  it('wirkt auf ±, Dauer je Punkt und gelaufene Zeit – das Zeitkonto des laufenden Punkts bleibt', () => {
    const jetzt = T0 + 960_000;
    const stand = standVon(4, T0 + 901_000);
    const ohne = laeufeAus(v).laeufe;
    const mit = laeufeAus(v, { korrekturen: kor(B, 300) }).laeufe;
    expect(abweichungen(liste, ohne, jetzt, 4).has(B)).toBe(false);
    expect(abweichungen(liste, mit, jetzt, 4).get(B)).toEqual({ sek: 0, laeuft: false });
    expect(abweichungen(liste, mit, jetzt, 4).get(A)).toEqual({ sek: -300, laeuft: false });
    expect(dauerJePunkt(liste, mit, jetzt, stand).get(B)).toEqual({
      art: 'gelaufen',
      planSek: 300,
      gelaufenSek: 300,
      pm: 0,
      gemessen: true,
      nachgetragen: true,
    });
    expect(dauerJePunkt(liste, mit, jetzt, stand).get(A)).toMatchObject({ nachgetragen: false });
    // Der laufende Punkt rechnet mit dem Stand von ChurchTools – die Korrektur davor ändert ihn nicht.
    expect(liveLage(liste, wirksamerStand(stand, mit), jetzt, 'klicken')).toEqual(
      liveLage(liste, wirksamerStand(stand, ohne), jetzt, 'klicken'),
    );
  });

  it('kürzen geht auch: A = 5 Min → A beginnt später, nichts davor', () => {
    const ls = laeufeAus(v, { korrekturen: kor(A, 300) }).laeufe;
    expect(lauf(ls, A)).toMatchObject({
      seit: T0 + 300_000,
      bis: T0 + 600_000,
      nachgetragen: true,
    });
    expect(lauf(ls, B)).toMatchObject({ seit: T0 + 600_000, bis: T0 + 601_000 });
  });

  it('zwei Korrekturen: die Verschiebungen addieren sich nach vorn', () => {
    const korrekturen = korrekturenZusammenfuehren(kor(B, 300), kor(C, 360));
    const ls = laeufeAus(v, { korrekturen }).laeufe;
    expect(lauf(ls, C)).toMatchObject({ seit: T0 + 541_000, bis: T0 + 901_000 }); // +60 s länger
    expect(lauf(ls, B)).toMatchObject({ seit: T0 + 241_000, bis: T0 + 541_000 });
    expect(lauf(ls, A)).toMatchObject({ seit: T0 - 359_000, bis: T0 + 241_000 });
  });

  it('der laufende Punkt: keine Wirkung (die Restzeit bleibt, wie geklickt)', () => {
    expect(laeufeAus(v, { korrekturen: kor(D, 60) }).laeufe).toEqual(laeufeAus(v).laeufe);
  });

  it('läuft der Punkt gerade wieder (er war schon einmal dran), wirkt seine Korrektur nicht', () => {
    const v2 = [
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + 120_000),
      wechselAus(liste, 1, T0 + 420_000), // zurück zu A, A läuft
    ];
    expect(laeufeAus(v2, { korrekturen: kor(A, 300) }).laeufe).toEqual(laeufeAus(v2).laeufe);
  });

  it('eine bewusst kurze Dauer zählt als gemessen (nicht „durchgeklickt“)', () => {
    const ls = laeufeAus(v, { korrekturen: kor(B, 3) }).laeufe;
    expect(lauf(ls, B)).toMatchObject({ seit: T0 + 598_000, nachgetragen: true });
    expect(lauf(ls, B).nichtGemessen).toBeUndefined();
    expect(gelaufenJePunkt(ls, T0 + 960_000).get(B)).toMatchObject({ ms: 3000, gemessen: true });
  });

  it('zurückgenommen: wieder wie geklickt', () => {
    const k = kor(B, 300);
    const zurueck = korrekturenZusammenfuehren(k, [korrekturSetzen(k, B, null, T0 + 1)]);
    expect(laeufeAus(v, { korrekturen: zurueck }).laeufe).toEqual(laeufeAus(v).laeufe);
  });

  it('ein Punkt mit zwei Läufen: die Summe ist die eingetragene Dauer, der letzte Lauf gleicht aus', () => {
    const v2 = [
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + 120_000), // A 2 Min
      wechselAus(liste, 1, T0 + 420_000), // B 5 Min, zurück zu A (kein Fehlklick)
      wechselAus(liste, 3, T0 + 480_000), // A noch 1 Min
    ];
    const ls = laeufeAus(v2, { korrekturen: kor(A, 300) }).laeufe;
    const a = ls.filter((l) => l.punktId === A);
    expect(a).toHaveLength(2);
    expect(a[1]).toMatchObject({ seit: T0 + 300_000, bis: T0 + 480_000 }); // 3 Min, Ende bleibt
    expect(a[0]).toMatchObject({ seit: T0 - 120_000, bis: T0 }); // davor um 2 Min gerückt
    expect(gelaufenJePunkt(ls, T0 + 480_000).get(A)).toMatchObject({ ms: 300_000, gemessen: true });
    expect(lauf(ls, B)).toMatchObject({ seit: T0, bis: T0 + 300_000 });
  });

  it('nach „Neu starten“ (Zurücksetzen) zählt nur, was seitdem lief', () => {
    const v3 = [
      wechselAus(liste, 1, T0),
      wechselAus(liste, 2, T0 + 300_000),
      { ...wechselAus(liste, 1, T0 + 400_000), reset: true as const },
      wechselAus(liste, 2, T0 + 700_000),
      wechselAus(liste, 3, T0 + 701_000),
    ];
    const ls = laeufeAus(v3, { korrekturen: kor(B, 300) }).laeufe;
    expect(ls.map((l) => l.punktId)).toEqual([A, B, C]);
    expect(lauf(ls, B)).toMatchObject({ seit: T0 + 401_000, bis: T0 + 701_000 });
    expect(lauf(ls, A)).toMatchObject({ seit: T0 + 101_000, bis: T0 + 401_000 });
  });

  it('nachtragenVorschau: Ende bleibt, Beginn des Punkts und von Live rücken – dieselbe Rechnung wie die Anzeige', () => {
    expect(nachtragenVorschau(v, {}, B, 300)).toEqual({
      ende: T0 + 601_000,
      seitVorher: T0 + 600_000,
      seitNachher: T0 + 301_000,
      liveVorher: T0,
      liveNachher: T0 - 299_000,
    });
    // Mit einer schon vorhandenen Korrektur desselben Punkts: „vorher“ ist der Stand mit ihr.
    const v1 = nachtragenVorschau(v, { korrekturen: kor(B, 300) }, B, 120);
    expect(v1).toMatchObject({ seitVorher: T0 + 301_000, seitNachher: T0 + 481_000 });
    // Der laufende oder ein nie gelaufener Punkt: keine Vorschau.
    expect(nachtragenVorschau(v, {}, D, 60)).toBeNull();
    expect(nachtragenVorschau(v, {}, liste[4].id, 60)).toBeNull();
  });
});

describe('beginnJePunkt – welcher Lauf der Beginn war (Gottesdienst 27.12.2026)', () => {
  const [A, B, C, D, E] = liste.map((p) => p.id);
  const TAG = T0 - 9 * 60 * MIN;
  /** Klicks `[Stelle, Sekunden nach T0]`; heraus kommt der tatsächliche Beginn je Punkt, wieder in Sekunden nach T0. */
  const beginne = (
    klicks: readonly (readonly [stelle: number, sek: number])[],
    e: {
      liste?: readonly LivePunkt[];
      korrekturen?: { punkt: number; zeit: number; sek: number }[];
      vermerk?: Record<number, Partial<Wechsel>>;
    } = {},
  ) => {
    const verlauf = klicks.map(([stelle, sek], i) => ({
      ...wechselAus(liste, stelle, T0 + sek * 1000),
      ...e.vermerk?.[i],
    }));
    const heute = e.liste ?? liste;
    const { laeufe } = laeufeAus(verlauf, {
      ab: TAG,
      liste: heute,
      korrekturen: e.korrekturen,
    });
    const letzter = laeufe[laeufe.length - 1];
    const platz = heute.findIndex((p) => p.id === letzter.punktId);
    const m = beginnJePunkt({
      liste: heute,
      laeufe,
      stand: wirksamerStand(standVon(letzter.stelle, letzter.oeffnung), laeufe),
      stelle: platz >= 0 ? platz + 1 : heute.length + 1,
      konto: 0,
      termintag: TAG,
    });
    return new Map(
      [...m].flatMap(([id, b]) =>
        b.art === 'tatsaechlich' ? [[id, (b.ms - T0) / 1000] as const] : [],
      ),
    );
  };

  it('der Fall vom 27.12.: 40 s zu früh auf „Abschluss“, zurück, 43 Minuten Predigt, dann erst Abschluss', () => {
    const um = (h: number, m: number, s: number) => T0 + ((h - 10) * 3600 + m * 60 + s) * 1000;
    const punkte = liveListe(
      (
        [
          ['Wohin sonst', um(10, 41, 0), 240],
          ['Predigt', um(10, 45, 0), 1800],
          ['Abschluss', um(11, 15, 0), 300],
        ] as const
      ).map(([title, ms, duration], i) => ({
        id: 200 + i,
        title,
        type: 'text',
        duration,
        startTimes: { [String(EVENT)]: new Date(ms).toISOString() },
      })),
      EVENT,
    );
    const verlauf = [
      wechselAus(punkte, 1, um(10, 37, 35)),
      wechselAus(punkte, 2, um(10, 40, 0)),
      wechselAus(punkte, 3, um(10, 40, 10)),
      wechselAus(punkte, 2, um(10, 40, 50)),
      wechselAus(punkte, 3, um(11, 23, 44)),
      wechselAus(punkte, 4, um(11, 27, 14)),
    ];
    const { laeufe } = laeufeAus(verlauf, { ab: TAG, liste: punkte });
    const sicht = beginnJePunkt({
      liste: punkte,
      laeufe,
      stand: standVon(4, um(11, 27, 14)),
      stelle: 4,
      konto: null,
      termintag: TAG,
    });
    expect([...sicht].map(([id, b]) => [id, b.ms, b.richtung])).toEqual([
      [200, um(10, 37, 35), 'frueher'],
      [201, um(10, 40, 50), 'frueher'], // die ersten 10 Sekunden waren nur durchgeklickt
      [202, um(11, 23, 44), 'spaeter'],
    ]);
  });

  it('zu früh auf den nächsten Punkt: gilt schon, während er läuft', () => {
    expect(
      beginne([
        [1, 100],
        [2, 200],
        [1, 240],
        [2, 900],
      ]).get(B),
    ).toBe(900);
  });

  it('mitten im Punkt 45 s versehentlich auf „Zurück“: sein Beginn bleibt', () => {
    const b = beginne([
      [1, 100],
      [2, 500],
      [1, 1100],
      [2, 1145],
      [3, 1500],
    ]);
    expect(b.get(B)).toBe(500);
    expect(b.get(A)).toBe(100);
  });

  it('kurz auf einen viel früheren Punkt und direkt weiter: niemand dazwischen verliert seinen Beginn', () => {
    const b = beginne([
      [1, 100],
      [2, 500],
      [3, 900],
      [4, 1300],
      [1, 1700],
      [4, 1760],
      [5, 2000],
    ]);
    expect([...b]).toEqual([
      [A, 100],
      [B, 500],
      [C, 900],
      [D, 1300],
      [E, 2000],
    ]);
  });

  it('von einem späteren Punkt unterbrochen: der Beginn bleibt, auch wenn der spätere länger dran war', () => {
    expect(
      beginne([
        [2, 500],
        [3, 600],
        [2, 1200],
        [3, 1300],
      ]).get(B),
    ).toBe(500);
  });

  it('mehrere Punkte zu früh: beide beginnen erst beim zweiten Mal', () => {
    const b = beginne([
      [1, 100],
      [2, 200],
      [3, 240],
      [1, 280],
      [2, 900],
      [3, 1300],
    ]);
    expect(b.get(B)).toBe(900);
    expect(b.get(C)).toBe(1300);
  });

  it('zweimal zu früh: erst der dritte Lauf ist der Beginn', () => {
    expect(
      beginne([
        [1, 100],
        [2, 200],
        [1, 240],
        [2, 500],
        [1, 540],
        [2, 1000],
      ]).get(B),
    ).toBe(1000);
  });

  it('zu früh gelaufen und danach nicht noch einmal: der einzige Lauf bleibt der Beginn', () => {
    expect(
      beginne([
        [1, 100],
        [2, 500],
        [1, 540],
        [3, 1500],
      ]).get(B),
    ).toBe(500);
  });

  it('nach dem Ende zurück: der letzte Punkt behält seinen Beginn, auch wenn erst ein früherer kommt', () => {
    expect(
      beginne([
        [4, 1000],
        [5, 1400],
        [ENDE, 1600],
        [5, 1700],
        [ENDE, 1800],
      ]).get(E),
    ).toBe(1400);
    // Das „Ende“ stand 10 Minuten: Die 5 Minuten auf D danach machen den Beginn von E nicht verfrüht.
    expect(
      beginne([
        [4, 1000],
        [5, 1400],
        [ENDE, 1600],
        [4, 2200],
        [5, 2500],
      ]).get(E),
    ).toBe(1400);
  });

  it('kurz ausprobiert und zurück auf „nicht gestartet“ (ohne Zurücksetzen): der echte Start zählt', () => {
    expect(
      beginne([
        [1, -1800],
        [0, -1740],
        [1, 120],
        [2, 500],
      ]).get(A),
    ).toBe(120);
  });

  it('nach „Zurücksetzen“ zählt nur, was danach lief', () => {
    expect(
      beginne(
        [
          [1, -1800],
          [0, -600],
          [1, 120],
        ],
        { vermerk: { 1: { reset: true } } },
      ).get(A),
    ).toBe(120);
  });

  it('„Neu starten“ ändert den Beginn nicht', () => {
    expect(
      beginne(
        [
          [2, 500],
          [3, 800],
          [2, 810],
          [3, 1200],
        ],
        { vermerk: { 2: { neu: true } } },
      ).get(B),
    ).toBe(500);
  });

  it('umsortiert: früher und später zählen nach dem heutigen Ablauf; gelöschte Punkte zählen nicht', () => {
    const klicks = [
      [1, 100],
      [2, 600],
      [1, 640],
      [2, 1200],
      [4, 1500],
    ] as const;
    expect(beginne(klicks).get(B)).toBe(1200);
    // C, B, A: A steht heute hinter B, ist also für B ein späterer Punkt und macht seinen Beginn nicht verfrüht.
    const [a, b, c, ...rest] = liste;
    expect(beginne(klicks, { liste: [c, b, a, ...rest] }).get(B)).toBe(600);
    expect(beginne(klicks, { liste: [b, c, ...rest] }).get(B)).toBe(600);
  });

  it('nachgetragene Dauer: der spätere Lauf bleibt der Beginn und rückt mit', () => {
    // B lief 40 s zu früh und dann 200 s; nachgetragen sind 300 s – der zweite Lauf bekommt 260 s, sein Ende bleibt.
    expect(
      beginne(
        [
          [1, 100],
          [2, 200],
          [1, 240],
          [2, 900],
          [3, 1100],
        ],
        { korrekturen: [{ punkt: B, zeit: 1, sek: 300 }] },
      ).get(B),
    ).toBe(840);
  });

  it('ein Lauf vor dem Termintag ist nie der Beginn', () => {
    expect(
      beginne([
        [2, -20 * 3600],
        [1, 100],
        [2, 500],
      ]).get(B),
    ).toBe(500);
  });
});
