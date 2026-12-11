import { describe, expect, it } from 'vitest';
import {
  EMPFOHLEN,
  bausteinFeld,
  bereichVon,
  darf,
  einordnen,
  type Lage,
  type Ziel,
} from '@shared/anmeldung/baukasten';
import type { Feld, Formular } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { kastenStelle, reihe } from '@shared/anmeldung/teilnehmende';
import { zielAus, type Platz } from './useZiehen';

/**
 * **Lücke (`zielAus`) und Ablegen (`einordnen`) sagen dasselbe** (A2-2, E84): beide fragen dasselbe `darf`. Eine Fallliste
 * läuft durch beide – wo etwas nicht hin darf, öffnet sich keine Lücke UND `einordnen` lässt das Formular unverändert;
 * wo es hin darf, ist die Lücke genau dort UND `einordnen` legt es genau dort ab. Einzige gewollte Abweichung: die
 * beantworteten Fragen – die kennt nur der Baukasten (beim Ziehen), nicht das Speichern (`einordnen` prüft ohne sie).
 */

/** Ein Kinder-Event mit je einer eigenen Frage bei der Anmeldung (`fa`) und bei den Personen (`fp`). */
function formular(): Formular {
  const fo = neueEinstellungen('kinder').formular;
  return {
    anmeldung: [
      ...fo.anmeldung.slice(0, -2),
      { ...bausteinFeld('text', 'fa'), art: 'eigen' as const },
      ...fo.anmeldung.slice(-2),
    ],
    person: [...fo.person, bausteinFeld('text', 'fp')],
  };
}

/**
 * Plätze wie im Baukasten, in der Reihenfolge des Formulars (`reihe`): die Fragen der Anmeldung über dem Kasten, die
 * der Personen, die unter dem Kasten – je 100 hoch. Der Preis hat keinen Platz (keine Hülle, A2-4).
 */
function plaetze(fo: Formular): Platz[] {
  const r = reihe(fo);
  const da = (f: Feld) => f.zustand !== 'aus' && f.typ !== 'price';
  return [
    ...r.oben.filter(da).map((f) => ['anmeldung', f] as const),
    ...r.person.filter(da).map((f) => ['person', f] as const),
    ...r.unten.filter(da).map((f) => ['anmeldung', f] as const),
  ].map(([bereich, f], i) => ({ id: f.id, bereich, oben: i * 100, unten: i * 100 + 80 }));
}

/**
 * Die Höhe, bei der `zielAus` genau dieses Ziel meint: knapp über der Mitte von `vorId`, bzw. ganz unten im Bereich.
 * Die Stelle des Kastens: knapp unter der letzten oberen Frage (näher an ihr als an den Personen).
 */
function hoeheFuer(pl: Platz[], z: Ziel, kasten: string | null = null): number {
  if (z.vorId !== null && z.vorId === kasten) {
    const erstePerson = pl.findIndex((p) => p.bereich === 'person');
    return pl[erstePerson - 1].unten + 5;
  }
  if (z.vorId !== null) return pl.find((p) => p.id === z.vorId)!.oben + 10;
  const letzte = pl.filter((p) => p.bereich === z.bereich).at(-1)!;
  // Knapp unter dem letzten Platz des Bereichs: bei „anmeldung“ näher an ihm als am ersten Personenfeld.
  return letzte.unten + 5;
}

interface Fall {
  name: string;
  was: string;
  ziel: Ziel;
  /** Es gibt schon Antworten zu `was` – nur beim Ziehen bekannt. */
  beantwortet?: boolean;
  /** Erlaubt, wenn auch die beantworteten Fragen zählen (Ziehen)? */
  ziehen: boolean;
  /** Erlaubt beim Ablegen/Speichern (`einordnen`, ohne die beantworteten Fragen)? */
  ablegen: boolean;
}

