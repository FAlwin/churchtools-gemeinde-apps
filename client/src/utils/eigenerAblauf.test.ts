// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { SETTINGS_KEY_RE } from '@shared/keys/index';

/**
 * „Eigener Ablauf“ (#1216): drei Stufen, persönlich für das ganze Konto – gespeichert wie „Lieder öffnen mit“. Geprüft
 * wird, dass der Wert wirklich zum Konto wandert (Schlüssel passt ins Prüfmuster des Abgleichs), dass ein früher
 * eingeschalteter Schalter („an“) als „Wie gesungen“ weiterlebt und dass wer ihn liest, nach dem Umschalten neu rendert.
 */
const pushSetting = vi.fn();
vi.mock('../services/userSettings', () => ({
  pushSetting: (...a: unknown[]) => pushSetting(...a),
}));

const {
  ablaufAnzeige,
  ablaufJeLied,
  setAblaufVorgabe,
  setAblaufJeLied,
  ABLAUF_ANZEIGEN,
  ablaufSchrift,
  setAblaufSchrift,
  eigeneImBlatt,
  setEigeneImBlatt,
} = await import('./eigenerAblauf');
const { useEigenerAblauf, useAblaufJeLied, useAblaufStand, useEigeneImBlatt } =
  await import('../hooks/useEigenerAblauf');

beforeEach(() => {
  localStorage.clear();
  pushSetting.mockReset();
});

