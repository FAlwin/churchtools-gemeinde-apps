// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRef, StrictMode, type ComponentProps, type MutableRefObject } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ScrollDeck } from './ScrollDeck';
import { SCROLL_START, type ScrollPosition } from '../utils/scrollPosition';
import { textSchluessel } from '../utils/annotationKeys';
import type { PedalRichtung } from '../utils/pedalTasten';
import { satzplaene } from '@ui/lied/chordPdf';
import {
  streifen,
  textAufRolle,
  textZuAnker,
  type Anmerkungsquelle,
} from '@ui/lied/rollenAbbildung';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import type { NotizLage } from '../utils/teilQuellen';
import { verteilen } from '../utils/teilNotizen';
import { setTeilFuerTeil, teilFuerTeilVergessen } from '../utils/devicePrefs';

const KEINE = (): Anmerkungsquelle => ({ seiten: [{ own: null, over: null }] });

/**
 * Scroll-Modus (#551). Was die Geometrie braucht (Seiten untereinander, Kopfzeile folgt der Bildmitte,
 * Zurückkehren nach dem Malen), prüft `e2e/chart-scrollen.spec.ts` im echten Browser. Hier: dass die
 * Anmerkungen derselben Regeln folgen wie beim Blättern, der Pedal-Schritt ⅔ beträgt und ein Tipp die
 * Leisten schaltet.
 */
function seite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 100;
  c.height = 141;
  return c;
}

function text(id: number, t: string) {
  return { id, fx: 0.5, fy: 0.5, text: t, color: '#000', sizeCqh: 2 };
}

const MALEN = {
  drawTool: 'pen' as const,
  setDrawTool: vi.fn(),
  drawColor: '#000',
  setDrawColor: vi.fn(),
  drawColors: ['#000'],
};

function zeige(p: {
  anmerkungFuer?: (n: number) => Anmerkungsquelle;
  pages?: HTMLCanvasElement[];
  onTipp?: ComponentProps<typeof ScrollDeck>['onTipp'];
  onTippAbbrechen?: () => void;
  onTippRunter?: (x: number, y: number) => void;
  malen?: typeof MALEN;
  onMalenBeendet?: () => void;
  notizLageFor?: (n: number) => NotizLage | null;
  strict?: boolean;
  festmachenRef?: MutableRefObject<((songId: number) => void) | null>;
}) {
  const schrittRef = createRef<((r: PedalRichtung) => void) | null>() as MutableRefObject<
    ((r: PedalRichtung) => void) | null
  >;
  const positionRef: MutableRefObject<ScrollPosition> = { current: SCROLL_START };
  const deckMit = (pages: HTMLCanvasElement[]) => (
    <ScrollDeck
      pages={pages}
      loading={false}
      error={null}
      loadingLabel="lädt"
      anmerkungFuer={p.anmerkungFuer ?? KEINE}
      notizLageFor={p.notizLageFor}
      festmachenRef={p.festmachenRef}
      malen={p.malen}
      onMalenBeendet={p.onMalenBeendet}
      seite={0}
      onSeite={vi.fn()}
      positionRef={positionRef}
      onTipp={p.onTipp}
      onTippAbbrechen={p.onTippAbbrechen}
      onTippRunter={p.onTippRunter}
      schrittRef={schrittRef}
    />
  );
  const seiten = p.pages ?? [seite(), seite()];
  const { rerender } = render(deckMit(seiten), {
    wrapper: p.strict ? StrictMode : undefined,
  });
  return {
    schrittRef,
    positionRef,
    /** Dieselben Seiten noch einmal zeichnen – liest `p` neu (z. B. Malen aus). */
    nochmal: () => rerender(deckMit(seiten)),
    deck: screen.getByTestId('scroll-deck'),
    /** Neuaufbau der Seiten (neue Leinwände, gleiche Maße) – wie nach neu geladenen Einstellungen. */
    neuAufbauen: () => rerender(deckMit([seite(), seite()])),
  };
}

// jsdom kann nicht zeichnen – die Leinwand bleibt leer, getestet wird hier nur, was um sie herum passiert.
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('ScrollDeck – Anmerkungen wie beim Blättern', () => {
  it('zeigt die Texte jeder Seite: eigene und angesehene fremde', () => {
    localStorage.setItem(textSchluessel('eigen_1'), JSON.stringify([text(1, 'leise!')]));
    localStorage.setItem(textSchluessel('fremd_0'), JSON.stringify([text(2, '2× Refrain')]));
    zeige({
      anmerkungFuer: (n) => ({ seiten: [{ own: `eigen_${n}`, over: n === 0 ? 'fremd_0' : null }] }),
    });
    expect(screen.getByText('leise!')).toBeTruthy();
    expect(screen.getByText('2× Refrain')).toBeTruthy();
  });

  it('ohne eigenen Schlüssel (fremde Notizen werden angesehen) bleibt die eigene Ebene weg', () => {
    localStorage.setItem(textSchluessel('eigen_0'), JSON.stringify([text(1, 'meins')]));
    zeige({ anmerkungFuer: () => ({ seiten: [{ own: null, over: null }] }) });
    expect(screen.queryByText('meins')).toBeNull();
  });
});

