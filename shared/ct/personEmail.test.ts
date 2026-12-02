import { describe, expect, it } from 'vitest';
import { ohneEmail } from './personEmail';

describe('ohneEmail – nur eine gelesene Person kann „keine E-Mail“ haben (E69)', () => {
  it('gelesen mit leerer Adresse (so liefert ChurchTools sie, M15: `email: ""`), `null` oder Leerzeichen → keine', () => {
    expect(ohneEmail({ email: '' })).toBe(true);
    expect(ohneEmail({ email: null })).toBe(true);
    expect(ohneEmail({ email: '  ' })).toBe(true);
  });
  it('mit Adresse → hat eine', () => {
    expect(ohneEmail({ email: 'a@example.org' })).toBe(false);
  });
  it('nicht gelesen (fehlt in der Antwort, keine Personen-Daten) → unbekannt, nicht „keine“', () => {
    expect(ohneEmail(undefined)).toBe(false);
    expect(ohneEmail(null)).toBe(false);
  });
});
