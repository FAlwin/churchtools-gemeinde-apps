// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { LIED_RUHE_MS, TEMPO_RUHE_MS, useTempoSteuerung } from './useTempoSteuerung';
import type { SetlistSong } from '@shared/types/index';
import { DEFAULT_SETTINGS, type SongSettings } from '../utils/chartSettings';
import { klickLaufVergessen, setKlickLauf, setKlickLaufEigen } from '../utils/devicePrefs';
import { KLICK_LAUF_VORGABE as V, type KlickLauf } from '../utils/klickLauf';
import { schlagAbonnieren, schlagStand } from '../utils/schlagAnzeige';
import { audio, audioAufraeumen, audioStellen, laufen } from './klickAudio.testutil';

/**
 * Der Klick ZUSAMMEN mit Einstellungen und Liedwechsel. Gemessen wird, was Auge und Ohr bekommen: die gemeldeten
 * Schläge (`schlagAnzeige`) und die geplanten Klicks – nicht der innere Zustand.
 */
const lied = (id: number, bpm: number | null, timeSig = '4/4') =>
  ({ id, bpm, timeSig }) as SetlistSong;
const LIEDER = [lied(1, 120), lied(2, 60), lied(3, 100), lied(4, null), lied(3, 100)];

interface P {
  stelle: number | null;
  zug: number;
  set?: SongSettings;
  lieder?: SetlistSong[];
}

let schlaege: { ms: number; vor: boolean; imTakt: number }[] = [];
let ab: () => void;
const gesperrtRef = { current: false };

function oeffne(start: number, lauf: Partial<KlickLauf> = {}) {
  act(() => setKlickLauf(-1, { ...V, ...lauf }));
  const h = renderHook<ReturnType<typeof useTempoSteuerung>, P>(
    ({ stelle, zug, set = DEFAULT_SETTINGS, lieder = LIEDER }) =>
      useTempoSteuerung(lieder[stelle ?? 0], set, lieder, { stelle, zug, gesperrtRef }),
    { initialProps: { stelle: null, zug: 0 } },
  );
  let zug = 0;
  /** Wie `useChartNavigation`: erst Lied 0, dann der Sprung aufs Startlied – beides ohne Mensch. */
  const seite = (stelle: number | null, mensch = true, mehr: Partial<P> = {}) =>
    h.rerender({ stelle, zug: mensch ? ++zug : zug, ...mehr });
  seite(0, false);
  seite(start, false);
  laufen(1000);
  return { ...h, seite, jetzt: () => h.result.current };
}

/** Abstand der letzten beiden Schläge – daran sieht man das Tempo. */
const abstand = () => schlaege[schlaege.length - 1].ms - schlaege[schlaege.length - 2].ms;

beforeEach(() => {
  audioStellen();
  localStorage.clear();
  klickLaufVergessen();
  gesperrtRef.current = false;
  schlaege = [];
  ab = schlagAbonnieren(() => {
    const s = schlagStand();
    if (s) schlaege.push({ ms: audio.jetzt, vor: s.vor, imTakt: s.imTakt });
  });
});
afterEach(() => {
  ab();
  audioAufraeumen();
});

