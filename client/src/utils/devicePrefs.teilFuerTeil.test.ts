// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getTeilFuerTeil,
  setTeilFuerTeil,
  teilFuerTeilAbonnieren,
  teilFuerTeilVergessen,
} from './devicePrefs';

afterEach(() => {
  localStorage.clear();
  teilFuerTeilVergessen();
});

describe('„Teil für Teil“ – je Gerät (OS2)', () => {
  it('Vorgabe: aufleuchten, Sprungleiste, gleiten', () => {
    expect(getTeilFuerTeil()).toEqual({
      aufleuchten: true,
      sprungleiste: true,
      weiterschalten: 'gleiten',
    });
  });

  it('bleibt auf dem Gerät gespeichert – unter eigenen Schlüsseln im Geräte-Namensraum', () => {
    setTeilFuerTeil({ aufleuchten: false, weiterschalten: 'sofort' });
    teilFuerTeilVergessen();
    expect(getTeilFuerTeil()).toEqual({
      aufleuchten: false,
      sprungleiste: true,
      weiterschalten: 'sofort',
    });
    expect(Object.keys(localStorage).every((k) => k.startsWith('worship:'))).toBe(true);
  });

  it('Unsinn im Speicher gilt als Vorgabe', () => {
    localStorage.setItem('worship:weiterschalten', 'rasen');
    expect(getTeilFuerTeil().weiterschalten).toBe('gleiten');
  });

  it('wer zuhört, erfährt jede Änderung – Einstellungen und Liedblatt zeigen denselben Stand', () => {
    const hoerer = vi.fn<() => void>();
    const ab = teilFuerTeilAbonnieren(hoerer);
    const vorher = getTeilFuerTeil();
    setTeilFuerTeil({ sprungleiste: false });
    expect(hoerer).toHaveBeenCalledTimes(1);
    // Ein neuer Gegenstand – sonst merkte `useSyncExternalStore` die Änderung nicht.
    expect(getTeilFuerTeil()).not.toBe(vorher);
    ab();
    setTeilFuerTeil({ sprungleiste: true });
    expect(hoerer).toHaveBeenCalledTimes(1);
  });
});
