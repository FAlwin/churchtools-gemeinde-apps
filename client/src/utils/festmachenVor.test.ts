import { describe, expect, it, vi } from 'vitest';
import { aendertSich, festmachenVorStil } from './festmachenVor';

/** Welche Lieder vor einer Änderung festgemacht werden – und wann gar keines. */
const HEFT = [{ id: 1 }, { id: 2 }, { id: 1 }, { id: 3 }];

describe('festmachenVorStil', () => {
  it('macht bei einem Wert für ein Lied nur das gewählte fest', () => {
    const f = vi.fn();
    festmachenVorStil(f, HEFT, 2, false);
    expect(f.mock.calls).toEqual([[2]]);
  });

  it('macht bei Werten für alle jedes Lied des Hefts einmal fest', () => {
    const f = vi.fn();
    festmachenVorStil(f, HEFT, 2, true);
    expect(f.mock.calls).toEqual([[1], [2], [3]]);
  });

  it('tut nichts, solange keine Seiten da sind', () => {
    expect(() => festmachenVorStil(null, HEFT, 1, true)).not.toThrow();
  });
});

describe('aendertSich', () => {
  const alt = { fontSize: 20, secShift: { 1: 2 } as Record<number, number> };

  it('erkennt denselben Wert, auch bei verschachtelten', () => {
    expect(aendertSich(alt, { fontSize: 20 })).toBe(false);
    expect(aendertSich(alt, { secShift: { 1: 2 } })).toBe(false);
  });

  it('erkennt jede Abweichung', () => {
    expect(aendertSich(alt, { fontSize: 22 })).toBe(true);
    expect(aendertSich(alt, { fontSize: 20, secShift: {} })).toBe(true);
    expect(aendertSich(undefined, { fontSize: 20 })).toBe(true);
  });
});
