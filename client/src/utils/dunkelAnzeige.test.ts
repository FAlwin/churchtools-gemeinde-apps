// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { PAPIER_DUNKEL_RGB } from '@ui/lied/papier';
import {
  anmerkungenZeichnen,
  aufGrund,
  dunkelUmrechnen,
  weissZuDurchsichtig,
} from './dunkelAnzeige';

function rechne(...rgba: number[]): number[] {
  const px = new Uint8ClampedArray(rgba);
  dunkelUmrechnen(px);
  return [...px];
}

describe('dunkelUmrechnen (OS3)', () => {
  it('Schwarz wird Weiß, Weiß wird Schwarz', () => {
    expect(rechne(0, 0, 0, 255)).toEqual([255, 255, 255, 255]);
    expect(rechne(255, 255, 255, 255)).toEqual([0, 0, 0, 255]);
  });

  it('der Farbton bleibt: das Blau der Anmerkungen wird hellblau, nicht orange', () => {
    const [r, g, b] = rechne(0x00, 0x62, 0xac, 255);
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
    expect(r + g + b).toBeGreaterThan(0x00 + 0x62 + 0xac); // heller als vorher
  });

  it('Rot bleibt rot', () => {
    const [r, g, b] = rechne(0xbb, 0x29, 0x46, 255);
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(b);
  });

  it('Deckkraft bleibt, Durchsichtiges bleibt unberührt', () => {
    expect(rechne(0, 0, 0, 128)[3]).toBe(128);
    expect(rechne(10, 20, 30, 0)).toEqual([10, 20, 30, 0]);
  });
});

describe('aufGrund – Dokumente auf dem dunklen Blatt (23.12.2026)', () => {
  it('Schwarz wird der Grund des Blatts, Weiß bleibt Weiß, Durchsichtiges bleibt unberührt', () => {
    const px = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0]);
    aufGrund(px, PAPIER_DUNKEL_RGB);
    expect([...px]).toEqual([...PAPIER_DUNKEL_RGB, 255, 255, 255, 255, 255, 0, 0, 0, 0]);
  });
});

describe('weissZuDurchsichtig – Logo auf dem dunklen Blatt (OS3)', () => {
  function rechneW(...rgba: number[]): number[] {
    const px = new Uint8ClampedArray(rgba);
    weissZuDurchsichtig(px);
    return [...px];
  }
  it('Weiß wird ganz durchsichtig', () => {
    expect(rechneW(255, 255, 255, 255)[3]).toBe(0);
  });
  it('über Weiß gelegt sieht jeder Punkt aus wie vorher (nichts verfärbt sich)', () => {
    for (const punkt of [
      [9, 180, 163],
      [187, 41, 70],
      [200, 200, 200],
    ]) {
      const [r, g, b, a] = rechneW(...punkt, 255);
      const ueberWeiss = [r, g, b].map((c) => (c * a + 255 * (255 - a)) / 255);
      ueberWeiss.forEach((c, k) => expect(Math.abs(c - punkt[k])).toBeLessThanOrEqual(2));
    }
  });
  it('ein heller Randpunkt (Farbe halb über Weiß) wird halb durchsichtig in der vollen Farbe', () => {
    // Blau (0, 0, 255) zur Hälfte über Weiß gelegt ergibt (128, 128, 255).
    const [r, g, b, a] = rechneW(128, 128, 255, 255);
    expect([r, g, b]).toEqual([0, 0, 255]);
    expect(a).toBe(127);
  });
});

describe('anmerkungenZeichnen – Rolle und Blätter-Streifen (OS3)', () => {
  /** Eine Zeichenfläche zum Mitschreiben – jsdom kann selbst nicht zeichnen. */
  function flaeche(px = new Uint8ClampedArray([0, 0, 0, 255])) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    return {
      canvas,
      drawImage: vi.fn(),
      getImageData: vi.fn(() => ({ data: px })),
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D & {
      drawImage: ReturnType<typeof vi.fn>;
      putImageData: ReturnType<typeof vi.fn>;
    };
  }

  it('hell: die Striche gehen direkt aufs Blatt', () => {
    const blatt = flaeche();
    const zeichnen = vi.fn();
    anmerkungenZeichnen(blatt, false, zeichnen);
    expect(zeichnen).toHaveBeenCalledWith(blatt);
  });

  it('dunkel: erst auf eine eigene Ebene, die umgerechnet und dann aufs Blatt gelegt wird – das Blatt selbst bleibt', () => {
    const blatt = flaeche();
    const px = new Uint8ClampedArray([0, 0, 0, 255]); // ein schwarzer Strich
    const ebene = flaeche(px);
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ebene);
    const zeichnen = vi.fn();
    anmerkungenZeichnen(blatt, true, zeichnen);
    getContext.mockRestore();
    expect(zeichnen).toHaveBeenCalledWith(ebene);
    expect([...px]).toEqual([255, 255, 255, 255]); // hell gezeigt
    expect(blatt.drawImage).toHaveBeenCalledTimes(1); // nur die Ebene, das Blatt wird nicht angefasst
  });
});
