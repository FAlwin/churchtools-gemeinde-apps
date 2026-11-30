// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { SETTINGS_KEY_RE } from '@shared/keys/index';

/**
 * „Eigenen Ablauf zeigen“ (#1216): persönlich, für das ganze Konto – gespeichert wie „Lieder öffnen mit“. Geprüft wird,
 * dass der Wert wirklich zum Konto wandert (Schlüssel passt ins Prüfmuster des Abgleichs) und dass wer ihn liest, nach
 * dem Umschalten neu rendert – sonst bliebe das Blatt bis zum nächsten Öffnen beim alten Stand.
 */
const pushSetting = vi.fn();
vi.mock('../services/userSettings', () => ({
  pushSetting: (...a: unknown[]) => pushSetting(...a),
}));

const { eigenerAblaufZeigen, setEigenerAblaufZeigen } = await import('./eigenerAblauf');
const { useEigenerAblauf } = await import('../hooks/useEigenerAblauf');

beforeEach(() => {
  localStorage.clear();
  pushSetting.mockReset();
});

describe('eigenerAblauf (#1216)', () => {
  it('Standard aus – und dann steht nichts im Speicher', () => {
    expect(eigenerAblaufZeigen()).toBe(false);
    setEigenerAblaufZeigen(false);
    expect(eigenerAblaufZeigen()).toBe(false);
    expect(pushSetting).toHaveBeenCalledWith(expect.any(String), null);
  });

  it('an: wandert mit dem Konto – der Schlüssel besteht das Prüfmuster des Abgleichs', () => {
    setEigenerAblaufZeigen(true);
    expect(eigenerAblaufZeigen()).toBe(true);
    const [schluessel, wert] = pushSetting.mock.calls[0] as [string, string];
    expect(wert).not.toBeNull();
    expect(SETTINGS_KEY_RE.test(schluessel)).toBe(true);
    // Unter der Konto-ID, nicht je Lied.
    expect(schluessel).toMatch(/_0$/);
  });

  it('aus nimmt den Eintrag wieder heraus', () => {
    setEigenerAblaufZeigen(true);
    setEigenerAblaufZeigen(false);
    expect(eigenerAblaufZeigen()).toBe(false);
    expect(pushSetting).toHaveBeenLastCalledWith(pushSetting.mock.calls[0][0], null);
  });

  it('useEigenerAblauf rendert nach dem Umschalten neu', () => {
    const { result } = renderHook(() => useEigenerAblauf());
    expect(result.current).toBe(false);
    act(() => setEigenerAblaufZeigen(true));
    expect(result.current).toBe(true);
    act(() => setEigenerAblaufZeigen(false));
    expect(result.current).toBe(false);
  });
});
