// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useMitteTipp } from './useMitteTipp';
import { DOPPELTIPP_MS } from '../utils/doppeltipp';

// Fake-Timer: Mit echten Timern erledigte das Zeitfenster die Arbeit, die der Test dem Hook zuschreibt.
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.runOnlyPendingTimers(); // eine Klick-Sperre aus dem Test darf nicht in den nächsten hängen
  vi.useRealTimers();
});

function starte(an: boolean) {
  const einzel = vi.fn();
  const doppel = vi.fn();
  const hook = renderHook(({ an }) => useMitteTipp(an, einzel, doppel), { initialProps: { an } });
  return { einzel, doppel, ...hook };
}

describe('useMitteTipp', () => {
  it('aus: jeder Tipp schaltet sofort – ohne Warten, wie bisher', () => {
    const { einzel, doppel, result } = starte(false);
    result.current.tipp(100, 100);
    result.current.tipp(100, 100);
    expect(einzel).toHaveBeenCalledTimes(2);
    expect(doppel).not.toHaveBeenCalled();
  });

  it('an: ein Tipp wartet, zwei schließen', () => {
    const { einzel, doppel, result } = starte(true);
    result.current.tipp(100, 100);
    expect(einzel).not.toHaveBeenCalled();
    vi.advanceTimersByTime(DOPPELTIPP_MS);
    expect(einzel).toHaveBeenCalledTimes(1);

    result.current.tipp(100, 100);
    result.current.tipp(100, 100);
    expect(doppel).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(einzel).toHaveBeenCalledTimes(1);
  });

  it('wird es abgeschaltet (Malen beginnt), verfällt ein wartender Tipp', () => {
    const { einzel, doppel, result, rerender } = starte(true);
    result.current.tipp(100, 100);
    rerender({ an: false });
    vi.advanceTimersByTime(1000);
    expect(einzel).not.toHaveBeenCalled();
    expect(doppel).not.toHaveBeenCalled();
  });

  it('beim Verlassen der Ansicht verfällt ein wartender Tipp', () => {
    const { einzel, result, unmount } = starte(true);
    result.current.tipp(100, 100);
    unmount();
    vi.advanceTimersByTime(1000);
    expect(einzel).not.toHaveBeenCalled();
  });

  it('abbrechen (zweiter Finger) lässt den wartenden Tipp verfallen', () => {
    const { einzel, result } = starte(true);
    result.current.tipp(100, 100);
    result.current.abbrechen();
    vi.advanceTimersByTime(1000);
    expect(einzel).not.toHaveBeenCalled();
  });

  it('reicht das Aufsetzen an die Erkennung weiter (Fenster bis zum Aufsetzen)', () => {
    const { einzel, doppel, result } = starte(true);
    result.current.tipp(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_MS - 50);
    result.current.runter(100, 100);
    vi.advanceTimersByTime(150);
    result.current.tipp(100, 100);
    expect(doppel).toHaveBeenCalledTimes(1);
    expect(einzel).not.toHaveBeenCalled();
  });

  it('nach dem Schließen per Doppeltipp kommt der nachgereichte Klick nicht an', () => {
    const { doppel, result } = starte(true);
    const knopf = document.createElement('button');
    document.body.append(knopf);
    const geklickt = vi.fn();
    knopf.addEventListener('click', geklickt);
    result.current.tipp(100, 100);
    result.current.tipp(100, 100);
    expect(doppel).toHaveBeenCalledTimes(1);
    knopf.click(); // der Klick des zweiten Tipps, auf dem Ablauf darunter
    expect(geklickt).not.toHaveBeenCalled();
    knopf.remove();
  });

  it('ein einfacher Tipp sperrt keine Klicks', () => {
    const { result } = starte(true);
    const knopf = document.createElement('button');
    document.body.append(knopf);
    const geklickt = vi.fn();
    knopf.addEventListener('click', geklickt);
    result.current.tipp(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_MS);
    knopf.click();
    expect(geklickt).toHaveBeenCalledTimes(1);
    knopf.remove();
  });
});
