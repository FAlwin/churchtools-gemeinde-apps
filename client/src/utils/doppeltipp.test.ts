import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOPPELTIPP_MS, doppeltippErkennen, tippZone } from './doppeltipp';

/**
 * Doppeltipp in die Mitte (21.12.2026). Fake-Timer sind Pflicht: Mit echten Timern löste das Zeitfenster den
 * einfachen Tipp von selbst aus, und ein Test „nur einmal umgeschaltet“ wäre auch ohne die Erkennung grün.
 */
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function erkenner() {
  const einzel = vi.fn();
  const doppel = vi.fn();
  return { einzel, doppel, e: doppeltippErkennen({ einzel, doppel }) };
}

describe('tippZone', () => {
  it('teilt in Rand links, Mitte, Rand rechts (je 18 %)', () => {
    expect(tippZone(0.1)).toBe('links');
    expect(tippZone(0.18)).toBe('mitte');
    expect(tippZone(0.5)).toBe('mitte');
    expect(tippZone(0.82)).toBe('mitte');
    expect(tippZone(0.9)).toBe('rechts');
  });
});

describe('doppeltippErkennen', () => {
  it('ein einfacher Tipp wirkt erst nach dem Zeitfenster', () => {
    const { einzel, doppel, e } = erkenner();
    e.tipp(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_MS - 1);
    expect(einzel).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(einzel).toHaveBeenCalledTimes(1);
    expect(doppel).not.toHaveBeenCalled();
  });

  it('zwei Tipps im Zeitfenster an fast derselben Stelle sind ein Doppeltipp – und KEIN einfacher', () => {
    const { einzel, doppel, e } = erkenner();
    expect(e.tipp(100, 100)).toBe(false);
    vi.advanceTimersByTime(DOPPELTIPP_MS - 50);
    expect(e.tipp(120, 110)).toBe(true); // meldet: hat geschlossen
    expect(doppel).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(einzel).not.toHaveBeenCalled();
  });

  it('nach dem Zeitfenster sind es zwei einfache Tipps', () => {
    const { einzel, doppel, e } = erkenner();
    e.tipp(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_MS);
    e.tipp(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_MS);
    expect(einzel).toHaveBeenCalledTimes(2);
    expect(doppel).not.toHaveBeenCalled();
  });

  it('liegt der zweite Tipp zu weit weg, zählt der erste sofort und der zweite wartet von vorn', () => {
    const { einzel, doppel, e } = erkenner();
    e.tipp(100, 100);
    e.tipp(300, 100);
    expect(einzel).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(DOPPELTIPP_MS);
    expect(einzel).toHaveBeenCalledTimes(2);
    expect(doppel).not.toHaveBeenCalled();
  });

  it('abbrechen lässt einen wartenden Tipp ohne Wirkung verfallen', () => {
    const { einzel, doppel, e } = erkenner();
    e.tipp(100, 100);
    e.abbrechen();
    vi.advanceTimersByTime(1000);
    e.tipp(100, 100); // ein neuer Tipp nach dem Abbrechen ist wieder ein erster
    expect(doppel).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DOPPELTIPP_MS);
    expect(einzel).toHaveBeenCalledTimes(1);
  });
});
