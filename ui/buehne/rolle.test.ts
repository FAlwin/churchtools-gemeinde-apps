import { describe, expect, it } from 'vitest';
import {
  MIN_DECKKRAFT,
  MARKE_MIN_GROESSE,
  MIN_GROESSE,
  markenStufe,
  rollenAbstaende,
  rollenLage,
  rollenStufe,
  rollenStufen,
  type RollenZeile,
} from './rolle';

/** Zeilen wie im Layout: 40 px hoch, 4 px Abstand, untereinander ab 0. */
const zeilen = (n: number, hoehe = 40, luecke = 4): RollenZeile[] =>
  Array.from({ length: n }, (_, i) => ({ oben: i * (hoehe + luecke), hoehe }));
/** Wo eine Zeile nach dem Transform sichtbar steht. */
const sichtbar = (z: RollenZeile, l: { versatz: number; groesse: number }) => ({
  oben: z.oben + l.versatz,
  unten: z.oben + l.versatz + z.hoehe * l.groesse,
});

describe('rollenLage – die Papierrolle', () => {
  it('der Anker steht genau in der Mitte, groß und voll deckend', () => {
    const z = zeilen(9);
    for (const anker of [0, 4, 8]) {
      const l = rollenLage(z, anker, 600, 4);
      const s = sichtbar(z[anker], l[anker]);
      expect((s.oben + s.unten) / 2).toBe(300);
      expect(l[anker]).toMatchObject({ groesse: 1, deckkraft: 1 });
    }
  });

  it('je weiter weg, desto kleiner und blasser – nach oben wie nach unten gleich', () => {
    const l = rollenLage(zeilen(9), 4, 600, 4);
    for (let k = 1; k <= 4; k++) {
      expect(l[4 - k].groesse).toBeLessThan(l[4 - k + 1].groesse);
      expect(l[4 + k].deckkraft).toBeLessThan(l[4 + k - 1].deckkraft);
      expect(l[4 - k]).toMatchObject({ groesse: l[4 + k].groesse, deckkraft: l[4 + k].deckkraft });
    }
  });

  it('die Zeilen rücken mit dem Schrumpfen zusammen: Lücke mitgeschrumpft, keine Überlappung', () => {
    const z = zeilen(9);
    const l = rollenLage(z, 4, 600, 4);
    const s = z.map((zi, i) => sichtbar(zi, l[i]));
    for (let i = 1; i < s.length; i++) {
      const luecke = s[i].oben - s[i - 1].unten;
      const g = i <= 4 ? l[i - 1].groesse : l[i].groesse;
      expect(luecke).toBeCloseTo(4 * g, 6);
    }
  });

  it('nie kleiner oder blasser als die Untergrenze', () => {
    expect(rollenStufe(50)).toEqual({ groesse: MIN_GROESSE, deckkraft: MIN_DECKKRAFT });
  });

  it('ohne gültigen Anker bleibt alles, wie es liegt', () => {
    for (const anker of [-1, 3])
      expect(rollenLage(zeilen(3), anker, 600)).toEqual([
        { versatz: 0, groesse: 1, deckkraft: 1 },
        { versatz: 0, groesse: 1, deckkraft: 1 },
        { versatz: 0, groesse: 1, deckkraft: 1 },
      ]);
  });
});

describe('rollenAbstaende – nur Punkte zählen', () => {
  it('Überschrift und „Beginn“ bekommen die Stufe des Punkts dahinter; der Punkt dahinter zählt sie nicht mit', () => {
    // Punkt, Beginn, Überschrift, Punkt (Anker), Überschrift, Punkt, Punkt
    const p = [true, false, false, true, false, true, true];
    expect(rollenAbstaende(p, 3)).toEqual([1, 1, 1, 0, 1, 1, 2]);
  });
  it('ohne Anker: alles Stufe 0', () => {
    expect(rollenAbstaende([true, false], -1)).toEqual([0, 0]);
  });
  it('rollenLage nimmt die Stufen statt der Zeilennummer', () => {
    const l = rollenLage(zeilen(3), 0, 600, 4, [rollenStufe(0), rollenStufe(1), rollenStufe(1)]);
    expect(l[1].groesse).toBe(l[2].groesse);
  });
});

describe('rollenStufen – „Beginn“ und Überschriften nicht gequetscht', () => {
  it('Punkte nach rollenStufe, Marken nach markenStufe – Marken bleiben fast groß', () => {
    const p = [true, false, false, true, false, true, true];
    const s = rollenStufen(p, 3);
    expect(s[0]).toEqual(rollenStufe(1));
    expect(s[1]).toEqual(markenStufe(1));
    expect(s[2]).toEqual(markenStufe(1));
    expect(s[5]).toEqual(rollenStufe(1));
    expect(s[6]).toEqual(rollenStufe(2));
    expect(s[1].groesse).toBeGreaterThan(s[0].groesse);
  });
  it('auch weit weg nie unter MARKE_MIN_GROESSE', () => {
    expect(markenStufe(50).groesse).toBe(MARKE_MIN_GROESSE);
  });
});
