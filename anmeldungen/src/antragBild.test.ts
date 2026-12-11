// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import {
  ANTRAG_BILD_KANTE,
  ANTRAG_BILD_QUELLE_MAX,
  antragBildGroesse,
  antragBildLaden,
  antragBildPruefen,
  antragBildTyp,
} from './antragBild';

describe('Bilder für den Antrag', () => {
  it('verkleinert auf die längste Seite, behält das Seitenverhältnis', () => {
    expect(antragBildGroesse(1600, 800)).toEqual({ breite: ANTRAG_BILD_KANTE, hoehe: 400 });
    expect(antragBildGroesse(600, 3000)).toEqual({ breite: 160, hoehe: ANTRAG_BILD_KANTE });
  });

  it('vergrößert nie, und nie unter einen Pixel', () => {
    expect(antragBildGroesse(200, 100)).toEqual({ breite: 200, hoehe: 100 });
    expect(antragBildGroesse(10000, 1)).toEqual({ breite: ANTRAG_BILD_KANTE, hoehe: 1 });
  });

  it('PNG bleibt PNG (Transparenz), JPG bleibt JPG, alles andere wird PNG', () => {
    expect(antragBildTyp('image/png')).toBe('image/png');
    expect(antragBildTyp('image/jpeg')).toBe('image/jpeg');
    for (const t of ['image/webp', 'image/gif', 'image/svg+xml', 'image/heic'])
      expect(antragBildTyp(t)).toBe('image/png');
  });

  it('kein Bild und zu große Dateien werden verständlich abgewiesen', () => {
    expect(() => antragBildPruefen({ type: 'application/pdf', size: 10 })).toThrow(/Bild/);
    try {
      antragBildPruefen({ type: 'image/png', size: ANTRAG_BILD_QUELLE_MAX + 1 });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).status).toBe(413);
    }
    expect(() => antragBildPruefen({ type: 'image/jpeg', size: 1000 })).not.toThrow();
  });
});

describe('antragBildLaden über den gemeinsamen Kern (ui/dateien/bildVerkleinern)', () => {
  const datei = new File(['x'], 'logo.png', { type: 'image/png' });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('ein nicht lesbares Bild bekommt dieselbe Meldung wie vorher (422)', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('decode')));
    await expect(antragBildLaden(datei)).rejects.toMatchObject({
      status: 422,
      message: 'Dieses Bild lässt sich nicht lesen. Bitte ein PNG oder JPG wählen.',
    });
  });

  it('ohne Zeichenfläche: 500 mit der alten Meldung, und das Bild wird geschlossen', async () => {
    const close = vi.fn();
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 10, height: 10, close }));
    vi.spyOn(document, 'createElement').mockReturnValue({
      getContext: () => null,
    } as unknown as HTMLCanvasElement);
    await expect(antragBildLaden(datei)).rejects.toMatchObject({
      status: 500,
      message: 'Der Browser kann das Bild nicht verkleinern.',
    });
    expect(close).toHaveBeenCalled();
  });

  it('PNG wird in PNG gezeichnet (ohne weißen Grund), JPG auf weißem Grund', async () => {
    for (const [typ, grund] of [
      ['image/png', false],
      ['image/jpeg', true],
    ] as const) {
      const stift = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
      const toDataURL = vi.fn(() => 'data:image/png;base64,AAAA');
      vi.stubGlobal('createImageBitmap', () =>
        Promise.resolve({ width: 1600, height: 800, close: vi.fn() }),
      );
      const flaeche = { width: 0, height: 0, getContext: () => stift, toDataURL };
      vi.spyOn(document, 'createElement').mockReturnValue(flaeche as unknown as HTMLCanvasElement);
      await antragBildLaden(new File(['x'], 'a', { type: typ })).catch(() => undefined);
      expect([flaeche.width, flaeche.height]).toEqual([ANTRAG_BILD_KANTE, 400]);
      expect(stift.fillRect.mock.calls.length > 0).toBe(grund);
      expect(toDataURL).toHaveBeenCalledWith(typ, 0.85);
    }
  });
});
