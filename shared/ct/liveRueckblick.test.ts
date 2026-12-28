import { describe, expect, it } from 'vitest';
import { endeStelle, liveListe, liveStandAus, type LivePunkt } from './liveAgenda';
import {
  ausnahmeSetzen,
  korrekturSetzen,
  laeufeAus,
  resetWechsel,
  termintagBeginn,
  wechselAus,
  zusammenfuehren,
  type Ausnahme,
  type Wechsel,
} from './liveVerlauf';
import {
  dauerUebersicht,
  gemessenePunkte,
  liederImAblauf,
  rueckblickAus,
  schnittAus,
  termineZumNachlesen,
  schnittSchluessel,
  terminBeendet,
  type VerlaufTermin,
} from './liveRueckblick';
import type { CtAgendaItem } from './typen';

const EVENT = 216;
const T0 = Date.parse('2027-03-07T09:00:00Z');
const MIN = 60_000;

/**
 * Ein Ablauf: Soundcheck (vor Beginn), Begrüßung 10 Min, zwei Lieder à 5 Min, Gebet 5 Min, Predigt 30 Min – Plan ab 09:05
 * (Beginn des Termins), Ende 10:00. Über `liveListe`, wie ChurchTools den Ablauf liefert.
 */
const ITEMS: CtAgendaItem[] = [
  { id: 1, title: 'Soundcheck', type: 'text', duration: 300, isBeforeEvent: true, min: -5 },
  { id: 2, title: 'Begrüßung', type: 'text', duration: 600, min: 0 },
  { id: 3, title: 'Anbetung', type: 'song', duration: 300, song: songMit('Halleluja'), min: 10 },
  { id: 4, title: 'Gnade', type: 'song', duration: 300, song: songMit('Gnade'), min: 15 },
  { id: 5, title: 'Gebet', type: 'text', duration: 300, min: 20 },
  { id: 6, title: 'Predigt', type: 'text', duration: 1800, min: 25 },
].map(({ min, ...i }) => ({
  ...i,
  startTimes: { [String(EVENT)]: new Date(T0 + (5 + min) * MIN).toISOString() },
}));

function songMit(title: string): CtAgendaItem['song'] {
  return { title, songId: 1, arrangementId: 1, arrangement: 'Standard' } as CtAgendaItem['song'];
}

const liste: LivePunkt[] = liveListe(ITEMS, EVENT);
const ENDE = endeStelle(liste);

/**
 * Ein Live-Durchgang aus den Erzeugern: `[Stelle, Sekunden seit dem Start]` – jeder Eintrag wird mit `wechselAus` zum
 * Wechsel, wie ihn ein klickendes Gerät festhält. `ab` = Startzeit.
 */
function durchgang(schritte: [number, number][], ab = T0, l: LivePunkt[] = liste): Wechsel[] {
  return schritte.reduce<Wechsel[]>(
    (acc, [stelle, sek]) => zusammenfuehren(acc, [wechselAus(l, stelle, ab + sek * 1000)]),
    [],
  );
}

/** Alles nach Plan, nur die Predigt 6:40 länger (Plan 09:30–10:00). */
const NACH_PLAN: [number, number][] = [
  [1, 0],
  [2, 300],
  [3, 900],
  [4, 1200],
  [5, 1500],
  [6, 1800],
  [ENDE, 3600 + 400],
];

const ohne = (wechsel: Wechsel[]): VerlaufTermin => ({ wechsel, ausnahmen: [] });

describe('terminBeendet', () => {
  it('Live ist zu Ende, wenn zuletzt „Ende“ dran war', () => {
    expect(terminBeendet(laeufeAus(durchgang(NACH_PLAN)).laeufe)).toBe(true);
  });

  it('mitten im Ablauf, ohne Verlauf oder nach „nicht gestartet“: nicht zu Ende', () => {
    expect(terminBeendet(laeufeAus(durchgang(NACH_PLAN.slice(0, 4))).laeufe)).toBe(false);
    expect(terminBeendet(laeufeAus([]).laeufe)).toBe(false);
    expect(terminBeendet(laeufeAus(durchgang([[0, 0]])).laeufe)).toBe(false);
  });

  it('wer vom Ende wieder zurückgeht, ist nicht fertig', () => {
    const v = durchgang([...NACH_PLAN, [6, 4300]]);
    expect(terminBeendet(laeufeAus(v).laeufe)).toBe(false);
    expect(rueckblickAus(liste, ohne(v))).toBeNull();
  });
});