describe('Beim Weiterblättern starten', () => {
  it('zählt das neue Lied nach kurzer Ruhe in SEINEM Tempo ein, dann ist alles aus', () => {
    const { seite, jetzt } = oeffne(0, { auto: true });
    seite(1);
    laufen(LIED_RUHE_MS - 10);
    expect(schlaege).toHaveLength(0);
    laufen(6000);
    expect(schlaege.map((s) => s.imTakt)).toEqual([0, 1, 2, 3]);
    expect(abstand()).toBeCloseTo(1000, -2);
    expect(jetzt().laeuft).toBe(false);
    expect(schlagStand()).toBeNull();
  });

  it('nicht beim Öffnen – auch nicht beim Sprung aufs Startlied', () => {
    oeffne(2, { auto: true });
    laufen(2000);
    expect(schlaege).toHaveLength(0);
  });

  it('wer gleich nach dem Öffnen zurückblättert, hört ebenfalls nichts', () => {
    act(() => setKlickLauf(-1, { ...V, auto: true }));
    const h = renderHook(
      (p: P) =>
        useTempoSteuerung(LIEDER[p.stelle ?? 0], DEFAULT_SETTINGS, LIEDER, { ...p, gesperrtRef }),
      { initialProps: { stelle: 0, zug: 0 } },
    );
    h.rerender({ stelle: 2, zug: 0 });
    laufen(50);
    h.rerender({ stelle: 1, zug: 1 });
    laufen(2000);
    expect(schlaege).toHaveLength(0);
  });

  it.each([
    ['ohne den Schalter', { auto: false }, (s: (n: number, m?: boolean) => void) => s(2)],
    ['beim Zurückblättern', { auto: true }, (s: (n: number, m?: boolean) => void) => s(0)],
    ['innerhalb eines Lieds', { auto: true }, (s: (n: number, m?: boolean) => void) => s(1)],
    [
      'durch Neuaufbau oder Drehen',
      { auto: true },
      (s: (n: number, m?: boolean) => void) => s(2, false),
    ],
  ])('nicht %s', (_, lauf, tu) => {
    const { seite } = oeffne(1, lauf);
    tu(seite);
    laufen(2000);
    expect(schlaege).toHaveLength(0);
  });

  it('ein Blättern im Lied zählt nicht für einen späteren Neuaufbau', () => {
    const { seite } = oeffne(1, { auto: true });
    seite(1);
    laufen(50);
    seite(2, false);
    laufen(2000);
    expect(schlaege).toHaveLength(0);
  });

  it('nicht beim Malen und nicht bei einem Lied ohne Tempo', () => {
    const { seite } = oeffne(0, { auto: true });
    gesperrtRef.current = true;
    seite(1);
    laufen(2000);
    gesperrtRef.current = false;
    seite(3);
    laufen(2000);
    expect(schlaege).toHaveLength(0);
  });

  it('schnell über drei Lieder: genau ein Start, im Tempo des letzten', () => {
    const { seite } = oeffne(0, { auto: true });
    seite(1);
    laufen(100);
    seite(2);
    laufen(6000);
    expect(schlaege).toHaveLength(4);
    expect(abstand()).toBeCloseTo(600, -2);
  });

  it('dasselbe Lied zweimal hintereinander sind zwei Stellen', () => {
    const lieder = [lied(3, 100), lied(3, 100)];
    act(() => setKlickLauf(-1, { ...V, auto: true }));
    const h = renderHook(
      (p: P) => useTempoSteuerung(lieder[0], DEFAULT_SETTINGS, lieder, { ...p, gesperrtRef }),
      { initialProps: { stelle: 0, zug: 0 } },
    );
    h.rerender({ stelle: 1, zug: 1 });
    laufen(4000);
    expect(schlaege).toHaveLength(4);
  });

  it('gilt je Lied: Die Einstellung des NEUEN Lieds entscheidet', () => {
    act(() => {
      setKlickLauf(-1, { ...V, auto: true });
      setKlickLaufEigen(2, true);
      setKlickLauf(2, { ...V, auto: false });
    });
    const { seite } = oeffne(0, { auto: true });
    seite(1);
    laufen(3000);
    expect(schlaege).toHaveLength(0);
    seite(2);
    laufen(3000);
    expect(schlaege).toHaveLength(4);
  });

  it('wer in der Ruhezeit selbst startet, wird nicht wieder gestoppt', () => {
    const { seite, jetzt } = oeffne(0);
    seite(1);
    laufen(100);
    act(() => jetzt().starten());
    laufen(3000);
    expect(schlaege.length).toBeGreaterThanOrEqual(3);
  });
});

describe('Liedwechsel ohne den Schalter', () => {
  it('ein laufender Takt geht im neuen Tempo weiter, ohne neu einzuzählen', () => {
    const { seite, jetzt } = oeffne(0, { danach: 'weiter' });
    act(() => jetzt().starten());
    laufen(3000);
    expect(schlaege.at(-1)?.vor).toBe(false);
    schlaege = [];
    seite(1);
    laufen(LIED_RUHE_MS - 10);
    expect(schlaege).toHaveLength(0); // sofort still, nie im alten Tempo
    laufen(4000);
    expect(schlaege.every((s) => !s.vor)).toBe(true);
    expect(abstand()).toBeCloseTo(1000, -2);
  });

  it('ein laufendes Einzählen endet, auch wenn es danach weitergegangen wäre', () => {
    const { seite, jetzt } = oeffne(0, { danach: 'weiter' });
    act(() => jetzt().starten());
    laufen(700);
    seite(1);
    schlaege = [];
    laufen(100);
    seite(2);
    laufen(3000);
    expect(schlaege).toHaveLength(0);
    expect(jetzt().laeuft).toBe(false);
  });

  it('der neu aufgebaute Seitenstrom stört einen laufenden Takt nicht', () => {
    const { seite, jetzt } = oeffne(1, { takte: 0 });
    act(() => jetzt().starten());
    laufen(1500);
    seite(null, false);
    seite(1, false);
    laufen(2000);
    const abstaende = schlaege.slice(1).map((s, i) => s.ms - schlaege[i].ms);
    expect(abstaende.every((a) => Math.abs(a - 1000) < 30)).toBe(true);
  });
});

