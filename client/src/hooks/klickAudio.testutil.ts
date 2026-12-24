import { act } from '@testing-library/react';
import { vi } from 'vitest';

/**
 * **Eine gestellte Uhr und ein Ton-Ausgang, der nur mitschreibt, was wann klingen SOLL** – für die Tests des Klicks.
 * Der Ausgang hat wie im Browser eine eigene Uhr: Angehalten steht sie, und ohne Berührung bleibt er angehalten
 * (`audio.erlaubt = false`, so verhält sich iOS).
 */
export const audio = {
  /** `performance.now()` in ms. */
  jetzt: 0,
  erlaubt: true,
  /** Der Ausgang meldet „running“, aber seine Uhr steht. */
  steht: false,
  /** Verzögerung bis zum Kopfhörer in Sekunden. */
  verzoegerung: 0,
  kontexte: [] as FakeAudio[],
  /** Geplante Klicks: Zeit am OHR in ms auf der gestellten Uhr. */
  klicks: [] as { ms: number; hz: number; getrennt: () => boolean }[],
};

export class FakeAudio {
  state: 'suspended' | 'running' | 'closed' = 'suspended';
  uhr = 0;
  destination = {};
  outputLatency = audio.verzoegerung;
  ausgaenge: { gain: { value: number }; weg: boolean }[] = [];
  constructor() {
    audio.kontexte.push(this);
  }
  get currentTime() {
    return this.uhr;
  }
  getOutputTimestamp() {
    return { contextTime: this.uhr - audio.verzoegerung, performanceTime: audio.jetzt || 1e-9 };
  }
  resume = vi.fn(() => {
    if (audio.erlaubt) this.state = 'running';
    return Promise.resolve();
  });
  close = vi.fn(() => {
    this.state = 'closed';
    return Promise.resolve();
  });
  createGain() {
    const k = {
      weg: false,
      ziel: null as unknown,
      gain: { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: (z: unknown) => {
        k.ziel = z;
        if (z === this.destination) this.ausgaenge.push(k);
        return z;
      },
      disconnect: () => (k.weg = true),
    };
    return k;
  }
  createOscillator() {
    let huelle: { ziel: unknown } | null = null;
    const o = {
      frequency: { value: 0 },
      connect: (z: { ziel: unknown }) => {
        huelle = z;
        return z;
      },
      start: (t: number) =>
        audio.klicks.push({
          ms: audio.jetzt + (t - this.uhr + audio.verzoegerung) * 1000,
          hz: o.frequency.value,
          getrennt: () => (huelle?.ziel as { weg: boolean }).weg,
        }),
      stop: vi.fn(),
    };
    return o as typeof o & { connect: (z: unknown) => { connect: (x: unknown) => unknown } };
  }
}

export function audioStellen() {
  Object.assign(audio, {
    jetzt: 1000,
    erlaubt: true,
    steht: false,
    verzoegerung: 0,
    kontexte: [],
    klicks: [],
  });
  vi.useFakeTimers();
  vi.spyOn(performance, 'now').mockImplementation(() => audio.jetzt);
  vi.stubGlobal('AudioContext', FakeAudio);
}

export function audioAufraeumen() {
  vi.useRealTimers();
  vi.unstubAllGlobals();
}

/** Zeit verstreichen lassen: Uhr, laufende Ton-Uhren und Timer bewegen sich gemeinsam in 5-ms-Schritten. */
export function laufen(ms: number) {
  for (let i = 0; i < Math.round(ms / 5); i++) {
    audio.jetzt += 5;
    for (const k of audio.kontexte) if (k.state === 'running' && !audio.steht) k.uhr += 0.005;
    act(() => void vi.advanceTimersByTime(5));
  }
}

/** Die hörbaren Zeitpunkte (ms seit `ab`), ohne verworfene Klicks. */
export const gehoert = (ab: number) =>
  audio.klicks.filter((k) => !k.getrennt()).map((k) => Math.round(k.ms - ab));
