// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type React from 'react';
import { usePageNavigation } from './usePageNavigation';

/**
 * #319: Der Hook war ungetestet, obwohl er die Bedienung des Liedblatts trägt – und mit dem Vollbild
 * kam eine dritte Bedeutung des Tipps dazu.
 *
 * Geprüft wird vor allem, was sich gegenseitig ausschließen muss:
 *  - **Der Rand blättert, die Mitte nicht.** Ein Tipp am Rand darf die Leisten nicht umschalten.
 *  - **Im Zeichenmodus passiert gar nichts** – dort gehört der Finger dem Stift.
 *  - **Nach einem Touch wird der nachgereichte Klick verworfen.** iOS schickt beides; ohne die
 *    Sperre würde jede Bedienung doppelt ausgeführt.
 */
const BREITE = 1000;

/** Ein Element, dessen Maße feststehen – der Hook rechnet die Zone aus der Breite. */
function flaeche(): HTMLElement {
  const el = document.createElement('div');
  el.getBoundingClientRect = () =>
    ({ left: 0, width: BREITE, top: 0, height: 500, right: BREITE, bottom: 500 }) as DOMRect;
  return el;
}

function starte(over: Partial<Parameters<typeof usePageNavigation>[0]> = {}) {
  const args = {
    pageIndex: 2,
    pageCount: 10,
    perView: 1,
    drawMode: false,
    onPageIndex: vi.fn(),
    onActivePage: vi.fn(),
    onMiddleTap: vi.fn(),
    ...over,
  };
  return { ...renderHook(() => usePageNavigation(args)), args };
}

/** Einen Mausklick an der Stelle `anteil` (0..1) der Breite auslösen. */
function klick(
  result: { current: ReturnType<typeof usePageNavigation> },
  anteil: number,
  ziel = flaeche(),
) {
  act(() =>
    result.current.onClick({
      clientX: anteil * BREITE,
      currentTarget: ziel,
    } as unknown as React.MouseEvent),
  );
}

afterEach(() => vi.clearAllMocks());

describe('usePageNavigation – die drei Zonen', () => {
  it('blättert am linken Rand zurück', () => {
    const { result, args } = starte();
    klick(result, 0.1);
    expect(args.onPageIndex).toHaveBeenCalledWith(1);
    expect(args.onMiddleTap).not.toHaveBeenCalled();
  });

  it('blättert am rechten Rand weiter', () => {
    const { result, args } = starte();
    klick(result, 0.9);
    expect(args.onPageIndex).toHaveBeenCalledWith(3);
    expect(args.onMiddleTap).not.toHaveBeenCalled();
  });

  it('schaltet in der Mitte die Leisten um, ohne zu blättern (#319)', () => {
    const { result, args } = starte();
    klick(result, 0.5);
    expect(args.onMiddleTap).toHaveBeenCalledTimes(1);
    expect(args.onPageIndex).not.toHaveBeenCalled();
  });

  it('tut das auch im Hochformat – dort war die Mitte vorher wirkungslos', () => {
    const { result, args } = starte({ perView: 1 });
    klick(result, 0.4);
    expect(args.onMiddleTap).toHaveBeenCalledTimes(1);
    expect(args.onActivePage).not.toHaveBeenCalled();
  });

  /**
   * #421 (03.10.2026): Vorher wählte derselbe Tipp im Querformat zusätzlich die Hälfte – wer das
   * andere Lied wollte, landete im Vollbild. Ausgewählt wird über die Ablauf-Leiste (Scheibe B2).
   */
  it('schaltet im Querformat NUR die Leisten um – eine Hälfte wählt der Tipp nicht mehr', () => {
    const { result, args } = starte({ perView: 2 });
    klick(result, 0.7); // rechte Hälfte, innerhalb der Mitte-Zone
    expect(args.onMiddleTap).toHaveBeenCalledTimes(1);
    expect(args.onActivePage).not.toHaveBeenCalled();
    klick(result, 0.3); // linke Hälfte
    expect(args.onActivePage).not.toHaveBeenCalled();
  });
});

describe('usePageNavigation – Grenzen', () => {
  it('läuft am Anfang nicht nach hinten hinaus', () => {
    const { result, args } = starte({ pageIndex: 0 });
    klick(result, 0.1);
    expect(args.onPageIndex).not.toHaveBeenCalled();
  });

  it('läuft am Ende nicht nach vorn hinaus', () => {
    const { result, args } = starte({ pageIndex: 9, pageCount: 10 });
    klick(result, 0.9);
    expect(args.onPageIndex).not.toHaveBeenCalled();
  });

  it('lässt im Querformat nie eine Seite allein stehen', () => {
    const { result, args } = starte({ perView: 2, pageIndex: 8, pageCount: 10 });
    klick(result, 0.9);
    expect(args.onPageIndex).not.toHaveBeenCalled(); // 8 ist schon die letzte linke Seite
  });
});

describe('usePageNavigation – im Zeichenmodus passiert nichts', () => {
  it('ignoriert Klicks', () => {
    const { result, args } = starte({ drawMode: true });
    klick(result, 0.1);
    klick(result, 0.5);
    expect(args.onPageIndex).not.toHaveBeenCalled();
    expect(args.onMiddleTap).not.toHaveBeenCalled();
  });

  it('ignoriert auch Wischen', () => {
    const { result, args } = starte({ drawMode: true });
    const ziel = flaeche();
    act(() => {
      result.current.onTouchStart({
        touches: [{ clientX: 800, clientY: 100 }],
      } as unknown as React.TouchEvent);
      result.current.onTouchEnd({
        changedTouches: [{ clientX: 200, clientY: 100 }],
        currentTarget: ziel,
      } as unknown as React.TouchEvent);
    });
    expect(args.onPageIndex).not.toHaveBeenCalled();
  });
});

