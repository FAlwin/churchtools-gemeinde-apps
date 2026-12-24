// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { SetlistSong } from '@shared/types/index';
import { PageDeck } from './PageDeck';
import { textSchluessel } from '../utils/annotationKeys';
import { satzplaene, type ChordPdfOptions } from '@ui/lied/chordPdf';
import { textZuAnker } from '@ui/lied/rollenAbbildung';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import type { NotizLage } from '../utils/teilQuellen';

/**
 * **Team-Notizen beim Blättern** (OSN N6): Die angesehene fremde Ebene folgt derselben Verteilung wie die eigene –
 * eine verankerte Notiz steht auf der Seite ihres Teils, auch wenn sie unter einer anderen Seite gespeichert ist.
 * Ein echter Satz (`satzplaene`); jsdom zeichnet nicht, geprüft wird, welche Seite den Text trägt.
 */
function lied(opts: ChordPdfOptions = {}) {
  const teil = (n: number) =>
    `{comment: Vers ${n}}\n${Array.from({ length: 8 }, () => '[C]Zeile mit [G]Text').join('\n')}`;
  const song: SetlistSong = {
    id: 1,
    arrangementId: 1,
    arrangementName: 'Standard',
    arrangementCount: 1,
    title: 'T',
    author: '',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    timeSig: null,
    ccli: null,
    versions: [],
    documents: [],
    chordpro: Array.from({ length: 6 }, (_, n) => teil(n + 1)).join('\n'),
  };
  return satzplaene(song, opts).a4;
}

function seite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 100;
  c.height = 141;
  return c;
}

const alt = lied();
const gross = lied({ fontPt: 16 });
// Ein Teil, der auf Seite 1 stand und mit größerer Schrift auf eine spätere Seite rutscht.
const wandert = alt.stuecke.find(
  (s) => s.seite === 0 && gross.stuecke.find((g) => g.original === s.original)!.seite > 0,
)!;
const neuSeite = gross.stuecke.find((s) => s.original === wandert.original)!.seite;
const fx = (wandert.x + 20) / PAGE_W;
const fy = (wandert.y0 + 0.5 * (wandert.y1 - wandert.y0)) / PAGE_H;
const notiz = {
  id: 5,
  fx,
  fy,
  text: 'am Teil',
  color: '#000',
  sizeCqh: 2,
  anker: textZuAnker(alt, 0, fx, fy, 'L-alt')!,
};

function zeige(pageIndex: number, activePage = pageIndex) {
  const onActivePage = vi.fn();
  const nl = (p: number): NotizLage => ({
    songId: 1,
    ziel: { satz: gross, lage: 'L-gross', seite: p },
    praefixe: [{ praefix: 'eigen_', eigeneEbene: true }],
  });
  render(
    <PageDeck
      pages={Array.from({ length: gross.seiten }, seite)}
      loading={false}
      error={null}
      loadingLabel="lädt"
      drawKeyFor={() => null}
      viewKeyFor={(p) => `fremd_${p}`}
      notizLageFor={nl}
      zoomKeyBaseFor={(p) => `zoom_${p}`}
      pageIndex={pageIndex}
      onPageIndex={vi.fn()}
      activePage={activePage}
      onActivePage={onActivePage}
      drawMode={false}
      drawColor="#000"
      setDrawColor={vi.fn()}
      drawTool="pen"
      setDrawTool={vi.fn()}
      drawColors={['#000']}
    />,
  );
  return onActivePage;
}

beforeEach(() => {
  // jsdom zeichnet nicht: jede Zeichen-Methode tut nichts, jede Eigenschaft lässt sich setzen.
  const werte: Record<string, unknown> = {};
  const ctx = new Proxy(werte, {
    get: (z, k: string) => (k in z ? z[k] : () => undefined),
    set: (z, k: string, v) => ((z[k] = v), true),
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  // Hochformat, eine Seite je Bild – so zeigt das Deck genau die Seite `pageIndex`.
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
  localStorage.setItem(textSchluessel('fremd_0'), JSON.stringify([notiz]));
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('PageDeck: fremde Notizen am Teil (N6)', () => {
  it('die verankerte fremde Notiz steht auf der Seite ihres Teils, nicht auf der, unter der sie liegt', () => {
    expect(neuSeite).toBeGreaterThan(0); // sonst bewiese der Fall nichts
    zeige(neuSeite);
    expect(screen.getAllByText('am Teil')).toHaveLength(1);
  });

  it('auf ihrer Speicherseite steht sie nicht mehr', () => {
    zeige(0);
    expect(screen.queryByText('am Teil')).toBeNull();
  });
});

describe('PageDeck: Drehen ist kein Weiterblättern (`onActivePage`)', () => {
  it('war rechts gewählt und passt nur noch eine Seite: zurück auf die linke, ohne Mensch', () => {
    const onActivePage = zeige(0, 1);
    expect(onActivePage.mock.calls).toEqual([[0, false]]);
  });
});
