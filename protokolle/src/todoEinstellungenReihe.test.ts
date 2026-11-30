import { describe, expect, it } from 'vitest';
import { werteAus } from './useToDoEinstellungen';
import { pruefen, VORGABE } from './todoEinstellungen';

/** Die Felder „zuletzt gewählter Kalender / Eventvorlage“ des Fensters „Event anlegen“ (Reihe): Vorgabe und Prüfung je Feld. */
describe('Einstellungen reiheKalender und reiheVorlage', () => {
  it('Vorgabe: noch nichts gemerkt', () => {
    expect(VORGABE.reiheKalender).toBeNull();
    expect(VORGABE.reiheVorlage).toBeNull();
  });

  it('ganze Zahlen ab 0 gelten – die Vorlage 0 („Standard“) auch', () => {
    expect(pruefen.reiheVorlage(0)).toBe(0);
    expect(pruefen.reiheVorlage(7)).toBe(7);
    expect(pruefen.reiheKalender(4)).toBe(4);
  });

  it('alles andere (von Hand Verändertes) ist „nichts gemerkt“', () => {
    for (const x of [undefined, null, '4', -1, 1.5, NaN, {}, [4], true]) {
      expect(pruefen.reiheKalender(x)).toBeNull();
      expect(pruefen.reiheVorlage(x)).toBeNull();
    }
  });

  it('ein kaputtes Feld kostet nicht die anderen – gelesen aus der Personen-Datei', () => {
    const w = werteAus({
      v: 1,
      felder: {
        reiheKalender: { w: 'x', t: 1 },
        reiheVorlage: { w: 0, t: 1 },
        ansicht: { w: 'board', t: 1 },
      },
    });
    expect(w.reiheKalender).toBeNull();
    expect(w.reiheVorlage).toBe(0);
    expect(w.ansicht).toBe('board');
  });
});