describe('usePageNavigation – Wischen und der nachgereichte Klick', () => {
  /** Wisch von `vonX` nach `nachX` (jeweils absolute Pixel). */
  function wisch(
    result: { current: ReturnType<typeof usePageNavigation> },
    vonX: number,
    nachX: number,
    vonY = 100,
    nachY = 100,
  ) {
    const ziel = flaeche();
    act(() => {
      result.current.onTouchStart({
        touches: [{ clientX: vonX, clientY: vonY }],
      } as unknown as React.TouchEvent);
      result.current.onTouchEnd({
        changedTouches: [{ clientX: nachX, clientY: nachY }],
        currentTarget: ziel,
      } as unknown as React.TouchEvent);
    });
  }

  it('blättert bei einem deutlichen Wisch nach links weiter', () => {
    const { result, args } = starte();
    wisch(result, 800, 200);
    expect(args.onPageIndex).toHaveBeenCalledWith(3);
  });

  it('tut bei einem abgebrochenen Wisch NICHTS – weder blättern noch umschalten', () => {
    // 25 px: zu weit für einen Tipp (<12), zu kurz für einen Wisch (>45).
    const { result, args } = starte();
    wisch(result, 500, 475);
    expect(args.onPageIndex).not.toHaveBeenCalled();
    expect(args.onMiddleTap).not.toHaveBeenCalled();
  });

  it('wertet einen senkrechten Wisch nicht als Blättern', () => {
    const { result, args } = starte();
    wisch(result, 500, 460, 100, 400);
    expect(args.onPageIndex).not.toHaveBeenCalled();
  });

  it('verwirft den Klick, den iOS nach einem Touch nachreicht', () => {
    const { result, args } = starte();
    wisch(result, 500, 500); // Tipp in die Mitte per Touch
    expect(args.onMiddleTap).toHaveBeenCalledTimes(1);
    klick(result, 0.5); // der nachgereichte Klick …
    expect(args.onMiddleTap).toHaveBeenCalledTimes(1); // … darf nicht doppelt schalten
  });

  // Doppeltipp (21.12.2026): Die Chart-Ansicht braucht die Stelle, um zwei Tipps als einen Doppeltipp zu erkennen.
  it('meldet die Stelle eines Tipps in die Mitte', () => {
    const { result, args } = starte();
    wisch(result, 500, 500, 120, 120);
    expect(args.onMiddleTap).toHaveBeenCalledWith(500, 120);
  });

  it('beim Doppeltipp per Touch wird auch der Klick nach dem ZWEITEN Tipp verworfen', () => {
    const { result, args } = starte();
    wisch(result, 500, 500);
    klick(result, 0.5);
    wisch(result, 505, 505);
    klick(result, 0.5);
    expect(args.onMiddleTap).toHaveBeenCalledTimes(2); // zwei Tipps – kein dritter aus einem Klick
  });

  it('verhindert den nachgereichten Klick NUR beim Tipp, der das Blatt schließt', () => {
    // Der Klick käme sonst auf der Seite an, die nach dem Schließen darunter liegt (Ablauf), und öffnete dort ein Lied.
    const onMiddleTap = vi.fn<(x: number, y: number) => boolean | undefined>();
    onMiddleTap.mockReturnValueOnce(false).mockReturnValueOnce(true);
    const { result } = starte({ onMiddleTap });
    const tipp = () => {
      const preventDefault = vi.fn();
      act(() => {
        result.current.onTouchStart({
          touches: [{ clientX: 500, clientY: 100 }],
        } as unknown as React.TouchEvent);
        result.current.onTouchEnd({
          changedTouches: [{ clientX: 500, clientY: 100 }],
          currentTarget: flaeche(),
          preventDefault,
        } as unknown as React.TouchEvent);
      });
      return preventDefault;
    };
    expect(tipp()).not.toHaveBeenCalled(); // erster Tipp: wartet, der Klick darf kommen (wird unten gesperrt)
    expect(tipp()).toHaveBeenCalledTimes(1); // zweiter Tipp schließt: kein Klick
  });

  it('ein zweiter Finger (Zoom) bricht einen wartenden Tipp ab', () => {
    const onTippAbbrechen = vi.fn();
    const { result } = starte({ onTippAbbrechen });
    act(() =>
      result.current.onTouchStart({
        touches: [
          { clientX: 400, clientY: 100 },
          { clientX: 600, clientY: 100 },
        ],
      } as unknown as React.TouchEvent),
    );
    expect(onTippAbbrechen).toHaveBeenCalledTimes(1);
  });

  it('meldet das Aufsetzen eines Fingers mit der Stelle (Doppeltipp-Fenster)', () => {
    const onTippRunter = vi.fn();
    const { result } = starte({ onTippRunter });
    act(() =>
      result.current.onTouchStart({
        touches: [{ clientX: 500, clientY: 120 }],
      } as unknown as React.TouchEvent),
    );
    expect(onTippRunter).toHaveBeenCalledWith(500, 120);
  });
});
