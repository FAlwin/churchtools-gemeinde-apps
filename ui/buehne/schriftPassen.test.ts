import { describe, expect, it } from 'vitest';
import { groessteSchrift, SCHRIFT_MAX, SCHRIFT_MIN } from './schriftPassen';

describe('groessteSchrift', () => {
  it('findet die größte Schrift, die passt – auf ein Zehntel abgerundet', () => {
    expect(groessteSchrift((px) => px <= 123.47)).toBe(123.4);
  });
  it('nimmt das Größte, wenn alles passt', () => {
    expect(groessteSchrift(() => true)).toBe(SCHRIFT_MAX);
  });
  it('bleibt beim Kleinsten, wenn nichts passt', () => {
    expect(groessteSchrift(() => false)).toBe(SCHRIFT_MIN);
  });
  it('fragt nur wenige Male (Binärsuche, keine Schleife über alle Größen)', () => {
    let n = 0;
    groessteSchrift((px) => (n++, px <= 50));
    expect(n).toBeLessThanOrEqual(15);
  });
});
