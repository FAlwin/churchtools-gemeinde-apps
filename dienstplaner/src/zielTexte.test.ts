import { describe, expect, it } from 'vitest';
import { folgeGrund } from './zielTexte';

describe('folgeGrund (Z1-2)', () => {
  it('Einzahl bei genau einem Termin, sonst Mehrzahl', () => {
    const f = { davor: 1, danach: 0, laenge: 2, plus: false };
    expect(folgeGrund(f, 1)).toBe('schon 1 Termin in Folge (höchstens 1)');
    expect(folgeGrund({ ...f, plus: true }, 1)).toBe('schon 1+ Termine in Folge (höchstens 1)');
    expect(folgeGrund({ ...f, davor: 2, laenge: 3 }, 2)).toBe(
      'schon 2 Termine in Folge (höchstens 2)',
    );
    expect(folgeGrund({ ...f, davor: 0, danach: 1 }, 1)).toBe(
      'wären 2 Termine in Folge (höchstens 1)',
    );
  });
});
