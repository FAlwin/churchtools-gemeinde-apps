import { describe, expect, it } from 'vitest';
import { SYSTEMFELDER } from './formular';
import { CT_FELDNAME_MAX, ctFeldName, felderNeuZuordnen, systemfeldAnlage } from './felder';

describe('Gruppenfelder (A3, #486)', () => {
  it('Systemfelder: beim Anmelden befüllbar nur, was die Seite beim Anmelden schreibt', () => {
    const anlage = SYSTEMFELDER.map(systemfeldAnlage);
    expect(anlage.find((f) => f.name === 'Betrag')).toMatchObject({
      fieldTypeCode: 'text',
      useInRegistrationForm: true,
    });
    expect(anlage.find((f) => f.name === 'Bezahlt')).toMatchObject({
      fieldTypeCode: 'checkbox',
      useInRegistrationForm: false,
    });
    expect(
      anlage.every((f) => f.securityLevel === 1 && f.requiredInRegistrationForm === false),
    ).toBe(true);
  });

  it('nach dem Kopieren über den Namen auf die neuen Nummern', () => {
    expect(
      felderNeuZuordnen(
        { betrag: 33, bezahlt: 34 },
        [
          { id: 33, name: 'Betrag' },
          { id: 34, name: 'Bezahlt' },
        ],
        [
          { id: 91, name: 'Bezahlt' },
          { id: 90, name: 'Betrag' },
        ],
      ),
    ).toEqual({ betrag: 90, bezahlt: 91 });
  });

  it('fehlt ein Feld in der Kopie → Fehler statt Antworten im falschen Feld', () => {
    expect(() =>
      felderNeuZuordnen(
        { bezahlt: 34 },
        [{ id: 34, name: 'Bezahlt' }],
        [{ id: 90, name: 'Betrag' }],
      ),
    ).toThrow('„Bezahlt“ fehlt');
  });
});

describe('Name der Spalte in ChurchTools (ctFeldName)', () => {
  const lang =
    'Aufgrund der Tätigkeit in der Jugendhilfe müssen alle Mitarbeiter auf dem AC regelmäßig ein erweitertes Führungszeugnis vorlegen.';

  it('kurze Frage bleibt, wie sie ist', () => {
    expect(ctFeldName('Bist du getauft?', [])).toBe('Bist du getauft?');
  });

  it('lange Frage (AC-Vorlage, 129 Zeichen) wird auf 100 Zeichen gekürzt – ChurchTools lehnt mehr ab', () => {
    const name = ctFeldName(lang, []);
    expect(lang.length).toBeGreaterThan(CT_FELDNAME_MAX);
    expect(name.length).toBeLessThanOrEqual(CT_FELDNAME_MAX);
    expect(name.endsWith('…')).toBe(true);
    expect(lang.startsWith(name.slice(0, -1))).toBe(true);
  });

  it('freie Antwort einer langen Frage („… (Sonstiges)“) bleibt ebenfalls unter 100', () => {
    expect(ctFeldName(`${lang} (Sonstiges)`, []).length).toBeLessThanOrEqual(CT_FELDNAME_MAX);
  });

  it('gekürzt und schon belegt → „(2)“ passt noch in die 100 Zeichen und ist eindeutig', () => {
    const erster = ctFeldName(lang, []);
    const zweiter = ctFeldName(lang, [erster]);
    expect(zweiter).not.toBe(erster);
    expect(zweiter.endsWith(' (2)')).toBe(true);
    expect(zweiter.length).toBeLessThanOrEqual(CT_FELDNAME_MAX);
  });

  it('genau 100 Zeichen bleiben ungekürzt', () => {
    const genau = 'x'.repeat(CT_FELDNAME_MAX);
    expect(ctFeldName(genau, [])).toBe(genau);
  });

  it('zu kurze Frage (ChurchTools will mindestens 2 Zeichen) bekommt „Frage“ davor', () => {
    expect(ctFeldName('?', [])).toBe('Frage ?');
    expect(ctFeldName('  ', [])).toBe('Frage');
  });
});