describe('ScrollDeck – Bedienung', () => {
  it('Pedal: ⅔ der Höhe, wo keine Halte-Stelle in Reichweite ist – und vom Ziel einer laufenden Bewegung (OS1)', () => {
    // jsdom misst nichts: alles 5000 hoch, die Seiten beginnen bei 0 – die einzige Halte-Stelle liegt hinter uns.
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(5000);
    const { schrittRef, deck } = zeige({});
    Object.defineProperty(deck, 'clientHeight', { value: 600 });
    Object.defineProperty(deck, 'scrollHeight', { value: 5000 });
    deck.scrollTop = 500;
    const ziele: number[] = [];
    deck.scrollTo = ((o: ScrollToOptions) => ziele.push(o.top ?? NaN)) as typeof deck.scrollTo;
    // Die Bewegung kommt hier nie voran (scrollTo tut nichts): wie zwei Tritte kurz hintereinander.
    schrittRef.current?.(1);
    schrittRef.current?.(1);
    schrittRef.current?.(-1);
    // ⅔ ist eine Entscheidung (Alwin, 14.10.2026: 85 % war zu weit) – deshalb die Zahl, nicht die Konstante.
    expect(ziele).toEqual([900, 1300, 900]);
    // Wer selbst scrollt (Finger), übernimmt: der nächste Tritt rechnet wieder von der Scroll-Position.
    fireEvent.touchStart(deck, { touches: [{ clientY: 10 }] });
    schrittRef.current?.(1);
    expect(ziele.at(-1)).toBe(900);
    // Für den Browser-Test lesbar: wo der Inhalt endet.
    expect(deck.dataset.ende).toBe('4400');
  });

  it('ein Neuaufbau mit gleichen Maßen unterbricht einen laufenden Pedal-Schritt nicht (OS1)', () => {
    const { schrittRef, deck, neuAufbauen } = zeige({});
    Object.defineProperty(deck, 'clientHeight', { value: 600 });
    deck.scrollTo = () => undefined;
    deck.scrollTop = 500;
    schrittRef.current?.(1);
    neuAufbauen();
    // Vorher setzte der Neuaufbau `scrollTop` hart auf die gemerkte Stelle – die weiche Bewegung war weg.
    expect(deck.scrollTop).toBe(500);
  });

  it('ohne laufenden Pedal-Schritt stellt ein Neuaufbau die gemerkte Stelle her (wie bisher)', () => {
    const { deck, neuAufbauen } = zeige({});
    deck.scrollTop = 500;
    neuAufbauen();
    expect(deck.scrollTop).toBe(0);
  });

  it('wird das Lied in der Bildmitte kürzer, bleibt es dort – das nächste rückt nicht nach (28.12.2026)', () => {
    // Zwei Seiten à 1000 px, Bildschirm 600. Man steht kurz vor dem Ende der ersten, dann schrumpft sie auf 700.
    let erste = 1000;
    const box = (e: HTMLElement) => [...(e.parentElement?.children ?? [])].indexOf(e);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return box(this) === 1 ? erste : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.dataset.testid === 'scroll-inhalt') return erste + 1000;
      return box(this) === 0 ? erste : 1000;
    });
    const d = zeige({});
    Object.defineProperty(d.deck, 'clientHeight', { value: 600 });
    d.positionRef.current = { seite: 0, versatz: 650, mitte: 0 };
    erste = 700;
    d.neuAufbauen();
    // Ab 400 gälte die zweite Seite (700 − halbe Höhe); mit Reserve davor. Ohne Begrenzung stünde man bei 650.
    expect(d.deck.scrollTop).toBe(376);
  });

  it('wird ein Lied darüber länger, rutscht es nicht wieder in die Mitte (28.12.2026)', () => {
    // Oben steht noch der Rest der ersten Seite, in der Bildmitte die zweite. Dann wächst die erste von 600 auf 1000.
    let erste = 600;
    const box = (e: HTMLElement) => [...(e.parentElement?.children ?? [])].indexOf(e);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return box(this) === 1 ? erste : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.dataset.testid === 'scroll-inhalt') return erste + 1000;
      return box(this) === 0 ? erste : 1000;
    });
    const d = zeige({});
    Object.defineProperty(d.deck, 'clientHeight', { value: 600 });
    d.positionRef.current = { seite: 0, versatz: 500, mitte: 1 };
    erste = 1000;
    d.neuAufbauen();
    // Bei 500 läge die Bildmitte (800) noch in der ersten Seite.
    expect(d.deck.scrollTop).toBe(724);
  });

  it('passt die Bildmitte nach dem Neuaufbau noch, bleibt die Stelle unberührt – auch dicht an der Grenze', () => {
    const box = (e: HTMLElement) => [...(e.parentElement?.children ?? [])].indexOf(e);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return box(this) === 1 ? 1000 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.dataset.testid === 'scroll-inhalt' ? 2000 : 1000;
    });
    const d = zeige({});
    Object.defineProperty(d.deck, 'clientHeight', { value: 600 });
    d.positionRef.current = { seite: 0, versatz: 695, mitte: 0 };
    d.neuAufbauen();
    expect(d.deck.scrollTop).toBe(695);
  });

  it('ein Tipp aufs Blatt schaltet die Leisten', () => {
    const onTipp = vi.fn();
    const { deck } = zeige({ onTipp });
    fireEvent.click(deck);
    expect(onTipp).toHaveBeenCalledTimes(1);
  });

  it('meldet Stelle und Zone des Tipps – der Doppeltipp gilt nur in der Mitte (21.12.2026)', () => {
    const onTipp = vi.fn();
    const { deck } = zeige({ onTipp });
    deck.getBoundingClientRect = () =>
      ({ left: 0, top: 0, width: 1000, height: 800, right: 1000, bottom: 800 }) as DOMRect;
    fireEvent.click(deck, { clientX: 500, clientY: 300 });
    fireEvent.click(deck, { clientX: 50, clientY: 300 });
    fireEvent.click(deck, { clientX: 950, clientY: 300 });
    expect(onTipp.mock.calls).toEqual([
      [500, 300, 'mitte'],
      [50, 300, 'links'],
      [950, 300, 'rechts'],
    ]);
  });

  it('ein zweiter Finger bricht einen wartenden Tipp ab', () => {
    const onTippAbbrechen = vi.fn();
    const { deck } = zeige({ onTippAbbrechen });
    fireEvent.touchStart(deck, {
      touches: [
        { clientX: 400, clientY: 100 },
        { clientX: 600, clientY: 100 },
      ],
    });
    expect(onTippAbbrechen).toHaveBeenCalledTimes(1);
  });

  it('meldet das Aufsetzen eines Fingers (Doppeltipp-Fenster)', () => {
    const onTippRunter = vi.fn();
    const { deck } = zeige({ onTippRunter });
    fireEvent.touchStart(deck, { touches: [{ clientX: 500, clientY: 200 }] });
    expect(onTippRunter).toHaveBeenCalledWith(500, 200);
  });

  it('räumt den Pedal-Schritt beim Verlassen ab – sonst scrollte das Pedal ins Leere', () => {
    const schrittRef = { current: null } as MutableRefObject<((r: PedalRichtung) => void) | null>;
    const { unmount } = render(
      <ScrollDeck
        pages={[seite()]}
        loading={false}
        error={null}
        loadingLabel=""
        anmerkungFuer={KEINE}
        seite={0}
        onSeite={vi.fn()}
        positionRef={{ current: SCROLL_START }}
        schrittRef={schrittRef}
      />,
    );
    expect(schrittRef.current).not.toBeNull();
    unmount();
    expect(schrittRef.current).toBeNull();
  });
});

