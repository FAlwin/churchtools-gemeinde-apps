import { describe, expect, it } from 'vitest';
import { baumAus, baumOhneTypen, elternAus, type OrgGruppe } from './gruppen';
import { pfadVon } from './ansichten';
import {
  andereStellen,
  mehrfachStellen,
  mehrfachWege,
  obergruppeAmPfad,
  sprungSperre,
  unterSpitze,
  vorfahren,
  wegText,
} from './stellen';

const g = (id: number, name: string, typId = 2): OrgGruppe => ({
  id,
  name,
  typId,
  statusId: 1,
  farbe: null,
});
// Gottesdienst (1) → Musik (2) → Band (3), Technik (5) → Stream (7); Jugend (40) → Band (3) und Stream (7) – Band hat
// zwei Obergruppen (Musik, Jugend). Café (13) → Küche (14) → Stream (7): Stream steht unter drei.
// Schule (50) → Kurs (51) → Gast (52); Schule (50) → Kurs2 (53) → Gast (52). Außerdem Gemeinde (60) → Hälfte A (61),
// Hälfte B (62) → Ziel (63): Ziel steht unter A und B; Gemeinde → ... Tiefe (64) unter Ziel (63) steht nur deshalb doppelt.
const GRUPPEN = [
  g(1, 'Gottesdienst'),
  g(2, 'Musik'),
  g(3, 'Band'),
  g(5, 'Technik'),
  g(7, 'Stream'),
  g(40, 'Jugend'),
  g(13, 'Café'),
  g(14, 'Küche'),
  g(60, 'Gemeinschaft'),
  g(61, 'Hälfte A'),
  g(62, 'Hälfte B'),
  g(63, 'Ziel'),
  g(64, 'Tiefe'),
  g(90, 'Verteiler', 9),
];
const ELTERN = elternAus([
  { groupId: 1, children: [2, 5] },
  { groupId: 2, children: [3] },
  { groupId: 5, children: [7] },
  { groupId: 40, children: [3, 7] },
  { groupId: 13, children: [14] },
  { groupId: 14, children: [7] },
  { groupId: 60, children: [61, 62] },
  { groupId: 61, children: [63] },
  { groupId: 62, children: [63] },
  { groupId: 63, children: [64] },
  { groupId: 90, children: [3] },
]);
const BAUM = baumAus(GRUPPEN, ELTERN);

describe('Zahl der Obergruppen', () => {
  it('zählt die verschiedenen direkten Obergruppen – nur ab zwei', () => {
    const m = mehrfachStellen(BAUM);
    expect(m.get(3)).toBe(3); // Musik, Jugend, Verteiler
    expect(m.get(7)).toBe(3); // Technik, Jugend, Küche
    expect(m.get(63)).toBe(2);
    expect(m.has(2)).toBe(false);
    expect(m.has(1)).toBe(false);
  });

  it('Gegenprobe der Regel „nur direkte“: Tiefe steht zweimal, hat aber nur EINE Obergruppe – kein Zeichen', () => {
    // Im Baum steht Tiefe unter beiden Stellen von Ziel (zweimal) – gezählt werden aber die direkten Obergruppen.
    const pfade = [pfadVon(BAUM, 64)];
    expect(pfade[0]).toBe('60/61/63/64');
    expect(mehrfachStellen(BAUM).has(64)).toBe(false);
  });

  it('eine ausgeblendete Obergruppe zählt nicht', () => {
    const sicht = baumOhneTypen(BAUM, new Set([9]));
    expect(mehrfachStellen(sicht).get(3)).toBe(2);
    // Auch ein ausgeblendeter Einzelner (Jugend) fällt heraus.
    const ohneJugend = baumOhneTypen(BAUM, new Set(), new Set([40, 90]));
    expect(mehrfachStellen(ohneJugend).has(3)).toBe(false);
    expect(mehrfachStellen(ohneJugend).get(7)).toBe(2);
  });
});

describe('die anderen Stellen', () => {
  it('ohne Herkunft stehen alle da – je Obergruppe die erste Stelle, mit dem Weg von oben', () => {
    const s = andereStellen(BAUM, 7, null);
    expect(s.map((x) => x.obergruppeId).sort((a, b) => a - b)).toEqual([5, 14, 40]);
    const technik = s.find((x) => x.obergruppeId === 5)!;
    expect(technik.pfad).toBe('1/5/7');
    expect(technik.weg).toEqual(['Gottesdienst', 'Technik']);
    const kueche = s.find((x) => x.obergruppeId === 14)!;
    expect(kueche.pfad).toBe('13/14/7');
    expect(kueche.weg).toEqual(['Café', 'Küche']);
    expect(s.find((x) => x.obergruppeId === 40)!.weg).toEqual(['Jugend']);
  });

  it('der erste Pfad unter genau dieser Obergruppe – auch wenn die Obergruppe selbst zweimal steht', () => {
    // Ziel steht unter A und B; Tiefe unter Ziel steht an zwei Pfaden, hat aber nur die Obergruppe Ziel.
    expect(andereStellen(BAUM, 63, null).map((x) => x.pfad)).toEqual(['60/61/63', '60/62/63']);
    expect(andereStellen(BAUM, 64, null)).toEqual([]);
  });

  it('Gegenprobe des Herkunft-Ausschlusses: die eigene Stelle fehlt', () => {
    const s = andereStellen(BAUM, 7, '1/5/7');
    expect(s.map((x) => x.obergruppeId).sort((a, b) => a - b)).toEqual([14, 40]);
    expect(andereStellen(BAUM, 63, '60/62/63').map((x) => x.pfad)).toEqual(['60/61/63']);
  });

  it('eine Gruppe mit nur einer Obergruppe (oder ein Bereich) hat nichts zu zeigen', () => {
    expect(andereStellen(BAUM, 2, '1/2')).toEqual([]);
    expect(andereStellen(BAUM, 1, '1')).toEqual([]);
    expect(andereStellen(BAUM, 999, null)).toEqual([]);
  });

  it('eine ausgeblendete Obergruppe taucht nicht auf', () => {
    const sicht = baumOhneTypen(BAUM, new Set([9]));
    expect(andereStellen(sicht, 3, null).map((x) => x.obergruppeId)).toEqual([2, 40]);
  });
});