describe('eigenerAblauf (#1216)', () => {
  it('Vorgabe „Wie im Text“ – und dann steht nichts im Speicher', () => {
    expect(ablaufAnzeige()).toBe('text');
    setAblaufVorgabe('text');
    expect(ablaufAnzeige()).toBe('text');
    expect(pushSetting).toHaveBeenCalledWith(expect.any(String), null);
  });

  it('jede Stufe wandert mit dem Konto – der Schlüssel besteht das Prüfmuster des Abgleichs', () => {
    for (const { value } of ABLAUF_ANZEIGEN.filter((a) => a.value !== 'text')) {
      pushSetting.mockReset();
      setAblaufVorgabe(value);
      expect(ablaufAnzeige()).toBe(value);
      const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
      expect(wert).not.toBeNull();
      expect(SETTINGS_KEY_RE.test(schluessel)).toBe(true);
      expect(schluessel).toMatch(/_0$/); // unter der Konto-ID, nicht je Lied
    }
  });

  it('der frühere Schalter „an“ ist „Wie gesungen“ – wer ihn eingeschaltet hatte, behält sein Blatt', () => {
    setAblaufVorgabe('gesungen');
    const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
    expect(wert).toBe('an');
    localStorage.clear();
    localStorage.setItem(schluessel, 'an');
    expect(ablaufAnzeige()).toBe('gesungen');
  });

  it('„Wie im Text“ nimmt den Eintrag wieder heraus', () => {
    setAblaufVorgabe('hinweis');
    setAblaufVorgabe('text');
    expect(ablaufAnzeige()).toBe('text');
    expect(pushSetting).toHaveBeenLastCalledWith(pushSetting.mock.calls[0][0], null);
  });

  it('useEigenerAblauf rendert nach dem Umschalten neu', () => {
    const { result } = renderHook(() => useEigenerAblauf());
    expect(result.current).toBe('text');
    act(() => setAblaufVorgabe('hinweis'));
    expect(result.current).toBe('hinweis');
    act(() => setAblaufVorgabe('gesungen'));
    expect(result.current).toBe('gesungen');
    act(() => setAblaufVorgabe('text'));
    expect(result.current).toBe('text');
  });

  it('#1221 Darstellung: Dezent ist Vorgabe, Kürzel und Groß wandern mit dem Konto unter einem eigenen Schlüssel', () => {
    expect(ablaufSchrift()).toBe('dezent');
    for (const stufe of ['kuerzel', 'gross'] as const) {
      pushSetting.mockReset();
      setAblaufSchrift(stufe);
      expect(ablaufSchrift()).toBe(stufe);
      const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
      expect(wert).not.toBeNull();
      expect(SETTINGS_KEY_RE.test(schluessel)).toBe(true);
      expect(schluessel).toMatch(/_0$/);
    }
    // Eigener Schlüssel: die Stufe „Eigener Ablauf“ bleibt unberührt.
    expect(ablaufAnzeige()).toBe('text');
    setAblaufSchrift('dezent');
    expect(pushSetting).toHaveBeenLastCalledWith(expect.any(String), null);
  });

  it('je Lied: die eigene Wahl geht vor, ohne Wahl gilt die Vorgabe – andere Lieder bleiben unberührt', () => {
    setAblaufVorgabe('gesungen');
    expect(ablaufAnzeige(12)).toBe('gesungen');
    setAblaufJeLied(12, 'text');
    expect(ablaufAnzeige(12)).toBe('text'); // „Wie im Text“ schlägt die Vorgabe „Wie gesungen“
    expect(ablaufAnzeige(13)).toBe('gesungen');
    expect(ablaufAnzeige()).toBe('gesungen'); // die Vorgabe selbst bleibt
    setAblaufJeLied(13, 'hinweis');
    expect(ablaufAnzeige(13)).toBe('hinweis');
    expect(ablaufAnzeige(12)).toBe('text');
    // „Vorgabe“ nimmt die Wahl heraus – dann folgt das Lied wieder Einstellungen.
    setAblaufJeLied(12, null);
    expect(ablaufJeLied(12)).toBeNull();
    expect(ablaufAnzeige(12)).toBe('gesungen');
    setAblaufVorgabe('hinweis');
    expect(ablaufAnzeige(12)).toBe('hinweis');
  });

  it('je Lied wandert mit dem Konto: Schlüssel mit der Lied-ID, jede Stufe mit Wert, „Vorgabe“ löscht', () => {
    for (const { value } of ABLAUF_ANZEIGEN) {
      pushSetting.mockReset();
      setAblaufJeLied(12, value);
      const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string | null];
      expect(SETTINGS_KEY_RE.test(schluessel)).toBe(true);
      expect(schluessel).toBe('worship_ablauf_12');
      // Auch „Wie im Text“ hat einen Wert – sonst wäre es von „Vorgabe“ nicht zu unterscheiden.
      if (wert === null) throw new Error(`${value}: kein Wert gespeichert`);
      localStorage.clear();
      localStorage.setItem(schluessel, wert);
      expect(ablaufJeLied(12)).toBe(value);
    }
    pushSetting.mockReset();
    setAblaufJeLied(12, null);
    expect(pushSetting).toHaveBeenCalledWith('worship_ablauf_12', null);
  });

  it('die Konto-Vorgabe ist kein Lied: ablaufAnzeige(0) liest nur die Vorgabe', () => {
    localStorage.setItem('worship_ablauf_0', 'text'); // ein Wert, den nur die Wahl je Lied schreibt
    setAblaufVorgabe('hinweis');
    expect(ablaufAnzeige(0)).toBe('hinweis');
  });

  it('Hooks rendern nach einer Wahl je Lied neu; der Stand steigt bei jeder Änderung', () => {
    const lied = renderHook(() => useEigenerAblauf(12));
    const eigene = renderHook(() => useAblaufJeLied(12));
    const stand = renderHook(() => useAblaufStand());
    const vorher = stand.result.current;
    act(() => setAblaufJeLied(12, 'gesungen'));
    expect(lied.result.current).toBe('gesungen');
    expect(eigene.result.current).toBe('gesungen');
    expect(stand.result.current).toBeGreaterThan(vorher);
    const mitte = stand.result.current;
    act(() => setAblaufJeLied(99, 'hinweis')); // ein anderes Lied: das Blatt muss trotzdem neu bauen
    expect(stand.result.current).toBeGreaterThan(mitte);
    act(() => setAblaufJeLied(12, null));
    expect(eigene.result.current).toBeNull();
    expect(lied.result.current).toBe('text');
  });

  it('#1221 der frühere Schalter „Kürzel“ („an“) bleibt Kürzel', () => {
    setAblaufSchrift('kuerzel');
    const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
    expect(wert).toBe('an');
    localStorage.clear();
    localStorage.setItem(schluessel, 'an');
    expect(ablaufSchrift()).toBe('kuerzel');
  });
});

describe('„Eigene Einträge auch im Blatt“ (24.12.2026)', () => {
  it('Vorgabe aus; an wandert mit dem Konto, aus nimmt den Eintrag wieder heraus', () => {
    expect(eigeneImBlatt()).toBe(false);
    setEigeneImBlatt(true);
    expect(eigeneImBlatt()).toBe(true);
    const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
    expect(wert).not.toBeNull();
    expect(SETTINGS_KEY_RE.test(schluessel)).toBe(true);
    expect(schluessel).toMatch(/_0$/);
    setEigeneImBlatt(false);
    expect(eigeneImBlatt()).toBe(false);
    expect(pushSetting).toHaveBeenLastCalledWith(schluessel, null);
  });

  it('nach dem Umschalten baut das Blatt neu (Stand steigt) und der Schalter rendert neu', () => {
    const stand = renderHook(() => useAblaufStand());
    const an = renderHook(() => useEigeneImBlatt());
    const vorher = stand.result.current;
    act(() => setEigeneImBlatt(true));
    expect(stand.result.current).toBeGreaterThan(vorher);
    expect(an.result.current).toBe(true);
  });
});
