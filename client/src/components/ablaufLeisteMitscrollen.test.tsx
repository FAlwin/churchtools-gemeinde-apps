// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { AblaufLeiste } from './AblaufLeiste';
import { leistenZiel } from '../utils/leistenZiel';

/**
 * **Die Leiste scrollt auch das sichtbare Lied herein** (#1260, Alwin 03.12.2026: Querformat, links Lied 3, rechts das letzte
 * Lied 4 – sein Reiter stand halb abgeschnitten als „4 In Wei…“). Vorher zählte beim Mitscrollen nur das gewählte Lied.
 */
afterEach(cleanup);

describe('leistenZiel', () => {
  const breite = 500;

  it('bleibt, wenn gewähltes und sichtbares Lied schon ganz zu sehen sind', () => {
    expect(
      leistenZiel({ links: 100, rechts: 200 }, [{ links: 210, rechts: 300 }], 0, breite),
    ).toBeNull();
  });

  it('scrollt nach rechts, bis das sichtbare Lied rechts daneben ganz zu sehen ist', () => {
    // Gewählt 300–450 ist zu sehen, das sichtbare 460–620 ragt über 500 − 24 hinaus.
    expect(leistenZiel({ links: 300, rechts: 450 }, [{ links: 460, rechts: 620 }], 0, breite)).toBe(
      620 + 24 - breite,
    );
  });

  it('scrollt nach links zum gewählten Lied, wie bisher', () => {
    expect(leistenZiel({ links: 50, rechts: 150 }, [{ links: 50, rechts: 150 }], 400, breite)).toBe(
      26,
    );
  });

  it('passen beide nicht hinein, bleibt das gewählte ganz zu sehen – der Rest so weit es geht', () => {
    // Gemessen im Demo-Querformat (760 px): gewählt 224–595, sichtbar 604–665, Leiste 451 px.
    expect(leistenZiel({ links: 224, rechts: 595 }, [{ links: 604, rechts: 665 }], 200, 451)).toBe(
      224,
    );
    // Ist das sichtbare Lied sehr breit, geht das gewählte vor: Sein Anfang bleibt am linken Rand.
    expect(
      leistenZiel({ links: 600, rechts: 900 }, [{ links: 910, rechts: 1300 }], 0, breite),
    ).toBe(600);
    // Steht nur das gewählte (breiter als die Leiste) – links ausgerichtet wie bisher.
    expect(leistenZiel({ links: 600, rechts: 1200 }, [], 0, breite)).toBe(576);
    expect(leistenZiel({ links: 600, rechts: 1200 }, [], 576, breite)).toBeNull();
  });

  it('nie unter 0 – und am linken Anschlag bleibt sie', () => {
    expect(leistenZiel({ links: 10, rechts: 80 }, [], 200, breite)).toBe(0);
    expect(leistenZiel({ links: 10, rechts: 80 }, [], 0, breite)).toBeNull();
  });
});

describe('AblaufLeiste: Mitscrollen im Bauteil', () => {
  const lieder = [0, 1, 2, 3].map((idx) => ({ idx, titel: `Lied ${idx + 1}` }));
  // jsdom rechnet kein Layout: Jedes Lied ist 200 px breit, die Leiste 500 px.
  const lage = (el: HTMLElement) => Number(el.dataset.lied ?? 0) * 200;

  function aufbauen(gewaehlt: number, sichtbar: number[]) {
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return lage(this);
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
    const scrollTo = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      value: scrollTo,
      configurable: true,
    });
    const props = (g: number, s: number[]) => ({
      lieder,
      mitNummer: true,
      sichtbar: new Set(s),
      gewaehlt: g,
      info: null,
      menuOffen: false,
      liedFensterOffen: false,
      onTipp: () => {},
    });
    const r = render(<AblaufLeiste {...props(gewaehlt, sichtbar)} />);
    return {
      scrollTo,
      neu: (g: number, s: number[]) => r.rerender(<AblaufLeiste {...props(g, s)} />),
    };
  }

  afterEach(() => {
    vi.restoreAllMocks();
    delete (HTMLElement.prototype as { scrollTo?: unknown }).scrollTo;
  });

  it('Querformat: gewählt Lied 3, sichtbar Lied 3 + 4 → scrollt bis Lied 4 ganz zu sehen ist', () => {
    const { scrollTo } = aufbauen(2, [2, 3]);
    // Lied 4 endet bei 800 → 800 + 24 − 500.
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 324, behavior: 'smooth' });
  });

  it('eine neue, gleiche Menge der sichtbaren Lieder scrollt nicht noch einmal (Wischen von Hand bleibt)', () => {
    const { scrollTo, neu } = aufbauen(2, [2, 3]);
    const vorher = scrollTo.mock.calls.length;
    neu(2, [3, 2]);
    expect(scrollTo.mock.calls.length).toBe(vorher);
  });

  it('kommt nur ein Lied neu ins Bild (gewählt bleibt), scrollt die Leiste mit', () => {
    const { scrollTo, neu } = aufbauen(1, [1]);
    scrollTo.mockClear();
    neu(1, [1, 2]);
    // Lied 3 endet bei 600 → 600 + 24 − 500.
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 124, behavior: 'smooth' });
  });
});
