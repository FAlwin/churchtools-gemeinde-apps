import { describe, expect, it } from 'vitest';
import { baumAus, elternAus, type Knoten, type OrgGruppe } from './gruppen';
import { rollenAus, type Mitglied } from './mitglieder';
import { sichtbarerBaum, GEMEINDE, anfangsOffen } from './ansichten';
import { mitNamen, OHNE_GRENZE, type PersonenGrenze, type PersonenStufe } from './personen';
import { personenGrenze } from './sichtbereich';
import { findbarePersonen, sucheImBaum } from './suche';

const g = (id: number, name: string): OrgGruppe => ({
  id,
  name,
  typId: 2,
  statusId: 1,
  farbe: null,
});
// Gottesdienst (1) → Musik (2) → Band (3), Chor (4), Jugendband (30); Technik (5) → Ton (6), Stream (7); Predigt (8).
// Gemeinschaft (10) → Café (13). Jugend (40) → Jugendband (30) (zwei Obergruppen), Teenkreis (41).
const BAUM = baumAus(
  [
    g(1, 'Gottesdienst'),
    g(2, 'Musik'),
    g(3, 'Band'),
    g(4, 'Chor'),
    g(30, 'Jugendband'),
    g(5, 'Technik'),
    g(6, 'Ton'),
    g(7, 'Stream'),
    g(8, 'Predigt'),
    g(10, 'Gemeinschaft'),
    g(13, 'Café'),
    g(40, 'Jugend'),
    g(41, 'Teenkreis'),
  ],
  elternAus([
    { groupId: 1, children: [2, 5, 8] },
    { groupId: 2, children: [3, 4, 30] },
    { groupId: 5, children: [6, 7] },
    { groupId: 10, children: [13] },
    { groupId: 40, children: [30, 41] },
  ]),
);
// Leiter (16) leitet, Mitarbeiter (15) ist die Standardrolle – wie in ChurchTools.
const ROLLEN = rollenAus([
  { id: 15, name: 'Mitarbeiter', isLeader: false, sortKey: 0, isDefault: true },
  { id: 16, name: 'Leiter', isLeader: true, sortKey: 1 },
]);
const m = (personId: number, rolleId: number): Mitglied => ({ personId, rolleId });
const NAMEN: Record<number, string> = { 1: 'Anna Berger', 2: 'Bernd Klein', 3: 'Carla Berger' };
const name = (id: number) => NAMEN[id] ?? '';
// Band: Anna leitet, Bernd ist Mitarbeiter. Chor: Carla leitet. Café: Bernd leitet.
const LESBAR = new Map<number, readonly Mitglied[]>([
  [3, [m(1, 16), m(2, 15)]],
  [4, [m(3, 16)]],
  [13, [m(2, 16)]],
]);
const grenzeMit =
  (s: PersonenStufe): PersonenGrenze =>
  () =>
    s;
const suchen = (begriff: string, stufe: PersonenStufe = 'alle', spitze: string | null = null) =>
  sucheImBaum(BAUM, spitze, begriff, findbarePersonen(LESBAR, ROLLEN, grenzeMit(stufe), name));
const idsIm = (baum: readonly Knoten[]): number[] =>
  baum.flatMap((k) => [k.gruppe.id, ...idsIm(k.kinder)]);

