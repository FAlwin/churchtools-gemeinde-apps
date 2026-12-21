// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRef, type ComponentProps, type MutableRefObject } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ScrollDeck } from './ScrollDeck';
import { SCROLL_START, type ScrollPosition } from '../utils/scrollPosition';
import { textSchluessel } from '../utils/annotationKeys';
import type { PedalRichtung } from '../utils/pedalTasten';
import { satzplaene } from '@ui/lied/chordPdf';
import type { Anmerkungsquelle } from '@ui/lied/rollenAbbildung';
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
      malen={p.malen}
      seite={0}
      onSeite={vi.fn()}
      positionRef={positionRef}
      onTipp={p.onTipp}
      onTippAbbrechen={p.onTippAbbrechen}
      onTippRunter={p.onTippRunter}
      schrittRef={schrittRef}
    />
  );
  const { rerender } = render(deckMit(p.pages ?? [seite(), seite()]));
  return {
    schrittRef,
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
    const malIn = () =>
      seiten().findIndex((el) => el.querySelector('[data-testid="rollen-malen"]'));
    expect(malIn()).toBe(0);
    expect(seiten()[1].className).toMatch(/gedimmt/);
    fireEvent.pointerDown(seiten()[1]);
    expect(malIn()).toBe(1);
    expect(seiten()[0].className).toMatch(/gedimmt/);
    expect(seiten()[1].className).not.toMatch(/gedimmt/);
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
