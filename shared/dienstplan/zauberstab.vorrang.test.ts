import { describe, expect, it } from 'vitest';
import type { RohKandidat } from './werKann';
import { vorrangStufe } from './vorrang';
import { standardRegeln, type VorrangRegel, type VorrangStufe } from './zauberRegeln';
import { vorschlagen, type FolgeLage, type ZauberPlatz, type ZielLage } from './zauberstab';

/**
 * **Wichtige Termine zuerst (Z1-3) im Zauberstab:** ändert nur die Reihenfolge der Rechnung. Die Stufe kommt aus dem Erzeuger
 * (`vorrangStufe` mit einer gespeicherten Regel), nicht aus einem Literal.
 */
const roh = (id: number, vorname: string, score = 0): RohKandidat => ({
  person: { title: vorname, domainIdentifier: String(id) },
  score,
});
const ANNA = 1;
const BEN = 2;
const KANDIDATEN = [roh(ANNA, 'Anna', 0), roh(BEN, 'Ben', -20)];

const platz = (schluessel: string, tag: string, terminId: number): ZauberPlatz => ({
  schluessel,
  terminId,
  serviceId: 6,
  tag,
  schonDa: [],
  roh: KANDIDATEN,
});
/** Terminnamen je ID – das Stichwort entscheidet über „zuerst“. */
const NAMEN: Record<number, string> = {
  1: 'Gottesdienst',
  2: 'Weihnachtsgottesdienst',
  3: 'Gebetsabend',
};
const stufeAus =
  (regel: VorrangRegel) =>
  (p: ZauberPlatz): VorrangStufe =>
    vorrangStufe(regel, { id: p.terminId, name: NAMEN[p.terminId] });
/** Höchstens ein Diensttag je Quartal – so bekommt jede Person nur einen Platz, und die Reihenfolge entscheidet, wer welchen. */
const EINMAL: ZielLage = {
  regel: { ...standardRegeln().ziel, an: true, monate: 3, zaehlen: 'tag', max: 1 },
  basis: [],
  vollstaendig: () => true,
};
const WEIHNACHTEN: VorrangRegel = { an: true, woerter: ['Weihnacht'], termine: {} };

