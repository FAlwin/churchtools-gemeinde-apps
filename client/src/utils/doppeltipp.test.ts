// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DOPPELTIPP_ABSTAND_PX,
  DOPPELTIPP_HALTEN_MS,
  DOPPELTIPP_MS,
  doppeltippErkennen,
  NACHKLICK_MS,
  nachklickSchlucken,
  tippZone,
} from './doppeltipp';

/**
 * Doppeltipp in die Mitte (21.12.2026). Fake-Timer sind Pflicht: Mit echten Timern löste das Zeitfenster den
 * einfachen Tipp von selbst aus, und ein Test „nur einmal umgeschaltet“ wäre auch ohne die Erkennung grün.
 */
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.runOnlyPendingTimers(); // eine Klick-Sperre aus dem Test darf nicht in den nächsten hängen
  vi.useRealTimers();
});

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

  it('das Zeitfenster gilt bis zum AUFSETZEN des zweiten Fingers, nicht bis zum Loslassen (iPad, 21.12.2026)', () => {
    // Vorher lief es bis zum Loslassen: Die Zeit, die der Finger auf dem Glas lag, ging davon ab.
    const { einzel, doppel, e } = erkenner();
    e.tipp(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_MS - 50);
    e.runter(110, 105); // rechtzeitig aufgesetzt …
    vi.advanceTimersByTime(150); // … und erst nach dem Fenster losgelassen
    expect(e.tipp(110, 105)).toBe(true);
    expect(doppel).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(einzel).not.toHaveBeenCalled();
  });

  it('nach dem Fenster aufgesetzt sind es zwei einfache Tipps', () => {
    const { einzel, doppel, e } = erkenner();
    e.tipp(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_MS + 1);
    e.runter(100, 100);
    expect(e.tipp(100, 100)).toBe(false);
    vi.advanceTimersByTime(DOPPELTIPP_MS);
    expect(einzel).toHaveBeenCalledTimes(2);
    expect(doppel).not.toHaveBeenCalled();
  });

  it('bleibt der zweite Finger zu lange liegen, gilt der erste als einfacher Tipp', () => {
    const { einzel, doppel, e } = erkenner();
    e.tipp(100, 100);
    e.runter(100, 100);
    vi.advanceTimersByTime(DOPPELTIPP_HALTEN_MS);
    expect(einzel).toHaveBeenCalledTimes(1);
    expect(e.tipp(100, 100)).toBe(false); // das Loslassen danach ist ein neuer erster Tipp
    expect(doppel).not.toHaveBeenCalled();
  });

  it('setzt der zweite Finger weit weg auf, zählt der erste sofort', () => {
    const { einzel, e } = erkenner();
    e.tipp(100, 100);
    e.runter(100 + DOPPELTIPP_ABSTAND_PX + 1, 100);
    expect(einzel).toHaveBeenCalledTimes(1);
  });

  it('der zweite Tipp darf bis zum Abstand danebenliegen', () => {
    const { doppel, e } = erkenner();
    e.tipp(100, 100);
    e.runter(100 + DOPPELTIPP_ABSTAND_PX, 100);
    expect(e.tipp(100 + DOPPELTIPP_ABSTAND_PX, 100)).toBe(true);
    expect(doppel).toHaveBeenCalledTimes(1);
  });

  it('am iPad liegt der zweite Finger oft 1 cm daneben – 70 px sind noch ein Doppeltipp (40 px waren zu eng)', () => {
    const { doppel, e } = erkenner();
    e.tipp(500, 400);
    expect(e.tipp(560, 435)).toBe(true); // rund 69 px
    expect(doppel).toHaveBeenCalledTimes(1);
  });

  it('Aufsetzen ohne wartenden Tipp tut nichts', () => {
    const { einzel, doppel, e } = erkenner();
    e.runter(100, 100);
    vi.advanceTimersByTime(1000);
    expect(einzel).not.toHaveBeenCalled();
    expect(doppel).not.toHaveBeenCalled();
  });
});

describe('nachklickSchlucken', () => {
  it('schluckt eine Weile jeden Klick auf der Seite – danach kommen Klicks wieder an', () => {
    const knopf = document.createElement('button');
    document.body.append(knopf);
    const geklickt = vi.fn();
    knopf.addEventListener('click', geklickt);
    nachklickSchlucken();
    knopf.click();
    expect(geklickt).not.toHaveBeenCalled();
    vi.advanceTimersByTime(NACHKLICK_MS);
    knopf.click();
    expect(geklickt).toHaveBeenCalledTimes(1);
    knopf.remove();
  });
});