describe('ScrollDeck – die Rolle zeigt die Anmerkungen der A4-Seiten (#614)', () => {
  it('Texte von A4-Seite 2 stehen auf der Rolle beim richtigen Teil – höher gerückt', () => {
    // Sechs Teile à neun Zeilen: Teil 6 springt auf A4-Seite 2.
    const chordpro = Array.from(
      { length: 6 },
      (_, n) =>
        `{comment: Vers ${n + 1}}\n${Array.from({ length: 9 }, () => '[C]Zeile').join('\n')}`,
    ).join('\n');
    const abbildung = satzplaene({
      title: 'T',
      author: '',
      chordpro,
      originalKey: 'C',
      targetKey: 'C',
      bpm: null,
      timeSig: null,
      ccli: null,
    });
    expect(abbildung.a4.seiten).toBeGreaterThanOrEqual(2);
    const anfang = abbildung.a4.stuecke.find((s) => s.seite === 1)!;
    // Ein Text am Anfang des Teils auf Seite 2 (A4: oben auf der Seite).
    localStorage.setItem(
      textSchluessel('a4_1'),
      JSON.stringify([{ ...text(7, 'hier!'), fx: 0.5, fy: (anfang.y0 + 2) / 297, sizeCqh: 2 }]),
    );
    const rolleMm = abbildung.rolle.hoehe;
    const rolle = document.createElement('canvas');
    rolle.width = 210;
    rolle.height = Math.round(rolleMm);
    zeige({
      pages: [rolle],
      anmerkungFuer: () => ({
        seiten: Array.from({ length: abbildung.a4.seiten }, (_, i) => ({
          own: `a4_${i}`,
          over: null,
        })),
        abbildung,
      }),
    });
    const el = screen.getByText('hier!');
    const r = abbildung.rolle.stuecke.find((s) => s.teil === anfang.teil)!;
    const top = parseFloat(el.style.top);
    // Auf der Rolle beim Teil, nicht 297 mm tiefer.
    expect(top / 100).toBeCloseTo((r.y0 + 2) / (210 * (rolle.height / rolle.width)), 2);
    // Die Größe (cqh) kann jsdom nicht lesen – geprüft in `rollenAbbildung.test.ts` (textAufRolle).
  });
});

describe('ScrollDeck – malen (#608)', () => {
  it('die Mal-Ebene liegt auf der Seite in der Bildmitte – nur solange der Stift an ist', () => {
    zeige({});
    expect(screen.queryByTestId('rollen-malen')).toBeNull();
    cleanup();
    zeige({ malen: MALEN });
    expect(screen.getAllByTestId('rollen-malen')).toHaveLength(1);
  });

  it('beim Malen schaltet ein Tipp keine Leisten', () => {
    const onTipp = vi.fn();
    const { deck } = zeige({ onTipp, malen: MALEN });
    fireEvent.click(deck);
    expect(onTipp).not.toHaveBeenCalled();
  });

  it('beim Malen meldet ein Finger kein Aufsetzen – er malt', () => {
    const onTippRunter = vi.fn();
    const { deck } = zeige({ onTippRunter, malen: MALEN });
    fireEvent.touchStart(deck, { touches: [{ clientX: 500, clientY: 200 }] });
    expect(onTippRunter).not.toHaveBeenCalled();
  });

  it('zwei Finger scrollen; ein Finger nicht (der malt)', () => {
    const { deck } = zeige({ malen: MALEN });
    deck.scrollTop = 500;
    const finger = (y: number) => ({ clientY: y }) as Touch;
    fireEvent.touchStart(deck, { touches: [finger(300), finger(400)] });
    fireEvent.touchMove(deck, { touches: [finger(250), finger(350)] });
    expect(deck.scrollTop).toBe(550);
    fireEvent.touchEnd(deck, { touches: [] });
    fireEvent.touchStart(deck, { touches: [finger(300)] });
    fireEvent.touchMove(deck, { touches: [finger(100)] });
    expect(deck.scrollTop).toBe(550);
  });

  it('ohne Stift scrollt das Gerät selbst – kein eigenes Zwei-Finger-Scrollen', () => {
    const { deck } = zeige({});
    deck.scrollTop = 500;
    const finger = (y: number) => ({ clientY: y }) as Touch;
    fireEvent.touchStart(deck, { touches: [finger(300), finger(400)] });
    fireEvent.touchMove(deck, { touches: [finger(250), finger(350)] });
    expect(deck.scrollTop).toBe(500);
  });

  it('eigene Texte der Teile stehen beim Malen nur einmal da – in der Mal-Ebene', async () => {
    const chordpro = Array.from(
      { length: 3 },
      (_, n) =>
        `{comment: Vers ${n + 1}}\n${Array.from({ length: 4 }, () => '[C]Zeile').join('\n')}`,
    ).join('\n');
    const abbildung = satzplaene({
      title: 'T',
      author: '',
      chordpro,
      originalKey: 'C',
      targetKey: 'C',
      bpm: null,
      timeSig: null,
      ccli: null,
    });
    const s0 = abbildung.a4.stuecke[0];
    localStorage.setItem(
      textSchluessel('a4_0'),
      JSON.stringify([{ ...text(3, 'nur einmal'), fx: 0.5, fy: (s0.y0 + 2) / 297, sizeCqh: 2 }]),
    );
    const rolle = document.createElement('canvas');
    rolle.width = 210;
    rolle.height = Math.round(abbildung.rolle.hoehe);
    zeige({
      pages: [rolle],
      malen: MALEN,
      anmerkungFuer: () => ({ seiten: [{ own: 'a4_0', over: null }], abbildung }),
    });
    // Bis die Rolle ausgemessen ist (#626), zeigt die Seite den Text selbst – dann die Mal-Ebene.
    expect(screen.getAllByText('nur einmal')).toHaveLength(1);
    await screen.findByTestId('rollen-malen');
    expect(screen.getAllByText('nur einmal')).toHaveLength(1);
  });

  it('solange die Rolle noch ausgemessen wird (#626), steht der eigene Text trotzdem da', () => {
    const chordpro = '{comment: Vers 1}\n[C]Zeile\n[C]Zeile';
    const abbildung = satzplaene({
      title: 'T',
      author: '',
      chordpro,
      originalKey: 'C',
      targetKey: 'C',
      bpm: null,
      timeSig: null,
      ccli: null,
    });
    const s0 = abbildung.a4.stuecke[0];
    localStorage.setItem(
      textSchluessel('a4_0'),
      JSON.stringify([{ ...text(4, 'gleich da'), fx: 0.5, fy: (s0.y0 + 2) / 297, sizeCqh: 2 }]),
    );
    // Ein eigener Strich: Ausgemessen wird erst, wenn sein Bild geladen ist – jsdom lädt es nie.
    localStorage.setItem('a4_0', 'data:image/png;base64,AAAA');
    const rolle = document.createElement('canvas');
    rolle.width = 210;
    rolle.height = Math.round(abbildung.rolle.hoehe);
    zeige({
      pages: [rolle],
      malen: MALEN,
      anmerkungFuer: () => ({ seiten: [{ own: 'a4_0', over: null }], abbildung }),
    });
    expect(screen.queryByTestId('rollen-malen')).toBeNull();
    expect(screen.getAllByText('gleich da')).toHaveLength(1);
  });

  it('ein Tipp auf ein anderes Lied macht es zur Mal-Seite – die übrigen sind abgeblendet', () => {
    zeige({ malen: MALEN });
    const seiten = () => [
      ...screen.getByTestId('scroll-deck').querySelectorAll('[class*="seite"]'),
    ];
    // Nur die aktive Mal-Ebene: Die der vorigen Mal-Seite steht beim Wechsel noch, bis sie gespeichert hat (beenden).
    const malIn = () =>
      seiten().findIndex((el) =>
        el.querySelector('[data-testid="rollen-malen"]:not([data-beenden])'),
      );
    expect(malIn()).toBe(0);
    expect(seiten()[1].className).toMatch(/gedimmt/);
    fireEvent.pointerDown(seiten()[1]);
    expect(malIn()).toBe(1);
    // Die vorige steht noch, aber ohne Eingaben – sie verschwindet erst nach ihrem Speichern (kein Rücksprung).
    expect(seiten()[0].querySelector('[data-testid="rollen-malen"][data-beenden]')).not.toBeNull();
    expect(seiten()[0].className).toMatch(/gedimmt/);
    expect(seiten()[1].className).not.toMatch(/gedimmt/);
  });
});

