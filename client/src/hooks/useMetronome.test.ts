// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useMetronome, type MetronomLauf } from './useMetronome';
import { tonSchliessen, tonWecken } from '../utils/klickTon';
import type { Betonung } from '../utils/metronome';
import { audio, audioAufraeumen, audioStellen, gehoert, laufen } from './klickAudio.testutil';

/**
 * Ein Metronom lässt sich nicht „anhören“ – prüfbar sind die geplanten Zeitpunkte und die gemeldeten Schläge. Beides
 * muss auf demselben Raster liegen, und das Sichtbare darf nie davon abhängen, ob iOS gerade Ton erlaubt.
 */
interface Mehr {
  ton?: boolean;
  pegel?: number;
  klicksProSchlag?: number;
  betonungen?: readonly Betonung[];
}

function starte(teil: Partial<MetronomLauf> = {}, mehr: Mehr = {}) {
  const ab = audio.jetzt + 100;
  const lauf: MetronomLauf = {
    startMs: ab,
    bpm: 120,
    schlaegeProTakt: 4,
    einzaehlTakte: 1,
    weiter: false,
    ...teil,
  };
  const gemeldet: { ms: number; nr: number; vor: boolean; imTakt: number }[] = [];
  const enden: number[] = [];
  const h = renderHook<void, Mehr & { lauf: MetronomLauf | null }>(
    (p) =>
      useMetronome({
        ton: true,
        pegel: 1,
        klicksProSchlag: 1,
        betonungen: [2, 1, 1, 1],
        ...p,
        onSchlag: (s) =>
          s
            ? gemeldet.push({
                ms: Math.round(audio.jetzt - ab),
                nr: s.nr,
                vor: s.vor,
                imTakt: s.imTakt,
              })
            : enden.push(Math.round(audio.jetzt - ab)),
        onEnde: () => undefined,
      }),
    { initialProps: { lauf, ...mehr } },
  );
  return { ...h, lauf, ab, gemeldet, enden };
}

beforeEach(audioStellen);
afterEach(() => {
  tonSchliessen();
  audioAufraeumen();
});

describe('useMetronome – sichtbar, auch wenn kein Ton erlaubt ist', () => {
  const erwartet = [0, 500, 1000, 1500];

  it.each([
    [
      'iOS hält den Ausgang angehalten (seine Uhr steht)',
      () => ((audio.erlaubt = false), tonWecken()),
    ],
    ['es gibt gar kein Web-Audio', () => (vi.stubGlobal('AudioContext', undefined), tonWecken())],
    ['der Ton läuft', () => tonWecken()],
  ])('%s: vier Schläge, dann genau am Taktende Schluss', (_, vorher) => {
    vorher();
    const { gemeldet, enden } = starte();
    laufen(4000);
    expect(gemeldet).toHaveLength(4);
    gemeldet.forEach((g, i) => {
      expect(g.ms).toBeGreaterThanOrEqual(erwartet[i]);
      expect(g.ms).toBeLessThanOrEqual(erwartet[i] + 25);
    });
    expect(enden[0]).toBeGreaterThanOrEqual(2000);
    expect(enden[0]).toBeLessThanOrEqual(2025);
  });

  it('„Ton“ aus: Es wird nicht einmal ein Ausgang gebraucht', () => {
    const { gemeldet } = starte({}, { ton: false });
    laufen(3000);
    expect(gemeldet).toHaveLength(4);
    expect(audio.kontexte).toHaveLength(0);
  });

  it('nach einer Pause der Timer kommt nur der aktuelle Schlag, die verpassten rattern nicht durch', () => {
    const { gemeldet } = starte({ weiter: true });
    laufen(200);
    audio.jetzt += 3000;
    act(() => void vi.advanceTimersByTime(25));
    expect(gemeldet.map((g) => g.nr)).toEqual([0, 6]);
  });
});

