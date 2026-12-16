import { describe, expect, it } from 'vitest';
import type { RohKandidat } from './werKann';
import { standardRegeln, type FolgeRegel, type ZielEinsatz, type ZielRegel } from './zauberRegeln';
import {
  bewerte,
  vorschlagen,
  type Eingeplant,
  type FolgeLage,
  type ZauberPlatz,
  type ZielLage,
} from './zauberstab';

/**
 * **Nicht zu oft hintereinander (Z1-2):** Die Folge der Diensttage der Gruppe – davor UND danach – wird gezählt, ist sie länger
 * als `max`, schließt der Zauberstab aus (von Hand wählbar). Unvollständig bekannt = keine Wirkung. Alle Grenzen gelten.
 */
const roh = (id: number, vorname: string, o: Partial<RohKandidat> = {}): RohKandidat => ({
  person: { title: vorname, domainIdentifier: String(id) },
  score: 0,
  ...o,
});
const ANNA = 1;
const BEN = 2;
const CLARA = 3;

const platz = (schluessel: string, tag: string, kandidaten: RohKandidat[]): ZauberPlatz => ({
  schluessel,
  terminId: Number(tag.replaceAll('-', '')),
  serviceId: 6,
  tag,
  schonDa: [],
  roh: kandidaten,
});

/** Wochen-Diensttage im Herbst 2026. */
const T = ['2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25', '2026-11-01', '2026-11-08'];
const einsatz = (personId: number, tag: string): ZielEinsatz => ({
  personId,
  tag,
  ort: `${tag}|6|-`,
});

const regel = (max: number, an = true): FolgeRegel => ({ an, max });
const lage = (
  max: number,
  basis: ZielEinsatz[] = [],
  o: { an?: boolean; vollstaendig?: boolean; ende?: boolean; tage?: string[] } = {},
): FolgeLage => ({
  regel: regel(max, o.an ?? true),
  basis,
  sicht: () => ({
    vollstaendig: o.vollstaendig ?? true,
    diensttage: o.tage ?? T,
    davorEnde: o.ende ?? true,
    danachEnde: o.ende ?? true,
  }),
});

const DREI = [
  roh(ANNA, 'Anna', { score: 0 }),
  roh(BEN, 'Ben', { score: -20 }),
  roh(CLARA, 'Clara', { score: -30 }),
];
const wer = (b: { name: string; passt: boolean }[]) => b.filter((x) => x.passt).map((x) => x.name);

