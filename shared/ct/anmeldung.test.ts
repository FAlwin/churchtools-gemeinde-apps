import { describe, expect, it } from 'vitest';
import { anmeldungAbgelehnt, loginSchritt, schluesselAus, SCHLUESSEL_MIN } from './anmeldung';

describe('anmeldungAbgelehnt – falsches Passwort oder gesperrtes Konto', () => {
  it('400 (so antwortet ChurchTools laut OpenAPI), 401 und 403 sind abgelehnt', () => {
    expect([400, 401, 403].map(anmeldungAbgelehnt)).toEqual([true, true, true]);
  });

  it('alles andere ist kein „falsches Passwort“ – sonst schickte ein Serverfehler die Leute im Kreis', () => {
    expect([200, 404, 429, 500, 502, 503, 504].some(anmeldungAbgelehnt)).toBe(false);
  });
});

describe('loginSchritt – eine 200 heißt nicht „angemeldet“', () => {
  it('success ist fertig, mit Person', () => {
    expect(loginSchritt({ status: 'success', personId: 421 })).toEqual({
      art: 'fertig',
      personId: 421,
    });
  });

  it('ohne status (ältere ChurchTools) gilt die Anmeldung als fertig', () => {
    expect(loginSchritt({ personId: 7 })).toEqual({ art: 'fertig', personId: 7 });
    expect(loginSchritt(null)).toEqual({ art: 'fertig', personId: null });
  });

  it('totp verlangt den Code – mit der Person für /login/totp', () => {
    expect(loginSchritt({ status: 'totp', personId: 42 })).toEqual({ art: 'code', personId: 42 });
  });

  it('totp ohne brauchbare Person ist unklar – ohne sie geht der Code-Schritt nicht', () => {
    expect(loginSchritt({ status: 'totp' })).toEqual({ art: 'unklar' });
    expect(loginSchritt({ status: 'totp', personId: '42' })).toEqual({ art: 'unklar' });
    expect(loginSchritt({ status: 'totp', personId: -1 })).toEqual({ art: 'unklar' });
  });

  it('twoFactorSetup: Zwei-Faktor muss erst eingerichtet werden', () => {
    expect(loginSchritt({ status: 'twoFactorSetup', personId: 42 })).toEqual({
      art: 'einrichten',
    });
  });

  it('ein unbekannter Status ist unklar, nicht fertig', () => {
    expect(loginSchritt({ status: 'irgendwas', personId: 42 })).toEqual({ art: 'unklar' });
  });
});

describe('schluesselAus – nur eine lange Zeichenkette ist ein Schlüssel', () => {
  it('liefert den Schlüssel', () => {
    const s = 'S'.repeat(250);
    expect(schluesselAus(s)).toBe(s);
    expect(schluesselAus('S'.repeat(SCHLUESSEL_MIN))).toBe('S'.repeat(SCHLUESSEL_MIN));
  });

  it('zu kurz, leer oder kein Text ist kein Schlüssel', () => {
    expect(schluesselAus('S'.repeat(SCHLUESSEL_MIN - 1))).toBeNull();
    expect(schluesselAus('')).toBeNull();
    expect(schluesselAus({ unerwartet: true })).toBeNull();
    expect(schluesselAus(null)).toBeNull();
  });
});
