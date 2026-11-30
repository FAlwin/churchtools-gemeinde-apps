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

const { ablaufAnzeige, setAblaufAnzeige, ABLAUF_ANZEIGEN, ablaufKuerzel, setAblaufKuerzel } =
  await import('./eigenerAblauf');
const { useEigenerAblauf } = await import('../hooks/useEigenerAblauf');

beforeEach(() => {
  localStorage.clear();
  pushSetting.mockReset();
});

describe('eigenerAblauf (#1216)', () => {
  it('Vorgabe „Wie im Text“ – und dann steht nichts im Speicher', () => {
    expect(ablaufAnzeige()).toBe('text');
    setAblaufAnzeige('text');
    expect(ablaufAnzeige()).toBe('text');
    expect(pushSetting).toHaveBeenCalledWith(expect.any(String), null);
  });

  it('jede Stufe wandert mit dem Konto – der Schlüssel besteht das Prüfmuster des Abgleichs', () => {
    for (const { value } of ABLAUF_ANZEIGEN.filter((a) => a.value !== 'text')) {
      pushSetting.mockReset();
      setAblaufAnzeige(value);
      expect(ablaufAnzeige()).toBe(value);
      const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
      expect(wert).not.toBeNull();
      expect(SETTINGS_KEY_RE.test(schluessel)).toBe(true);
      expect(schluessel).toMatch(/_0$/); // unter der Konto-ID, nicht je Lied
    }
  });

  it('der frühere Schalter „an“ ist „Wie gesungen“ – wer ihn eingeschaltet hatte, behält sein Blatt', () => {
    setAblaufAnzeige('gesungen');
    const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
    expect(wert).toBe('an');
    localStorage.clear();
    localStorage.setItem(schluessel, 'an');
    expect(ablaufAnzeige()).toBe('gesungen');
  });

  it('„Wie im Text“ nimmt den Eintrag wieder heraus', () => {
    setAblaufAnzeige('hinweis');
    setAblaufAnzeige('text');
    expect(ablaufAnzeige()).toBe('text');
    expect(pushSetting).toHaveBeenLastCalledWith(pushSetting.mock.calls[0][0], null);
  });

  it('useEigenerAblauf rendert nach dem Umschalten neu', () => {
    const { result } = renderHook(() => useEigenerAblauf());
    expect(result.current).toBe('text');
    act(() => setAblaufAnzeige('hinweis'));
    expect(result.current).toBe('hinweis');
    act(() => setAblaufAnzeige('gesungen'));
    expect(result.current).toBe('gesungen');
    act(() => setAblaufAnzeige('text'));
    expect(result.current).toBe('text');
  });

  it('#1221 Kürzel: aus ist Vorgabe, an wandert mit dem Konto unter einem eigenen Schlüssel', () => {
    expect(ablaufKuerzel()).toBe(false);
    setAblaufKuerzel(true);
    expect(ablaufKuerzel()).toBe(true);
    const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
    expect(wert).not.toBeNull();
    expect(SETTINGS_KEY_RE.test(schluessel)).toBe(true);
    expect(schluessel).toMatch(/_0$/);
    // Eigener Schlüssel: die Stufe „Eigener Ablauf“ bleibt unberührt.
    expect(ablaufAnzeige()).toBe('text');
    setAblaufKuerzel(false);
    expect(pushSetting).toHaveBeenLastCalledWith(schluessel, null);
  });
});