describe('Zauberstab: Nicht zu oft hintereinander (Z1-2)', () => {
  it('Tage davor: schon 2 in Folge bei höchstens 2 – nicht vorgeschlagen, mit Grund, von Hand wählbar (Daten bleiben)', () => {
    const basis = [einsatz(ANNA, T[0]), einsatz(ANNA, T[1])];
    const p = platz('a', T[2], DREI);
    const r = bewerte(p, [], { folge: lage(2, basis) });
    expect(wer(r)[0]).toBe('Ben');
    expect(r.find((b) => b.personId === ANNA)).toMatchObject({
      passt: false,
      laufGrund: 'zu-oft-in-folge',
      folge: { max: 2, laenge: 3, davor: 2, danach: 0, plus: false },
    });
    expect(vorschlagen([p], { folge: lage(2, basis) }).get('a')).toBe(BEN);
    // Ohne Regel wäre es Anna – und mit höherer Grenze auch.
    expect(vorschlagen([p]).get('a')).toBe(ANNA);
    expect(vorschlagen([p], { folge: lage(3, basis) }).get('a')).toBe(ANNA);
  });

  it('die Grenze selbst ist erlaubt: eine Folge von genau max passt', () => {
    const basis = [einsatz(ANNA, T[1])];
    const r = bewerte(platz('a', T[2], DREI), [], { folge: lage(2, basis) });
    expect(r.find((b) => b.personId === ANNA)).toMatchObject({
      passt: true,
      folge: { laenge: 2 },
    });
  });

  it('Nachbar danach zählt: die Lücke füllen verbindet zwei Folgen (1 davor + 1 danach + der Tag = 3)', () => {
    const basis = [einsatz(ANNA, T[1]), einsatz(ANNA, T[3])];
    const r = bewerte(platz('a', T[2], DREI), [], { folge: lage(2, basis) });
    expect(r.find((b) => b.personId === ANNA)).toMatchObject({
      passt: false,
      laufGrund: 'zu-oft-in-folge',
      folge: { laenge: 3, davor: 1, danach: 1 },
    });
    // Nur ein Nachbar danach: 2, noch erlaubt.
    expect(
      bewerte(platz('a', T[2], DREI), [], { folge: lage(2, [einsatz(ANNA, T[3])]) })[0],
    ).toMatchObject({
      name: 'Anna',
      passt: true,
    });
  });

  it('ein Diensttag ohne die Person unterbricht', () => {
    const basis = [einsatz(ANNA, T[0]), einsatz(ANNA, T[2])]; // der 11. fehlt
    const r = bewerte(platz('a', T[3], DREI), [], { folge: lage(2, basis) });
    expect(r.find((b) => b.personId === ANNA)).toMatchObject({
      passt: true,
      folge: { laenge: 2, davor: 1 },
    });
  });

  it('Lauf: drei Termine nacheinander mit höchstens 2 – am dritten ist es nicht dieselbe Person', () => {
    const plaetze = [T[0], T[1], T[2]].map((t, i) => platz(`p${i}`, t, DREI.slice(0, 2)));
    const mit = vorschlagen(plaetze, { folge: lage(2) });
    // Ohne Regel nähme der Lauf Anna und Ben im Wechsel (Gleichstand → wer seltener dran ist), mit Regel geht es nie dreimal dieselbe.
    expect(new Set([...mit.values()]).size).toBeGreaterThan(1);
    const dreimal = vorschlagen(plaetze, {
      folge: lage(2),
      fest: new Map([
        ['p0', ANNA],
        ['p1', ANNA],
      ]),
    });
    expect(dreimal.get('p2')).toBe(BEN);
    expect(
      vorschlagen(plaetze, {
        fest: new Map([
          ['p0', ANNA],
          ['p1', ANNA],
        ]),
      }).get('p2'),
    ).toBe(ANNA);
  });

  it('Lauf: vorhandene Entwürfe zählen nur über die Basis (sonst doppelt oder gegen „Personen“)', () => {
    const e: Eingeplant[] = [
      { personId: ANNA, tag: T[0], ort: `${T[0]}|6|1`, entwurf: true },
      { personId: ANNA, tag: T[1], ort: `${T[1]}|6|1`, entwurf: true },
    ];
    const p = platz('a', T[2], DREI);
    // Steht der Entwurf nicht in der Basis (alt, veraltet, abgesagt), zählt er nicht.
    expect(wer(bewerte(p, e, { folge: lage(2, []) }))).toContain('Anna');
    // Steht er in der Basis, zählt er – genau einmal.
    const basis = [einsatz(ANNA, T[0]), einsatz(ANNA, T[1])];
    expect(wer(bewerte(p, e, { folge: lage(2, basis) }))).not.toContain('Anna');
    // Ein Lauf-Eintrag ohne `entwurf` zählt dagegen sofort.
    const lauf: Eingeplant[] = [
      { personId: ANNA, tag: T[0] },
      { personId: ANNA, tag: T[1] },
    ];
    expect(wer(bewerte(p, lauf, { folge: lage(2, []) }))).not.toContain('Anna');
  });

  it('die strengere Regel gewinnt – in beide Richtungen, jede mit ihrem Grund', () => {
    const basis = [einsatz(ANNA, T[0]), einsatz(ANNA, T[1])];
    const p = platz('a', T[2], DREI);
    const ziel = (max: number | null): ZielLage => ({
      regel: { ...standardRegeln().ziel, an: true, max } as ZielRegel,
      basis,
      vollstaendig: () => true,
    });
    // Ziel strenger (höchstens 1 im Quartal, Anna hat 2): Ziel schließt aus – die Folge (max 5) nicht.
    const a = bewerte(p, [], { ziel: ziel(1), folge: lage(5, basis) });
    expect(a.find((b) => b.personId === ANNA)).toMatchObject({
      passt: false,
      laufGrund: 'ziel-erreicht',
    });
    // Folge strenger (max 2 in Folge): schließt aus, auch wenn das Ziel locker ist.
    const b = bewerte(p, [], { ziel: ziel(9), folge: lage(2, basis) });
    expect(b.find((x) => x.personId === ANNA)).toMatchObject({
      passt: false,
      laufGrund: 'zu-oft-in-folge',
    });
    // Beide locker: Anna passt (und ist wieder die Erste).
    const c = bewerte(p, [], { ziel: ziel(9), folge: lage(5, basis) });
    expect(c[0]).toMatchObject({ name: 'Anna', passt: true });
    // „Höchstens N× im Monat“ von ChurchTools bleibt neben der Folge bestehen.
    const monat = [
      roh(ANNA, 'Anna', {
        serviceGroupPreferences: { maxPerMonth: 1 },
        monthlyUtilization: { '2026-10': 1 },
      }),
      roh(BEN, 'Ben'),
    ];
    expect(
      bewerte(platz('m', T[3], monat), [{ personId: ANNA, tag: T[0] }], {
        folge: lage(9, []),
      }).find((x) => x.personId === ANNA),
    ).toMatchObject({ passt: false, laufGrund: 'hoechstens' });
  });

  it('Rand: reicht die Folge bis an den Rand des Bekannten, steht `plus` – die Wirkung bleibt (≥ max)', () => {
    const basis = [einsatz(ANNA, T[0]), einsatz(ANNA, T[1])];
    const r = bewerte(platz('a', T[2], DREI), [], {
      folge: lage(2, basis, { ende: false, tage: T.slice(0, 4) }),
    });
    expect(r.find((b) => b.personId === ANNA)).toMatchObject({
      passt: false,
      folge: { laenge: 3, plus: true },
    });
  });

  it('nicht vollständig bekannt: keine Wirkung (niemand ausgeschlossen), `laenge: null` für die Anzeige', () => {
    const basis = [einsatz(ANNA, T[0]), einsatz(ANNA, T[1]), einsatz(ANNA, T[3])];
    const p = platz('a', T[2], DREI);
    const r = bewerte(p, [], { folge: lage(2, basis, { vollstaendig: false }) });
    expect(r.find((b) => b.personId === ANNA)).toMatchObject({
      passt: true,
      laufGrund: null,
      folge: { max: 2, laenge: null },
    });
    expect(vorschlagen([p], { folge: lage(2, basis, { vollstaendig: false }) }).get('a')).toBe(
      ANNA,
    );
  });

  it('Regel aus (an: false): kein Ergebnisfeld, kein Ausschluss – wie ohne Option', () => {
    const basis = [einsatz(ANNA, T[0]), einsatz(ANNA, T[1])];
    const p = platz('a', T[2], DREI);
    const aus = bewerte(p, [], { folge: lage(1, basis, { an: false }) });
    expect(aus).toEqual(bewerte(p, []));
    expect(aus.every((b) => !('folge' in b))).toBe(true);
  });
});
