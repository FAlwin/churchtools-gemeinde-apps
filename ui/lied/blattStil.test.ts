import { describe, expect, it } from 'vitest';
import {
  farbeFuer,
  farbeSetzen,
  gezeigteFarbe,
  hatEigenenWert,
  hatWerte,
  stilWerteAlsText,
  stilWerteAusText,
  stilWerteLesen,
  wirksameFarben,
} from './blattStil';

const GELB = { id: 'e1', hex: '#ffd21e', dunkel: false };

describe('blattStil – Farben je Textart (OS4)', () => {
  it('liest nur bekannte Textarten und gültige Kennungen (der Wert kommt über den Abgleich)', () => {
    expect(
      stilWerteLesen({
        farben: { akkorde: 'Blau', text: 'e1', quatsch: 'Rot', titel: 7, teil: '<b>' },
      }),
    ).toEqual({ farben: { akkorde: 'Blau', text: 'e1' } });
    expect(stilWerteLesen(null)).toEqual({});
    expect(stilWerteAusText('{kaputt')).toEqual({});
    expect(stilWerteAusText(null)).toEqual({});
  });

  it('die Vorgabe wählen entfernt den Wert; nichts gesetzt = nichts speichern', () => {
    let w = farbeSetzen({}, 'akkorde', 'Blau');
    expect(w).toEqual({ farben: { akkorde: 'Blau' } });
    expect(stilWerteAlsText(w)).toBe('{"farben":{"akkorde":"Blau"}}');
    w = farbeSetzen(w, 'akkorde', 'Schrift');
    expect(w).toEqual({});
    expect(stilWerteAlsText(w)).toBeNull();
    // Angaben: Vorgabe ist „Grau“ (= heutige Mischung)
    expect(farbeSetzen({}, 'angaben', 'Grau')).toEqual({});
  });

  it('das Lied geht vor „Alle Lieder“; ohne beides gilt nichts (heutiges Blatt)', () => {
    const lied = { farben: { akkorde: 'Rot' } };
    const konto = { farben: { akkorde: 'Blau', teil: 'Grün' } };
    expect(farbeFuer('akkorde', lied, konto, [])).toBe('Rot');
    expect(farbeFuer('teil', lied, konto, [])).toBe('Grün');
    expect(farbeFuer('titel', lied, konto, [])).toBeNull();
    expect(gezeigteFarbe('titel', lied, konto, [])).toBe('Schrift');
    expect(gezeigteFarbe('angaben', {}, {}, [])).toBe('Grau');
  });

  it('eine entfernte eigene Farbe zählt nicht – dann gilt die nächste Stufe', () => {
    const lied = { farben: { text: 'e1' } };
    const konto = { farben: { text: 'Blau' } };
    expect(farbeFuer('text', lied, konto, [GELB])).toEqual(GELB);
    expect(farbeFuer('text', lied, konto, [])).toBe('Blau');
  });

  it('wirksameFarben: undefined, solange alles wie heute ist – Optionen bleiben dann gleich', () => {
    expect(wirksameFarben({}, {}, [])).toBeUndefined();
    expect(wirksameFarben({ farben: { angaben: 'Grau' } }, {}, [])).toBeUndefined();
    expect(
      wirksameFarben({ farben: { text: 'e1' } }, { farben: { titel: 'Rot' } }, [GELB]),
    ).toEqual({ text: GELB, titel: 'Rot' });
  });

  it('hatWerte / hatEigenenWert (blauer Punkt, „Eigene Werte entfernen“)', () => {
    expect(hatWerte({})).toBe(false);
    expect(hatWerte({ farben: { teil: 'Rot' } })).toBe(true);
    expect(hatEigenenWert({ farben: { teil: 'Rot' } }, 'teil')).toBe(true);
    expect(hatEigenenWert({ farben: { teil: 'Rot' } }, 'text')).toBe(false);
  });
});
