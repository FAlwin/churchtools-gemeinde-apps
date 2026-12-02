import { describe, expect, it } from 'vitest';
import { ApiError } from './fehler';
import { ChurchToolsBremst, KeinSpeicherRecht } from './verbindung';
import { schreibFehler } from './schreiber';

/**
 * Wie der Schreiber des Browsers Fehler meldet. Neu (#1239): **Eigene Meldungen je Status** (`statusMeldungen`) – sie
 * tragen den Status mit (409 bleibt 409), alles andere bleibt, wie es war: „<Was> fehlgeschlagen (<Status>).“ als 502.
 */
const AUFTRAG = {
  method: 'POST' as const,
  verweigert: 'Nicht erlaubt.',
  fehler: 'Speichern fehlgeschlagen',
};
const MIT = {
  ...AUFTRAG,
  statusMeldungen: { 409: 'Bitte CCLI neu verbinden.', 422: 'Keine Nummer.' },
};

describe('schreibFehler', () => {
  it('eine Meldung je Status trägt genau diesen Status und diese Meldung', () => {
    const e = schreibFehler(new ApiError(409, 'roh'), MIT) as ApiError;
    expect([e.status, e.message]).toEqual([409, 'Bitte CCLI neu verbinden.']);
    const f = schreibFehler(new ApiError(422, 'roh'), MIT) as ApiError;
    expect([f.status, f.message]).toEqual([422, 'Keine Nummer.']);
  });

  it('ohne Meldung für den Status bleibt es bei „<Was> fehlgeschlagen (<Status>).“ als 502', () => {
    const e = schreibFehler(new ApiError(500, 'roh'), MIT) as ApiError;
    expect([e.status, e.message]).toEqual([502, 'Speichern fehlgeschlagen (500).']);
    const g = schreibFehler(new ApiError(409, 'roh'), AUFTRAG) as ApiError;
    expect([g.status, g.message]).toEqual([502, 'Speichern fehlgeschlagen (409).']);
  });

  it('fehlendes Recht, Drosselung, Zeitüberschreitung, abgemeldet und „unklar“ gehen unverändert durch', () => {
    const mitAllem = { ...AUFTRAG, statusMeldungen: { 401: 'x', 503: 'x', 504: 'x', 429: 'x' } };
    const recht = new KeinSpeicherRecht('Nicht erlaubt.');
    expect(schreibFehler(recht, mitAllem)).toBe(recht);
    const bremse = new ChurchToolsBremst(5000);
    expect(schreibFehler(bremse, mitAllem)).toBe(bremse);
    for (const status of [401, 503, 504]) {
      const e = new ApiError(status, 'roh');
      expect(schreibFehler(e, mitAllem)).toBe(e);
    }
  });

  it('ein Netzfehler (kein ApiError) bleibt, wie er ist', () => {
    const e = new TypeError('Failed to fetch');
    expect(schreibFehler(e, MIT)).toBe(e);
  });
});
