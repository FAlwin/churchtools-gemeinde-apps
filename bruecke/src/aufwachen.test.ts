import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aufwachen, LUECKE_MS, TAKT_MS } from './aufwachen';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('aufwachen – Ruhezustand an einer Lücke im Takt erkennen', () => {
  it('meldet nur eine Lücke ab LUECKE_MS, nicht den normalen Takt', () => {
    let uhr = 0;
    const gemeldet: number[] = [];
    const aus = aufwachen(
      (p) => gemeldet.push(p),
      () => uhr,
    );
    for (let i = 0; i < 10; i++) {
      uhr += TAKT_MS;
      vi.advanceTimersByTime(TAKT_MS);
    }
    expect(gemeldet).toEqual([]);
    // Der Rechner schläft: die Uhr springt, der Takt kommt einmal verspätet.
    uhr += LUECKE_MS;
    vi.advanceTimersByTime(TAKT_MS);
    expect(gemeldet).toEqual([LUECKE_MS]);
    aus();
    uhr += LUECKE_MS * 2;
    vi.advanceTimersByTime(TAKT_MS);
    expect(gemeldet).toHaveLength(1);
  });
});
