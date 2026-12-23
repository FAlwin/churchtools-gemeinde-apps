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
class FakeAudioContext {
  private null = uhr;
  get currentTime() {
    return uhr - this.null;
  }
  destination = {};
  resume = vi.fn();
  close = () => Promise.resolve();
  createGain() {
    return {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: (z: unknown) => z,
    };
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
