import { describe, expect, it } from 'vitest';
import { nachUmbau, seiteInDerMitte, seiteOben, versatzBei } from './scrollPosition';

/**
 * **Welche Seite im Scroll-Modus gilt** (Scheibe B4, 30.10.2026): die in der Bildmitte – am Rand die erste bzw. letzte.
 * Gemessen im Test mit zehn kurzen Liedern: Ganz unten war das vorletzte gewählt, weil das letzte die Bildmitte nie
 * erreichte.
 */
// Zehn Seiten zu je 223 px, sichtbar 620 px – wie im E2E-Stub am Handy (gesamt 2230).
const OBEN = Array.from({ length: 10 }, (_, i) => i * 223);
const SICHT = 620;
const GESAMT = 2230;

describe('seiteInDerMitte', () => {
  it('in der Mitte des Inhalts: die Seite in der Bildmitte', () => {
    // y 1115 → Mitte 1425 → Seite 6 (1338–1561).
    expect(seiteInDerMitte(OBEN, 1115, SICHT, GESAMT)).toBe(6);
  });

  it('ganz unten: die letzte Seite, auch wenn sie die Bildmitte nie erreicht', () => {
    // y 1610 → Mitte 1920 → nach der Mitte-Regel Seite 8; das letzte Lied (2007–2230) kommt nie in die Mitte.
    expect(seiteInDerMitte(OBEN, GESAMT - SICHT, SICHT, GESAMT)).toBe(9);
  });

  it('ganz oben: die erste Seite, auch wenn sie kürzer ist als eine halbe Bildschirmhöhe', () => {
    expect(seiteInDerMitte(OBEN, 0, SICHT, GESAMT)).toBe(0);
  });

  it('ein Pixel vor dem Ende gilt noch die Mitte-Regel', () => {
    expect(seiteInDerMitte(OBEN, GESAMT - SICHT - 5, SICHT, GESAMT)).toBe(8);
  });

  it('ohne Seiten: 0', () => {
    expect(seiteInDerMitte([], 0, SICHT, 0)).toBe(0);
  });
});

describe('seiteOben', () => {
  it('die letzte Seite, deren Oberkante oben hinaus ist – 1 px Rundung zählt mit', () => {
    expect(seiteOben([0, 200, 400], 0)).toBe(0);
    expect(seiteOben([0, 200, 400], 198)).toBe(0);
    expect(seiteOben([0, 200, 400], 199)).toBe(1);
    expect(seiteOben([0, 200, 400], 900)).toBe(2);
    expect(seiteOben([], 10)).toBe(0);
  });
});

describe('versatzBei – neue Breite', () => {
  it('die Stelle wandert mit der Höhe der Seite', () => {
    expect(versatzBei({ seite: 3, versatz: 300, mitte: 3, hoehe: 1000 }, 1500)).toBe(450);
    expect(versatzBei({ seite: 3, versatz: 450, mitte: 3, hoehe: 1500 }, 1000)).toBe(300);
  });
  it('ohne gemerkte Höhe bleiben die Bildpunkte', () => {
    expect(versatzBei({ seite: 0, versatz: 40, mitte: 0 }, 1500)).toBe(40);
  });
});

describe('nachUmbau – die gewählte Seite hat eine neue Nummer', () => {
  const A4 = { width: 100, height: 141 };
  const pos = { seite: 2, versatz: 300, mitte: 3, hoehe: 1000 };
  it('dasselbe Blatt: Stelle und Abstand zur Bildmitte bleiben', () => {
    expect(nachUmbau(pos, 7, A4, { ...A4 })).toEqual({ ...pos, seite: 6, mitte: 7 });
  });
  it('nie vor die erste Seite', () => {
    expect(nachUmbau(pos, 0, A4, A4)?.seite).toBe(0);
  });
  it('anderes Blatt (Akkorde statt Notenblatt) oder unbekannt: von vorn', () => {
    expect(nachUmbau(pos, 1, A4, { width: 100, height: 60 })).toBeNull();
    expect(nachUmbau(pos, 1, A4, { width: 90, height: 141 })).toBeNull();
    expect(nachUmbau(pos, 1, undefined, A4)).toBeNull();
    expect(nachUmbau(pos, 1, A4, undefined)).toBeNull();
  });
});
