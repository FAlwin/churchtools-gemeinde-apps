// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTINGS_KEY_RE } from '@shared/keys/index';
import { setVorzaehlTakte, vorzaehlerAbonnieren, vorzaehlTakte } from './vorzaehler';

beforeEach(() => localStorage.clear());

describe('Vorzähler – eine Wahl für alle Lieder des Kontos', () => {
  it('steht ohne Wahl auf zwei Takten', () => {
    expect(vorzaehlTakte()).toBe(2);
  });

  it('merkt sich „Aus“ ausdrücklich und nimmt die Vorgabe wieder aus dem Speicher', () => {
    setVorzaehlTakte(0);
    expect(localStorage.getItem('worship_vorz_0')).toBe('0');
    expect(vorzaehlTakte()).toBe(0);
    setVorzaehlTakte(2);
    expect(localStorage.getItem('worship_vorz_0')).toBeNull();
  });

  it('liest Unbekanntes als Vorgabe', () => {
    localStorage.setItem('worship_vorz_0', '7');
    expect(vorzaehlTakte()).toBe(2);
  });

  it('meldet Änderungen und wird mit dem Konto abgeglichen', () => {
    const h = vi.fn();
    const weg = vorzaehlerAbonnieren(h);
    setVorzaehlTakte(1);
    weg();
    expect(h).toHaveBeenCalledTimes(1);
    expect(SETTINGS_KEY_RE.test('worship_vorz_0')).toBe(true);
    expect(SETTINGS_KEY_RE.test('worship_unter_12_original')).toBe(true);
  });
});
