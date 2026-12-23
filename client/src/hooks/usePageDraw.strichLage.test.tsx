// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePageDraw, type TextUmleitung } from './usePageDraw';
import { umzugVormerken } from '../services/annotations';
import { satzplaene } from '@ui/lied/chordPdf';
import type { StrichLage } from '@shared/types/index';

/**
 * Striche am Teil (OSN N7): Beim Blättern geht mit jedem Strich-Speichern die Lage mit – der Satz, in dem die Seite
 * stand, als gemalt wurde. Auf der Rolle malt der Hook in einen Entwurf; dort schreibt `rolleSpeichern` die Lage, der
 * Hook darf keine erfinden.
 */
const EIGEN = 'worship_docdraw_song1_voriginal_0';
const BILD = 'data:image/png;base64,QUJD';
const lied = {
  id: 1,
  arrangementId: 1,
  arrangementName: 'S',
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
  chordpro: '{comment: Vers 1}\n[C]Eine Zeile',
};
const SATZ = satzplaene(lied, {}).a4;

function aufbau(eigenerKey: string, lage: string) {
  const umleitung = {
    current: {
      anzeige: [],
      ziel: { satz: SATZ, lage, seite: 0 },
      eigenerKey,
      schreiben: vi.fn(),
    } as TextUmleitung,
  };
  const push = vi.fn();
  const leinwand = {
    width: 10,
    toDataURL: () => BILD,
    getContext: () => null,
  } as unknown as HTMLCanvasElement;
  const strokesRef = { current: leinwand };
  const layerRef = { current: null } as React.MutableRefObject<HTMLDivElement | null>;
  const hook = renderHook(
    (p: { lage: string }) => usePageDraw(EIGEN, strokesRef, layerRef, 0, push, umleitung, p.lage),
    { initialProps: { lage } },
  );
  return { ...hook, push, umleitung, leinwand };
}
const gepushteLage = (push: ReturnType<typeof vi.fn>) =>
  push.mock.calls.filter((c) => c[1] === 'strichLage').map((c) => c[2] as StrichLage | null);

describe('usePageDraw: Lage der Striche (OSN N7)', () => {
  beforeEach(() => localStorage.clear());

  it('Blättern: Bild und Lage des gezeigten Satzes gehen zusammen hinaus', () => {
    const { result, push } = aufbau(EIGEN, 'L1');
    result.current.saveStrokes();
    expect(push).toHaveBeenCalledWith(EIGEN, 'strokes', BILD);
    expect(gepushteLage(push)).toEqual([expect.objectContaining({ lage: 'L1' })]);
  });

  it('die Lage vom Zeitpunkt der Auswahl, auch wenn bis zum Speichern umgestellt wurde (Lasso)', () => {
    const { result, push, umleitung, leinwand } = aufbau(EIGEN, 'L1');
    const speichern = result.current.strichSpeicherFuer();
    umleitung.current = { ...umleitung.current, ziel: { satz: SATZ, lage: 'L2', seite: 0 } };
    speichern(leinwand);
    expect(gepushteLage(push)).toEqual([expect.objectContaining({ lage: 'L1' })]);
  });

  it('Rolle: die Umleitung gehört zu einer A4-Seite, nicht zum Entwurf – keine Lage erfinden', () => {
    const { result, push } = aufbau('worship_docdraw_song1_voriginal_3', 'L1');
    result.current.saveStrokes();
    expect(gepushteLage(push)).toEqual([null]);
  });

  it('Papierkorb: Bild weg, Lage weg', () => {
    const { result, push } = aufbau(EIGEN, 'L1');
    result.current.clearAll();
    expect(push).toHaveBeenCalledWith(EIGEN, 'strokes', null);
    expect(gepushteLage(push)).toEqual([null]);
  });

  it('Papierkorb mit dem Satz der Seite: zeigte sie Umgerechnetes, zieht das Lied vorher um (N7b)', () => {
    const anderer = 'worship_docdraw_song1_voriginal_1';
    localStorage.setItem(anderer, BILD);
    umzugVormerken('worship_docdraw_song1_voriginal_', {
      lage: 'L1',
      seiten: [{ key: anderer, bild: null, lage: null }],
    });
    const { result } = aufbau(EIGEN, 'L1');
    result.current.clearAll();
    umzugVormerken('worship_docdraw_song1_voriginal_', null);
    expect(localStorage.getItem(anderer)).toBeNull();
  });

  it('steht die Seite in einem anderen Satz, gilt der Strich-Verlauf nicht mehr (N7b)', () => {
    const { result, umleitung, rerender } = aufbau(EIGEN, 'L1');
    act(() => result.current.clearAll());
    expect(result.current.canUndo).toBe(true);
    rerender({ lage: 'L1' });
    expect(result.current.canUndo).toBe(true);
    act(() => {
      umleitung.current = { ...umleitung.current, ziel: { satz: SATZ, lage: 'L2', seite: 0 } };
      rerender({ lage: 'L2' });
    });
    expect(result.current.canUndo).toBe(false);
  });
});
