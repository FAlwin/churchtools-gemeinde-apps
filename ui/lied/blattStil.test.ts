import { describe, expect, it } from 'vitest';
import {
  farbeFuer,
  farbeSetzen,
  gezeigteFarbe,
  gezeigteGroesse,
  groessenSchritt,
  groesseSetzen,
  liedFuerAlle,
  hatEigenenWert,
  hatWerte,
  satzPt,
  stilVerschmelzen,
  stilWerteAlsText,
  stilWerteAusText,
  stilWerteLesen,
  textPt,
  wirksameFarben,
  wirksameGroessen,
  wirksamesAusblenden,
  zeigenSetzen,
} from './blattStil';

const GELB = { id: 'e1', hex: '#ffd21e', dunkel: false };

describe('blattStil – Werte lesen und setzen (OS4)', () => {
  it('liest nur bekannte Textarten, gültige Kennungen und Zahlen in den Grenzen (der Wert kommt über den Abgleich)', () => {
    expect(
      stilWerteLesen({
        farben: { akkorde: 'Blau', text: 'e1', quatsch: 'Rot', titel: 7, teil: '<b>' },
        groessen: { titel: 12, text: 4, teil: 1.5, akkorde: 999 },
        zeigen: { angaben: false, akkorde: false, teil: 'nein' },
        text: 24,
      }),
    ).toEqual({
      farben: { akkorde: 'Blau', text: 'e1' },
      groessen: { titel: 12 },
      zeigen: { angaben: false },
      text: 24,
    });
    expect(stilWerteLesen(null)).toEqual({});
    expect(stilWerteAusText('{kaputt')).toEqual({});
    expect(stilWerteAusText(null)).toEqual({});
  });

  it('im Lied wird auch die Vorgabe ausdrücklich gespeichert, bei „Alle Lieder“ entfernt sie den Wert', () => {
    expect(farbeSetzen({}, 'akkorde', 'Schrift', 'lied')).toEqual({
      farben: { akkorde: 'Schrift' },
    });
    let w = farbeSetzen({}, 'akkorde', 'Blau', 'alle');
    expect(stilWerteAlsText(w)).toBe('{"farben":{"akkorde":"Blau"}}');
    w = farbeSetzen(w, 'akkorde', 'Schrift', 'alle');
    expect(w).toEqual({});
    expect(stilWerteAlsText(w)).toBeNull();
    expect(zeigenSetzen({}, 'teil', true, 'lied')).toEqual({ zeigen: { teil: true } });
    expect(zeigenSetzen({ zeigen: { teil: false } }, 'teil', true, 'alle')).toEqual({});
    expect(groesseSetzen({ groessen: { titel: 4 } }, 'titel', undefined)).toEqual({});
  });

  it('das Lied geht vor „Alle Lieder“ – je Feld; ein ausdrückliches „Schrift“ schlägt Orange für alle', () => {
    const w = stilVerschmelzen(
      { farben: { akkorde: 'Schrift' }, zeigen: { angaben: true } },
      {
        farben: { akkorde: 'Orange', teil: 'Grün' },
        zeigen: { angaben: false },
        groessen: { titel: 4 },
        text: 24,
      },
    );
    expect(w).toEqual({
      farben: { akkorde: 'Schrift', teil: 'Grün' },
      groessen: { titel: 4 },
      zeigen: { angaben: true },
    });
    expect(wirksameFarben(w, [])).toEqual({ teil: 'Grün' });
    expect(wirksamesAusblenden(w)).toBeUndefined();
    expect(farbeFuer('titel', w, [])).toBeNull();
    expect(gezeigteFarbe('titel', w, [])).toBe('Schrift');
    expect(gezeigteFarbe('angaben', {}, [])).toBe('Grau');
  });

  it('eine entfernte eigene Farbe liest sich als Vorgabe', () => {
    expect(farbeFuer('text', { farben: { text: 'e1' } }, [GELB])).toEqual(GELB);
    expect(farbeFuer('text', { farben: { text: 'e1' } }, [])).toBeNull();
  });

  it('wirksame Werte sind undefined, solange alles wie heute ist – Optionen und Lage-Stempel bleiben dann gleich', () => {
    expect(wirksameFarben({}, [])).toBeUndefined();
    expect(wirksameFarben({ farben: { angaben: 'Grau' } }, [])).toBeUndefined();
    expect(wirksameGroessen(20, {})).toBeUndefined();
    expect(wirksamesAusblenden({ zeigen: { teil: true } })).toBeUndefined();
    expect(wirksamesAusblenden({ zeigen: { teil: false } })).toEqual({ teil: true });
  });

  it('„Für alle Lieder übernehmen“: Lied über „Alle Lieder“, Vorgaben fallen weg', () => {
    expect(
      liedFuerAlle(
        {
          farben: { akkorde: 'Blau', titel: 'Schrift' },
          zeigen: { teil: true, angaben: false },
          groessen: { titel: 12 },
        },
        { farben: { titel: 'Rot', text: 'Grün' }, zeigen: { teil: false }, text: 24 },
        22,
      ),
    ).toEqual({
      farben: { akkorde: 'Blau', text: 'Grün' },
      groessen: { titel: 12 },
      zeigen: { angaben: false },
      text: 22,
    });
    expect(liedFuerAlle({}, { text: 24 })).toEqual({ text: 24 });
    expect(liedFuerAlle({}, { text: 24 }, 20)).toEqual({});
  });

  it('hatWerte / hatEigenenWert (blauer Punkt, „Eigene Werte entfernen“)', () => {
    expect(hatWerte({})).toBe(false);
    expect(hatWerte({ farben: { teil: 'Rot' } })).toBe(true);
    expect(hatWerte({ text: 22 })).toBe(true);
    expect(hatEigenenWert({ farben: { teil: 'Rot' } }, 'teil')).toBe(true);
    expect(hatEigenenWert({ groessen: { titel: 2 } }, 'titel')).toBe(true);
    expect(hatEigenenWert({ zeigen: { angaben: false } }, 'angaben')).toBe(true);
    expect(hatEigenenWert({ farben: { teil: 'Rot' } }, 'text')).toBe(false);
  });
});

