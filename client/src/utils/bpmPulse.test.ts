import { describe, expect, it } from 'vitest';
import { beatsPerFlash, isPulsable } from './bpmPulse';

/** #145: Was überhaupt ein Tempo ist – und dass nichts schneller als dreimal je Sekunde blitzt (WCAG 2.3.1). */

describe('isPulsable – was überhaupt ein Tempo ist', () => {
  it('nimmt übliche Lied-Tempi an', () => {
    expect(isPulsable(72)).toBe(true);
    expect(isPulsable(140)).toBe(true);
  });

  it('lehnt fehlendes Tempo ab', () => {
    expect(isPulsable(null)).toBe(false);
    expect(isPulsable(undefined)).toBe(false);
  });

  it('lehnt Datenfehler ab, statt ein Stroboskop zu bauen', () => {
    expect(isPulsable(0)).toBe(false);
    expect(isPulsable(-60)).toBe(false);
    expect(isPulsable(5000)).toBe(false);
    expect(isPulsable(Number.NaN)).toBe(false);
    expect(isPulsable(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe('beatsPerFlash – nicht schneller als drei Blitze je Sekunde (WCAG 2.3.1)', () => {
  it('blinkt bei üblichen Tempi auf jedem Schlag', () => {
    expect(beatsPerFlash(72)).toBe(1);
    expect(beatsPerFlash(180)).toBe(1); // genau an der Grenze: 3/s ist noch erlaubt
  });

  it('halbiert oberhalb der Grenze', () => {
    expect(beatsPerFlash(181)).toBe(2);
    expect(beatsPerFlash(240)).toBe(2);
  });

  it('bleibt über den ganzen erlaubten Bereich unter drei Blitzen je Sekunde', () => {
    for (let bpm = 20; bpm <= 300; bpm++) {
      const proSekunde = bpm / beatsPerFlash(bpm) / 60;
      expect(proSekunde).toBeLessThanOrEqual(3);
    }
  });
});
