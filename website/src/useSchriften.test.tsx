// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { AblageSchrift } from '@shared/website/bilder';
import { KEINE_SCHRIFT, Schriftspeicher, type Lader } from './schriftLader';
import { useSchriften } from './useSchriften';

// Die Datei einer eigenen Schrift holt `ctDatei`: hier ein Nachbau (die Adresse kommt aus der Liste).
const holen = vi.hoisted(() => vi.fn());
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDatei: holen,
}));
const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 9, 9, 9]);

afterEach(() => {
  cleanup();
  holen.mockReset();
  vi.restoreAllMocks();
});

describe('useSchriften', () => {
  it('lädt nur die gebrauchten Dateien; bis dahin data:, danach die Adresse – mit NEUER Funktion (die Vorschau zeichnet neu)', async () => {
    const a = vi.fn(() => Promise.resolve('data:a'));
    const b = vi.fn(() => Promise.resolve('data:b'));
    const speicher = new Schriftspeicher({ 'a.woff2': a, 'b.woff2': b });
    const { result } = renderHook(() => useSchriften(['a.woff2'], speicher));
    const erste = result.current.adresse;
    expect(erste('a.woff2')).toBe(KEINE_SCHRIFT);
    await waitFor(() => expect(result.current.adresse('a.woff2')).toBe('data:a'));
    expect(result.current.adresse).not.toBe(erste);
    expect(b).not.toHaveBeenCalled();
    expect(result.current.adresse('b.woff2')).toBe(KEINE_SCHRIFT);
  });

  it('eine andere Wahl lädt die neue Schrift nach, die alte bleibt im Zwischenspeicher (kein zweites Laden beim Zurückwechseln)', async () => {
    const a = vi.fn(() => Promise.resolve('data:a'));
    const b = vi.fn(() => Promise.resolve('data:b'));
    const speicher = new Schriftspeicher({ 'a.woff2': a, 'b.woff2': b });
    const { result, rerender } = renderHook(({ d }) => useSchriften(d, speicher), {
      initialProps: { d: ['a.woff2'] },
    });
    await waitFor(() => expect(result.current.adresse('a.woff2')).toBe('data:a'));
    rerender({ d: ['b.woff2'] });
    await waitFor(() => expect(result.current.adresse('b.woff2')).toBe('data:b'));
    rerender({ d: ['a.woff2'] });
    expect(a).toHaveBeenCalledTimes(1);
  });

  it('LADEFEHLER: `fehler` ist an, die Adresse bleibt die Ersatzschrift – „nochmal“ versucht es erneut und der Hinweis verschwindet', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    let n = 0;
    const lader: Lader = () =>
      ++n === 1 ? Promise.reject(new Error('x')) : Promise.resolve('data:a');
    const speicher = new Schriftspeicher({ 'a.woff2': lader });
    const { result } = renderHook(() => useSchriften(['a.woff2'], speicher));
    await waitFor(() => expect(result.current.fehler).toBe(true));
    expect(result.current.adresse('a.woff2')).toBe(KEINE_SCHRIFT);
    act(() => result.current.nochmal());
    await waitFor(() => expect(result.current.adresse('a.woff2')).toBe('data:a'));
    expect(result.current.fehler).toBe(false);
    expect(n).toBe(2);
  });

  it('keine Dateien gebraucht: nichts wird geladen, kein Hinweis', () => {
    const a = vi.fn(() => Promise.resolve('data:a'));
    const speicher = new Schriftspeicher({ 'a.woff2': a });
    const { result } = renderHook(() => useSchriften([], speicher));
    expect(a).not.toHaveBeenCalled();
    expect(result.current.fehler).toBe(false);
  });
});

