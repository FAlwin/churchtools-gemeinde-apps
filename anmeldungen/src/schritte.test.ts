import { describe, expect, it } from 'vitest';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { wozuGeburtsdatum } from '@shared/anmeldung/preis';
import { geburtsdatumHinweis } from './geburtsdatumHinweis';
import {
  blauerSchritt,
  freigebenPlatz,
  naechsterSchritt,
  schritteBisZurFreigabe,
} from './schritte';

/**
 * Der wandernde blaue Knopf (E24, B7): für JEDEN Stand einer Veranstaltung – welcher Schritt blau ist, wo „Freigeben“ steht.
 * Die Schritte kommen aus dem Erzeuger (`schritteBisZurFreigabe`), nicht aus handgeschriebenen Listen.
 */
const ZONE = 'Europe/Berlin';
const AB = '2026-10-01T22:00:00Z';
const TERMIN = { beginn: '2026-11-15T10:00', ende: null, ort: '', terminId: 1 };

const ohneTermin = () => ({ ...neueEinstellungen('einfach'), termin: null });
const mitTermin = () => ({ ...neueEinstellungen('einfach'), termin: TERMIN });
const kostetOhneBank = () => {
  const x = mitTermin();
  x.preis = { ...x.preis, grundpreis: { ...x.preis.grundpreis, betragCent: 1000 } };
  x.bezahlung = { ...x.bezahlung, iban: '' };
  return x;
};
const kostetMitBank = () => {
  const x = kostetOhneBank();
  x.bezahlung = { ...x.bezahlung, iban: 'DE02120300000000202051' };
  return x;
};

/** „Nur Kinder“ ohne Geburtsdatum: der Baukasten warnt – dann ist auch der Schritt „Formular“ offen. */
const kinderOhneGeburt = () => {
  const x = mitTermin();
  x.wer = 'kinder';
  x.formular = {
    anmeldung: x.formular.anmeldung.filter((f) => f.id !== 'birth'),
    person: x.formular.person.filter((f) => f.id !== 'birth'),
  };
  return x;
};

/** Jeder Stand vor der Freigabe, mit dem Schritt, der laut Regel dran ist. */
const STAENDE = [
  { name: 'ohne Termin', e: ohneTermin(), ab: null, dran: 'termin' },
  { name: 'Termin, aber kein Anmeldebeginn', e: mitTermin(), ab: null, dran: 'anmeldung' },
  { name: 'Termin und Beginn, kostenlos', e: mitTermin(), ab: AB, dran: 'freigeben' },
  { name: 'kostet, Bankverbindung fehlt', e: kostetOhneBank(), ab: AB, dran: 'bezahlung' },
  { name: 'kostet, Bankverbindung da', e: kostetMitBank(), ab: AB, dran: 'freigeben' },
  { name: 'nur Kinder, Geburtsdatum fehlt', e: kinderOhneGeburt(), ab: AB, dran: 'formular' },
] as const;

