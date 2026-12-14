import { describe, expect, it } from 'vitest';
import { buehneAusAdresse } from './reiter';

describe('buehneAusAdresse', () => {
  it('liest Schlüssel und Ansicht', () => {
    expect(buehneAusAdresse('#/buehne?login_token=abc%2B1&ansicht=klein')).toEqual({
      schluessel: 'abc+1',
      ansicht: 'klein',
      zustaende: false,
    });
  });
  it('ohne Anhang: ohne Schlüssel, Fassung nach Größe', () => {
    expect(buehneAusAdresse('#/buehne')).toEqual({
      schluessel: null,
      ansicht: null,
      zustaende: false,
    });
  });
  it('die Galerie beim Entwickeln', () => {
    expect(buehneAusAdresse('#/buehne?zustaende')?.zustaende).toBe(true);
  });
  it('andere Adressen sind keine Bühne', () => {
    for (const h of ['', '#/start', '#/buehnex', '#/termin/3/live', '#/buehne/1'])
      expect(buehneAusAdresse(h), h).toBeNull();
  });
});