const FAELLE: Fall[] = [
  {
    name: 'Unterschrift nicht in den Kasten',
    was: 'sign',
    ziel: { bereich: 'person', vorId: 'allergy' },
    ziehen: false,
    ablegen: false,
  },
  {
    name: 'Unterschrift unter die Fragen der Anmeldung',
    was: 'sign',
    ziel: { bereich: 'anmeldung', vorId: 'tel' },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'Telefon nicht in den Kasten',
    was: 'tel',
    ziel: { bereich: 'person', vorId: null },
    ziehen: false,
    ablegen: false,
  },
  {
    name: 'Telefon frei zwischen den Fragen der Anmeldung',
    was: 'tel',
    ziel: { bereich: 'anmeldung', vorId: 'name' },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'Bemerkungen nicht in den Kasten',
    was: 'note',
    ziel: { bereich: 'person', vorId: 'pname' },
    ziehen: false,
    ablegen: false,
  },
  {
    name: 'Name der Person nicht zu den Fragen der Anmeldung',
    was: 'pname',
    ziel: { bereich: 'anmeldung', vorId: 'name' },
    ziehen: false,
    ablegen: false,
  },
  {
    name: 'Geburtsdatum nicht zu den Fragen der Anmeldung',
    was: 'birth',
    ziel: { bereich: 'anmeldung', vorId: 'tel' },
    ziehen: false,
    ablegen: false,
  },
  {
    name: 'Geburtsdatum innerhalb der Personen',
    was: 'birth',
    ziel: { bereich: 'person', vorId: 'fp' },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'eigene Personenfrage zu den Fragen der Anmeldung',
    was: 'fp',
    ziel: { bereich: 'anmeldung', vorId: 'tel' },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'eigene Personenfrage MIT Antworten behält ihren Bereich',
    was: 'fp',
    ziel: { bereich: 'anmeldung', vorId: 'tel' },
    beantwortet: true,
    ziehen: false,
    ablegen: true,
  },
  {
    name: 'eigene Personenfrage MIT Antworten wandert innerhalb der Personen',
    was: 'fp',
    ziel: { bereich: 'person', vorId: 'birth' },
    beantwortet: true,
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'eigene Anmeldungsfrage MIT Antworten nicht in den Kasten',
    was: 'fa',
    ziel: { bereich: 'person', vorId: 'birth' },
    beantwortet: true,
    ziehen: false,
    ablegen: true,
  },
  {
    name: 'eigene Anmeldungsfrage in den Kasten (ohne Antworten)',
    was: 'fa',
    ziel: { bereich: 'person', vorId: 'birth' },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'ganz unten bei der Anmeldung: unter den Kasten, unter Preis und Datenschutz (A2-3a)',
    was: 'fa',
    ziel: { bereich: 'anmeldung', vorId: null },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'über den Personen: ans Ende der oberen Fragen, vor die Stelle des Kastens (A2-3a)',
    was: 'fa',
    ziel: { bereich: 'anmeldung', vorId: 'price' },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'ganz unten bei den Personen',
    was: 'fa',
    ziel: { bereich: 'person', vorId: null },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'Datenschutz frei zwischen den Fragen der Anmeldung (A2-3a, E84)',
    was: 'priv',
    ziel: { bereich: 'anmeldung', vorId: 'tel' },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'Datenschutz nicht in den Kasten',
    was: 'priv',
    ziel: { bereich: 'person', vorId: 'allergy' },
    ziehen: false,
    ablegen: false,
  },
  {
    name: 'Preis nicht über den Kasten',
    was: 'price',
    ziel: { bereich: 'anmeldung', vorId: 'name' },
    ziehen: false,
    ablegen: false,
  },
  {
    name: 'Preis ganz unten (unter dem Kasten)',
    was: 'price',
    ziel: { bereich: 'anmeldung', vorId: null },
    ziehen: true,
    ablegen: true,
  },
  {
    name: 'zwischen Preis und Datenschutz: unter dem Kasten (A2-3a)',
    was: 'fa',
    ziel: { bereich: 'anmeldung', vorId: 'priv' },
    ziehen: true,
    ablegen: true,
  },
];