describe('Starten, Stoppen, Tempo', () => {
  it('der erste Schlag kommt sofort und mit Ton – auch wenn der Ausgang erst geweckt wird', () => {
    const { jetzt } = oeffne(0, { ton: true });
    const los = audio.jetzt;
    act(() => jetzt().starten());
    laufen(3000);
    expect(audio.klicks).toHaveLength(4);
    expect(audio.klicks[0].hz).toBe(1600);
    expect(audio.klicks[0].ms - los).toBeLessThan(300);
    expect(Math.abs(schlaege[0].ms - audio.klicks[0].ms)).toBeLessThanOrEqual(25);
  });

  it('mit Funk-Kopfhörern: Auch die erste Eins ist zugleich zu hören und zu sehen', () => {
    audio.verzoegerung = 0.2;
    const { jetzt } = oeffne(0, { ton: true, takte: 0 });
    act(() => jetzt().starten());
    laufen(1000);
    act(() => jetzt().stoppen());
    schlaege = [];
    audio.klicks = [];
    act(() => jetzt().starten()); // der Ausgang ist jetzt schon wach
    laufen(1000);
    expect(Math.abs(schlaege[0].ms - audio.klicks[0].ms)).toBeLessThanOrEqual(25);
  });

  it('Länge, „danach“ und „Nur für dieses Lied“ beenden den Lauf; ein Signal nicht', () => {
    const { jetzt } = oeffne(0, { takte: 0 });
    const los = () => (act(() => jetzt().starten()), expect(jetzt().laeuft).toBe(true));
    los();
    act(() => jetzt().setSoLaeuft({ ...jetzt().soLaeuft, rand: true }));
    expect(jetzt().laeuft).toBe(true);
    act(() => jetzt().setSoLaeuft({ ...jetzt().soLaeuft, takte: 1 }));
    expect(jetzt().laeuft).toBe(false);
    los();
    act(() => jetzt().setSoLaeuft({ ...jetzt().soLaeuft, danach: 'weiter' }));
    expect(jetzt().laeuft).toBe(false);
    los();
    act(() => jetzt().setNurDiesesLied(true));
    expect(jetzt().laeuft).toBe(false);
  });

  it('20 schnelle Rasten am Rad: Der Takt beginnt nur EINMAL neu, ohne neu einzuzählen', () => {
    const { jetzt } = oeffne(0, { danach: 'weiter' });
    act(() => jetzt().starten());
    laufen(3000);
    schlaege = [];
    for (let i = 1; i <= 20; i++) {
      act(() => jetzt().setTempoWert(120 + i));
      laufen(25);
    }
    laufen(TEMPO_RUHE_MS + 2000);
    expect(schlaege.some((s) => s.vor)).toBe(false);
    expect(schlaege.slice(1).filter((s) => s.imTakt === 0 && s.ms > 0).length).toBeLessThanOrEqual(
      3,
    );
    expect(abstand()).toBeCloseTo(60_000 / 140, -2);
  });

  it('eine andere Zählweise gilt sofort', () => {
    const { seite, jetzt } = oeffne(0, { takte: 0 });
    act(() => jetzt().starten());
    laufen(1000);
    seite(0, false, { set: { ...DEFAULT_SETTINGS, zaehlweise: 2 } });
    schlaege = [];
    laufen(3000);
    expect(abstand()).toBeCloseTo(1000, -2);
  });

  it('ein verstelltes Tempo gehört nur zu diesem Lied', () => {
    const { seite, jetzt } = oeffne(0);
    act(() => jetzt().setTempoWert(150));
    expect(jetzt().wirksamesTempo).toBe(150);
    seite(1);
    expect(jetzt().wirksamesTempo).toBe(60);
    seite(0);
    expect(jetzt().wirksamesTempo).toBe(120);
  });
});

describe('Ton-Ausgang – nur wecken, wenn er gebraucht wird', () => {
  const geste = () => act(() => void window.dispatchEvent(new Event('touchend')));

  it('Vorgabe: Gesten auf dem Blatt erzeugen keinen Ausgang', () => {
    oeffne(0);
    geste();
    expect(audio.kontexte).toHaveLength(0);
  });

  it('mit Ton und Schalter: Die Geste beim Blättern weckt ihn, der Start danach klingt', () => {
    const { seite, unmount } = oeffne(0, { ton: true, auto: true });
    geste();
    seite(1);
    laufen(5000);
    expect(audio.klicks).toHaveLength(4);
    geste();
    seite(2);
    laufen(4000);
    expect(audio.klicks).toHaveLength(8);
    expect(audio.kontexte).toHaveLength(1);
    unmount();
    expect(audio.kontexte[0].state).toBe('closed');
  });

  it('ohne erlaubten Ton läuft das Sichtbare trotzdem', () => {
    audio.erlaubt = false;
    const { seite } = oeffne(0, { ton: true, auto: true });
    seite(1);
    laufen(6000);
    expect(schlaege).toHaveLength(4);
    expect(audio.klicks).toHaveLength(0);
  });

  it('ein laufender Takt behält seinen Ton über den Liedwechsel', () => {
    const { seite, jetzt } = oeffne(0, { ton: true, takte: 0 });
    act(() => jetzt().starten());
    laufen(1000);
    const vorher = audio.klicks.length;
    seite(1);
    laufen(3000);
    expect(audio.kontexte).toHaveLength(1);
    expect(audio.klicks.length).toBeGreaterThan(vorher + 1);
  });
});