describe('Zauberstab: Vorrang ändert nur die Reihenfolge der Rechnung (Z1-3)', () => {
  it('der wichtige Termin bekommt die Person, die sonst ihr Ziel schon erreicht hätte', () => {
    const ziel = EINMAL;
    const frueh = platz('frueh', '2026-12-06', 1);
    const wichtig = platz('wichtig', '2026-12-24', 2);
    // Ohne Vorrang: früher zuerst – Anna nimmt den frühen Termin, ihr Ziel (höchstens 1) ist dann erreicht.
    expect(vorschlagen([frueh, wichtig], { ziel }).get('wichtig')).toBe(BEN);
    // Mit Vorrang: der wichtige zuerst – Anna bekommt ihn, der frühe geht an Ben.
    const r = vorschlagen([frueh, wichtig], { ziel, vorrang: stufeAus(WEIHNACHTEN) });
    expect(r.get('wichtig')).toBe(ANNA);
    expect(r.get('frueh')).toBe(BEN);
  });

  it('die Folge-Prüfung (Z1-2) greift auch nach HINTEN, wenn ein späterer Termin zuerst gefüllt wurde', () => {
    const T = ['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27'];
    const folge: FolgeLage = {
      regel: { an: true, max: 1 },
      basis: [],
      sicht: () => ({ vollstaendig: true, diensttage: T, davorEnde: true, danachEnde: true }),
    };
    const frueh = platz('frueh', T[1], 1);
    const spaet = platz('spaet', T[2], 2); // der direkte Nachbar danach – und der wichtige
    // Ohne Vorrang: Anna nimmt den frühen, dann wäre der spätere ihr 2. in Folge → Ben.
    const ohne = vorschlagen([frueh, spaet], { folge });
    expect(ohne.get('frueh')).toBe(ANNA);
    expect(ohne.get('spaet')).toBe(BEN);
    // Mit Vorrang ist der spätere zuerst dran (Anna). Der frühe schaut nach hinten, sieht Annas Einsatz am Folgetag
    // und darf sie nicht nehmen – das geht nur, weil die Folge in beide Richtungen zählt.
    const mit = vorschlagen([frueh, spaet], { folge, vorrang: stufeAus(WEIHNACHTEN) });
    expect(mit.get('spaet')).toBe(ANNA);
    expect(mit.get('frueh')).toBe(BEN);
  });

  it('Reihenfolge: zuerst – normal – später; innerhalb einer Stufe früher zuerst (stabil)', () => {
    // Drei Personen, je einmal: Wer zuerst gefüllt wird, bekommt die beste (Anna), der nächste Ben, dann Clara.
    const drei = [roh(ANNA, 'Anna', 0), roh(BEN, 'Ben', -20), roh(3, 'Clara', -30)];
    const eine = (s: string, tag: string, id: number): ZauberPlatz => ({
      ...platz(s, tag, id),
      roh: drei,
    });
    const a = eine('a', '2026-12-06', 1);
    const b = eine('b', '2026-12-13', 3);
    const c = eine('c', '2026-12-20', 2);
    // c ist „zuerst“ (Stichwort), a „später“ (Wahl) – b bleibt normal.
    const regel: VorrangRegel = { ...WEIHNACHTEN, termine: { '1': ['2026-12-06', 'spaeter'] } };
    const r = vorschlagen([a, b, c], { ziel: EINMAL, vorrang: stufeAus(regel) });
    expect([r.get('c'), r.get('b'), r.get('a')]).toEqual([ANNA, BEN, 3]);
    // Alle normal: früher zuerst (a, b, c) – und ohne die Option genauso.
    const normal = [ANNA, BEN, 3];
    expect([...vorschlagen([a, b, c], { ziel: EINMAL, vorrang: () => 'normal' }).values()]).toEqual(
      normal,
    );
    expect([...vorschlagen([a, b, c], { ziel: EINMAL }).values()]).toEqual(normal);
  });

  it('das Ergebnis behält die Reihenfolge der übergebenen Plätze, nicht die der Rechnung', () => {
    const a = platz('a', '2026-12-06', 1);
    const b = platz('b', '2026-12-24', 2);
    const r = vorschlagen([a, b], { vorrang: stufeAus(WEIHNACHTEN) });
    expect([...r.keys()]).toEqual(['a', 'b']);
    expect([...vorschlagen([b, a], { vorrang: stufeAus(WEIHNACHTEN) }).keys()]).toEqual(['b', 'a']);
  });

  it('von Hand gewählte Namen (fest) bleiben, wie sie sind – unabhängig von der Reihenfolge', () => {
    const a = platz('a', '2026-12-06', 1);
    const b = platz('b', '2026-12-24', 2);
    const fest = new Map<string, number | null>([['a', ANNA]]);
    const r = vorschlagen([a, b], { ziel: EINMAL, fest, vorrang: stufeAus(WEIHNACHTEN) });
    expect(r.get('a')).toBe(ANNA);
    // Annas fester Einsatz zählt von Anfang an mit (Ziel: einmal je Quartal) – der wichtige Termin geht deshalb nicht an sie.
    expect(r.get('b')).toBe(BEN);
  });

  it('eine ausdrückliche Wahl „später“ stellt einen Stichwort-Treffer wieder hinten an', () => {
    const a = platz('a', '2026-12-06', 1);
    const b = platz('b', '2026-12-24', 2);
    const spaeter: VorrangRegel = { ...WEIHNACHTEN, termine: { '2': ['2026-12-24', 'spaeter'] } };
    // b ist „später“, a normal: a zuerst gefüllt → Anna; b → Ben.
    const r = vorschlagen([a, b], { ziel: EINMAL, vorrang: stufeAus(spaeter) });
    expect(r.get('a')).toBe(ANNA);
    expect(r.get('b')).toBe(BEN);
    // Ohne die Wahl wäre b „zuerst“ und bekäme Anna.
    expect(vorschlagen([a, b], { ziel: EINMAL, vorrang: stufeAus(WEIHNACHTEN) }).get('b')).toBe(
      ANNA,
    );
  });
});
