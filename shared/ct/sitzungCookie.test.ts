import { describe, expect, it } from 'vitest';
import { sitzungsCookieAus } from './sitzungCookie';

describe('sitzungsCookieAus – Fassungsnummer im Cookie-Namen (#381)', () => {
  it('Antwort von CT 3.136.2: altes Cookie gelöscht, neues mit V2 – das neue gilt', () => {
    expect(
      sitzungsCookieAus([
        'ChurchTools_ct_gemeinde=; expires=Thu, 01-Jan-1970 00:00:10 GMT; Max-Age=0',
        'ChurchTools_ct_gemeinde=; expires=Thu, 01-Jan-1970 00:00:10 GMT; Max-Age=0; Partitioned',
        'ChurchToolsV2_ct_gemeinde=wert; Max-Age=86399; path=/',
      ]),
    ).toBe('ChurchToolsV2_ct_gemeinde=wert');
  });

  it('die höchste Fassung gewinnt, egal in welcher Reihenfolge', () => {
    expect(sitzungsCookieAus(['ChurchToolsV3_ct_g=drei', 'ChurchToolsV2_ct_g=zwei'])).toBe(
      'ChurchToolsV3_ct_g=drei',
    );
  });

  it('nur Lösch-Cookies oder fremde Cookies: keine Sitzung', () => {
    expect(sitzungsCookieAus(['ChurchToolsV2_ct_g=; Max-Age=0', 'andere=1'])).toBeNull();
    expect(sitzungsCookieAus([])).toBeNull();
  });
});