describe('useMetronome – der Klang', () => {
  it('liegt exakt auf dem Raster, auch spät und bei krummem Tempo', () => {
    tonWecken();
    const { ab } = starte({ bpm: 137, weiter: true });
    laufen(20_000);
    const h = audio.klicks.map((k) => k.ms - ab);
    expect(h.length).toBeGreaterThan(40);
    h.forEach((ms, i) => expect(ms).toBeCloseTo((i * 60_000) / 137, 1));
  });

  it('steht fest, BEVOR er klingt', () => {
    tonWecken();
    const { ab } = starte();
    laufen(25);
    expect(gehoert(ab)).toEqual([0]);
  });

  it('kommt mit Funk-Kopfhörern (200 ms Verzögerung) trotzdem pünktlich an', () => {
    audio.verzoegerung = 0.2;
    tonWecken();
    const { ab } = starte({ startMs: audio.jetzt + 260 });
    laufen(3000);
    expect(gehoert(ab - 100 + 260)).toEqual([0, 500, 1000, 1500]);
  });

  it('wird der Ausgang erst mitten im Lauf wach, steigt der Ton beim nächsten Schlag ein', () => {
    audio.erlaubt = false;
    tonWecken();
    const { ab } = starte({ weiter: true });
    laufen(800);
    expect(audio.klicks).toHaveLength(0);
    audio.erlaubt = true;
    tonWecken();
    laufen(1500);
    expect(gehoert(ab).slice(0, 2)).toEqual([1000, 1500]);
  });

  it.each([
    [
      'ein Anruf hält ihn an',
      (an: boolean) => (audio.kontexte[0].state = an ? 'suspended' : 'running'),
    ],
    ['nur seine Uhr steht', (an: boolean) => (audio.steht = an)],
  ])('%s: Danach liegt der Ton wieder auf dem Raster', (_, halten) => {
    tonWecken();
    const { ab } = starte({ weiter: true });
    laufen(1050);
    halten(true);
    laufen(1230);
    halten(false);
    laufen(1500);
    const spaet = gehoert(ab).filter((ms) => ms > 2300);
    expect(spaet.length).toBeGreaterThan(1);
    // Steht nur die Uhr, bleibt höchstens die Schwelle übrig, ab der neu eingestiegen wird (150 ms).
    for (const ms of spaet) expect(Math.abs(((ms + 250) % 500) - 250)).toBeLessThan(150);
  });

  it('die Eins ist betont; danach gilt das eigene Muster, stumm heißt auch ohne Zwischenklicks', () => {
    tonWecken();
    starte({ weiter: true }, { betonungen: [0, 2, 1, 1], klicksProSchlag: 2 });
    laufen(4000 - 50);
    // Einzählen: immer Eins hoch, alles hörbar, keine Zwischenklicks. Danach: 0 stumm, 1 betont …
    expect(audio.klicks.map((k) => k.hz)).toEqual([
      1600, 800, 800, 800, 1600, 1100, 800, 1100, 800, 1100,
    ]);
  });

  it('beim Stoppen verstummt auch das schon Geplante', () => {
    tonWecken();
    const { rerender, enden } = starte({ weiter: true });
    laufen(50);
    rerender({ lauf: null });
    expect(audio.klicks).toHaveLength(1);
    expect(audio.klicks[0].getrennt()).toBe(true);
    expect(enden).toHaveLength(1);
    laufen(2000);
    expect(audio.klicks).toHaveLength(1);
  });

  it('Ton aus und wieder an und die Lautstärke wirken im Lauf, ohne dass der Takt neu beginnt', () => {
    tonWecken();
    const { rerender, lauf, ab, gemeldet } = starte({ weiter: true });
    laufen(700);
    rerender({ lauf, ton: false });
    laufen(1000);
    rerender({ lauf, ton: true, pegel: 0.5 });
    laufen(1000);
    expect(gemeldet.map((g) => g.nr)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(audio.klicks.map((k) => Math.round(k.ms - ab))).toEqual([0, 500, 2000, 2500]);
    expect(audio.kontexte[0].ausgaenge.at(-1)?.gain.value).toBe(0.5);
    rerender({ lauf, ton: true, pegel: 0.2 });
    expect(audio.kontexte[0].ausgaenge.at(-1)?.gain.value).toBe(0.2);
  });

  it('ein zweiter Lauf nutzt denselben Ausgang', () => {
    tonWecken();
    const { rerender, lauf } = starte();
    laufen(3000);
    rerender({ lauf: { ...lauf, startMs: audio.jetzt } });
    laufen(1000);
    expect(audio.kontexte).toHaveLength(1);
    expect(audio.klicks.length).toBeGreaterThan(4);
  });
});

describe('useMetronome – Einzählen', () => {
  it('folgt der Taktart und der Länge', () => {
    const { gemeldet } = starte({ schlaegeProTakt: 3, einzaehlTakte: 2 });
    laufen(6000);
    expect(gemeldet.map((g) => g.imTakt)).toEqual([0, 1, 2, 0, 1, 2]);
  });

  it('„läuft weiter“ geht ohne Lücke in den Takt über und endet nicht', () => {
    const { gemeldet, enden } = starte({ weiter: true });
    laufen(5000);
    expect(gemeldet.slice(0, 6).map((g) => g.vor)).toEqual([true, true, true, true, false, false]);
    expect(gemeldet.map((g) => g.nr)).toEqual([...gemeldet.keys()]);
    expect(enden).toEqual([]);
  });
});