describe('Suche im Organigramm', () => {
  it('leerer Begriff (auch nur Leerzeichen) = keine Suche, der Baum bleibt unverändert', () => {
    expect(suchen('')).toBeNull();
    expect(suchen('   ')).toBeNull();
  });

  it('eine Gruppe über den Namen – ohne Groß/klein, mit Obergruppen als Weg', () => {
    const e = suchen('  CHOR ')!;
    expect(e.leer).toBe(false);
    // Chor mit Musik und Gottesdienst darüber – sonst nichts.
    expect(idsIm(e.baum)).toEqual([1, 2, 4]);
    expect([...e.treffer]).toEqual(['1/2/4']);
    // Nur der Treffer ist Treffer; Gottesdienst und Musik sind Weg.
    expect(e.treffer.has('1')).toBe(false);
    expect(e.treffer.has('1/2')).toBe(false);
  });

  it('der Weg zum Treffer ist aufgeklappt (Pfade, wie sichtbarerBaum sie kennt)', () => {
    const e = suchen('chor')!;
    expect([...e.offen].sort()).toEqual([GEMEINDE, '1', '1/2'].sort());
    const sicht = sichtbarerBaum(e.baum, 'Gemeinde', null, e.offen);
    expect(sicht.kinder.map((k) => k.name)).toEqual(['Gottesdienst']);
    expect(sicht.kinder[0].kinder[0].kinder.map((k) => k.name)).toEqual(['Chor']);
  });

  it('eine Untergruppe eines Treffers ohne eigenen Treffer fehlt', () => {
    // „Technik“ passt, Ton und Stream nicht.
    const e = suchen('technik')!;
    expect(idsIm(e.baum)).toEqual([1, 5]);
    expect([...e.treffer]).toEqual(['1/5']);
  });

  it('Treffer und Untergruppe mit Treffer: beide bleiben, der Treffer klappt auf', () => {
    // „Mu“ trifft Musik, „Band“ passt auf Band und Jugendband – Musik ist Treffer UND Weg.
    const e = suchen('band')!;
    expect([...e.treffer].sort()).toEqual(['1/2/3', '1/2/30', '40/30'].sort());
    expect(idsIm(e.baum)).toEqual([1, 2, 3, 30, 40, 30]);
  });

  it('eine Gruppe unter zwei Obergruppen ist an beiden Stellen Treffer, jede Stelle für sich', () => {
    const e = suchen('jugendband')!;
    expect([...e.treffer].sort()).toEqual(['1/2/30', '40/30']);
    expect(idsIm(e.baum).filter((id) => id === 30)).toHaveLength(2);
    // Der Weg an beiden Stellen steht offen.
    expect(e.offen.has('1/2')).toBe(true);
    expect(e.offen.has('40')).toBe(true);
  });

  it('eine Person über den Namen findet ihre Gruppe (nur dort, wo ihr Name steht)', () => {
    const e = suchen('berger')!;
    // Anna in Band, Carla in Chor.
    expect([...e.treffer].sort()).toEqual(['1/2/3', '1/2/4']);
    expect(e.personen.get('1/2/3')).toEqual(['Anna Berger']);
    expect(e.personen.get('1/2/4')).toEqual(['Carla Berger']);
    // Der Weg hat keine Namen-Treffer.
    expect(e.personen.has('1/2')).toBe(false);
  });

  it('dieselbe Person in zwei Gruppen: beide Gruppen sind Treffer', () => {
    const e = suchen('bernd')!;
    expect([...e.treffer].sort()).toEqual(['1/2/3', '10/13']);
  });

  it('Grenze „aus“ und „zahl“: Personen werden nicht gefunden, Gruppen schon', () => {
    for (const s of ['aus', 'zahl'] as const) {
      const e = suchen('berger', s)!;
      expect(e.leer).toBe(true);
      expect(e.personen.size).toBe(0);
      // Die Gruppe selbst bleibt auffindbar.
      expect(suchen('chor', s)!.leer).toBe(false);
    }
  });

  it('Grenze „rollen“: nur die Namen, die die Stufe zeigt – die Standardrolle (Mitarbeiter) nicht', () => {
    // Anna (Leiter) wird gefunden, Bernd (Mitarbeiter, nur gezählt) in der Band nicht; im Café leitet er.
    expect([...suchen('anna', 'rollen')!.treffer]).toEqual(['1/2/3']);
    expect([...suchen('bernd', 'rollen')!.treffer]).toEqual(['10/13']);
  });

  it('dieselbe Regel wie die Anzeige: gefunden wird genau, wen `mitNamen` zeigt', () => {
    // Gegenprobe gegen den Erzeuger der Regel: für jede Stufe stimmen Suche und `mitNamen` überein.
    for (const s of ['aus', 'zahl', 'rollen', 'alle'] as const) {
      const gefunden = findbarePersonen(LESBAR, ROLLEN, grenzeMit(s), name)(3);
      const gezeigt = (LESBAR.get(3) ?? [])
        .filter((x) => mitNamen(s, ROLLEN, x.rolleId))
        .map((x) => name(x.personId))
        .sort();
      expect(gefunden).toEqual(gezeigt);
    }
  });

  it('die Grenze je Gruppe: im eigenen Bereich alles, sonst höchstens die Einstellung', () => {
    // Wer nur „Gottesdienst › Musik“ leitet, sieht dort alle Namen – im Café aber nur, was die Einstellung erlaubt.
    const bereich = new Set([2, 3, 4, 30]);
    const grenze = personenGrenze(bereich, 'zahl');
    const e = sucheImBaum(BAUM, null, 'bernd', findbarePersonen(LESBAR, ROLLEN, grenze, name))!;
    expect([...e.treffer]).toEqual(['1/2/3']);
  });

  it('ohne Grenze (OHNE_GRENZE) sind alle Namen auffindbar', () => {
    const e = sucheImBaum(
      BAUM,
      null,
      'klein',
      findbarePersonen(LESBAR, ROLLEN, OHNE_GRENZE, name),
    )!;
    expect(e.treffer.size).toBe(2);
  });

  it('Gruppe UND Person im selben Treffer: beides gilt, der Hinweis nennt die Person', () => {
    const e = sucheImBaum(
      BAUM,
      null,
      'chor',
      findbarePersonen(LESBAR, ROLLEN, grenzeMit('alle'), (id) =>
        id === 3 ? 'Chorleiterin' : name(id),
      ),
    )!;
    expect([...e.treffer]).toEqual(['1/2/4']);
    expect(e.personen.get('1/2/4')).toEqual(['Chorleiterin']);
  });

  it('nichts gefunden: leer', () => {
    const e = suchen('xyz')!;
    expect(e.leer).toBe(true);
    expect(e.baum).toEqual([]);
  });

  it('mit Bereich (Spitze): nur darin suchen; der Weg zur Spitze bleibt, damit sie gilt', () => {
    // „Ton“ gibt es nur unter Technik – im Bereich Gottesdienst › Musik (1/2) also nichts.
    expect(suchen('ton', 'alle', '1/2')!.leer).toBe(true);
    const e = suchen('band', 'alle', '1/2')!;
    // Nicht „40/30“ – das liegt außerhalb des Bereichs.
    expect([...e.treffer].sort()).toEqual(['1/2/3', '1/2/30']);
    const sicht = sichtbarerBaum(e.baum, 'Gemeinde', '1/2', e.offen);
    expect(sicht.schluessel).toBe('1/2');
    expect(sicht.kinder.map((k) => k.name)).toEqual(['Band', 'Jugendband']);
  });

  it('die Spitze selbst als Treffer: nur sie, ihre Untergruppen ohne Treffer fehlen', () => {
    const e = suchen('musik', 'alle', '1/2')!;
    expect([...e.treffer]).toEqual(['1/2']);
    expect(sichtbarerBaum(e.baum, 'Gemeinde', '1/2', e.offen).kinder).toEqual([]);
  });

  it('der gefilterte Baum verändert den vollen nicht', () => {
    const vorher = JSON.stringify(BAUM);
    suchen('chor');
    expect(JSON.stringify(BAUM)).toBe(vorher);
    // und der Ausgangsfall (keine Suche) gilt weiter wie bisher
    expect(anfangsOffen(BAUM).has('1')).toBe(true);
  });
});