describe('Schritt „Formular“ und das Geburtsdatum (dieselbe Regel wie im Baukasten)', () => {
  it('„Nur Kinder“ ohne Geburtsdatum: offen, mit „Geburtsdatum fehlt“', () => {
    const f = schritteBisZurFreigabe(kinderOhneGeburt(), { ab: AB, bis: null }, ZONE).find(
      (x) => x.id === 'formular',
    )!;
    expect(f.fertig).toBe(false);
    expect(f.text).toMatch(/Geburtsdatum fehlt$/);
  });

  it('„Weitere Personen“, Preise nach Alter, Geburtsdatum nur für Person 1: Schritt offen (A2-4, #1312) – ohne zweite Rechnung', () => {
    const x = mitTermin();
    x.wer = 'familie';
    x.preis = { ...x.preis, alter: [{ von: 0, bis: 2, art: 'frei', wert: 0 }] };
    const birth = x.formular.person.find((f) => f.id === 'birth')!;
    birth.zustand = 'pflicht';
    const f = () =>
      schritteBisZurFreigabe(x, { ab: AB, bis: null }, ZONE).find((y) => y.id === 'formular')!;
    expect(f().fertig).toBe(true);
    birth.nurErste = true;
    expect(f().fertig).toBe(false);
    expect(f().text).toMatch(/Geburtsdatum fehlt$/);
    // Dieselbe Regel wie der Hinweis im Baukasten.
    expect(geburtsdatumHinweis(x.formular, wozuGeburtsdatum(x.preis), x.wer).preis).not.toBeNull();
  });

  it('Der Text zählt bei „Eine Person“ alle Fragen zusammen, sonst je Person (mehrerePersonen)', () => {
    const x = mitTermin();
    x.wer = 'einzeln';
    const t = () =>
      schritteBisZurFreigabe(x, { ab: AB, bis: null }, ZONE).find((y) => y.id === 'formular')!.text;
    expect(t()).not.toMatch(/je Person/);
    x.wer = 'familie';
    expect(t()).toMatch(/je Person/);
    x.wer = 'kinder';
    expect(t()).toMatch(/je Person/);
  });

  it('Familien ohne Geburtsdatum und ohne Preise nach Alter: fertig', () => {
    const x = kinderOhneGeburt();
    x.wer = 'familie';
    const f = schritteBisZurFreigabe(x, { ab: AB, bis: null }, ZONE).find(
      (y) => y.id === 'formular',
    )!;
    expect(f.fertig).toBe(true);
    expect(f.text).not.toMatch(/Geburtsdatum/);
  });
});

describe('Schritt „Bezahlung“ und das feste Zahlungsziel', () => {
  it('passt es nicht (mehr) zum Anmeldeschluss, ist der Schritt offen – auch mit Bankverbindung', () => {
    const x = kostetMitBank();
    x.bezahlung = { ...x.bezahlung, fristTage: 0, fristAm: '2026-11-10' };
    const s = (bis: string | null) =>
      schritteBisZurFreigabe(x, { ab: AB, bis }, ZONE).find((y) => y.id === 'bezahlung')!;
    expect(s('2026-11-10T22:59:00Z')).toMatchObject({ fertig: true, text: 'Bankverbindung da' });
    for (const bis of ['2026-11-11T22:59:00Z', null])
      expect(s(bis)).toMatchObject({
        fertig: false,
        text: 'Bankverbindung da · Zahlungsziel passt nicht',
        satz: 'Das Zahlungsziel passt nicht zum Anmeldeschluss – bitte anpassen.',
      });
  });
});

describe('Wandernder blauer Knopf (E24)', () => {
  for (const s of STAENDE) {
    describe(s.name, () => {
      const schritte = schritteBisZurFreigabe(s.e, { ab: s.ab, bis: null }, ZONE);

      it(`Leitung im Entwurf: blau ist „${s.dran}“ – und das ist der erste nicht erledigte Schritt`, () => {
        expect(blauerSchritt(schritte, true, true)).toBe(s.dran);
        expect(blauerSchritt(schritte, true, true)).toBe(naechsterSchritt(schritte).id);
      });

      it('„Freigeben“ steht im Band, wenn es dran ist, sonst im ⋯-Menü', () => {
        expect(freigebenPlatz(schritte, true, true)).toBe(
          s.dran === 'freigeben' ? 'band' : 'menue',
        );
      });

      it('nach der Freigabe oder ohne Recht: kein blauer Schritt, „Freigeben“ nirgends', () => {
        expect(blauerSchritt(schritte, false, true)).toBeNull();
        expect(blauerSchritt(schritte, true, false)).toBeNull();
        expect(freigebenPlatz(schritte, false, true)).toBeNull();
        expect(freigebenPlatz(schritte, true, false)).toBeNull();
      });
    });
  }

  it('der blaue Knopf wandert: bei den Ständen kommen alle möglichen Schritte vor', () => {
    const dran = STAENDE.map((s) => s.dran);
    expect(new Set(dran)).toEqual(
      new Set(['termin', 'anmeldung', 'formular', 'bezahlung', 'freigeben']),
    );
  });
});
