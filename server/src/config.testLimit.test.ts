import { describe, expect, it } from 'vitest';
import { pruefeTestLimit } from './config.js';

/** Höhere Limits nur für die e2e-Tests (OSN N4b) – in Produktion bleibt das Limit ein Schutz. */
describe('pruefeTestLimit', () => {
  it('außerhalb der Produktion gilt der Wert', () => {
    expect(pruefeTestLimit('10000', false)).toBe(10000);
    expect(pruefeTestLimit(' 800 ', false)).toBe(800);
  });

  it('in Produktion wird er ignoriert', () => {
    expect(pruefeTestLimit('10000', true)).toBeUndefined();
  });

  it('ohne oder mit unbrauchbarem Eintrag gilt der Standard', () => {
    expect(pruefeTestLimit(undefined, false)).toBeUndefined();
    expect(pruefeTestLimit('  ', false)).toBeUndefined();
    expect(pruefeTestLimit('viel', false)).toBeUndefined();
    expect(pruefeTestLimit('0', false)).toBeUndefined();
    expect(pruefeTestLimit('-5', false)).toBeUndefined();
    expect(pruefeTestLimit('1.5', false)).toBeUndefined();
  });
});
