import { describe, it, expect } from 'vitest';
import { leisteEng, leistenSpalten } from './leistenSpalten';

describe('leistenSpalten (#633)', () => {
  it('genug Höhe (Handy hochkant, iPad): eine Spalte wie bisher', () => {
    expect(leistenSpalten(900)).toBe(1);
    expect(leistenSpalten(546)).toBe(1); // iPad mini quer
    expect(leistenSpalten(525)).toBe(1);
  });

  it('mittlere Höhe: zwei Spalten', () => {
    expect(leistenSpalten(524)).toBe(2);
    expect(leistenSpalten(445)).toBe(2); // 1024 × 768 quer
    expect(leistenSpalten(310)).toBe(2);
  });

  it('Handy quer (812 × 375 → 231 px Malfläche): drei Spalten', () => {
    expect(leistenSpalten(231)).toBe(3);
    expect(leistenSpalten(212)).toBe(3);
  });

  it('noch niedriger: vier Spalten', () => {
    expect(leistenSpalten(211)).toBe(4);
    expect(leistenSpalten(120)).toBe(4);
  });
});

describe('leisteEng (mit „Notizen von …“)', () => {
  it('rückt nur zusammen, wenn eine Spalte sonst nicht passt', () => {
    expect(leisteEng(540, true)).toBe(true); // iPad quer
    expect(leisteEng(620, true)).toBe(false);
    expect(leisteEng(540, false)).toBe(false); // ohne den Knopf wie bisher
    expect(leisteEng(500, true)).toBe(false); // zwei Spalten
  });
});
