import { describe, expect, it } from 'vitest';
import { einstellungenAus, STANDARD_EINSTELLUNGEN, SUCHWORT_ALTBESTAND } from './einstellungen';

// Hin und zurück durch den Speicher prüft `ablage.test.ts`; hier nur, was aus einem Inhalt wird.

describe('Einstellungen', () => {
  it('gültige Einstellungen bleiben unverändert', () => {
    const e = { kalender: 1, suchwort: 'Gebetsabend' };
    expect(einstellungenAus(JSON.parse(JSON.stringify(e)))).toEqual(e);
  });

  it('nichts gespeichert oder fremder Wert → Vorgabe (kein Kalender, kein Suchwort = jeder Termin)', () => {
    expect(einstellungenAus(null)).toEqual(STANDARD_EINSTELLUNGEN);
    expect(einstellungenAus('kein Objekt')).toEqual(STANDARD_EINSTELLUNGEN);
    expect(STANDARD_EINSTELLUNGEN).toEqual({ kalender: null, suchwort: '' });
  });

  it('Altbestand: gespeichert, aber ohne Suchwort → es gilt weiter „Gebet“; ein gespeichertes leeres Suchwort bleibt leer', () => {
    expect(SUCHWORT_ALTBESTAND).toBe('Gebet');
    expect(einstellungenAus({ kalender: 3 })).toEqual({ kalender: 3, suchwort: 'Gebet' });
    expect(einstellungenAus({})).toEqual({ kalender: null, suchwort: 'Gebet' });
    expect(einstellungenAus({ kalender: 3, suchwort: '' })).toEqual({ kalender: 3, suchwort: '' });
  });

  it('kaputter Kalender gilt als „keiner“, Suchwort wird getrimmt (leer bleibt leer = alle Termine)', () => {
    expect(einstellungenAus({ kalender: '4', suchwort: '  Gebet ' })).toEqual({
      kalender: null,
      suchwort: 'Gebet',
    });
    expect(einstellungenAus({ kalender: 0, suchwort: '' })).toEqual({
      kalender: null,
      suchwort: '',
    });
    expect(einstellungenAus({ kalender: 2.5 }).kalender).toBeNull();
  });
});
