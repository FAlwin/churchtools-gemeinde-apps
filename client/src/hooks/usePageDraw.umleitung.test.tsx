// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { AnnotationText } from '@shared/types/index';
import { usePageDraw, DEFAULT_TEXT_STYLE, type TextUmleitung } from './usePageDraw';
import type { AngezeigterText, ListenAenderung } from '../utils/teilNotizen';

/**
 * Notizen am Teil (OSN N3): Mit Umleitung arbeiten die Werkzeuge auf der ANZEIGE einer Seite, und jede Änderung geht
 * an den Schlüssel, unter dem der Text gespeichert ist – nie wird die Anzeige als Liste des eigenen Schlüssels
 * gespeichert. Hier ohne Satzplan (`ziel: null`): Es geht um die Wege, die Anker-Regeln prüft `teilNotizen.test.ts`.
 */
const EIGEN = 'worship_docdraw_song1_voriginal_1';
const FREMD = 'worship_docdraw_song1_voriginal_0';

const gespeichert = (id: number, text: string): AnnotationText => ({
  id,
  fx: 0.3,
  fy: 0.4,
  text,
  color: '#f00',
  sizeCqh: 2,
});
const zeige = (t: AnnotationText, herkunft: string): AngezeigterText => ({
  ...t,
  herkunft,
  herkunftSeite: herkunft === EIGEN ? 1 : 0,
  eigeneEbene: true,
  quelle: t,
  kopie: false,
});

function aufbau(anzeige: AngezeigterText[], speicher: Record<string, AnnotationText[]>) {
  const schreiben = vi.fn((key: string, f: ListenAenderung) => {
    speicher[key] = f(speicher[key] ?? []);
  });
  const umleitung = {
    current: { anzeige, ziel: null, eigenerKey: EIGEN, schreiben } as TextUmleitung,
  };
  const push = vi.fn();
  const strokesRef = { current: null } as React.MutableRefObject<HTMLCanvasElement | null>;
  const layerRef = { current: null } as React.MutableRefObject<HTMLDivElement | null>;
  const hook = renderHook(() => usePageDraw(EIGEN, strokesRef, layerRef, 0, push, umleitung));
  return { ...hook, schreiben, push, umleitung };
}

describe('usePageDraw mit Umleitung (OSN N3)', () => {
  beforeEach(() => localStorage.clear());

  it('Farbe einer hergewanderten Notiz: geändert wird sie unter IHREM Schlüssel, die eigene Liste bleibt', () => {
    const t = gespeichert(1, 'leise');
    const speicher = { [FREMD]: [t] };
    const { result, schreiben } = aufbau([zeige(t, FREMD)], speicher);
    act(() => result.current.setColor(1, '#00f'));
    expect(schreiben).toHaveBeenCalledTimes(1);
    expect(schreiben.mock.calls[0][0]).toBe(FREMD);
    expect(speicher[FREMD]).toEqual([{ ...t, color: '#00f' }]);
    expect(result.current.roh).toEqual([]);
  });

  it('neuer Text: an den eigenen Schlüssel, ohne die Interna der Anzeige', () => {
    const speicher: Record<string, AnnotationText[]> = {};
    const { result, schreiben } = aufbau([], speicher);
    act(() => result.current.placeText(0.5, 0.6, 0, 0));
    act(() => result.current.confirmText('neu', '#000', 2, DEFAULT_TEXT_STYLE));
    expect(schreiben.mock.calls.map((c) => c[0])).toEqual([EIGEN]);
    expect(speicher[EIGEN]).toHaveLength(1);
    expect(speicher[EIGEN][0]).not.toHaveProperty('herkunft');
    expect(speicher[EIGEN][0]).not.toHaveProperty('quelle');
  });

  it('„Alles löschen“: nur was auf der Seite steht – eine weggewanderte Notiz bleibt (Alwin, 21.12.2026)', () => {
    const hier = gespeichert(1, 'hier');
    const weg = gespeichert(2, 'woanders');
    const speicher = { [EIGEN]: [hier, weg] };
    // „woanders“ liegt unter EIGEN, steht aber gerade auf einer anderen Seite → nicht in der Anzeige.
    const { result } = aufbau([zeige(hier, EIGEN)], speicher);
    act(() => result.current.clearAll());
    expect(speicher[EIGEN]).toEqual([weg]);
  });

  it('Rückgängig nach dem Löschen holt den gespeicherten Text an seinen Schlüssel zurück', () => {
    const t = gespeichert(1, 'leise');
    const speicher = { [FREMD]: [t] };
    const { result, umleitung } = aufbau([zeige(t, FREMD)], speicher);
    act(() => result.current.deleteText(1));
    expect(speicher[FREMD]).toEqual([]);
    // Die Seite hat neu verteilt: nichts mehr zu sehen.
    umleitung.current = { ...umleitung.current, anzeige: [] };
    act(() => result.current.undo());
    expect(speicher[FREMD]).toEqual([t]);
  });

  it('„bei jeder Wiederholung“ ohne Satzplan: nichts geschrieben, kein Platzhalter-Anker (N3b)', () => {
    const t = gespeichert(1, 'leise');
    const speicher = { [FREMD]: [t] };
    const { result, schreiben } = aufbau([zeige(t, FREMD)], speicher);
    act(() => result.current.setWiederholung(1, true));
    expect(schreiben).not.toHaveBeenCalled();
    expect(speicher[FREMD]).toEqual([t]);
  });
});