describe('useSchriften – eigene Schriften: drei Zustände', () => {
  const EIGENE = { datei: '2563', name: 'Meine Schrift' };
  const liste = (...ids: number[]): AblageSchrift[] =>
    ids.map((id) => ({
      dateiId: id,
      name: `s${id}.woff2`,
      groesse: 1,
      erstellt: null,
      adresse: `https://ct.example/?id=${id}`,
    }));
  const rendern = (props: { liste: AblageSchrift[] | null }, speicher: Schriftspeicher) =>
    renderHook(
      (p: { liste: AblageSchrift[] | null }) =>
        useSchriften([EIGENE.datei], speicher, { gebraucht: [EIGENE], liste: p.liste }),
      { initialProps: props },
    );

  it('(a) Liste nicht da: kein „fehlt“, kein Laden, kein Fehler – nur die Ersatzschrift', async () => {
    const speicher = new Schriftspeicher({});
    const { result } = rendern({ liste: null }, speicher);
    await act(async () => {});
    expect(result.current.fehlt).toEqual([]);
    expect(result.current.fehler).toBe(false);
    expect(result.current.adresse('2563')).toBe(KEINE_SCHRIFT);
    expect(holen).not.toHaveBeenCalled();
  });

  it('(a) ohne Angaben zu eigenen Schriften (kein Anbieter): ebenso still', async () => {
    const speicher = new Schriftspeicher({});
    const { result } = renderHook(() => useSchriften(['2563'], speicher));
    await act(async () => {});
    expect(result.current.fehlt).toEqual([]);
    expect(result.current.fehler).toBe(false);
  });

  it('(b) Liste fertig gelesen, Datei nicht darin: „fehlt“ mit dem Namen – und es verschwindet von selbst, wenn die Liste die Datei wieder enthält (dann wird sie auch geladen)', async () => {
    holen.mockResolvedValue(new Blob([WOFF2]));
    const speicher = new Schriftspeicher({});
    const { result, rerender } = rendern({ liste: liste(1) }, speicher);
    await act(async () => {});
    expect(result.current.fehlt).toEqual(['Meine Schrift']);
    expect(result.current.fehler).toBe(false); // „fehlt“ ist kein Ladefehler
    expect(holen).not.toHaveBeenCalled();

    rerender({ liste: liste(1, 2563) });
    await waitFor(() =>
      expect(result.current.adresse('2563')).toContain('data:font/woff2;base64,'),
    );
    expect(result.current.fehlt).toEqual([]);
    expect(holen).toHaveBeenCalledWith('https://ct.example/?id=2563');

    // …und es kommt zurück, wenn die Datei wieder fehlt: nichts davon war im Speicher gemerkt
    rerender({ liste: liste(1) });
    expect(result.current.fehlt).toEqual(['Meine Schrift']);
  });

  it('(b) dieselbe Schrift in zwei Rollen: der Name steht nur einmal', () => {
    const { result } = renderHook(() =>
      useSchriften(['2563'], new Schriftspeicher({}), {
        gebraucht: [EIGENE, { ...EIGENE }],
        liste: [],
      }),
    );
    expect(result.current.fehlt).toEqual(['Meine Schrift']);
  });

  it('(c) Datei in der Liste, Laden scheitert (HTTP-Fehler): `fehler` – „nochmal“ versucht es erneut, danach ist sie da', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    holen.mockRejectedValueOnce(new Error('504')).mockResolvedValue(new Blob([WOFF2]));
    const speicher = new Schriftspeicher({});
    const { result } = rendern({ liste: liste(2563) }, speicher);
    await waitFor(() => expect(result.current.fehler).toBe(true));
    expect(result.current.fehlt).toEqual([]);
    expect(result.current.adresse('2563')).toBe(KEINE_SCHRIFT);
    act(() => result.current.nochmal());
    await waitFor(() => expect(result.current.adresse('2563')).toContain('data:font/woff2'));
    expect(result.current.fehler).toBe(false);
    expect(holen).toHaveBeenCalledTimes(2);
  });

  it('(c) eine Antwort ohne WOFF2-Kennung zählt als Ladefehler, nicht als Schrift', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    holen.mockResolvedValue(new Blob(['<html>Login</html>']));
    const { result } = rendern({ liste: liste(2563) }, new Schriftspeicher({}));
    await waitFor(() => expect(result.current.fehler).toBe(true));
    expect(result.current.adresse('2563')).toBe(KEINE_SCHRIFT);
  });
});