describe('ScrollDeck – „Malen beendet“ erst nach dem Speichern', () => {
  it('meldet sich, wenn die Mal-Ebene fertig ist – nicht im selben Zug wie das Ausschalten', async () => {
    const onMalenBeendet = vi.fn();
    const p: Parameters<typeof zeige>[0] = { malen: MALEN, onMalenBeendet };
    const z = zeige(p);
    await screen.findByTestId('rollen-malen');
    p.malen = undefined;
    z.nochmal();
    expect(onMalenBeendet).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(onMalenBeendet).toHaveBeenCalledTimes(1));
  });
});

describe('ScrollDeck – Teil für Teil (OS2)', () => {
  /** Ein Lied mit Vers, Chorus und einem ---- mitten im Vers – als Rolle, 1 Bildpunkt je mm. */
  function lied(hoehe = 600) {
    const abbildung = satzplaene({
      title: 'T',
      author: '',
      chordpro:
        '{comment: Vers 1}\n[C]Eins\n[C]Zwei\n----\n[C]Drei\n{comment: Chorus}\n[F]Vier\n[F]Fünf',
      originalKey: 'C',
      targetKey: 'C',
      bpm: null,
      timeSig: null,
      ccli: null,
    });
    const rolle = document.createElement('canvas');
    rolle.width = 210;
    rolle.height = Math.round(abbildung.rolle.hoehe);
    // jsdom misst nichts: die Seite ist so breit wie A4 in mm – dann sind mm gleich Bildpunkte.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(210);
    const d = zeige({ pages: [rolle], anmerkungFuer: () => ({ seiten: [], abbildung }) });
    Object.defineProperty(d.deck, 'clientHeight', { value: hoehe });
    Object.defineProperty(d.deck, 'scrollHeight', { value: 5000 });
    const ziele: ScrollToOptions[] = [];
    d.deck.scrollTo = ((o: ScrollToOptions) => ziele.push(o)) as typeof d.deck.scrollTo;
    return { ...d, abbildung, ziele };
  }
  const knoepfe = () => screen.queryAllByRole('button', { hidden: true });

  beforeEach(() => {
    localStorage.clear();
    teilFuerTeilVergessen();
  });

  it('Trennbalken über jedem Teil und am ----, nicht über dem Titel; der aktuelle Teil ist markiert', () => {
    const { abbildung } = lied();
    const teile = abbildung.rolle.teile!;
    // Titel, Vers 1, Vers 1 nach ----, Chorus.
    expect(teile.map((t) => [t.teil, t.fort])).toEqual([
      [-1, false],
      [0, false],
      [0, true],
      [1, false],
    ]);
    const balken = document.querySelectorAll('[class*="balken"]');
    expect([...balken].map((b) => parseFloat((b as HTMLElement).style.top))).toEqual(
      teile.slice(1).map((t) => Math.round(t.y0)),
    );
    expect(screen.getByTestId('teil-markierung')).toBeTruthy();
  });

  it('Sprungleiste: ↑ und je Teil ein Kürzel (---- ohne eigenen Knopf); ein Tipp springt und leuchtet auf', () => {
    const { abbildung, ziele } = lied();
    const k = knoepfe();
    expect(k.map((b) => b.getAttribute('aria-label'))).toEqual(['Liedanfang', 'Vers 1', 'Chorus']);
    expect(k.map((b) => b.textContent)).toEqual(['', 'V1', 'C']);
    expect(k[0].getAttribute('aria-current')).toBe('true');
    fireEvent.click(k[2]);
    const chorus = abbildung.rolle.teile!.find((t) => t.teil === 1)!;
    expect(ziele.at(-1)).toEqual({ top: Math.round(chorus.y0), behavior: 'smooth' });
    expect(screen.getByTestId('teil-blitz')).toBeTruthy();
    // Der Chorus ist jetzt der aktuelle Teil – schon während das Blatt noch gleitet.
    expect(knoepfe()[2].getAttribute('aria-current')).toBe('true');
  });

  it('Pedal: zum nächsten Teil, der Teil leuchtet auf', () => {
    const { abbildung, schrittRef, ziele } = lied();
    act(() => schrittRef.current?.(1));
    const vers = abbildung.rolle.teile!.find((t) => t.teil === 0)!;
    expect(ziele.at(-1)?.top).toBe(Math.round(vers.y0));
    expect(screen.getByTestId('teil-blitz')).toBeTruthy();
  });

  it('Pedal in einem Teil, der nicht aufs Bild passt: weiter an einer ganzen Zeile', () => {
    // Ein Bildschirm von 12 mm: Der Vers passt nicht, ⅔ (8 mm) schnitte eine Zeile an.
    const { abbildung, schrittRef, ziele, deck } = lied(12);
    const vers = abbildung.rolle.teile!.find((t) => t.teil === 0 && !t.fort)!;
    deck.scrollTop = Math.round(vers.y0);
    act(() => schrittRef.current?.(1));
    const zeilen = abbildung.rolle.zeilen!.map((z) => Math.floor(z.y0));
    expect(zeilen).toContain(ziele.at(-1)?.top);
  });

  it('„Aufleuchten“ aus: kein Aufleuchten; „Sofort“: kein Gleiten', () => {
    setTeilFuerTeil({ aufleuchten: false, weiterschalten: 'sofort' });
    const { schrittRef, ziele } = lied();
    act(() => schrittRef.current?.(1));
    expect(ziele.at(-1)?.behavior).toBe('auto');
    expect(screen.queryByTestId('teil-blitz')).toBeNull();
  });

  it('Sprungleiste aus: keine Knöpfe und kein Platz am Rand', () => {
    setTeilFuerTeil({ sprungleiste: false });
    lied();
    expect(knoepfe()).toEqual([]);
    expect(screen.getByTestId('scroll-inhalt').className).not.toMatch(/mitRand/);
  });

  it('Sprungleiste an: das Blatt hält rechts Platz frei – auch wenn man die Einstellung im Liedblatt umstellt', () => {
    lied();
    expect(screen.getByTestId('scroll-inhalt').className).toMatch(/mitRand/);
    act(() => setTeilFuerTeil({ sprungleiste: false }));
    expect(screen.getByTestId('scroll-inhalt').className).not.toMatch(/mitRand/);
    expect(knoepfe()).toEqual([]);
  });

  it('ein hochgeladenes Dokument hat keine Teile: keine Balken, keine Leiste', () => {
    zeige({});
    expect(document.querySelectorAll('[class*="balken"]')).toHaveLength(0);
    expect(knoepfe()).toEqual([]);
    expect(screen.getByTestId('scroll-inhalt').className).not.toMatch(/mitRand/);
  });
});

