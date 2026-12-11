// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BildNichtLesbar,
  FlaecheFehlt,
  bildAufFlaeche,
  bildGroesse,
  bildLesen,
} from './bildVerkleinern';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('bildGroesse', () => {
  it('längste Seite höchstens `kante`, Seitenverhältnis bleibt', () => {
    expect(bildGroesse(4000, 2000, 2400)).toEqual({ breite: 2400, hoehe: 1200 });
    expect(bildGroesse(1000, 5000, 2400)).toEqual({ breite: 480, hoehe: 2400 });
  });
  it('vergrößert nie, und nie unter einen Pixel', () => {
    expect(bildGroesse(800, 600, 2400)).toEqual({ breite: 800, hoehe: 600 });
    expect(bildGroesse(20000, 1, 2400)).toEqual({ breite: 2400, hoehe: 1 });
  });
});

describe('bildLesen', () => {
  it('ein Bild, das der Browser nicht lesen kann, ist ein BildNichtLesbar (kein roher Fehler)', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('decode')));
    await expect(bildLesen(new Blob(['x']))).rejects.toBeInstanceOf(BildNichtLesbar);
  });
  it('gibt das Bild weiter', async () => {
    const bmp = { width: 3, height: 2, close: vi.fn() };
    vi.stubGlobal('createImageBitmap', () => Promise.resolve(bmp));
    await expect(bildLesen(new Blob(['x']))).resolves.toBe(bmp);
  });
});

/** Eine Zeichenfläche mit Stift zum Mitschreiben (jsdom hat keine echte). */
function flaecheNachbauen(stift: object | null) {
  const flaeche = { width: 0, height: 0, getContext: () => stift } as unknown as HTMLCanvasElement;
  vi.spyOn(document, 'createElement').mockReturnValue(flaeche);
  return flaeche;
}

describe('bildAufFlaeche', () => {
  const quelle = () => ({ width: 10, height: 10, close: vi.fn() }) as unknown as ImageBitmap;

  it('JPEG: erst weißer Grund, dann das Bild – PNG: kein Grund (Transparenz bleibt)', () => {
    for (const jpeg of [true, false]) {
      const stift = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
      const f = flaecheNachbauen(stift);
      const q = quelle();
      bildAufFlaeche(q, 8, 6, jpeg);
      expect([f.width, f.height]).toEqual([8, 6]);
      expect(stift.drawImage).toHaveBeenCalledWith(q, 0, 0, 8, 6);
      if (jpeg) {
        expect(stift.fillStyle).toBe('#fff');
        expect(stift.fillRect).toHaveBeenCalledWith(0, 0, 8, 6);
      } else expect(stift.fillRect).not.toHaveBeenCalled();
      expect(q.close).toHaveBeenCalled();
    }
  });

  it('ohne Zeichenfläche: FlaecheFehlt – und das Bild wird trotzdem geschlossen', () => {
    flaecheNachbauen(null);
    const q = quelle();
    expect(() => bildAufFlaeche(q, 8, 6, true)).toThrow(FlaecheFehlt);
    expect(q.close).toHaveBeenCalled();
  });
});