describe('Pfade, Bereich und Sperre', () => {
  it('die Obergruppe am Pfad', () => {
    expect(obergruppeAmPfad('1/5/7')).toBe(5);
    expect(obergruppeAmPfad('1')).toBeNull();
  });

  it('liegt der Pfad unter der Spitze?', () => {
    expect(unterSpitze('1/5/7', null)).toBe(true);
    expect(unterSpitze('1/5/7', '1/5')).toBe(true);
    expect(unterSpitze('1/5', '1/5')).toBe(true);
    expect(unterSpitze('13/14/7', '1/5')).toBe(false);
    // 1/5 ist nicht Spitze von 1/55 – Präfix allein reicht nicht.
    expect(unterSpitze('1/55/7', '1/5')).toBe(false);
  });

  it('die Suche geht vor, dann der Bereich', () => {
    expect(sprungSperre('1/5/7', null, false)).toBeNull();
    expect(sprungSperre('1/5/7', null, true)).toBe('suche');
    expect(sprungSperre('13/14/7', '1/5', false)).toBe('bereich');
    expect(sprungSperre('13/14/7', '1/5', true)).toBe('suche');
  });

  it('alle Vorfahren plus die Gemeinde', () => {
    expect(vorfahren('1/5/7')).toEqual(['gemeinde', '1', '1/5']);
    expect(vorfahren('1')).toEqual(['gemeinde']);
  });
});

describe('Mehrfach mit Wegen (O10-3)', () => {
  it('dieselben Gruppen und Zahlen wie das Zeichen „2×“ – eine Zählregel', () => {
    const wege = mehrfachWege(BAUM);
    expect([...wege.keys()]).toEqual([...mehrfachStellen(BAUM).keys()]);
    for (const [id, n] of mehrfachStellen(BAUM)) expect(wege.get(id)).toHaveLength(n);
  });

  it('je Gruppe die Wege von oben bis zur direkten Obergruppe', () => {
    const ziel = mehrfachWege(BAUM).get(63)!;
    expect(ziel.map((s) => wegText(s.weg)).sort()).toEqual([
      'Gemeinschaft › Hälfte A',
      'Gemeinschaft › Hälfte B',
    ]);
  });

  it('wegText', () => {
    expect(wegText(['Gottesdienst', 'Technik'])).toBe('Gottesdienst › Technik');
    expect(wegText(['Café'])).toBe('Café');
  });
});

describe('Platzhalter und „Auch unter“ (O10-4)', () => {
  const MIT = baumAus(
    [g(1, 'Einzel'), g(2, 'Doppelt'), g(3, 'Echt'), g(4, 'Kind')],
    elternAus([
      { groupId: 8, children: [1, 2] },
      { groupId: 9, children: [2] },
      { groupId: 3, children: [4] },
    ]),
  );

  it('eine Gruppe nur unter EINEM Kasten hat eine Obergruppe – kein „2×“; der Kasten selbst bekommt keine Stellen', () => {
    const m = mehrfachStellen(MIT);
    expect(m.has(1)).toBe(false);
    expect(m.has(8)).toBe(false);
    expect(m.has(9)).toBe(false);
  });

  it('unter zwei Kästen steht die Gruppe an zwei Stellen: „2×“, und der Weg nennt den Kasten, wie der Baum ihn zeigt', () => {
    expect(mehrfachStellen(MIT).get(2)).toBe(2);
    const wege = mehrfachWege(MIT).get(2)!;
    expect(wege.map((s) => s.obergruppeId)).toEqual([8, 9]);
    expect(wege.map((s) => wegText(s.weg))).toEqual([
      'Gruppe, die du nicht sehen kannst',
      'Gruppe, die du nicht sehen kannst',
    ]);
    expect(wege.map((s) => s.pfad)).toEqual(['8/2', '9/2']);
  });

  it('andereStellen aus dem Baum: die andere Stelle unter dem zweiten Kasten', () => {
    expect(andereStellen(MIT, 2, '8/2').map((s) => s.pfad)).toEqual(['9/2']);
  });
});
