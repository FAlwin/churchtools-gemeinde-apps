// @vitest-environment jsdom
import { useRef, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AnnotationText } from '@shared/types/index';
import { satzplaene } from '@ui/lied/chordPdf';
import { usePageDraw, type TextUmleitung } from '../hooks/usePageDraw';
import { verteilen, type Seitenlage } from '../utils/teilNotizen';
import { HINT_LASSO_MENUE, markTourDone } from '../utils/onboarding';
import type { Rahmen } from '../utils/lasso';
import { LassoEbene } from './LassoEbene';

/**
 * Das Menü der Lasso-Auswahl (LM1) – mit echtem `usePageDraw` und echter Umleitung, hier an Texten: jsdom hat keine
 * Leinwand, die Striche prüft `e2e/chart-lasso.spec.ts`.
 */
const KEY = 'worship_docdraw_song1_voriginal_0';
const satz = satzplaene(
  {
    title: 'T',
    author: '',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    timeSig: null,
    ccli: null,
    chordpro: '{comment: Vers}\n[C]Eine Zeile\n[C]Noch eine\n[C]Und noch eine',
  },
  {},
).a4;
const ziel: Seitenlage = { satz, lage: 'L', seite: 0 };
const notiz = (id: number, fx: number, text: string): AnnotationText => ({
  id,
  fx,
  fy: 0.5,
  text,
  color: '#f00',
  sizeCqh: 2,
});

let speicher: AnnotationText[] = [];
let draw: ReturnType<typeof usePageDraw>;

function Seite({ ablegbar, lasso = true }: { ablegbar?: (z: Rahmen) => boolean; lasso?: boolean }) {
  const [liste, setListe] = useState(speicher);
  speicher = liste;
  const leinwand = useRef<HTMLCanvasElement | null>(null);
  const layer = useRef<HTMLDivElement | null>(null);
  const umleitung = useRef<TextUmleitung | null>(null);
  const anzeige = verteilen([{ key: KEY, seite: 0, eigeneEbene: true, texte: liste }], ziel, KEY);
  umleitung.current = { anzeige, ziel, eigenerKey: KEY, schreiben: (_k, f) => setListe(f) };
  const roh = usePageDraw(KEY, leinwand, layer, 0, vi.fn(), umleitung);
  draw = { ...roh, texts: anzeige };
  return (
    <>
      <canvas ref={leinwand} width={100} height={100} />
      {lasso && <LassoEbene leinwandRef={leinwand} draw={draw} ablegbar={ablegbar} />}
    </>
  );
}

const ebene = () => screen.getByTestId('lasso-ebene');
async function zug(punkte: [number, number][]) {
  const an = (p: [number, number]) => ({ pointerId: 1, clientX: p[0], clientY: p[1] });
  fireEvent.pointerDown(ebene(), an(punkte[0]));
  for (const p of punkte.slice(1)) fireEvent.pointerMove(ebene(), an(p));
  await act(async () => {
    fireEvent.pointerUp(ebene(), an(punkte[punkte.length - 1]));
    await Promise.resolve();
  });
}
/** Kreist die zwei Notizen bei 300 und 500 von 1000 px ein. */
const einkreisen = () =>
  zug([
    [200, 400],
    [600, 400],
    [600, 600],
    [200, 600],
  ]);
function waehle(eintrag: 'Duplizieren' | 'Löschen') {
  fireEvent.click(screen.getByRole('button', { name: 'Menü der Auswahl' }));
  fireEvent.click(screen.getByRole('menuitem', { name: eintrag }));
}
/** Jede ausgeschnittene Fläche ist voller Striche. */
function stricheUeberall() {
  const nichts = () => {};
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: nichts,
    fill: nichts,
    clearRect: nichts,
    save: nichts,
    restore: nichts,
    translate: nichts,
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4).fill(255),
    }),
  } as unknown as null);
}
const texte = () => speicher.map((t) => t.text).sort();

