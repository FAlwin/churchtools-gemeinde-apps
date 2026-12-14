import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AblaufAusgang } from './ablauf';
import {
  LAUF_MAX_MS,
  STUNDE_MS,
  TAKT_MS,
  abstandNach,
  erzwingenFaellig,
  takt,
  taktGewuenscht,
  zeitText,
  type Ausgabe,
} from './takt';

const MIN = 60_000;
/** Mo 14.12.2026, 09:00 in Berlin (Winterzeit, UTC+1). */
const START = Date.parse('2026-12-14T08:00:00Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});
afterEach(() => {
  vi.useRealTimers();
});

const ruhig: AblaufAusgang = {
  code: 0,
  ruhig: 'unveraendert',
  lokal: 'unveraendert',
  zeitzone: 'Europe/Berlin',
};
/** Der lokale Bau ist abgebrochen (ChurchTools nicht erreichbar o. Ä.). */
const fehler: AblaufAusgang = {
  code: 1,
  ruhig: null,
  lokal: 'abgebrochen',
  zeitzone: 'Europe/Berlin',
};
/** Gebaut, aber das Hochladen ist gescheitert (z. B. falsches Passwort). */
const uploadFehler: AblaufAusgang = {
  code: 1,
  ruhig: null,
  lokal: 'gebaut',
  zeitzone: 'Europe/Berlin',
};
const getan: AblaufAusgang = { code: 0, ruhig: null, lokal: 'gebaut', zeitzone: 'Europe/Berlin' };

interface Aufruf {
  /** Minuten seit dem Start des Tests. */
  min: number;
  zeit: number;
  erzwingen: boolean;
}

/**
 * Ein Takt mit einem Skript: Läufe liefern der Reihe nach die Antworten (danach `ruhig`). `dauer` = so lange läuft ein Lauf (fake).
 * Jeder Lauf schreibt in seinen Puffer eine Zeile `Lauf <n>`.
 */
function start(
  o: {
    antworten?: (AblaufAusgang | Error | 'haengt')[];
    dauer?: number;
    haengtBis?: number;
  } = {},
) {
  const aufrufe: Aufruf[] = [];
  const konsole: { text: string; fehler: boolean }[] = [];
  let gleichzeitig = 0;
  let maxGleichzeitig = 0;
  const ac = new AbortController();
  const einLauf = async (erzwingen: boolean, aus: Ausgabe): Promise<AblaufAusgang> => {
    const n = aufrufe.length;
    aufrufe.push({ min: (Date.now() - START) / MIN, zeit: Date.now(), erzwingen });
    gleichzeitig++;
    maxGleichzeitig = Math.max(maxGleichzeitig, gleichzeitig);
    try {
      aus(`Lauf ${n + 1}`);
      const a = o.antworten?.[n] ?? ruhig;
      if (a === 'haengt') await new Promise((r) => setTimeout(r, o.haengtBis ?? 15 * MIN));
      else if (o.dauer) await new Promise((r) => setTimeout(r, o.dauer));
      if (a instanceof Error) throw a;
      return a === 'haengt' ? ruhig : a;
    } finally {
      gleichzeitig--;
    }
  };
  const fertig = takt(
    { einLauf, ausgabe: (text, f = false) => konsole.push({ text, fehler: f }) },
    ac.signal,
  );
  return {
    aufrufe,
    konsole,
    texte: () => konsole.map((k) => k.text),
    ac,
    fertig,
    maxGleichzeitig: () => maxGleichzeitig,
    vor: (ms: number) => vi.advanceTimersByTimeAsync(ms),
    /** Beenden-Signal; ein gerade laufender (fake) Lauf bekommt Zeit, zu Ende zu gehen. */
    beenden: async () => {
      ac.abort();
      await vi.advanceTimersByTimeAsync(12 * MIN);
      await fertig;
    },
  };
}

describe('abstandNach und taktGewuenscht', () => {
  it('3 Minuten im Normalfall; nach Fehlern 3 → 6 → 12 → 30 und dabei bleibt es', () => {
    expect([0, 1, 2, 3, 4, 5, 50].map(abstandNach).map((ms) => ms / MIN)).toEqual([
      3, 3, 6, 12, 30, 30, 30,
    ]);
    expect(abstandNach(0)).toBe(TAKT_MS);
  });

  it('Takt nur mit --takt oder BAU_TAKT=ja; sonst Einzellauf', () => {
    expect(taktGewuenscht(['--takt'], {})).toBe(true);
    expect(taktGewuenscht([], { BAU_TAKT: 'ja' })).toBe(true);
    expect(taktGewuenscht([], { BAU_TAKT: ' JA ' })).toBe(true);
    expect(taktGewuenscht([], {})).toBe(false);
    expect(taktGewuenscht(['--anderes'], { BAU_TAKT: 'nein' })).toBe(false);
    expect(taktGewuenscht([], { BAU_TAKT: '' })).toBe(false);
  });
});

describe('erzwingenFaellig – täglich ab 03:00 in der Uhr der Gemeinde', () => {
  const um = (iso: string) => Date.parse(iso);
  it('02:59 Berlin nein, 03:00 ja; erledigt am selben Tag nein, am nächsten wieder ja', () => {
    expect(erzwingenFaellig(um('2026-12-14T01:59:00Z'), 'Europe/Berlin', null).faellig).toBe(false);
    const drei = erzwingenFaellig(um('2026-12-14T02:00:00Z'), 'Europe/Berlin', null);
    expect(drei).toEqual({ faellig: true, tag: '2026-12-14' });
    expect(
      erzwingenFaellig(um('2026-12-14T09:00:00Z'), 'Europe/Berlin', '2026-12-14').faellig,
    ).toBe(false);
    expect(
      erzwingenFaellig(um('2026-12-14T09:00:00Z'), 'Europe/Berlin', '2026-12-13').faellig,
    ).toBe(true);
    // Mitternacht bis 03:00 gehört zum neuen Tag, der noch nicht fällig ist
    expect(
      erzwingenFaellig(um('2026-12-14T23:30:00Z'), 'Europe/Berlin', '2026-12-14').faellig,
    ).toBe(false);
  });

  it('rechnet in der Zeitzone der Gemeinde, nicht der des Rechners (Sommerzeit: 03:00 Berlin = 01:00 UTC)', () => {
    expect(erzwingenFaellig(um('2026-07-01T00:59:00Z'), 'Europe/Berlin', null).faellig).toBe(false);
    expect(erzwingenFaellig(um('2026-07-01T01:00:00Z'), 'Europe/Berlin', null).faellig).toBe(true);
    expect(erzwingenFaellig(um('2026-12-14T02:00:00Z'), 'Asia/Tokyo', null).faellig).toBe(true); // 11:00 dort
    expect(erzwingenFaellig(um('2026-12-14T17:30:00Z'), 'Asia/Tokyo', '2026-12-14').faellig).toBe(
      false,
    ); // 02:30 am 15.
  });

  it('eine unbrauchbare Zeitzone fällt auf den Rückfall zurück (wirft nicht)', () => {
    expect(() => erzwingenFaellig(um('2026-12-14T09:00:00Z'), 'Kein/Ort', null)).not.toThrow();
    expect(erzwingenFaellig(um('2026-12-14T09:00:00Z'), 'Kein/Ort', null).faellig).toBe(true);
  });

  it('zeitText: „14.12., 09:00“ in der Uhr der Gemeinde', () => {
    expect(zeitText(START, 'Europe/Berlin')).toBe('14.12., 09:00');
    expect(zeitText('2026-12-14T14:10:00.000Z', 'Europe/Berlin')).toBe('14.12., 15:10');
  });
});

describe('takt – Abstände und Strikt-nacheinander', () => {
  it('alle 3 Minuten ein Lauf, der erste sofort', async () => {
    const t = start();
    await t.vor(10 * MIN);
    expect(t.aufrufe.map((a) => a.min)).toEqual([0, 3, 6, 9]);
    await t.beenden();
  });

  it('nie zwei Läufe gleichzeitig: der nächste beginnt 3 Minuten nach dem ENDE des vorigen', async () => {
    const t = start({ dauer: 2 * MIN });
    await t.vor(16 * MIN);
    expect(t.aufrufe.map((a) => a.min)).toEqual([0, 5, 10, 15]);
    expect(t.maxGleichzeitig()).toBe(1);
    await t.beenden();
  });

  it('Fehler (Exit ≠ 0 oder Ausnahme): nächster Versuch nach 3 → 6 → 12 → 30 → 30; ein Erfolg setzt zurück', async () => {
    const t = start({
      antworten: [fehler, fehler, new Error('boom'), fehler, fehler, getan, fehler, fehler],
    });
    await t.vor(95 * MIN);
    expect(t.aufrufe.map((a) => a.min)).toEqual([0, 3, 9, 21, 51, 81, 84, 87, 93]);
    await t.beenden();
  });

  it('eine Ausnahme im Lauf beendet die Schleife nie; sie steht als Fehler in der Konsole', async () => {
    const t = start({ antworten: [new Error('boom')] });
    await t.vor(4 * MIN);
    expect(t.aufrufe).toHaveLength(2);
    expect(t.konsole).toContainEqual({ text: 'Fehler: boom', fehler: true });
    await t.beenden();
  });

  it('eine Ausnahme der Konsole selbst beendet die Schleife auch nicht', async () => {
    let n = 0;
    const ac = new AbortController();
    const aufrufe: number[] = [];
    const fertig = takt(
      {
        einLauf: () => {
          aufrufe.push(Date.now());
          return Promise.resolve(fehler);
        },
        ausgabe: () => {
          if (++n > 1) throw new Error('Konsole kaputt');
        },
      },
      ac.signal,
    );
    await vi.advanceTimersByTimeAsync(20 * MIN);
    expect(aufrufe.length).toBeGreaterThanOrEqual(3);
    ac.abort();
    await fertig;
  });
});

describe('takt – Obergrenze von 10 Minuten', () => {
  it('ein Lauf über 10 Minuten gilt als Abbruch; der nächste beginnt erst, wenn er wirklich zu Ende ist (nie zwei gleichzeitig)', async () => {
    const t = start({ antworten: ['haengt'], haengtBis: 15 * MIN });
    await t.vor(LAUF_MAX_MS + 1);
    expect(t.texte().some((x) => /dauert länger als 10 Minuten/.test(x))).toBe(true);
    expect(t.konsole.find((k) => /dauert länger/.test(k.text))?.fehler).toBe(true);
    expect(t.texte()).toContain('Lauf 1'); // die Zeilen des abgebrochenen Laufs stehen da
    expect(t.texte()).toContain('Nächster Versuch in 3 Minuten.');
    expect(t.aufrufe).toHaveLength(1); // 13 Min. wären der Termin – aber Lauf 1 läuft noch
    await t.vor(4 * MIN); // t = 14:00
    expect(t.aufrufe).toHaveLength(1);
    await t.vor(2 * MIN); // t = 16:00, Lauf 1 war um 15:00 fertig
    expect(t.aufrufe.map((a) => a.min)).toEqual([0, 15]);
    expect(t.maxGleichzeitig()).toBe(1);
    await t.beenden();
  });

  it('ein Lauf knapp unter 10 Minuten ist kein Abbruch', async () => {
    const t = start({ dauer: 9 * MIN });
    await t.vor(9 * MIN + 1);
    expect(t.texte().some((x) => /dauert länger/.test(x))).toBe(false);
    await t.beenden();
  });

  it('Beenden-Signal bei hängendem Lauf: der Dienst wartet nicht ewig darauf', async () => {
    const t = start({ antworten: ['haengt'], haengtBis: 60 * MIN });
    await t.vor(LAUF_MAX_MS + 1);
    t.ac.abort();
    await t.vor(5 * MIN);
    await t.fertig; // kehrt zurück, obwohl Lauf 1 noch hängt
    expect(t.aufrufe).toHaveLength(1);
  });
});

describe('takt – täglicher erzwungener Neubau um 03:00', () => {
  /** Beim Start 02:00 Berlin (01:00 UTC). */
  const spaet = (stunde: string) => vi.setSystemTime(Date.parse(`2026-12-14T${stunde}:00Z`));

  it('genau ein erzwungener Lauf je Tag, um 03:00 (Uhr der Gemeinde) – davor und danach nicht', async () => {
    spaet('01:00'); // 02:00 Berlin
    const t0 = Date.now();
    const t = start();
    await t.vor(26 * 60 * MIN);
    const erzwungen = t.aufrufe
      .filter((a) => a.erzwingen)
      .map((a) => new Date(a.zeit).toISOString());
    // 14.12. 03:00 Berlin = 02:00 UTC; 15.12. 03:00 Berlin = 02:00 UTC am 15.
    expect(erzwungen).toEqual(['2026-12-14T02:00:00.000Z', '2026-12-15T02:00:00.000Z']);
    expect(t.aufrufe[0].zeit).toBe(t0);
    expect(t.aufrufe[0].erzwingen).toBe(false);
    await t.beenden();
  });

  it('Start nach 03:00 (Neustart, lange Pause): der verpasste Lauf kommt beim ersten Takt nach – einmal, nicht bei jedem', async () => {
    const t = start(); // 09:00 Berlin
    await t.vor(16 * MIN);
    expect(t.aufrufe.map((a) => a.erzwingen)).toEqual([true, false, false, false, false, false]);
    await t.beenden();
  });

  it('bricht schon der lokale Bau des erzwungenen Laufs ab, wird er beim nächsten Versuch wiederholt – bis er durch ist, dann nicht mehr an diesem Tag', async () => {
    const t = start({ antworten: [fehler, fehler, getan] });
    await t.vor(40 * MIN);
    expect(t.aufrufe.slice(0, 5).map((a) => a.erzwingen)).toEqual([true, true, true, false, false]);
    await t.beenden();
  });

  it('scheitert nur das HOCHLADEN, ist der erzwungene Bau erledigt: die Wiederholversuche erzwingen nicht erneut (sonst alle 30 Minuten alle Bilder neu)', async () => {
    const t = start({ antworten: Array.from({ length: 30 }, () => uploadFehler) });
    await t.vor(3 * 60 * MIN);
    expect(t.aufrufe.length).toBeGreaterThan(4);
    expect(t.aufrufe.map((a) => a.erzwingen)).toEqual([
      true,
      ...t.aufrufe.slice(1).map(() => false),
    ]);
    await t.beenden();
  });

  it('eine Ausnahme oder Überschreitung im erzwungenen Lauf trägt den Tag NICHT ein', async () => {
    const t = start({ antworten: [new Error('boom'), 'haengt', getan], haengtBis: 11 * MIN });
    await t.vor(40 * MIN);
    expect(t.aufrufe.slice(0, 4).map((a) => a.erzwingen)).toEqual([true, true, true, false]);
    await t.beenden();
  });

  it('ein Lauf, der nur ruhig durchläuft, zählt als erledigt', async () => {
    const t = start({ antworten: [ruhig] });
    await t.vor(4 * MIN);
    expect(t.aufrufe.map((a) => a.erzwingen)).toEqual([true, false]);
    await t.beenden();
  });

  it('rechnet in der Zeitzone, die der Lauf meldet (Tokio: 03:00 dort = 18:00 UTC am Vortag)', async () => {
    vi.setSystemTime(Date.parse('2026-12-13T17:30:00Z')); // Berlin 18:30 → Rückfall-Zone, erster Lauf erzwingt
    const tokio: AblaufAusgang = { ...ruhig, zeitzone: 'Asia/Tokyo' };
    const t = start({ antworten: Array.from({ length: 300 }, () => tokio) });
    await t.vor(70 * MIN);
    const erzwungen = t.aufrufe
      .filter((a) => a.erzwingen)
      .map((a) => new Date(a.zeit).toISOString());
    expect(erzwungen).toEqual(['2026-12-13T17:30:00.000Z', '2026-12-13T18:00:00.000Z']);
    await t.beenden();
  });
});

describe('takt – ruhige Konsole', () => {
  it('unveränderte Läufe schreiben nichts (auch ihre Zeilen nicht); nur die Startzeile steht da', async () => {
    const t = start();
    await t.vor(30 * MIN);
    expect(t.aufrufe.length).toBeGreaterThan(8);
    expect(t.texte()).toHaveLength(1);
    expect(t.texte()[0]).toMatch(/läuft im Takt/);
    await t.beenden();
  });

  it('dauerhafte Hinweise stehen nur beim ersten Mal da; geänderte Hinweise machen den Lauf wieder laut (Abnahme 14.12.)', async () => {
    const mitMenue: AblaufAusgang = { ...ruhig, hinweise: ['Menü nicht veröffentlicht'] };
    const mitBild: AblaufAusgang = {
      ...ruhig,
      hinweise: ['Menü nicht veröffentlicht', 'Bild fehlt'],
    };
    const t = start({
      antworten: [mitMenue, mitMenue, mitMenue, mitMenue, mitBild, mitBild, mitBild],
    });
    await t.vor(20 * MIN); // Läufe bei 0, 3, 6, 9, 12, 15, 18
    expect(t.aufrufe.length).toBe(7);
    // Lauf 1 (erste Hinweise) und Lauf 5 (neuer Hinweis) stehen da – die Läufe mit denselben Hinweisen nicht.
    expect(t.texte().filter((x) => x.startsWith('Lauf '))).toEqual(['Lauf 1', 'Lauf 5']);
    await t.beenden();
  });

  it('stündlich EINE Zeile „läuft – online unverändert seit …“ (seit dem ersten ruhigen Lauf)', async () => {
    const t = start();
    await t.vor(2 * STUNDE_MS + 5 * MIN);
    const zeilen = t.texte().filter((x) => x.startsWith('läuft –'));
    expect(zeilen).toEqual([
      'läuft – online unverändert seit 14.12., 09:00',
      'läuft – online unverändert seit 14.12., 09:00',
    ]);
    await t.beenden();
  });

  it('ein Lauf mit etwas zu sagen wird ganz ausgegeben (alle seine Zeilen); danach „seit“ ab dem nächsten ruhigen Lauf', async () => {
    const t = start({ antworten: [ruhig, getan] });
    await t.vor(4 * MIN); // Lauf 1 (ruhig) bei 0, Lauf 2 (getan) bei 3
    expect(t.texte()).not.toContain('Lauf 1');
    expect(t.texte()).toContain('Lauf 2');
    await t.vor(STUNDE_MS + 4 * MIN);
    const zeile = t.texte().find((x) => x.startsWith('läuft –'));
    expect(zeile).toBe('läuft – online unverändert seit 14.12., 09:06'); // erster ruhiger Lauf nach der Änderung
    await t.beenden();
  });

  it('ein Fehler wird ausgegeben (Zeilen des Laufs + Wartezeit) und unterbricht die ruhige Strecke', async () => {
    const t = start({ antworten: [ruhig, fehler] });
    await t.vor(4 * MIN);
    expect(t.texte()).toContain('Lauf 2');
    expect(t.texte()).toContain('Nächster Versuch in 3 Minuten.');
    expect(t.texte()).not.toContain('Lauf 1');
    await t.beenden();
  });

  it('angehalten: der ERSTE Lauf steht in der Konsole, die folgenden nicht; stündlich die Zeile mit der Zeit der Marke', async () => {
    const angehalten: AblaufAusgang = {
      ...ruhig,
      ruhig: 'angehalten',
      angehaltenSeit: '2026-12-14T07:50:00.000Z',
    };
    const t = start({ antworten: [ruhig, ...Array.from({ length: 400 }, () => angehalten)] });
    await t.vor(10 * MIN);
    expect(t.texte().filter((x) => /^Lauf \d/.test(x))).toEqual(['Lauf 2']);
    await t.vor(STUNDE_MS);
    expect(t.texte()).toContain('läuft – Online-Stellen ist angehalten seit 14.12., 08:50');
    await t.beenden();
  });

  it('die Konsole ist wieder laut, wenn nach „angehalten“ etwas passiert (weiter, Upload)', async () => {
    const angehalten: AblaufAusgang = { ...ruhig, ruhig: 'angehalten' };
    const t = start({ antworten: [angehalten, angehalten, getan] });
    await t.vor(7 * MIN);
    expect(t.texte().filter((x) => /^Lauf \d/.test(x))).toEqual(['Lauf 1', 'Lauf 3']);
    await t.beenden();
  });
});

describe('takt – belegt (W5-4d-1)', () => {
  const belegt = (kennung = 'mac'): AblaufAusgang => ({
    code: 0,
    ruhig: null,
    lokal: 'abgebrochen',
    belegt: kennung,
  });

  it('belegt ist kein Fehler: der nächste Versuch kommt genau nach TAKT_MS', async () => {
    const t = start({ antworten: [belegt(), belegt()] });
    await t.vor(TAKT_MS + 1);
    expect(t.aufrufe.map((a) => a.min)).toEqual([0, TAKT_MS / MIN]);
    expect(t.texte()).not.toContain('Nächster Versuch in 3 Minuten.');
    await t.beenden();
  });

  it('nach Fehlern: belegt lässt die Fehlerfolge weder steigen noch zurücksetzen (Abstand bleibt TAKT_MS, danach geht die Bremse weiter)', async () => {
    // Fehler bei 0 (→ 3), Fehler bei 3 (→ 6), belegt bei 9 (→ 3), Fehler bei 12: dritter Fehler in Folge → 12 Minuten.
    const t = start({ antworten: [fehler, fehler, belegt(), fehler, getan] });
    await t.vor(25 * MIN);
    expect(t.aufrufe.map((a) => a.min)).toEqual([0, 3, 9, 12, 24]);
    await t.beenden();
  });

  it('nur die erste Zeile einer Folge steht da; eine andere Kennung wieder; Hinweise der normalen Läufe bleiben unberührt', async () => {
    const mitMenue: AblaufAusgang = { ...ruhig, hinweise: ['Menü nicht veröffentlicht'] };
    const t = start({
      antworten: [mitMenue, belegt(), belegt(), belegt('pi'), mitMenue],
    });
    await t.vor(13 * MIN); // Läufe bei 0, 3, 6, 9, 12
    expect(t.texte().filter((x) => x.startsWith('Lauf '))).toEqual(['Lauf 1', 'Lauf 2', 'Lauf 4']);
    await t.beenden();
  });

  it('ein belegter Lauf um 03:00 trägt den erzwungenen Neubau des Tages NICHT ein', async () => {
    const t = start({ antworten: [belegt(), getan] }); // 09:00 Berlin, fällig
    await t.vor(4 * MIN);
    expect(t.aufrufe.map((a) => a.erzwingen)).toEqual([true, true]);
    await t.beenden();
  });
});

describe('takt – sauber beenden', () => {
  it('im Leerlauf sofort: kein weiterer Lauf, kehrt zurück', async () => {
    const t = start();
    await t.vor(1 * MIN);
    expect(t.aufrufe).toHaveLength(1);
    t.ac.abort();
    await t.fertig; // ohne die Uhr weiterzudrehen: der Schlaf wird vom Signal geweckt
    expect(t.texte().at(-1)).toBe('Bau-Dienst beendet.');
    await t.vor(10 * MIN);
    expect(t.aufrufe).toHaveLength(1);
  });

  it('während eines Laufs: der Lauf wird zu Ende geführt, danach kein neuer', async () => {
    const t = start({ dauer: 2 * MIN });
    await t.vor(1 * MIN);
    t.ac.abort();
    let fertig = false;
    void t.fertig.then(() => (fertig = true));
    await t.vor(30_000);
    expect(fertig).toBe(false); // der Lauf läuft noch
    await t.vor(60_000);
    expect(fertig).toBe(true);
    expect(t.aufrufe).toHaveLength(1);
    await t.vor(20 * MIN);
    expect(t.aufrufe).toHaveLength(1);
  });

  it('schon vor dem Start abgebrochen: kein Lauf', async () => {
    const ac = new AbortController();
    ac.abort();
    const einLauf = vi.fn(() => Promise.resolve(ruhig));
    await takt({ einLauf, ausgabe: () => undefined }, ac.signal);
    expect(einLauf).not.toHaveBeenCalled();
  });
});