describe('Suche mit Platzhaltern (O10-4)', () => {
  // Kasten (9) → Hauskreis Nord (12), Hauskreis Süd (13); Gruppe 14 „Gruppenleiter“ unter Gottesdienst (1).
  const MIT = baumAus(
    [g(1, 'Gottesdienst'), g(12, 'Hauskreis Nord'), g(13, 'Hauskreis Süd'), g(14, 'Gruppenleiter')],
    elternAus([
      { groupId: 1, children: [14] },
      { groupId: 9, children: [12, 13] },
    ]),
  );
  const finde = (begriff: string, spitze: string | null = null) =>
    sucheImBaum(MIT, spitze, begriff, findbarePersonen(new Map(), ROLLEN, OHNE_GRENZE, name));

  it('der Kasten ist nie selbst Treffer – auch nicht, wenn der Begriff in „Gruppe, die du nicht sehen kannst“ steckt', () => {
    const e = finde('gruppe')!;
    // Nur „Gruppenleiter“ passt; der Kasten (Name enthält „Gruppe“) darf es nicht.
    expect([...e.treffer]).toEqual(['1/14']);
    expect(idsIm(e.baum)).toEqual([1, 14]);
    expect(finde('nicht sehen')!.leer).toBe(true);
  });

  it('der Kasten bleibt als blasser Weg stehen, wenn darunter etwas gefunden wird – und behält sein Merkmal', () => {
    const e = finde('süd')!;
    expect(idsIm(e.baum)).toEqual([9, 13]);
    expect([...e.treffer]).toEqual(['9/13']);
    expect(e.baum[0].verborgen).toBe(true);
    expect(e.offen.has('9')).toBe(true);
  });

  it('mit Spitze unter dem Kasten: der Weg dorthin (der Kasten) bleibt, das Merkmal auch', () => {
    const e = finde('hauskreis', '9/12')!;
    expect(idsIm(e.baum)).toEqual([9, 12]);
    expect(e.baum[0].verborgen).toBe(true);
  });
});
