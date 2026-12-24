// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useTempoSteuerung } from './useTempoSteuerung';
import type { SetlistSong } from '@shared/types/index';
import { DEFAULT_SETTINGS } from '../utils/chartSettings';

/**
 * Der Klick ZUSAMMEN mit seiner Steuerung: Den Nullpunkt des Rasters setzt `useTempoSteuerung` erst im Durchlauf nach
 * dem Antippen. Ein Test am Klick allein sieht das nicht – dort fiel Schlag 0 weg und das Einzählen begann einen
 * ganzen Takt zu spät (gefunden bei K2).
 */
let uhr = 10;
let zeiten: number[] = [];

/** Audio-Uhr wie im Browser: Jeder neue Kontext fängt bei null an. */
let kontexteGesamt = 0;
let ausgang = { gain: { value: 1 } };
class FakeAudioContext {
  private null = uhr;
  constructor() {
    kontexteGesamt++;
  }
  get currentTime() {
    return uhr - this.null;
  }
  destination = {};
  resume = vi.fn();
  close = () => Promise.resolve();
  createGain() {
    const knoten = {
      gain: { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: (z: unknown) => {
        // Nur der gemeinsame Ausgang hängt direkt am Lautsprecher – an ihm hängt die Lautstärke.
        if (z === this.destination) ausgang = knoten;
        return z;
      },
    };
    return knoten;
  }
  createOscillator() {
    const beginn = this.null;
    return {
      frequency: { value: 0 },
      connect: (z: unknown) => z,
      start: (t: number) => zeiten.push(beginn + t - 10),
      stop: vi.fn(),
    };
  }
}

beforeEach(() => {
  uhr = 10;
  zeiten = [];
  localStorage.clear();
  vi.useFakeTimers();
  vi.spyOn(performance, 'now').mockImplementation(() => uhr * 1000);
  vi.stubGlobal('AudioContext', FakeAudioContext);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const lied = { id: 1, bpm: 120, timeSig: '4/4' } as SetlistSong;

describe('useTempoSteuerung – der Klick beginnt sofort', () => {
  it.each(['einzaehlen', 'dauerhaft'] as const)('%s: kein Takt Stille am Anfang', (modus) => {
    const { result } = renderHook(() => useTempoSteuerung(lied, DEFAULT_SETTINGS));
    act(() => result.current.setKlickModus(modus));
    for (let i = 0; i < 60; i++) {
      uhr += 0.025;
      act(() => void vi.advanceTimersByTime(25));
    }
    // Der allererste Eintrag gehört zum sofort wieder geschlossenen ersten Aufbau (Raster noch unbekannt); der
    // zweite ist Schlag 0 im Raster, der dritte einen Schlag (0,5 s) danach.
    expect(zeiten[1]).toBeLessThan(0.1);
    expect(zeiten[2]).toBeCloseTo(0.5, 2);
  });
});

describe('useTempoSteuerung – Drehrad und „Folgt dem Ablauf“ (K3/K4)', () => {
  const schritte = (n: number) => {
    for (let i = 0; i < n; i++) {
      uhr += 0.025;
      act(() => void vi.advanceTimersByTime(25));
    }
  };

  it('20 schnelle Rasten bauen den Klick nur EINMAL neu auf', () => {
    const { result } = renderHook(() => useTempoSteuerung(lied, DEFAULT_SETTINGS));
    act(() => result.current.setKlickModus('dauerhaft'));
    schritte(20);
    const vorher = kontexteGesamt;
    for (let i = 1; i <= 20; i++) {
      act(() => result.current.setTempoWert(120 + i));
      schritte(1);
    }
    expect(kontexteGesamt).toBe(vorher);
    schritte(20);
    // Neues Tempo und neues Raster kommen in zwei Durchläufen an – nicht in zwanzig.
    expect(kontexteGesamt - vorher).toBeLessThanOrEqual(2);
    expect(result.current.klickTempo).toBe(140);
  });

  it('folgt: das neue Lied bringt sein Tempo mit; aus: das Tempo bleibt, „Zurücksetzen“ holt das des Lieds', () => {
    const zweites = { id: 2, bpm: 90, timeSig: '4/4' } as SetlistSong;
    const { result, rerender } = renderHook(
      (s: SetlistSong) => useTempoSteuerung(s, DEFAULT_SETTINGS),
      {
        initialProps: lied,
      },
    );
    act(() => result.current.setFolgt(false));
    rerender(zweites);
    expect(result.current.wirksamesTempo).toBe(120);
    act(() => result.current.setTempoWert(null));
    expect(result.current.wirksamesTempo).toBe(90);
    act(() => result.current.setFolgt(true));
    rerender(lied);
    expect(result.current.wirksamesTempo).toBe(120);
  });

  it('Liedwechsel bei verstelltem Tempo: das neue Lied klickt NIE mit dem alten Tempo', () => {
    const zweites = { id: 2, bpm: 90, timeSig: '4/4' } as SetlistSong;
    const gesehen: [number, number | null, number | null][] = [];
    const { result, rerender } = renderHook(
      (s: SetlistSong) => {
        const t = useTempoSteuerung(s, DEFAULT_SETTINGS);
        gesehen.push([s.id, t.klickTempo, t.wirksamesTempo]);
        return t;
      },
      { initialProps: lied },
    );
    act(() => result.current.setKlickModus('dauerhaft'));
    act(() => result.current.setTempoWert(150));
    schritte(20);
    gesehen.length = 0;
    rerender(zweites);
    schritte(20);
    expect(gesehen.filter(([, klick, wirksam]) => klick !== 90 || wirksam !== 90)).toEqual([]);
  });

  it('Ton aus: Puls und Blitz gehen mit an, der laufende Klick wird nur stumm – ohne Neustart', () => {
    const { result } = renderHook(() => useTempoSteuerung(lied, DEFAULT_SETTINGS));
    act(() => result.current.setKlickModus('dauerhaft'));
    schritte(20);
    const vorher = [kontexteGesamt, result.current.taktStart];
    act(() => result.current.setTon(false));
    schritte(20);
    expect(result.current).toMatchObject({ bpmPulse: true, blitz: true, ton: false });
    expect([kontexteGesamt, result.current.taktStart]).toEqual(vorher);
    expect(ausgang.gain.value).toBe(0);
    act(() => result.current.setBlitz(false));
    expect(result.current.blitz).toBe(false);
    act(() => result.current.setTon(true));
    expect(ausgang.gain.value).toBe(1);
    expect(result.current.lautstaerke).toBe(70);
  });

  it('„Ton aus“ ist gemerkt: Nach dem Neuöffnen blinkt nichts, aber „Los“ ist sichtbar und stumm', () => {
    localStorage.setItem('worship:klick-ton', 'aus');
    const { result } = renderHook(() => useTempoSteuerung(lied, DEFAULT_SETTINGS));
    expect(result.current).toMatchObject({ ton: false, bpmPulse: false, blitz: false });
    act(() => result.current.setKlickModus('dauerhaft'));
    schritte(5);
    expect(result.current).toMatchObject({ bpmPulse: true, blitz: true });
    expect(ausgang.gain.value).toBe(0);
  });

  it('die Betonung kommt aus den Lied-Einstellungen; passt ihre Länge nicht, gilt die Vorgabe', () => {
    const { result, rerender } = renderHook(
      (betonung: (0 | 1 | 2)[]) => useTempoSteuerung(lied, { ...DEFAULT_SETTINGS, betonung }),
      { initialProps: [2, 0, 2, 0] },
    );
    expect(result.current.betonungen).toEqual([2, 0, 2, 0]);
    rerender([0, 0]);
    expect(result.current.betonungen).toEqual([2, 1, 1, 1]);
  });
});
