// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Satzplan } from '@ui/lied/rollenAbbildung';
import type { StreamOwner } from './streamCompose';

const imSatz = vi.fn();
vi.mock('./stricheImSatz', () => ({ stricheImSatz: (...a: unknown[]) => imSatz(...a) }));
const { stricheDerSeite } = await import('./anmerkungsEbene');

const P = 'worship_docdraw_song7_a3_voriginal_';
const satz = { seiten: 2 } as unknown as Satzplan;
const seite = (localPage: number, extra: Partial<StreamOwner> = {}): StreamOwner => ({
  songIdx: 0,
  songId: 7,
  localPage,
  kind: 'chord',
  versionKey: 'original',
  arrangementId: 3,
  satz,
  lage: 'NEU',
  ...extra,
});

/**
 * „Als PDF teilen“ mit Strichen am Teil (OSN N7d): Die Seiten des PDFs holen ihre Striche über den Leser – genau wie das
 * Liedblatt. Wandert ein Strich auf eine andere Seite, steht er dort, und auf seiner alten Seite nicht mehr.
 */
describe('stricheDerSeite (Teilen-PDF über den Leser)', () => {
  beforeEach(() => {
    localStorage.clear();
    imSatz.mockReset();
  });

  it('gewandert: die alte Seite ist leer, die neue trägt ihn – einmal gerechnet je Lied', async () => {
    localStorage.setItem(P + '0', 'ALT0');
    imSatz.mockResolvedValue([
      { key: P + '0', bild: null, lage: null },
      { key: P + '1', bild: 'NEU1', lage: null },
    ]);
    const plaene = new Map();
    expect(await stricheDerSeite(seite(0), false, P + '0', plaene)).toBeNull();
    expect(await stricheDerSeite(seite(1), false, P + '1', plaene)).toBe('NEU1');
    expect(imSatz).toHaveBeenCalledTimes(1);
    expect(imSatz).toHaveBeenCalledWith({ praefix: P, satz, lage: 'NEU' });
  });

  it('Seite nicht im Ergebnis oder nichts umzurechnen: das Gespeicherte', async () => {
    localStorage.setItem(P + '0', 'ALT0');
    localStorage.setItem(P + '1', 'ALT1');
    imSatz.mockResolvedValueOnce([{ key: P + '0', bild: 'NEU0', lage: null }]);
    expect(await stricheDerSeite(seite(1), false, P + '1', new Map())).toBe('ALT1');
    imSatz.mockResolvedValueOnce(null);
    expect(await stricheDerSeite(seite(0), false, P + '0', new Map())).toBe('ALT0');
  });

  it('„Nur Text“ liest seine eigene Ebene', async () => {
    imSatz.mockResolvedValue(null);
    await stricheDerSeite(seite(0), true, 'x', new Map());
    expect(imSatz).toHaveBeenCalledWith({
      praefix: 'worship_docdraw_song7_a3_voriginal_lyr_',
      satz,
      lage: 'NEU',
    });
  });

  it('Dokument und Seite ohne Satz: das Gespeicherte, ohne zu rechnen', async () => {
    localStorage.setItem('k', 'BILD');
    expect(await stricheDerSeite(seite(0, { kind: 'doc', fileId: 4 }), false, 'k', new Map())).toBe(
      'BILD',
    );
    expect(await stricheDerSeite(seite(0, { satz: undefined }), false, 'k', new Map())).toBe(
      'BILD',
    );
    expect(imSatz).not.toHaveBeenCalled();
  });

  it('der Leser scheitert: das Gespeicherte (das Teilen bricht nicht ab)', async () => {
    localStorage.setItem(P + '0', 'ALT0');
    imSatz.mockRejectedValue(new Error('kaputt'));
    expect(await stricheDerSeite(seite(0), false, P + '0', new Map())).toBe('ALT0');
  });
});
