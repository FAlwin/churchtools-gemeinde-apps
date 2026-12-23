import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  FESTE_FARBEN,
  FESTE_FARBEN_REIHE,
  LESBAR_KONTRAST,
  kontrast,
  lesbarMachen,
} from './blattFarben';
import { PAPIER_DUNKEL, PAPIER_DUNKEL_RGB, UMGEBUNG_DUNKEL } from './papier';

/** Der Block `[data-blatt='dunkel'] { … }` aus dem SCSS. */
function dunklerBlock(): string {
  const scss = readFileSync(new URL('../design/_variables.scss', import.meta.url), 'utf8');
  const m = /\[data-blatt='dunkel'\]\s*\{([^}]*)\}/.exec(scss);
  if (!m) throw new Error("[data-blatt='dunkel'] fehlt in _variables.scss");
  return m[1];
}
function wert(block: string, name: string): string | undefined {
  return new RegExp(`--${name}:\\s*([^;]+);`).exec(block)?.[1].trim().toLowerCase();
}

describe('Flächen des dunklen Blatts (23.12.2026)', () => {
  it('SCSS und papier.ts nennen dieselben Werte', () => {
    const block = dunklerBlock();
    expect(wert(block, 'papier-grund')).toBe(PAPIER_DUNKEL);
    expect(wert(block, 'blatt-umgebung')).toBe(UMGEBUNG_DUNKEL);
  });

  it('die Farbwerte passen zur Schreibweise', () => {
    const hex = '#' + PAPIER_DUNKEL_RGB.map((v) => v.toString(16).padStart(2, '0')).join('');
    expect(hex).toBe(PAPIER_DUNKEL);
  });

  it('Blatt und Umgebung sind verschieden – sonst sieht man den Rand nicht', () => {
    expect(PAPIER_DUNKEL).not.toBe(UMGEBUNG_DUNKEL);
  });

  it('jede feste Farbe bleibt auf dem dunklen Blatt lesbar', () => {
    for (const f of FESTE_FARBEN_REIHE)
      expect(kontrast(FESTE_FARBEN[f].dunkel, PAPIER_DUNKEL_RGB), f).toBeGreaterThanOrEqual(
        LESBAR_KONTRAST,
      );
  });

  it('eigene Farben werden gegen das dunkle Blatt lesbar gemacht, nicht gegen Schwarz', () => {
    // Auf Schwarz reicht dieses Grau (Kontrast über 4,5), auf #191919 nicht.
    const grau: [number, number, number] = [124, 124, 124];
    expect(kontrast(grau, [0, 0, 0])).toBeGreaterThan(LESBAR_KONTRAST);
    const neu = lesbarMachen(grau, true);
    expect(neu).not.toEqual(grau);
    expect(kontrast(neu, PAPIER_DUNKEL_RGB)).toBeGreaterThanOrEqual(LESBAR_KONTRAST);
  });
});