describe('blattStil – Größen (OS4)', () => {
  it('satzPt ohne eigene Werte = die bisherigen Formeln des Satzes', () => {
    for (const fontPt of [8, 11, 12, 18, 24])
      expect(satzPt(fontPt)).toEqual({
        text: fontPt,
        titel: fontPt + 6,
        angaben: Math.max(8, fontPt - 2),
        teil: Math.max(10, Math.round(fontPt)),
        akkorde: Math.max(8, Math.round(fontPt * 0.95)),
      });
    expect(satzPt(12, { akkorde: 20 }).akkorde).toBe(20);
    expect(textPt(20)).toBe(12);
    expect(textPt(12)).toBe(8); // nie unter 8 pt
  });

  it('die gezeigte Zahl: heute Titel 30, Angaben 17, Teil 20, Akkorde 18 bei Text 20', () => {
    expect(
      ['titel', 'angaben', 'teil', 'akkorde', 'text'].map((a) =>
        gezeigteGroesse(a as never, 20, {}),
      ),
    ).toEqual([30, 17, 20, 18, 20]);
  });

  it('ein Schritt speichert den Abstand zum Text – A−/A+ zieht die Textart danach mit', () => {
    const abstand = groessenSchritt('titel', 20, {}, 1);
    expect(abstand).toBe(12);
    const w = groesseSetzen({}, 'titel', abstand);
    expect(gezeigteGroesse('titel', 20, w)).toBe(32);
    expect(gezeigteGroesse('titel', 24, w)).toBe(36); // A+ zweimal: alles wächst mit
    expect(wirksameGroessen(20, w)).toEqual({ titel: 19.2 }); // 32 × 0,6 pt
  });

  it('+ und wieder −: die alte Formel gilt wieder (kein eigener pt-Wert, alter Lage-Stempel)', () => {
    for (const schrift of [12, 14, 20, 26, 40])
      for (const art of ['titel', 'angaben', 'teil', 'akkorde'] as const) {
        let w = groesseSetzen({}, art, groessenSchritt(art, schrift, {}, 1));
        w = groesseSetzen(w, art, groessenSchritt(art, schrift, w, -1));
        expect(wirksameGroessen(schrift, w)).toBeUndefined();
      }
  });

  it('Grenzen 10–60', () => {
    expect(gezeigteGroesse('titel', 40, { groessen: { titel: 30 } })).toBe(60);
    expect(groessenSchritt('akkorde', 12, { groessen: { akkorde: -2 } }, -1)).toBe(-2);
  });
});