describe('A2-2: zielAus und einordnen sagen bei denselben Fällen dasselbe', () => {
  for (const fall of FAELLE)
    it(fall.name, () => {
      const fo = formular();
      const was = [...fo.anmeldung, ...fo.person].find((f) => f.id === fall.was) as Feld;
      expect(was, 'Fall braucht ein Feld, das es im Formular gibt').toBeDefined();
      const lage: Lage = {
        formular: fo,
        beantwortet: fall.beantwortet ? new Set([fall.was]) : undefined,
      };
      const pl = plaetze(fo);
      const kasten = kastenStelle(fo);
      // Ziehen: die Lücke – wo `vorId` der Preis ist, gibt es keinen Platz (außer als Stelle des Kastens), dann direkt
      // `darf` (derselbe Weg).
      const lueckenZiel =
        pl.some((p) => p.id === fall.ziel.vorId) ||
        fall.ziel.vorId === null ||
        fall.ziel.vorId === kasten;
      const ziehen = lueckenZiel
        ? zielAus(pl, hoeheFuer(pl, fall.ziel, kasten), (z) => darf(lage, was, z), kasten)
        : {
            ziel: darf(lage, was, fall.ziel) ? null : fall.ziel,
            grund: darf(lage, was, fall.ziel),
          };
      // Ablegen/Speichern: ohne die beantworteten Fragen.
      const gelegt = einordnen(fo, fall.was, fall.ziel.bereich, fall.ziel.vorId);

      expect(ziehen.ziel !== null, 'Lücke').toBe(fall.ziehen);
      expect(gelegt !== fo, 'einordnen legt ab').toBe(fall.ablegen);
      if (fall.ziehen) {
        expect(ziehen.ziel).toEqual(fall.ziel);
        expect(ziehen.grund).toBeNull();
      } else {
        expect(ziehen.grund).toMatch(/\S/);
        // Der Grund ist genau der von `darf` – ein Satz, vor den der Baukasten „Nicht hier: “ setzt.
        expect(ziehen.grund).toBe(darf(lage, was, fall.ziel));
      }
      if (fall.ablegen) {
        // Dort, wo die Lücke war: das Feld steht im gewünschten Bereich, vor `vorId` (bei `null`: wirklich ganz unten).
        expect(bereichVon(gelegt, fall.was)).toBe(fall.ziel.bereich);
        const liste = gelegt[fall.ziel.bereich].map((f) => f.id);
        const i = liste.indexOf(fall.was);
        if (fall.ziel.vorId !== null) expect(liste[i + 1]).toBe(fall.ziel.vorId);
        else expect(i).toBe(liste.length - 1);
        // Über oder unter dem Kasten – so, wie die Lücke im Baukasten stand: vor einem Feld unter dem Kasten oder ganz
        // unten darunter, vor der Stelle des Kastens darüber; der Preis immer darunter.
        if (fall.ziel.bereich === 'anmeldung') {
          const vorUnten = reihe(fo).unten.some((f) => f.id === fall.ziel.vorId);
          const unten =
            fall.was === 'price' ||
            fall.ziel.vorId === null ||
            (fall.ziel.vorId !== kasten && vorUnten);
          expect(
            reihe(gelegt).unten.some((f) => f.id === fall.was),
            'unter dem Kasten',
          ).toBe(unten);
        }
      }
      // Die einzige gewollte Abweichung: beantwortet zählt nur beim Ziehen.
      if (fall.ziehen !== fall.ablegen) expect(fall.beantwortet).toBe(true);
    });

  it('ein Baustein aus der Leiste (noch nicht im Formular) folgt denselben Regeln', () => {
    const fo = formular();
    const sign = EMPFOHLEN.find((b) => b.id === 'sign')!.feld;
    const ohneSign: Formular = { ...fo, anmeldung: fo.anmeldung.filter((f) => f.id !== 'sign') };
    const lage: Lage = { formular: ohneSign };
    const pl = plaetze(ohneSign);
    const z: Ziel = { bereich: 'person', vorId: 'allergy' };
    expect(zielAus(pl, hoeheFuer(pl, z), (x) => darf(lage, sign, x)).ziel).toBeNull();
    expect(einordnen(ohneSign, 'sign', 'person', 'allergy', sign)).toBe(ohneSign);
    const ok: Ziel = { bereich: 'anmeldung', vorId: 'tel' };
    expect(zielAus(pl, hoeheFuer(pl, ok), (x) => darf(lage, sign, x)).ziel).toEqual(ok);
    expect(bereichVon(einordnen(ohneSign, 'sign', 'anmeldung', 'tel', sign), 'sign')).toBe(
      'anmeldung',
    );
  });
});

describe('A2-2: zielAus (reine Funktion)', () => {
  const pl: Platz[] = [
    { id: 'a', bereich: 'anmeldung', oben: 0, unten: 80 },
    { id: 'b', bereich: 'anmeldung', oben: 100, unten: 180 },
    { id: 'c', bereich: 'person', oben: 200, unten: 280 },
  ];
  const frei = () => null;

  it('vor dem ersten Feld, dessen Mitte darunter liegt', () => {
    expect(zielAus(pl, 10, frei)).toEqual({
      ziel: { bereich: 'anmeldung', vorId: 'a' },
      grund: null,
    });
    expect(zielAus(pl, 70, frei).ziel).toEqual({ bereich: 'anmeldung', vorId: 'b' });
  });

  it('zwischen zwei Bereichen entscheidet die Nähe; unter dem letzten Feld ist es ganz unten (null)', () => {
    expect(zielAus(pl, 185, frei).ziel).toEqual({ bereich: 'anmeldung', vorId: null });
    // A2-3a: Mit Kasten ist es über den Personen das Ende der oberen Fragen – die Stelle des Kastens.
    expect(zielAus(pl, 185, frei, 'k').ziel).toEqual({ bereich: 'anmeldung', vorId: 'k' });
    expect(zielAus(pl, 900, frei, 'k').ziel).toEqual({ bereich: 'person', vorId: null });
    expect(zielAus(pl, 196, frei).ziel).toEqual({ bereich: 'person', vorId: 'c' });
    expect(zielAus(pl, 900, frei).ziel).toEqual({ bereich: 'person', vorId: null });
  });

  it('ein Grund → keine Lücke, nur der Grund; der Prüfer sieht die Stelle', () => {
    const gesehen: Ziel[] = [];
    const r = zielAus(pl, 10, (z) => {
      gesehen.push(z);
      return 'darum';
    });
    expect(r).toEqual({ ziel: null, grund: 'darum' });
    expect(gesehen).toEqual([{ bereich: 'anmeldung', vorId: 'a' }]);
  });

  it('ohne Plätze weder Stelle noch Grund – und der Prüfer wird nicht gefragt', () => {
    let gefragt = 0;
    expect(zielAus([], 50, () => ((gefragt += 1), 'x'))).toEqual({ ziel: null, grund: null });
    expect(gefragt).toBe(0);
  });
});
