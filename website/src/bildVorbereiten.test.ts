// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import {
  WEB_BILD_KANTE,
  WEB_BILD_QUELLE_MAX,
  ausgabeFuer,
  bildPruefen,
  bildVorbereiten,
  quellArt,
} from './bildVorbereiten';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const datei = (name: string, type: string, groesse = 10) =>
  Object.defineProperty(new File(['x'], name, { type }), 'size', { value: groesse });

describe('welche Dateien angenommen werden', () => {
  it('JPEG, PNG, WebP, GIF, HEIC/HEIF – nach Typ, bei leerem Typ nach der Endung', () => {
    expect(quellArt({ name: 'a.jpg', type: 'image/jpeg' })).toBe('jpeg');
    expect(quellArt({ name: 'a.png', type: 'image/png' })).toBe('png');
    expect(quellArt({ name: 'a.webp', type: 'image/webp' })).toBe('webp');
    expect(quellArt({ name: 'a.gif', type: 'image/gif' })).toBe('gif');
    expect(quellArt({ name: 'a.heic', type: 'image/heic' })).toBe('heic');
    expect(quellArt({ name: 'IMG_1.HEIC', type: '' })).toBe('heic'); // mancher Browser meldet HEIC ohne Typ
    expect(quellArt({ name: 'foto.JPG', type: '' })).toBe('jpeg');
  });

  it('SVG nie – nach Typ und nach Endung; ebenso PDF und alles andere', () => {
    expect(quellArt({ name: 'logo.svg', type: 'image/svg+xml' })).toBeNull();
    expect(quellArt({ name: 'logo.svg', type: '' })).toBeNull();
    expect(quellArt({ name: 'logo.svg', type: 'application/octet-stream' })).toBeNull();
    expect(quellArt({ name: 'a.pdf', type: 'application/pdf' })).toBeNull();
    // Ein bekannter fremder Typ gilt, auch wenn die Endung nach Bild aussieht.
    expect(quellArt({ name: 'a.jpg', type: 'image/svg+xml' })).toBeNull();
    expect(quellArt({ name: 'ohneendung', type: '' })).toBeNull();
  });

  it('PNG bleibt PNG, alles andere wird JPEG – nie ein anderer Typ', () => {
    expect(ausgabeFuer('png')).toEqual({ typ: 'image/png', endung: 'png' });
    for (const a of ['jpeg', 'webp', 'gif', 'heic'] as const)
      expect(ausgabeFuer(a), a).toEqual({ typ: 'image/jpeg', endung: 'jpg' });
  });

  it('SVG: die Meldung aus dem Entwurf, wörtlich', () => {
    try {
      bildPruefen(datei('Plan.svg', 'image/svg+xml'));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).message).toBe(
        '„Plan.svg“ lässt sich nicht verwenden – bitte ein Foto oder Bild als JPEG, PNG oder WebP (am iPhone auch HEIC).',
      );
    }
  });

  it('über 40 MB wird abgelehnt (413), genau 40 MB geht', () => {
    expect(() => bildPruefen(datei('a.jpg', 'image/jpeg', WEB_BILD_QUELLE_MAX + 1))).toThrow(
      expect.objectContaining({ status: 413 }),
    );
    expect(() => bildPruefen(datei('a.jpg', 'image/jpeg', WEB_BILD_QUELLE_MAX))).not.toThrow();
  });
});

/** Bild und Zeichenfläche nachbauen: `toBlob` liefert, was `blobTyp` sagt (oder `null`). */
function umgebung(o: { breite: number; hoehe: number; blobTyp?: string | null; lesbar?: boolean }) {
  const stift = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  const flaeche = {
    width: 0,
    height: 0,
    getContext: () => stift,
    toBlob: vi.fn((fertig: (b: Blob | null) => void, typ: string) =>
      fertig(o.blobTyp === null ? null : new Blob(['bild'], { type: o.blobTyp ?? typ })),
    ),
  };
  vi.spyOn(document, 'createElement').mockReturnValue(flaeche as unknown as HTMLCanvasElement);
  vi.stubGlobal('createImageBitmap', () =>
    o.lesbar === false
      ? Promise.reject(new Error('nicht lesbar'))
      : Promise.resolve({ width: o.breite, height: o.hoehe, close: vi.fn() }),
  );
  return { flaeche, stift };
}

describe('bildVorbereiten', () => {
  it('verkleinert auf 2400 px längste Kante, JPEG Qualität 0,85, Endung .jpg', async () => {
    const { flaeche } = umgebung({ breite: 4800, hoehe: 3200 });
    const f = await bildVorbereiten(datei('Sommer Fest.jpeg', 'image/jpeg'));
    expect([flaeche.width, flaeche.height]).toEqual([WEB_BILD_KANTE, 1600]);
    expect(flaeche.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.85);
    expect(f.name).toBe('Sommer Fest.jpg');
    expect(f.type).toBe('image/jpeg');
  });

  it('vergrößert nie', async () => {
    const { flaeche } = umgebung({ breite: 800, hoehe: 600 });
    await bildVorbereiten(datei('a.jpg', 'image/jpeg'));
    expect([flaeche.width, flaeche.height]).toEqual([800, 600]);
  });

  it('PNG bleibt PNG (kein weißer Grund), WebP wird JPEG (weißer Grund), HEIC wird JPEG', async () => {
    let u = umgebung({ breite: 100, hoehe: 100 });
    const png = await bildVorbereiten(datei('logo.png', 'image/png'));
    expect([png.name, png.type]).toEqual(['logo.png', 'image/png']);
    expect(u.stift.fillRect).not.toHaveBeenCalled();
    u = umgebung({ breite: 100, hoehe: 100 });
    const webp = await bildVorbereiten(datei('a.webp', 'image/webp'));
    expect([webp.name, webp.type]).toEqual(['a.jpg', 'image/jpeg']);
    expect(u.stift.fillRect).toHaveBeenCalled();
    umgebung({ breite: 100, hoehe: 100 });
    expect((await bildVorbereiten(datei('IMG_7.HEIC', ''))).name).toBe('IMG_7.jpg');
  });

  it('nicht lesbar (z. B. HEIC in Chrome am Mac) → Meldung mit dem Namen, nie still', async () => {
    umgebung({ breite: 1, hoehe: 1, lesbar: false });
    await expect(bildVorbereiten(datei('IMG_7.heic', 'image/heic'))).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining('„IMG_7.heic“ lässt sich in diesem Browser nicht öffnen'),
    });
    await expect(bildVorbereiten(datei('kaputt.jpg', 'image/jpeg'))).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining('„kaputt.jpg“ lässt sich nicht lesen'),
    });
  });

  it('liefert der Browser einen anderen Typ als gebeten (toBlob fällt still auf PNG), wird abgelehnt', async () => {
    umgebung({ breite: 10, hoehe: 10, blobTyp: 'image/png' });
    await expect(bildVorbereiten(datei('a.jpg', 'image/jpeg'))).rejects.toBeInstanceOf(ApiError);
    umgebung({ breite: 10, hoehe: 10, blobTyp: null });
    await expect(bildVorbereiten(datei('a.jpg', 'image/jpeg'))).rejects.toBeInstanceOf(ApiError);
  });

  it('SVG wird nie gelesen, schon die Prüfung lehnt ab', async () => {
    const lesen = vi.fn();
    vi.stubGlobal('createImageBitmap', lesen);
    await expect(bildVorbereiten(datei('a.svg', 'image/svg+xml'))).rejects.toMatchObject({
      status: 422,
    });
    expect(lesen).not.toHaveBeenCalled();
  });
});
