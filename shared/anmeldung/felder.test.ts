import { describe, expect, it } from 'vitest';
import { SYSTEMFELDER } from './formular';
import {
  ctFeldName,
  ctPflicht,
  feldDefinition,
  felderNeuZuordnen,
  systemfeldAnlage,
} from './felder';
import { EMPFOHLEN, bausteinFeld } from './baukasten';
import { standardFormular } from './formular';
import { CT_FELDNAME_MAX, ctZusatzSpalten, type Feld } from './formular';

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

  it('ein Feld der Gemeinde mit demselben Namen bekommt unsere Nummer nicht (H2)', () => {
    const felder = (ab: number) => [
      { id: ab, name: 'Stamm' },
      { id: ab + 5, name: 'Stamm' },
    ];
    expect(felderNeuZuordnen({ stamm: 33 }, felder(33), felder(90))).toEqual({ stamm: 90 });
    // Auch wenn ChurchTools sie andersherum liefert – es zählt die Nummer.
    expect(felderNeuZuordnen({ stamm: 38 }, felder(33), felder(90).reverse())).toEqual({
      stamm: 95,
    });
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

describe('Name der weiteren Spalten (ctZusatzSpalten)', () => {
  const lang =
    'Aufgrund der Tätigkeit in der Jugendhilfe müssen alle Mitarbeiter auf dem AC regelmäßig ein erweitertes Führungszeugnis vorlegen.';
  const auswahl = {
    id: 'f1',
    art: 'eigen',
    typ: 'radio',
    frage: lang,
    antworten: ['Ja', 'Nein'],
    zustand: 'pflicht',
    frei: { name: 'Sonstiges', textfeld: 'auf' },
  } as unknown as Feld;

  it('freie Antwort einer langen Frage: „(Sonstiges)“ bleibt lesbar, höchstens 100 Zeichen', () => {
    const [z] = ctZusatzSpalten(auswahl);
    expect(z.name.endsWith(' (Sonstiges)')).toBe(true);
    expect(z.name.length).toBeLessThanOrEqual(CT_FELDNAME_MAX);
    expect(z.name).not.toBe(ctFeldName(lang, []));
  });

  it('zusammen mit der Frage angelegt → zwei verschiedene Namen, ohne „(2)“', () => {
    const frage = ctFeldName(lang, []);
    const frei = ctFeldName(ctZusatzSpalten(auswahl)[0].name, [frage]);
    expect(frei).not.toBe(frage);
    expect(frei.endsWith(' (Sonstiges)')).toBe(true);
  });

  it('Unterschrift mit langer Frage: „(Daten)“ bleibt, höchstens 100 Zeichen', () => {
    const [z] = ctZusatzSpalten({
      ...auswahl,
      typ: 'unterschrift',
      frei: undefined,
    } as unknown as Feld);
    expect(z.name.endsWith(' (Daten)')).toBe(true);
    expect(z.name.length).toBeLessThanOrEqual(CT_FELDNAME_MAX);
  });

  it('kurze Frage: Name wie bisher', () => {
    const [z] = ctZusatzSpalten({ ...auswahl, frage: 'Bist du getauft?' });
    expect(z.name).toBe('Bist du getauft? (Sonstiges)');
  });
});

describe('Pflicht in ChurchTools (#597, E87)', () => {
  const foto = EMPFOHLEN.find((b) => b.id === 'foto')!.feld;
  const pflichtFrage = (extra: Partial<Feld> = {}): Feld => ({
    ...bausteinFeld('text', 'f1'),
    zustand: 'pflicht',
    ...extra,
  });
  const definition = (f: Feld, bereich: 'anmeldung' | 'person') =>
    feldDefinition(f, bereich, 'Frage')!.requiredInRegistrationForm;

  it('eine Pflicht-Personenfrage ist Pflicht, wenn sie bei jeder Person gestellt wird', () => {
    expect(definition(pflichtFrage(), 'person')).toBe(true);
    expect(definition({ ...foto, zustand: 'pflicht' }, 'person')).toBe(true);
  });

  it('mit „nur für die erste Person“ nicht – sonst lehnte ChurchTools jede Anmeldung mit mehreren Personen ab', () => {
    expect(definition(pflichtFrage({ nurErste: true }), 'person')).toBe(false);
  });

  it('freiwillige Fragen und Fragen der Anmeldung sind nie Pflicht', () => {
    expect(definition(pflichtFrage({ zustand: 'freiwillig' }), 'person')).toBe(false);
    expect(definition(pflichtFrage(), 'anmeldung')).toBe(false);
    expect(definition(pflichtFrage({ nurErste: true }), 'anmeldung')).toBe(false);
  });

  it('ctPflicht und feldDefinition sagen für jede Personenfrage der Vorlagen dasselbe', () => {
    const f = standardFormular({ geburtsdatum: true, telefon: 'pflicht', foto: 'pflicht' });
    for (const bereich of ['anmeldung', 'person'] as const)
      for (const x of f[bereich]) {
        const d = feldDefinition(x, bereich, 'x');
        if (d) expect([x.id, d.requiredInRegistrationForm]).toEqual([x.id, ctPflicht(x, bereich)]);
      }
  });
});
