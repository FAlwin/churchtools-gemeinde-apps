// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { songPageKey } from '@shared/keys/index';
import type { SharedPage, StrichLage } from '@shared/types/index';
import { strichAbdruck } from '@ui/lied/strichLage';

/**
 * Der Spiegel der angesehenen fremden Ebene (OSN N7d-2): Die Strich-Lage kommt mit, wird beim Räumen mit entfernt und
 * ist über `strichLageLesen` zu lesen – nur, wenn sie zum Bild passt.
 */
const daten: { seiten: Record<string, SharedPage> } = { seiten: {} };

const { schreibeViewMirror, clearViewMirror, VIEW_NS } = await import('./teamNotes');
const { strichLageLesen } = await import('./annotations');
const { levelsUnderNamespace } = await import('../utils/annotationKeys');

const BILD = 'data:image/png;base64,QUJD';
const lage = (bild: string): StrichLage =>
  ({ lage: 'L1', satz: { stuecke: [] }, abdruck: strichAbdruck(bild) }) as unknown as StrichLage;
const S0 = songPageKey(7, 'original', false, 0);
const S1 = songPageKey(7, 'original', false, 1);

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

describe('Spiegel der fremden Ebene mit Strich-Lage', () => {
  it('die Lage ist zu lesen, Seiten ohne Lage gelten als Altbestand', () => {
    daten.seiten = {
      [S0]: { strokes: BILD, texts: [], strichLage: lage(BILD) },
      [S1]: { strokes: BILD, texts: [] },
    };
    schreibeViewMirror(daten.seiten);
    expect(strichLageLesen(VIEW_NS + S0)?.lage).toBe('L1');
    expect(strichLageLesen(VIEW_NS + S1)).toBeNull();
  });

  it('eine Lage zu einem anderen Bild gilt nicht', () => {
    daten.seiten = { [S0]: { strokes: BILD, texts: [], strichLage: lage('anders') } };
    schreibeViewMirror(daten.seiten);
    expect(strichLageLesen(VIEW_NS + S0)).toBeNull();
  });

  it('die Ebenen-Liste sieht die Lage nicht als Seite', () => {
    daten.seiten = { [S0]: { strokes: BILD, texts: [], strichLage: lage(BILD) } };
    schreibeViewMirror(daten.seiten);
    expect(levelsUnderNamespace(VIEW_NS).map((l) => l.pages)).toEqual([[0]]);
  });

  it('Räumen nimmt die Lage mit – auch beim Laden einer anderen Person', () => {
    daten.seiten = { [S0]: { strokes: BILD, texts: [], strichLage: lage(BILD) } };
    schreibeViewMirror(daten.seiten);
    clearViewMirror();
    expect(Object.keys(localStorage)).toEqual([]);
    schreibeViewMirror(daten.seiten);
    daten.seiten = { [S0]: { strokes: BILD, texts: [] } };
    schreibeViewMirror(daten.seiten);
    expect(strichLageLesen(VIEW_NS + S0)).toBeNull();
  });

  it('die eigene Lage bleibt beim Räumen stehen', () => {
    localStorage.setItem('worship_doclage_' + S0, '{}');
    clearViewMirror();
    expect(localStorage.getItem('worship_doclage_' + S0)).toBe('{}');
  });
});