describe('Menü der Lasso-Auswahl (LM1)', () => {
  beforeEach(() => {
    localStorage.clear();
    markTourDone(HINT_LASSO_MENUE);
    speicher = [notiz(1, 0.3, 'leise'), notiz(2, 0.5, 'laut'), notiz(3, 0.9, 'daneben')];
    vi.stubGlobal(
      'Path2D',
      class {
        moveTo() {}
        lineTo() {}
        closePath() {}
      },
    );
    // jsdom kennt keine PointerEvents mit Koordinaten.
    vi.stubGlobal(
      'PointerEvent',
      class extends MouseEvent {
        pointerId: number;
        constructor(typ: string, init: PointerEventInit = {}) {
          super(typ, init);
          this.pointerId = init.pointerId ?? 0;
        }
      },
    );
    const nichts = () => {};
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: nichts,
      fill: nichts,
      clearRect: nichts,
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
      }),
    } as unknown as null);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:,');
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      right: 1000,
      bottom: 1000,
      width: 1000,
      height: 1000,
    } as DOMRect);
    HTMLElement.prototype.setPointerCapture = nichts;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('Löschen nimmt nur die Auswahl weg – ein Rückgängig holt alles zurück', async () => {
    render(<Seite />);
    const vorher = speicher;
    await einkreisen();
    waehle('Löschen');
    expect(texte()).toEqual(['daneben']);
    expect(screen.queryByTestId('lasso-auswahl')).toBeNull();
    act(() => draw.undo());
    expect([...speicher].sort((a, b) => a.id - b.id)).toEqual(vorher);
    expect(draw.canUndo).toBe(false);
  });

  it('erst verschoben, dann gelöscht: Rückgängig bringt es an die Stelle vom Auswählen', async () => {
    render(<Seite />);
    await einkreisen();
    await zug([
      [400, 500],
      [450, 500],
    ]);
    expect(speicher[0].fx).toBeCloseTo(0.35);
    waehle('Löschen');
    act(() => draw.undo());
    expect(speicher.find((t) => t.id === 1)!.fx).toBeCloseTo(0.3);
    expect(speicher).toHaveLength(3);
  });

  it('Duplizieren: eigene Notizen mit neuen Kennungen und eigenem Anker – ein Schritt', async () => {
    render(<Seite />);
    const vorher = speicher;
    await einkreisen();
    waehle('Duplizieren');
    expect(texte()).toEqual(['daneben', 'laut', 'laut', 'leise', 'leise']);
    expect(speicher.slice(0, 3)).toEqual(vorher);
    expect(new Set(speicher.map((t) => t.id)).size).toBe(5);
    for (const k of speicher.slice(3)) {
      expect(Number.isInteger(k.id)).toBe(true);
      expect(k).not.toHaveProperty('quelle');
      expect(k.anker).toBeDefined();
    }
    expect(speicher[3].fx).toBeCloseTo(0.34);
    expect(speicher[3].fy).toBeCloseTo(0.54);
    // Die KOPIE ist ausgewählt: Ziehen bewegt sie, nicht das Original.
    await zug([
      [440, 540],
      [440, 640],
    ]);
    expect(speicher[3].fy).toBeCloseTo(0.64);
    expect(speicher.slice(0, 3)).toEqual(vorher);
    act(() => draw.undo());
    expect(speicher).toEqual(vorher);
    expect(draw.canUndo).toBe(false);
  });

  it('unbewegte Kopie danebengetippt abgelegt: Der Schritt bleibt, Rückgängig nimmt sie weg', async () => {
    render(<Seite />);
    await einkreisen();
    waehle('Duplizieren');
    await zug([[50, 50]]);
    expect(screen.queryByTestId('lasso-auswahl')).toBeNull();
    expect(speicher).toHaveLength(5);
    act(() => draw.undo());
    expect(speicher).toHaveLength(3);
  });

  it('eine Kopie, die abgelegt werden MUSS, wo nichts gespeichert wird: zurück aufs Original, der Schritt bleibt', async () => {
    stricheUeberall();
    // Gespeichert wird nur an der Stelle des Originals (links oben bei 0,2/0,4).
    const nurDort = (r: Rahmen) => Math.abs(r.x - 0.2) < 0.02 && Math.abs(r.y - 0.4) < 0.02;
    const { rerender } = render(<Seite ablegbar={nurDort} />);
    await einkreisen();
    waehle('Duplizieren');
    expect(speicher[3].fx).toBeCloseTo(0.34);
    rerender(<Seite ablegbar={nurDort} lasso={false} />);
    expect(speicher).toHaveLength(5);
    expect(speicher[3].fx).toBeCloseTo(0.3);
    expect(draw.canUndo).toBe(true);
    act(() => draw.undo());
    expect(speicher).toHaveLength(3);
  });

  it('das Original steht, wo nichts gespeichert wird (Rolle: am Trennbalken): unbewegt lässt es sich duplizieren', async () => {
    stricheUeberall();
    const nichtDort = (r: Rahmen) => Math.abs(r.x - 0.2) > 0.02;
    render(<Seite ablegbar={nichtDort} />);
    const vorher = speicher;
    await einkreisen();
    waehle('Duplizieren');
    expect(screen.queryByRole('status')).toBeNull();
    expect(speicher).toHaveLength(5);
    expect(speicher.slice(0, 3)).toEqual(vorher);
    act(() => draw.undo());
    expect(speicher).toEqual(vorher);
    expect(draw.canUndo).toBe(false);
  });

  it('das Original an eine gesperrte Stelle geschoben: Hinweis statt Kopie', async () => {
    stricheUeberall();
    const nurDort = (r: Rahmen) => Math.abs(r.x - 0.2) < 0.02;
    render(<Seite ablegbar={nurDort} />);
    await einkreisen();
    await zug([
      [400, 500],
      [500, 500],
    ]);
    waehle('Duplizieren');
    expect(screen.getByRole('status').textContent).toContain('Hier wird nichts gespeichert');
    expect(speicher).toHaveLength(3);
  });

  it('zweimal dupliziert sind zwei Schritte', async () => {
    render(<Seite />);
    await einkreisen();
    waehle('Duplizieren');
    waehle('Duplizieren');
    expect(speicher).toHaveLength(7);
    act(() => draw.undo());
    expect(speicher).toHaveLength(5);
    act(() => draw.undo());
    expect(speicher).toHaveLength(3);
    expect(draw.canUndo).toBe(false);
  });

  it('eine Kopie gelöscht: Rückgängig holt die Kopie zurück, das zweite nimmt das Duplizieren zurück', async () => {
    render(<Seite />);
    await einkreisen();
    waehle('Duplizieren');
    waehle('Löschen');
    expect(texte()).toEqual(['daneben', 'laut', 'leise']);
    act(() => draw.undo());
    expect(speicher).toHaveLength(5);
    act(() => draw.undo());
    expect(speicher).toHaveLength(3);
  });

  it('beim Ziehen sind „⋯“ und das offene Menü weg, danach ist der Knopf wieder da', async () => {
    render(<Seite />);
    await einkreisen();
    fireEvent.click(screen.getByRole('button', { name: 'Menü der Auswahl' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.pointerDown(ebene(), { pointerId: 1, clientX: 400, clientY: 500 });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Menü der Auswahl' })).toBeNull();
    fireEvent.pointerUp(ebene(), { pointerId: 1, clientX: 400, clientY: 500 });
    expect(screen.getByRole('button', { name: 'Menü der Auswahl' })).toBeTruthy();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('der einmalige Hinweis: „Verstanden“ schließt ihn, die Auswahl bleibt', async () => {
    localStorage.clear();
    render(<Seite />);
    await einkreisen();
    const ok = screen.getByRole('button', { name: 'Verstanden' });
    fireEvent.pointerDown(ok, { pointerId: 1, clientX: 5, clientY: 5 });
    fireEvent.click(ok);
    expect(screen.queryByRole('button', { name: 'Verstanden' })).toBeNull();
    expect(screen.getByTestId('lasso-auswahl')).toBeTruthy();
  });
});