describe('rueckblickAus – Beginn, Ende, eingeholt, überzogen', () => {
  it('gibt es erst, wenn Live zu Ende ist', () => {
    expect(rueckblickAus(liste, ohne(durchgang(NACH_PLAN.slice(0, 5))))).toBeNull();
  });

  it('Beginn und Ende gegen den Plan: + früher, − später (wie das Zeitkonto)', () => {
    // Soundcheck um 09:00, Begrüßung erst 09:07 (statt 09:05), Ende 10:01:40 (Plan 10:00)
    const v = durchgang([
      [1, 0],
      [2, 7 * 60],
      [3, 17 * 60],
      [4, 22 * 60],
      [5, 27 * 60],
      [6, 32 * 60],
      [ENDE, 3700],
    ]);
    const rb = rueckblickAus(liste, ohne(v))!;
    expect(rb.beginn).toEqual({ zeit: T0 + 7 * 60_000, abweichungSek: -120 });
    expect(rb.ende).toEqual({ zeit: T0 + 3700_000, abweichungSek: -100 });
  });

  it('der Beginn ist der erste Punkt NACH dem Vorlauf', () => {
    const rb = rueckblickAus(liste, ohne(durchgang(NACH_PLAN)))!;
    expect(rb.beginn?.zeit).toBe(T0 + 300_000);
    expect(rb.beginn?.abweichungSek).toBe(0);
  });

  it('zu früh aus dem Vorlauf geklickt und zurück: der Beginn ist der spätere Klick', () => {
    const v = durchgang([[1, -600], [2, 0], [1, 40], ...NACH_PLAN.slice(1)]);
    expect(rueckblickAus(liste, ohne(v))!.beginn).toEqual({ zeit: T0 + 300_000, abweichungSek: 0 });
  });

  it('aus der Begrüßung nur kurz in den Vorlauf zurück: der Beginn bleibt', () => {
    const v = durchgang([...NACH_PLAN.slice(0, 2), [1, 600], [2, 645], ...NACH_PLAN.slice(2)]);
    expect(rueckblickAus(liste, ohne(v))!.beginn?.zeit).toBe(T0 + 300_000);
  });

  it('je Punkt Plan, Gelaufen und ± – dieselbe Rechnung wie die Live-Ansicht', () => {
    const rb = rueckblickAus(liste, ohne(durchgang(NACH_PLAN)))!;
    const predigt = rb.zeilen.find((z) => z.punkt.id === 6)!;
    expect(predigt).toMatchObject({
      planSek: 1800,
      gelaufenSek: 1800 + 400 - 0,
      abweichungSek: -400,
    });
    const gebet = rb.zeilen.find((z) => z.punkt.id === 5)!;
    expect(gebet).toMatchObject({ planSek: 300, gelaufenSek: 300, abweichungSek: 0 });
    expect(rb.zeilen.map((z) => z.punkt.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('am meisten eingeholt und überzogen', () => {
    // Begrüßung 5 Min früher fertig (+300), Predigt 400 länger (−400), das Gebet 20 s länger (−20)
    const v = durchgang([
      [1, 0],
      [2, 300],
      [3, 600],
      [4, 900],
      [5, 1200],
      [6, 1520],
      [ENDE, 1520 + 1800 + 400],
    ]);
    const rb = rueckblickAus(liste, ohne(v))!;
    expect(rb.eingeholt?.punkt.id).toBe(2);
    expect(rb.eingeholt?.sek).toBe(300);
    expect(rb.ueberzogen?.punkt.id).toBe(6);
    expect(rb.ueberzogen?.sek).toBe(-400);
  });

  it('gibt es nichts Überzogenes (oder Eingeholtes), steht dort nichts', () => {
    const genau = durchgang([
      [1, 0],
      [2, 300],
      [3, 900],
      [4, 1200],
      [5, 1500],
      [6, 1800],
      [ENDE, 3600],
    ]);
    const rb = rueckblickAus(liste, ohne(genau))!;
    expect(rb.eingeholt).toBeNull();
    expect(rb.ueberzogen).toBeNull();
  });

  it('Fehlklick: die kurzen Stopps zählen nicht, der Punkt läuft mit seiner alten Zeit weiter', () => {
    // Begrüßung 09:05, „Weiter“ nach 9:55 auf Lied 1, 5 s später wieder „Zurück“: Begrüßung läuft weiter, Lied 1 zählt nicht
    const v = durchgang([
      [1, 0],
      [2, 300],
      [3, 300 + 595],
      [2, 300 + 600],
      [3, 300 + 640],
      [4, 300 + 940],
      [5, 300 + 1240],
      [6, 300 + 1540],
      [ENDE, 300 + 1540 + 1800],
    ]);
    const rb = rueckblickAus(liste, ohne(v))!;
    expect(rb.zeilen.find((z) => z.punkt.id === 2)?.gelaufenSek).toBe(640);
    // Das Lied begann erst bei 300+640, davor zählt der Fehlklick nicht
    expect(rb.zeilen.find((z) => z.punkt.id === 3)?.gelaufenSek).toBe(300);
  });

  it('Lieder ohne Plan-Dauer haben kein ±', () => {
    const l = liveListe(
      [{ id: 9, title: 'Lied', type: 'song', duration: 0, song: songMit('X') }],
      EVENT,
    );
    const rb = rueckblickAus(
      l,
      ohne(
        durchgang(
          [
            [1, 0],
            [2, 120],
          ],
          T0,
          l,
        ),
      ),
    )!;
    expect(rb.zeilen[0]).toMatchObject({ planSek: null, abweichungSek: null, gelaufenSek: 120 });
  });

  it('Punkte, die nie dran waren, stehen nicht in der Tabelle', () => {
    const v = durchgang([
      [1, 0],
      [2, 300],
      [5, 900],
      [ENDE, 1200],
    ]);
    const rb = rueckblickAus(liste, ohne(v))!;
    expect(rb.zeilen.map((z) => z.punkt.id)).toEqual([1, 2, 5]);
  });
});

describe('Aus dem Schnitt nehmen im Rückblick (A9)', () => {
  const v = durchgang(NACH_PLAN);

  it('ein ausgenommener Punkt bleibt in der Tabelle, zählt aber nicht für überzogen/eingeholt', () => {
    const aus = ausnahmeSetzen([], 6, true, T0);
    const rb = rueckblickAus(liste, { wechsel: v, ausnahmen: aus })!;
    expect(rb.zeilen.find((z) => z.punkt.id === 6)?.ausgenommen).toBe(true);
    expect(rb.zeilen.find((z) => z.punkt.id === 2)?.ausgenommen).toBe(false);
    expect(rb.ueberzogen).toBeNull();
    expect(rueckblickAus(liste, ohne(v))!.ueberzogen?.punkt.id).toBe(6);
  });

  it('die Rücknahme macht ihn wieder zählend', () => {
    const aus = ausnahmeSetzen([], 6, true, T0);
    const zurueck = ausnahmeSetzen(aus, 6, false, T0 - 1000); // auch bei nachgehender Uhr
    const rb = rueckblickAus(liste, { wechsel: v, ausnahmen: zurueck })!;
    expect(rb.zeilen.find((z) => z.punkt.id === 6)?.ausgenommen).toBe(false);
    expect(rb.ueberzogen?.punkt.id).toBe(6);
  });

  it('ist der Termin ausgenommen, steht das im Rückblick', () => {
    const rb = rueckblickAus(liste, { wechsel: v, ausnahmen: ausnahmeSetzen([], null, true, T0) })!;
    expect(rb.terminAusgenommen).toBe(true);
    expect(rueckblickAus(liste, ohne(v))!.terminAusgenommen).toBe(false);
  });
});

describe('schnittSchluessel', () => {
  it('alle Lieder gemeinsam, sonst der Titel (ohne Groß-/Kleinschreibung und Randleerzeichen)', () => {
    expect(schnittSchluessel('Halleluja', true)).toBe(schnittSchluessel('Gnade', true));
    expect(schnittSchluessel(' Predigt ', false)).toBe(schnittSchluessel('predigt', false));
    expect(schnittSchluessel('Predigt', false)).not.toBe(schnittSchluessel('Gebet', false));
  });

  it('ein Punkt namens „Lied“, der kein Lied ist, zählt nicht mit den Liedern', () => {
    expect(schnittSchluessel('Lied', false)).not.toBe(schnittSchluessel('Lied', true));
  });

  it('ohne Titel kein Schlüssel – außer bei Liedern', () => {
    expect(schnittSchluessel('  ', false)).toBeNull();
    expect(schnittSchluessel('', true)).not.toBeNull();
  });
});

describe('schnittAus – Ø bisher (T5)', () => {
  /** Ein Termin: Begrüßung `begruessung` s, Lieder je `lied` s, Predigt `predigt` s – alles aus den Erzeugern. */
  function termin(begruessung: number, lied: number, predigt: number): Wechsel[] {
    const t1 = begruessung;
    const t2 = t1 + lied;
    const t3 = t2 + lied;
    return durchgang([
      [2, 0],
      [3, t1],
      [4, t2],
      [6, t3],
      [ENDE, t3 + predigt],
    ]);
  }

  it('rechnet den Durchschnitt je Titel aus allen Terminen', () => {
    const s = schnittAus([ohne(termin(480, 240, 2000)), ohne(termin(600, 360, 1800))]);
    expect(s.get(schnittSchluessel('Begrüßung', false)!)).toEqual({ sek: 540, n: 2 });
    expect(s.get(schnittSchluessel('Predigt', false)!)).toEqual({ sek: 1900, n: 2 });
  });

  it('alle Lieder zählen zusammen als „Lied“', () => {
    const s = schnittAus([ohne(termin(480, 240, 2000)), ohne(termin(600, 360, 1800))]);
    // Zwei Lieder je Termin (Halleluja/Gnade): 240, 240, 360, 360 → Ø 300, n = 4
    expect(s.get('lied')).toEqual({ sek: 300, n: 4 });
    expect([...s.keys()].some((k) => k.includes('halleluja'))).toBe(false);
  });

  it('nur Termine, deren Live zu Ende ist', () => {
    const offen = ohne(termin(480, 240, 2000).slice(0, -1)); // ohne Ende
    const s = schnittAus([offen, ohne(termin(600, 360, 1800))]);
    expect(s.get(schnittSchluessel('Begrüßung', false)!)).toEqual({ sek: 600, n: 1 });
  });

  it('Werte ohne Titel zählen nicht', () => {
    const ohneTitel = termin(480, 240, 2000).map((w) => ({ ...w, titel: '' }));
    expect(schnittAus([ohne(ohneTitel)]).size).toBe(0);
  });

  it('ein ausgenommener Punkt zählt nicht – in diesem Termin, in den anderen schon', () => {
    const a = { wechsel: termin(480, 240, 6000), ausnahmen: ausnahmeSetzen([], 6, true, T0) };
    const s = schnittAus([a, ohne(termin(600, 360, 1800))]);
    expect(s.get(schnittSchluessel('Predigt', false)!)).toEqual({ sek: 1800, n: 1 });
    expect(s.get(schnittSchluessel('Begrüßung', false)!)).toEqual({ sek: 540, n: 2 });
  });

  it('ein ausgenommener Termin zählt gar nicht', () => {
    const a = { wechsel: termin(480, 240, 6000), ausnahmen: ausnahmeSetzen([], null, true, T0) };
    const s = schnittAus([a, ohne(termin(600, 360, 1800))]);
    expect(s.get(schnittSchluessel('Predigt', false)!)).toEqual({ sek: 1800, n: 1 });
    expect(s.get('lied')).toEqual({ sek: 360, n: 2 });
  });

  it('eine zurückgenommene Markierung zählt wieder', () => {
    const aus: Ausnahme[] = ausnahmeSetzen(ausnahmeSetzen([], 6, true, T0), 6, false, T0);
    const s = schnittAus([{ wechsel: termin(480, 240, 6000), ausnahmen: aus }]);
    expect(s.get(schnittSchluessel('Predigt', false)!)).toEqual({ sek: 6000, n: 1 });
  });

  it('Fehlklick-Stopps zählen im Schnitt nicht – dieselbe Rechnung wie im Rückblick', () => {
    const v = durchgang([
      [2, 0],
      [3, 595],
      [2, 600],
      [3, 640],
      [ENDE, 940],
    ]);
    const s = schnittAus([ohne(v)]);
    const rb = rueckblickAus(liste, ohne(v))!;
    expect(s.get(schnittSchluessel('Begrüßung', false)!)?.sek).toBe(
      rb.zeilen.find((z) => z.punkt.id === 2)?.gelaufenSek,
    );
    expect(s.get(schnittSchluessel('Begrüßung', false)!)?.sek).toBe(640);
  });

  it('ohne Verläufe: leer', () => {
    expect(schnittAus([]).size).toBe(0);
  });
});

describe('der 29.11.: am Donnerstag gestartet, nie beendet, am Sonntag durchgeklickt', () => {
  const DONNERSTAG = Date.parse('2027-03-04T19:18:54Z');
  const SONNTAG = Date.parse('2027-03-07T09:29:35Z');
  const AB = termintagBeginn('2027-03-07', 'UTC');
  /** Soundcheck ab Donnerstag, dann im Sekundentakt alle Punkte bis zum Ende – wie im Verlauf von Termin 839. */
  const verlauf = [
    wechselAus(liste, 1, DONNERSTAG),
    ...[2, 3, 4, 5, 6, ENDE].map((stelle, i) => wechselAus(liste, stelle, SONNTAG + i * 1000)),
  ];

  it('der Soundcheck hat kein ±, die durchgeklickten Punkte auch nicht – die Zeilen bleiben, „Gelaufen“ auch', () => {
    const rb = rueckblickAus(liste, ohne(verlauf), AB)!;
    expect(rb.zeilen.map((z) => z.punkt.title)).toEqual([
      'Soundcheck',
      'Begrüßung',
      'Anbetung',
      'Gnade',
      'Gebet',
      'Predigt',
    ]);
    expect(rb.zeilen.every((z) => z.abweichungSek === null)).toBe(true);
    expect(rb.zeilen[0].gelaufenSek).toBe(Math.round((SONNTAG - DONNERSTAG) / 1000));
    expect(rb.zeilen[1].gelaufenSek).toBe(1);
  });

  it('der Beginn ist unbekannt (der erste Lauf nach dem Vorlauf ist durchgeklickt), nichts ist am meisten eingeholt oder überzogen', () => {
    const rb = rueckblickAus(liste, ohne(verlauf), AB)!;
    expect(rb.beginn).toBeNull();
    expect(rb.eingeholt).toBeNull();
    expect(rb.ueberzogen).toBeNull();
    expect(rb.ende.zeit).toBe(SONNTAG + 5000);
  });

  it('auch ohne Termintag (`ab`) fällt der Soundcheck als „überlang“ heraus', () => {
    const rb = rueckblickAus(liste, ohne(verlauf))!;
    expect(rb.zeilen[0].abweichungSek).toBeNull();
    expect(rb.beginn).toBeNull();
  });

  it('keiner dieser Punkte zählt im Ø – ein ordentlicher Termin daneben schon', () => {
    expect(schnittAus([ohne(verlauf)]).size).toBe(0);
    const gut = durchgang(
      [
        [2, 0],
        [3, 500],
        [ENDE, 900],
      ],
      T0 + 7 * 24 * 60 * MIN,
    );
    const s = schnittAus([ohne(verlauf), ohne(gut)]);
    expect(s.get(schnittSchluessel('Begrüßung', false)!)).toEqual({ sek: 500, n: 1 });
  });

  it('nach „Zurücksetzen“ und einem ordentlichen Durchgang sieht der Rückblick nur den neuen', () => {
    const jetzt = SONNTAG + 60_000;
    const reset = resetWechsel(
      verlauf.slice(0, 2),
      null,
      liveStandAus({
        pos_id: '0',
        switchdate: new Date(jetzt).toISOString(),
        addseconds: '0',
        currentTime: jetzt,
      })!,
      jetzt,
    );
    const neu = durchgang(NACH_PLAN, T0 + 24 * 60 * MIN);
    const rb = rueckblickAus(
      liste,
      ohne(zusammenfuehren(verlauf.slice(0, 2), [reset, ...neu])),
      AB,
    )!;
    expect(rb.beginn).not.toBeNull();
    expect(rb.zeilen.find((z) => z.punkt.title === 'Soundcheck')?.gelaufenSek).toBe(300);
    expect(rb.zeilen.find((z) => z.punkt.title === 'Predigt')?.abweichungSek).toBe(-400);
  });
});

describe('schnittAus / rueckblickAus – gleiche Rechnung für nicht gemessene Punkte', () => {
  it('ein durchgeklickter Punkt fehlt im Ø genau dort, wo der Rückblick sein ± weglässt', () => {
    const v = durchgang([
      [2, 0],
      [3, 10], // Begrüßung 10 s: durchgeklickt
      [4, 310],
      [ENDE, 610],
    ]);
    const rb = rueckblickAus(liste, ohne(v))!;
    const s = schnittAus([ohne(v)]);
    expect(rb.zeilen.find((z) => z.punkt.id === 2)?.abweichungSek).toBeNull();
    expect(s.has(schnittSchluessel('Begrüßung', false)!)).toBe(false);
    expect(rb.zeilen.find((z) => z.punkt.id === 3)?.abweichungSek).toBe(0);
    expect(s.get('lied')).toEqual({ sek: 300, n: 2 });
  });
});

describe('dauerUebersicht – Dauer der Ablaufpunkte über alle Termine (21.12.2026)', () => {
  /** Derselbe Ablauf wie oben, aber mit eigenen Liedern (ID, Name) je Termin. */
  function listeMit(lied1: [number, string], lied2: [number, string]): LivePunkt[] {
    const song = ([songId, title]: [number, string]) =>
      ({ title, songId, arrangementId: 1, arrangement: 'Standard' }) as CtAgendaItem['song'];
    return liveListe(
      ITEMS.map((i) =>
        i.id === 3 ? { ...i, song: song(lied1) } : i.id === 4 ? { ...i, song: song(lied2) } : i,
      ),
      EVENT,
    );
  }
  const HALLELUJA: [number, string] = [10, 'Halleluja'];
  const GNADE: [number, string] = [11, 'Gnade'];
  const WAY_MAKER: [number, string] = [12, 'Way Maker'];

  /** Ein Termin `woche` Wochen nach T0: Begrüßung, Lied 1, Lied 2, Predigt (Sekunden), mit diesen Liedern. */
  function termin(
    woche: number,
    [begruessung, lied1, lied2, predigt]: [number, number, number, number],
    lieder: [[number, string], [number, string]] = [HALLELUJA, GNADE],
  ): Wechsel[] {
    const t1 = begruessung;
    const t2 = t1 + lied1;
    const t3 = t2 + lied2;
    return durchgang(
      [
        [2, 0],
        [3, t1],
        [4, t2],
        [6, t3],
        [ENDE, t3 + predigt],
      ],
      T0 + woche * 7 * 24 * 60 * MIN,
      listeMit(...lieder),
    );
  }
  const mit = (terminId: number, wechsel: Wechsel[], ausnahmen: Ausnahme[] = []) => ({
    terminId,
    verlauf: { wechsel, ausnahmen },
  });
  /** Ein Verlauf von vor dem Mitschreiben: die Lieder ohne ID und Name. */
  const alt = (wechsel: Wechsel[]) =>
    wechsel.map((w) => {
      const { liedId: _id, liedName: _name, ...rest } = w;
      return rest;
    });

  const DREI = [
    mit(1, termin(0, [480, 240, 300, 2000], [HALLELUJA, GNADE])),
    mit(2, termin(1, [600, 200, 600, 1800], [WAY_MAKER, GNADE])),
    mit(3, termin(2, [540, 260, 310, 2600], [HALLELUJA, GNADE])),
  ];

  it('je Titel: Ø, wie oft, kürzester und längster Lauf – längster Ø zuerst', () => {
    const u = dauerUebersicht(DREI);
    expect(u.termine).toBe(3);
    expect(u.punkte.map((z) => z.name)).toEqual(['Predigt', 'Begrüßung']);
    const predigt = u.punkte[0];
    expect(predigt).toMatchObject({ sek: 2133, anzahl: 3, lied: false });
    expect(predigt.kuerzester).toMatchObject({ terminId: 2, sek: 1800 });
    expect(predigt.laengster).toMatchObject({ terminId: 3, sek: 2600 });
    // Der jüngste Lauf zuerst.
    expect(predigt.laeufe.map((l) => l.terminId)).toEqual([3, 2, 1]);
  });

  it('dieselben Zahlen wie „Ø bisher“ – für jeden Titel und für alle Lieder zusammen', () => {
    const u = dauerUebersicht(DREI);
    const s = schnittAus(DREI.map((t) => t.verlauf));
    for (const z of u.punkte) {
      expect(s.get(schnittSchluessel(z.name, false)!)).toEqual({ sek: z.sek, n: z.anzahl });
    }
    expect(s.get('lied')).toEqual({ sek: u.alleLieder!.sek, n: u.alleLieder!.anzahl });
  });

  it('Lieder einzeln (nach Lied-ID) und zusammen', () => {
    const u = dauerUebersicht(DREI);
    expect(u.alleLieder).toMatchObject({ name: 'Alle Lieder', anzahl: 6, lied: true });
    expect(u.lieder.map((z) => [z.schluessel, z.name, z.anzahl])).toEqual([
      ['lied:11', 'Gnade', 3],
      ['lied:10', 'Halleluja', 2],
      ['lied:12', 'Way Maker', 1],
    ]);
    // In „Alle Lieder“ steht bei jedem Lauf, welches Lied es war.
    expect(new Set(u.alleLieder!.laeufe.map((l) => l.liedName))).toEqual(
      new Set(['Halleluja', 'Gnade', 'Way Maker']),
    );
    expect(u.liedUnbekannt).toBe(0);
  });

  it('auffällig: mehr als ein Viertel UND mindestens 1 Minute neben dem üblichen Lauf (Median), erst ab 3 Läufen', () => {
    const u = dauerUebersicht(DREI);
    // Gnade 300, 600, 310: üblich 310, 600 ist 290 s (94 %) länger.
    const gnade = u.lieder.find((z) => z.name === 'Gnade')!;
    expect(gnade.laeufe.map((l) => [l.sek, l.auffaellig])).toEqual([
      [310, null],
      [600, 'laenger'],
      [300, null],
    ]);
    expect(gnade).toMatchObject({ laenger: 1, kuerzer: 0 });
    // Predigt 2000, 1800, 2600: üblich 2000, 2600 ist +600 s (30 %) – auffällig; 1800 ist −200 s (10 %) – nicht.
    expect(u.punkte[0]).toMatchObject({ laenger: 1, kuerzer: 0 });
    // Begrüßung 480, 600, 540: höchstens 60 s (11 %) – nichts auffällig.
    expect(u.punkte[1]).toMatchObject({ laenger: 0, kuerzer: 0 });
    // Halleluja: nur 2 Läufe – nie auffällig.
    expect(u.lieder.find((z) => z.name === 'Halleluja')).toMatchObject({ laenger: 0, kuerzer: 0 });
  });

  it('bei nur zwei Läufen ist nichts auffällig – auch wenn sie weit auseinanderliegen', () => {
    const u = dauerUebersicht([
      mit(1, termin(0, [480, 240, 300, 2000], [WAY_MAKER, GNADE])),
      mit(2, termin(1, [480, 900, 300, 2000], [WAY_MAKER, GNADE])),
    ]);
    expect(u.lieder.find((z) => z.name === 'Way Maker')).toMatchObject({
      anzahl: 2,
      laenger: 0,
      kuerzer: 0,
    });
  });

  it('auffällig kürzer – und unter einer Minute ist nichts auffällig, auch bei mehr als einem Viertel', () => {
    const u = dauerUebersicht([
      mit(1, termin(0, [100, 240, 240, 2000])),
      mit(2, termin(1, [100, 240, 240, 2000])),
      mit(3, termin(2, [150, 240, 240, 1000])),
    ]);
    // Begrüßung 150 statt 100: +50 % aber nur 50 s.
    expect(u.punkte.find((z) => z.name === 'Begrüßung')).toMatchObject({ laenger: 0, kuerzer: 0 });
    expect(u.punkte.find((z) => z.name === 'Predigt')).toMatchObject({ laenger: 0, kuerzer: 1 });
  });

  it('aus dem Schnitt Genommenes steht im Lauf, zählt aber nicht – Punkt und ganzer Termin', () => {
    const u = dauerUebersicht([
      mit(1, termin(0, [480, 240, 300, 9000]), ausnahmeSetzen([], 6, true, T0)),
      mit(2, termin(1, [600, 200, 600, 1800])),
      mit(3, termin(2, [540, 260, 310, 2600]), ausnahmeSetzen([], null, true, T0)),
    ]);
    const predigt = u.punkte.find((z) => z.name === 'Predigt')!;
    expect(predigt).toMatchObject({ sek: 1800, anzahl: 1 });
    expect(predigt.laeufe.map((l) => [l.terminId, l.ausgenommen, l.auffaellig])).toEqual([
      [3, true, null],
      [2, false, null],
      [1, true, null],
    ]);
    expect(predigt.laengster.terminId).toBe(2);
    expect(u.punkte.find((z) => z.name === 'Begrüßung')).toMatchObject({ sek: 540, anzahl: 2 });
  });

  it('nur Termine mit „Ende“ – die anderen werden gezählt, nie gestartete nicht', () => {
    const ohneEnde = termin(3, [480, 240, 300, 2000]).slice(0, -1);
    const nieGestartet: Wechsel[] = [{ stelle: 0, punktId: null, titel: '', zeit: T0 }];
    const u = dauerUebersicht([...DREI, mit(4, ohneEnde), mit(5, nieGestartet)]);
    expect(u).toMatchObject({ termine: 3, ohneEnde: 1 });
    expect(u.punkte[0].anzahl).toBe(3);
  });

  it('ein Titel ändert die Schreibweise: eine Zeile, der jüngste Titel gilt', () => {
    const anders = termin(5, [480, 240, 300, 2000]).map((w) =>
      w.titel === 'Predigt' ? { ...w, titel: ' predigt ' } : w,
    );
    const u = dauerUebersicht([mit(9, anders), ...DREI]);
    expect(u.punkte.filter((z) => z.schluessel === 'titel:predigt')).toHaveLength(1);
    expect(u.punkte.find((z) => z.schluessel === 'titel:predigt')).toMatchObject({
      name: 'predigt',
      anzahl: 4,
    });
  });

  it('Verläufe ohne Titel (Überlänge): Lieder zählen weiter über die Lied-ID, andere Punkte nicht', () => {
    const ohneTitel = termin(0, [480, 240, 300, 2000]).map((w) => ({
      ...w,
      titel: '',
      liedName: undefined,
    }));
    const u = dauerUebersicht([mit(1, ohneTitel)], new Map([[1, liederImAblauf(ITEMS)]]));
    expect(u.punkte).toEqual([]);
    expect(u.alleLieder?.anzahl).toBe(2);
    // Die IDs aus dem Verlauf (10, 11) passen nicht zum Ablauf (ID 1) – der Name wird dann nicht übernommen.
    expect(u.lieder.map((z) => [z.schluessel, z.name])).toEqual([
      ['lied:11', 'Lied ohne Namen'],
      ['lied:10', 'Lied ohne Namen'],
    ]);
  });

  it('alte Verläufe ohne Lied: nur bei „Alle Lieder“ – mit dem nachgelesenen Ablauf auch einzeln', () => {
    const alte = [mit(1, alt(termin(0, [480, 240, 300, 2000]))), ...DREI.slice(1)];
    const ohne = dauerUebersicht(alte);
    expect(ohne.liedUnbekannt).toBe(2);
    expect(ohne.alleLieder?.anzahl).toBe(6);
    expect(ohne.lieder.find((z) => z.name === 'Gnade')?.anzahl).toBe(2);
    expect(termineZumNachlesen(alte)).toEqual([1]);

    const ablauf = liederImAblauf(
      ITEMS.map((i) =>
        i.id === 3
          ? { ...i, song: { ...i.song!, songId: 10, title: 'Halleluja' } }
          : i.id === 4
            ? { ...i, song: { ...i.song!, songId: 11, title: ' Gnade ' } }
            : i,
      ),
    );
    expect([...ablauf]).toEqual([
      [3, { id: 10, name: 'Halleluja' }],
      [4, { id: 11, name: 'Gnade' }],
    ]);
    const nach = dauerUebersicht(alte, new Map([[1, ablauf]]));
    expect(nach.liedUnbekannt).toBe(0);
    expect(nach.lieder.find((z) => z.name === 'Gnade')?.anzahl).toBe(3);
    expect(nach.lieder.find((z) => z.name === 'Halleluja')?.anzahl).toBe(2);
  });

  it('termineZumNachlesen: nur beendete Termine mit einem Lied ohne ID oder Namen', () => {
    const ohneEnde = alt(termin(3, [480, 240, 300, 2000])).slice(0, -1);
    const nurName = termin(4, [480, 240, 300, 2000]).map((w) => ({ ...w, liedName: undefined }));
    expect(
      termineZumNachlesen([
        ...DREI,
        mit(4, ohneEnde),
        mit(5, nurName),
        mit(6, alt(termin(5, [480, 240, 300, 2000]))),
      ]),
    ).toEqual([5, 6]);
  });

  it('gemessenePunkte: `null` ohne Ende, sonst jeder gemessene Punkt mit Lied und Ausnahme', () => {
    expect(gemessenePunkte(ohne(termin(0, [480, 240, 300, 2000]).slice(0, -1)))).toBeNull();
    const p = gemessenePunkte({
      wechsel: termin(0, [480, 240, 300, 2000]),
      ausnahmen: ausnahmeSetzen([], 2, true, T0),
    })!;
    expect(p.map((x) => [x.punktId, x.lied, x.liedId ?? null, x.ausgenommen])).toEqual([
      [2, false, null, true],
      [3, true, 10, false],
      [4, true, 11, false],
      [6, false, null, false],
    ]);
  });

  it('ohne Termine: leer', () => {
    expect(dauerUebersicht([])).toEqual({
      punkte: [],
      alleLieder: null,
      lieder: [],
      termine: 0,
      ohneEnde: 0,
      liedUnbekannt: 0,
    });
  });
});

describe('Dauer nachtragen im Rückblick und im Ø (Alwin 21.12.2026)', () => {
  /** Die Begrüßung wurde nicht weitergeklickt: der Soundcheck lief scheinbar 15 Min, die Begrüßung 1 s. */
  const v = durchgang([
    [1, 0],
    [2, 899],
    [3, 900],
    [4, 1200],
    [5, 1500],
    [6, 1800],
    [ENDE, 3600],
  ]);
  const mit: VerlaufTermin = {
    wechsel: v,
    ausnahmen: [],
    korrekturen: [korrekturSetzen([], 2, 600, T0)],
  };

  it('ohne Korrektur: Beginn unbekannt, die Begrüßung ohne ±', () => {
    const rb = rueckblickAus(liste, ohne(v))!;
    expect(rb.beginn).toBeNull();
    expect(rb.zeilen.find((z) => z.punkt.id === 2)).toMatchObject({
      gelaufenSek: 1,
      abweichungSek: null,
      nachgetragen: false,
    });
  });

  it('mit Korrektur: Beginn rückt mit, die Zeile trägt „nachgetragen“, das Ende bleibt', () => {
    const rb = rueckblickAus(liste, mit)!;
    expect(rb.beginn).toEqual({ zeit: T0 + 300_000, abweichungSek: 0 });
    expect(rb.ende.zeit).toBe(T0 + 3600_000);
    expect(rb.zeilen.find((z) => z.punkt.id === 2)).toMatchObject({
      gelaufenSek: 600,
      abweichungSek: 0,
      nachgetragen: true,
    });
    // Der Soundcheck davor behält seine Dauer, er rückt nur nach vorn.
    expect(rb.zeilen.find((z) => z.punkt.id === 1)).toMatchObject({
      gelaufenSek: 899,
      nachgetragen: false,
    });
  });

  it('der Ø zählt die nachgetragene Dauer – dieselbe Rechnung wie der Rückblick', () => {
    const k = schnittSchluessel('Begrüßung', false)!;
    expect(schnittAus([ohne(v)]).get(k)).toBeUndefined();
    expect(schnittAus([mit]).get(k)).toEqual({ sek: 600, n: 1 });
  });

  it('die „Dauer der Ablaufpunkte“ zählt sie ebenso', () => {
    const k = schnittSchluessel('Begrüßung', false)!;
    const zeile = (vt: VerlaufTermin) =>
      dauerUebersicht([{ terminId: 1, verlauf: vt }]).punkte.find((z) => z.schluessel === k);
    expect(zeile(ohne(v))).toBeUndefined();
    expect(zeile(mit)).toMatchObject({ sek: 600, anzahl: 1 });
  });
});