describe('ScrollDeck – Notizen am Teil auf der Rolle (OSN N4a)', () => {
  const lied = (chordpro: string, opts: Parameters<typeof satzplaene>[1] = {}) =>
    satzplaene(
      {
        title: 'T',
        author: '',
        chordpro,
        originalKey: 'C',
        targetKey: 'C',
        bpm: null,
        timeSig: null,
        ccli: null,
      },
      opts,
    );
  const teil = (name: string, zeilen: number) =>
    `{comment: ${name}}\n${Array.from({ length: zeilen }, () => '[C]Zeile mit [G]Text').join('\n')}`;
  const SECHS = Array.from({ length: 6 }, (_, n) => teil(`Vers ${n + 1}`, 8)).join('\n');
  const MIT_ABLAUF = [
    '{flow: Vers, Chorus, Vers, Chorus}',
    teil('Vers', 3),
    teil('Chorus', 3),
  ].join('\n');

  /** Eine Rolle zu `abbildung`, die Seiten unter `song1_<i>`, Lage `lage`. */
  function rolleZeigen(
    abbildung: ReturnType<typeof lied>,
    lage: string,
    p: {
      own?: boolean;
      /** Angesehene fremde Notizen (Team-Notizen) unter `fremd_<i>`. */
      fremd?: boolean;
      malen?: typeof MALEN;
      mitLage?: boolean;
      strict?: boolean;
      festmachenRef?: MutableRefObject<((songId: number) => void) | null>;
    } = {},
  ) {
    const rolle = document.createElement('canvas');
    rolle.width = 210;
    rolle.height = Math.round(abbildung.rolle.hoehe);
    const nl: NotizLage = {
      songId: 1,
      ziel: { satz: abbildung.a4, lage, seite: 0 },
      praefixe: [
        { praefix: 'song1_', eigeneEbene: true },
        { praefix: 'song1_lyr_', eigeneEbene: false },
      ],
    };
    zeige({
      pages: [rolle],
      malen: p.malen,
      strict: p.strict,
      festmachenRef: p.festmachenRef,
      notizLageFor: p.mitLage === false ? undefined : () => nl,
      anmerkungFuer: () => ({
        seiten: Array.from({ length: abbildung.a4.seiten }, (_, i) => ({
          own: p.own === false ? null : `song1_${i}`,
          over: p.fremd ? `fremd_${i}` : null,
        })),
        abbildung,
      }),
    });
    return { rolle, nl };
  }
  /** Eine Notiz mitten im Stück `s` des Satzes `plan`, verankert mit `lage`. */
  function notizIn(
    plan: ReturnType<typeof lied>['a4'],
    original: number,
    lage: string,
    extra = {},
  ) {
    const s = plan.stuecke.find((x) => x.original === original)!;
    const fx = (s.x + 20) / PAGE_W;
    const fy = (s.y0 + 0.5 * (s.y1 - s.y0)) / PAGE_H;
    const anker = { ...textZuAnker(plan, s.seite, fx, fy, lage)!, ...extra };
    return {
      seite: s.seite,
      t: { id: 5, fx, fy, text: 'am Teil', color: '#000', sizeCqh: 2, anker },
    };
  }

  it('Stempel anders: die Notiz steht beim Teil – wie beim Blättern, auf die Rolle umgerechnet', () => {
    const alt = lied(SECHS).a4;
    const gross = lied(SECHS, { fontPt: 16 });
    const { seite: s, t } = notizIn(alt, 4, 'L-alt');
    localStorage.setItem(textSchluessel(`song1_${s}`), JSON.stringify([t]));
    const { rolle, nl } = rolleZeigen(gross, 'L-gross');
    // Erwartet: verteilen (Blättern) je A4-Seite, dann textAufRolle – dieselbe Regel.
    const liste = streifen(gross);
    const hoeheMm = (PAGE_W * rolle.height) / rolle.width;
    const quellen = [{ key: `song1_${s}`, seite: s, eigeneEbene: true, texte: [t] }];
    const erwartet = Array.from({ length: gross.a4.seiten }, (_, i) =>
      verteilen(quellen, { ...nl.ziel, seite: i }, `song1_${i}`).map((x) =>
        textAufRolle(x, liste, i, hoeheMm),
      ),
    ).flat()[0]!;
    const top = parseFloat(screen.getByText('am Teil').style.top);
    expect(top / 100).toBeCloseTo(erwartet.fy, 4);
    // Gegenprobe: an `fx`/`fy` der alten Seite stünde sie woanders.
    const ohne = textAufRolle(t, liste, s, hoeheMm)!;
    expect(Math.abs(ohne.fy - erwartet.fy)).toBeGreaterThan(0.01);
  });

  it('Team-Notizen (N6): eine verankerte fremde Notiz steht beim Teil – wie die eigenen', () => {
    const alt = lied(SECHS).a4;
    const gross = lied(SECHS, { fontPt: 16 });
    const { seite: s, t } = notizIn(alt, 4, 'L-alt');
    localStorage.setItem(textSchluessel(`fremd_${s}`), JSON.stringify([t]));
    const { rolle, nl } = rolleZeigen(gross, 'L-gross', { own: false, fremd: true });
    const liste = streifen(gross);
    const hoeheMm = (PAGE_W * rolle.height) / rolle.width;
    const quellen = [{ key: `fremd_${s}`, seite: s, eigeneEbene: true, texte: [t] }];
    const erwartet = Array.from({ length: gross.a4.seiten }, (_, i) =>
      verteilen(quellen, { ...nl.ziel, seite: i }, null).map((x) =>
        textAufRolle(x, liste, i, hoeheMm),
      ),
    ).flat()[0]!;
    const top = parseFloat(screen.getByText('am Teil').style.top);
    expect(top / 100).toBeCloseTo(erwartet.fy, 4);
    // Gegenprobe: roh an `fx`/`fy` ihrer Seite stünde sie woanders.
    const ohne = textAufRolle(t, liste, s, hoeheMm)!;
    expect(Math.abs(ohne.fy - erwartet.fy)).toBeGreaterThan(0.01);
  });

  it('ohne Lage der Rolle (`notizLageFor` fehlt) wie bisher an fx/fy', () => {
    const alt = lied(SECHS).a4;
    const gross = lied(SECHS, { fontPt: 16 });
    const { seite: s, t } = notizIn(alt, 4, 'L-alt');
    localStorage.setItem(textSchluessel(`song1_${s}`), JSON.stringify([t]));
    const { rolle } = rolleZeigen(gross, 'L-gross', { mitLage: false });
    const ohne = textAufRolle(t, streifen(gross), s, (PAGE_W * rolle.height) / rolle.width)!;
    expect(parseFloat(screen.getByText('am Teil').style.top) / 100).toBeCloseTo(ohne.fy, 4);
  });

  it('„bei jeder Wiederholung“: an jedem Chorus, mit dem kleinen Kettenglied', () => {
    const abb = lied(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const { seite: s, t } = notizIn(abb.a4, 1, 'L', { jedeWiederholung: true });
    localStorage.setItem(textSchluessel(`song1_${s}`), JSON.stringify([t]));
    rolleZeigen(abb, 'L');
    expect(screen.getAllByText('am Teil')).toHaveLength(2);
    expect(screen.getAllByTitle('Bei jeder Wiederholung')).toHaveLength(2);
  });

  it('aus der anderen Darstellung: verankerte Notizen stehen auch hier', () => {
    const abb = lied(SECHS);
    const { seite: s, t } = notizIn(abb.a4, 2, 'L-nurtext');
    localStorage.setItem(textSchluessel(`song1_lyr_${s}`), JSON.stringify([t]));
    rolleZeigen(abb, 'L');
    expect(screen.getAllByText('am Teil')).toHaveLength(1);
  });

  it('eigene Ebene ausgeblendet („Notizen von …“): keine eigenen Notizen am Teil', () => {
    const abb = lied(SECHS);
    const { seite: s, t } = notizIn(abb.a4, 2, 'L-alt');
    localStorage.setItem(textSchluessel(`song1_${s}`), JSON.stringify([t]));
    localStorage.setItem(textSchluessel(`song1_lyr_${s}`), JSON.stringify([{ ...t, id: 6 }]));
    rolleZeigen(abb, 'L', { own: false });
    expect(screen.queryByText('am Teil')).toBeNull();
  });

  it('die Rolle wächst auch für eine verteilte Notiz unter dem letzten Teil (#626)', async () => {
    const abb = lied(teil('Vers 1', 2));
    const s0 = abb.a4.stuecke[0];
    const fx = 0.5;
    const fy = (s0.y1 + 60) / PAGE_H; // weit unter dem einzigen Teil
    const anker = textZuAnker(abb.a4, 0, fx, fy, 'L-nurtext')!;
    expect(anker).toBeTruthy();
    // Nur in der ANDEREN Darstellung – die rohe Messung der eigenen Ebene sieht sie nicht.
    localStorage.setItem(
      textSchluessel('song1_lyr_0'),
      JSON.stringify([{ id: 9, fx, fy, text: 'unten', color: '#000', sizeCqh: 2, anker }]),
    );
    rolleZeigen(abb, 'L');
    const el = await screen.findByText('unten');
    const box = el.closest('[style*="aspect-ratio"]') as HTMLElement;
    const [w, h] = box.style.aspectRatio.split('/').map((x) => parseFloat(x));
    expect((h / w) * PAGE_W).toBeGreaterThan(abb.rolle.hoehe + 10);
  });

  it('Team-Notizen (N6): die Rolle wächst auch für eine fremde Notiz, die unter einer anderen Seite liegt', async () => {
    const abb = lied(teil('Vers 1', 2));
    const s0 = abb.a4.stuecke[0];
    const fx = 0.5;
    const fy = (s0.y1 + 60) / PAGE_H; // weit unter dem einzigen Teil
    const anker = textZuAnker(abb.a4, 0, fx, fy, 'L-alt')!;
    // Gespeichert unter Seite 4 (das Lied war früher länger) – die rohe Messung von `fremd_0` sieht sie nicht.
    localStorage.setItem(
      textSchluessel('fremd_3'),
      JSON.stringify([{ id: 9, fx, fy, text: 'fremd unten', color: '#000', sizeCqh: 2, anker }]),
    );
    rolleZeigen(abb, 'L', { own: false, fremd: true });
    const el = await screen.findByText('fremd unten');
    const box = el.closest('[style*="aspect-ratio"]') as HTMLElement;
    await vi.waitFor(() => {
      const [w, h] = box.style.aspectRatio.split('/').map((x) => parseFloat(x));
      expect((h / w) * PAGE_W).toBeGreaterThan(abb.rolle.hoehe + 10);
    });
  });

  it('beim Malen (N4b): die Mal-Ebene zeigt eine Notiz am Teil, genau einmal – auch wenn sie gespeichert in einer Lücke steht', async () => {
    // Gesucht: eine Notiz, die gespeichert in einer Lücke steht, am Teil aber in einem Kern. Bis N4b fehlte sie beim Malen.
    const alt = lied(SECHS).a4;
    const gross = lied(SECHS, { fontPt: 16 });
    const liste = streifen(gross);
    const hoeheMm = gross.rolle.hoehe;
    let fund: { seite: number; t: ReturnType<typeof notizIn>['t'] } | null = null;
    for (const st of alt.stuecke)
      for (let a = 0.05; a < 1 && !fund; a += 0.05) {
        const fx = (st.x + 20) / PAGE_W;
        const fy = (st.y0 + a * (st.y1 - st.y0)) / PAGE_H;
        const anker = textZuAnker(alt, st.seite, fx, fy, 'L-alt');
        if (!anker) continue;
        const t = { id: 5, fx, fy, text: 'am Teil', color: '#000', sizeCqh: 2, anker };
        const roh = textAufRolle(t, liste, st.seite, hoeheMm);
        const quellen = [
          { key: `song1_${st.seite}`, seite: st.seite, eigeneEbene: true, texte: [t] },
        ];
        const am = Array.from({ length: gross.a4.seiten }, (_, i) =>
          verteilen(quellen, { satz: gross.a4, lage: 'L-gross', seite: i }, `song1_${i}`).map((x) =>
            textAufRolle(x, liste, i, hoeheMm),
          ),
        ).flat()[0];
        if (roh?.art === 'luecke' && am?.art === 'kern') fund = { seite: st.seite, t };
      }
    expect(fund).not.toBeNull();
    localStorage.setItem(textSchluessel(`song1_${fund!.seite}`), JSON.stringify([fund!.t]));
    rolleZeigen(gross, 'L-gross', { malen: MALEN });
    const ebene = await screen.findByTestId('rollen-malen');
    expect(screen.getAllByText('am Teil')).toHaveLength(1);
    expect(within(ebene).getAllByText('am Teil')).toHaveLength(1);
  });

  it('beim Malen (N4b): „bei jeder Wiederholung“ steht auch in der Mal-Ebene an jedem Chorus', async () => {
    const abb = lied(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const { seite: s, t } = notizIn(abb.a4, 1, 'L', { jedeWiederholung: true });
    localStorage.setItem(textSchluessel(`song1_${s}`), JSON.stringify([t]));
    rolleZeigen(abb, 'L', { malen: MALEN });
    const ebene = await screen.findByTestId('rollen-malen');
    expect(within(ebene).getAllByText('am Teil')).toHaveLength(2);
    expect(screen.getAllByText('am Teil')).toHaveLength(2);
  });

  it('Festmachen vor dem Umstellen auch beim Scrollen: jede A4-Seite des Lieds, nur Notizen ohne Anker', () => {
    const abb = lied(SECHS);
    const v5 = abb.a4.stuecke.find((x) => x.original === 5)!;
    const ohne = {
      id: 1,
      fx: 0.4,
      fy: (v5.y0 + 2) / PAGE_H,
      text: 'ohne',
      color: '#000',
      sizeCqh: 2,
    };
    const mit = notizIn(abb.a4, 0, 'L-alt');
    localStorage.setItem(textSchluessel(`song1_${v5.seite}`), JSON.stringify([ohne]));
    localStorage.setItem(textSchluessel(`song1_${mit.seite}`), JSON.stringify([mit.t]));
    const festmachenRef: MutableRefObject<((songId: number) => void) | null> = { current: null };
    rolleZeigen(abb, 'L', { festmachenRef });
    act(() => festmachenRef.current?.(1));
    const lesen = (s: number) =>
      JSON.parse(localStorage.getItem(textSchluessel(`song1_${s}`))!) as {
        anker?: { lage: string; teil: number };
      }[];
    expect(lesen(v5.seite)[0].anker).toMatchObject({ lage: 'L', teil: 5 });
    // Schon verankert: bleibt, wie es war
    expect(lesen(mit.seite)[0].anker?.lage).toBe('L-alt');
    // Anderes Lied: nichts
    localStorage.setItem(textSchluessel(`song1_${v5.seite}`), JSON.stringify([ohne]));
    act(() => festmachenRef.current?.(2));
    expect(lesen(v5.seite)[0].anker).toBeUndefined();
  });

  it('Papierkorb auf der Rolle löscht am Herkunftsschlüssel, Rückgängig holt die Notiz samt Anker zurück', async () => {
    const abb = lied(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const { seite: s, t } = notizIn(abb.a4, 1, 'L', { jedeWiederholung: true });
    const schluessel = textSchluessel(`song1_${s}`);
    localStorage.setItem(schluessel, JSON.stringify([t]));
    rolleZeigen(abb, 'L', { malen: MALEN });
    await screen.findByTestId('rollen-malen');
    fireEvent.click(screen.getByRole('button', { name: 'Alles löschen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Löschen' }));
    expect(JSON.parse(localStorage.getItem(schluessel) ?? '[]')).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    expect(JSON.parse(localStorage.getItem(schluessel)!)).toEqual([t]);
  });

  it('Stift an und wieder aus schreibt nichts – auch nicht unter StrictMode', async () => {
    const abb = lied(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const { seite: s, t } = notizIn(abb.a4, 1, 'L', { jedeWiederholung: true });
    const lyr = { ...notizIn(abb.a4, 0, 'L-nurtext').t, id: 8, text: 'nur text' };
    localStorage.setItem(textSchluessel(`song1_${s}`), JSON.stringify([t]));
    localStorage.setItem(textSchluessel(`song1_lyr_${s}`), JSON.stringify([lyr]));
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
    rolleZeigen(abb, 'L', { malen: MALEN, strict: true });
    const ebene = await screen.findByTestId('rollen-malen');
    expect(within(ebene).getByText('nur text')).toBeTruthy();
    cleanup();
    const angefasst = [...setItem.mock.calls, ...removeItem.mock.calls].filter(([k]) =>
      String(k).startsWith('song1'),
    );
    expect(angefasst).toEqual([]);
  });
});

describe('ScrollDeck – hat ein Mensch gescrollt? (`onSeite`)', () => {
  // jsdom misst nichts: jede Seite 1000px hoch, das Fenster 500px.
  const mass = (name: string, wert: (el: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, name as 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return wert(this);
    });
  const stelle = (el: HTMLElement) => [...(el.parentElement?.children ?? [])].indexOf(el) * 1000;

  async function aufbauen() {
    mass('offsetTop', stelle);
    mass('offsetHeight', (el) => (el.dataset.testid === 'scroll-inhalt' ? 5000 : 1000));
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(500);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(5000);
    const onSeite = vi.fn();
    const deckMit = (pages: HTMLCanvasElement[]) => (
      <ScrollDeck
        pages={pages}
        loading={false}
        error={null}
        loadingLabel=""
        anmerkungFuer={KEINE}
        seite={0}
        onSeite={onSeite}
        positionRef={{ current: SCROLL_START }}
        schrittRef={{ current: null }}
      />
    );
    const { rerender } = render(deckMit(Array.from({ length: 5 }, seite)));
    const deck = screen.getByTestId('scroll-deck');
    const scrolle = async (y: number) => {
      deck.scrollTop = y;
      fireEvent.scroll(deck);
      await act(() => new Promise((r) => setTimeout(r, 40)));
    };
    await scrolle(0);
    onSeite.mockClear();
    return {
      onSeite,
      deck,
      scrolle,
      neu: () => rerender(deckMit(Array.from({ length: 5 }, seite))),
    };
  }

  it('ohne Geste: nein; mit Finger, Rad oder Maus: ja', async () => {
    const { onSeite, deck, scrolle } = await aufbauen();
    await scrolle(1000);
    expect(onSeite).toHaveBeenLastCalledWith(1, false);
    fireEvent.touchStart(deck, { touches: [{ clientX: 1, clientY: 1 }] });
    await scrolle(2000);
    expect(onSeite).toHaveBeenLastCalledWith(2, true);
  });

  it('nach dem Drehen gilt die frühere Geste nicht mehr, die nächste schon', async () => {
    const { onSeite, deck, scrolle } = await aufbauen();
    fireEvent.wheel(deck);
    await scrolle(1000);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(700);
    await scrolle(2000);
    expect(onSeite).toHaveBeenLastCalledWith(2, false);
    fireEvent.wheel(deck);
    await scrolle(3000);
    expect(onSeite).toHaveBeenLastCalledWith(3, true);
  });

  it('nach einem Neuaufbau der Seiten gilt die frühere Geste nicht mehr', async () => {
    const { onSeite, deck, scrolle, neu } = await aufbauen();
    fireEvent.wheel(deck);
    await scrolle(1000);
    expect(onSeite).toHaveBeenLastCalledWith(1, true);
    neu();
    await scrolle(3000);
    expect(onSeite).toHaveBeenLastCalledWith(3, false);
  });
});

describe('ScrollDeck – ein angesprungenes kurzes Lied bleibt gewählt', () => {
  // Jede Seite 200px hoch, das Fenster 500px: Die Bildmitte liegt immer schon im nächsten Lied.
  const mass = (name: string, wert: (el: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, name as 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return wert(this);
    });
  let hoch = 200;

  async function aufbauen() {
    hoch = 200;
    mass('offsetTop', (el) => [...(el.parentElement?.children ?? [])].indexOf(el) * hoch);
    mass('offsetHeight', (el) => (el.dataset.testid === 'scroll-inhalt' ? 10 * hoch : hoch));
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(500);
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(2300);
    const onSeite = vi.fn();
    const schrittRef = { current: null as ((r: PedalRichtung) => void) | null };
    const positionRef = { current: SCROLL_START };
    const deckMit = (pages: HTMLCanvasElement[], aktiv: number) => (
      <ScrollDeck
        pages={pages}
        loading={false}
        error={null}
        loadingLabel=""
        anmerkungFuer={KEINE}
        seite={aktiv}
        onSeite={onSeite}
        positionRef={positionRef}
        schrittRef={schrittRef}
      />
    );
    let pages = Array.from({ length: 10 }, seite);
    const { rerender } = render(deckMit(pages, 0));
    const deck = screen.getByTestId('scroll-deck');
    // jsdom kennt kein `scrollTo` – die Bewegung macht der Test selbst.
    deck.scrollTo = vi.fn();
    const scrolle = async (y: number) => {
      deck.scrollTop = y;
      fireEvent.scroll(deck);
      await act(() => new Promise((r) => setTimeout(r, 40)));
    };
    return {
      onSeite,
      deck,
      scrolle,
      schrittRef,
      waehle: (i: number) => rerender(deckMit(pages, i)),
      neu: (i: number) => {
        pages = Array.from({ length: 10 }, seite);
        rerender(deckMit(pages, i));
      },
    };
  }

  it('Tipp auf ein Lied: Der Sprung selbst meldet kein anderes; erst ein Wisch gibt die Bildmitte frei', async () => {
    const { onSeite, deck, scrolle, waehle } = await aufbauen();
    waehle(3);
    expect(deck.scrollTop).toBe(600);
    await scrolle(600);
    expect(onSeite).not.toHaveBeenCalled();
    fireEvent.touchStart(deck, { touches: [{ clientX: 1, clientY: 1 }] });
    await scrolle(600); // nur getippt
    expect(onSeite).not.toHaveBeenCalled();
    await scrolle(620);
    expect(onSeite).toHaveBeenLastCalledWith(4, true);
  });

  it('Pedal: gemeldet wird sofort das Lied am Ziel, unterwegs und danach kein anderes', async () => {
    const { onSeite, scrolle, waehle, schrittRef } = await aufbauen();
    waehle(3);
    await scrolle(600);
    act(() => schrittRef.current?.(1));
    expect(onSeite.mock.calls).toEqual([[4, true]]);
    waehle(4);
    await scrolle(700);
    await scrolle(799);
    await scrolle(800);
    expect(onSeite).toHaveBeenCalledTimes(1);
  });

  it('Neuaufbau: Das angesprungene Lied bleibt oben und gewählt', async () => {
    const { onSeite, deck, scrolle, waehle, neu } = await aufbauen();
    waehle(3);
    await scrolle(600);
    hoch = 150;
    neu(3);
    expect(deck.scrollTop).toBe(450);
    await scrolle(450);
    expect(onSeite).not.toHaveBeenCalled();
  });

  it('Neue Größe: Steht das Lied noch oben, bleibt es gewählt – sonst gilt die Bildmitte', async () => {
    const { onSeite, scrolle, waehle } = await aufbauen();
    waehle(3);
    await scrolle(600);
    hoch = 190;
    await scrolle(610);
    expect(onSeite).not.toHaveBeenCalled();
    hoch = 130;
    await scrolle(610);
    expect(onSeite).toHaveBeenLastCalledWith(6, false);
  });
});
