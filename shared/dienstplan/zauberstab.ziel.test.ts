import { describe, expect, it } from 'vitest';
import { antwortenFuerPlatz, type PersonenAntworten } from './personenAntworten';
import { antwortBereinigt } from './verfuegbarkeit';
import type { RohKandidat } from './werKann';
import { standardRegeln, type ZielEinsatz, type ZielRegel } from './zauberRegeln';
import { bewerte, vorschlagen, type ZauberPlatz, type ZielLage } from './zauberstab';

/**
 * **Ziel je Person (Z1-1):** Höchstwert schließt aus, Mindestwert rückt innerhalb der Antwort-Stufe vor, unvollständige
 * Zählung hat keine Wirkung. Kandidaten über die übliche Form von `candidates`.
 */
const roh = (id: number, vorname: string, o: Partial<RohKandidat> = {}): RohKandidat => ({
  person: { title: vorname, domainIdentifier: String(id) },
  score: 0,
  ...o,
});
const ANNA = 1;
const BEN = 2;
const CLARA = 3;
const MUSIK = 4;

const platz = (
  schluessel: string,
  tag: string,
  kandidaten: RohKandidat[],
  o: Partial<ZauberPlatz> = {},
): ZauberPlatz => ({
  schluessel,
  terminId: Number(tag.replaceAll('-', '')),
  serviceId: 6,
  tag,
  schonDa: [],
  roh: kandidaten,
  ...o,
});

const regel = (o: Partial<ZielRegel> = {}): ZielRegel => ({
  ...standardRegeln().ziel,
  an: true,
  ...o,
});
const lage = (
  r: ZielRegel,
  basis: ZielEinsatz[] = [],
  vollstaendig: ZielLage['vollstaendig'] = () => true,
): ZielLage => ({ regel: r, basis, vollstaendig });
const einsatz = (personId: number, tag: string, ort = `${tag}|6|-`): ZielEinsatz => ({
  personId,
  tag,
  ort,
});

const ANNA_BEN_CLARA = [
  roh(ANNA, 'Anna', { score: 0 }),
  roh(BEN, 'Ben', { score: -20 }),
  roh(CLARA, 'Clara', { score: -30 }),
];
const namen = (b: { name: string }[]) => b.map((x) => x.name);

describe('Zauberstab: Ziel je Person (Z1-1)', () => {
  describe('Höchstwert schließt aus', () => {
    it('wer den Höchstwert im Block erreicht hat, wird nicht vorgeschlagen – mit Grund, von Hand wählbar (Daten bleiben)', () => {
      const basis = [einsatz(ANNA, '2026-10-04'), einsatz(ANNA, '2026-11-01')];
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      const r = bewerte(p, [], { ziel: lage(regel({ max: 2 }), basis) });
      expect(r.find((b) => b.passt)?.name).toBe('Ben');
      const anna = r.find((b) => b.personId === ANNA);
      expect(anna).toMatchObject({
        passt: false,
        laufGrund: 'ziel-erreicht',
        ziel: { zahl: 2, min: 0, max: 2, block: 'Okt–Dez' },
      });
      expect(vorschlagen([p], { ziel: lage(regel({ max: 2 }), basis) }).get('a')).toBe(BEN);
      // Ohne Regel wäre es Anna.
      expect(vorschlagen([p]).get('a')).toBe(ANNA);
    });

    it('Lauf: die eigenen Vorschläge zählen über mehrere Termine bis zum Höchstwert', () => {
      const plaetze = ['2026-10-04', '2026-11-08', '2026-12-13'].map((t, i) =>
        platz(`p${i}`, t, ANNA_BEN_CLARA.slice(0, 2)),
      );
      const v = vorschlagen(plaetze, { ziel: lage(regel({ max: 2 })) });
      expect([...v.values()]).toEqual([ANNA, ANNA, BEN]);
      expect([...vorschlagen(plaetze).values()]).toEqual([ANNA, ANNA, ANNA]);
    });

    it('Termine in einem anderen Block zählen nicht', () => {
      const basis = [einsatz(ANNA, '2026-07-05'), einsatz(ANNA, '2026-08-02')];
      const p = platz('a', '2026-10-04', ANNA_BEN_CLARA);
      const anna = bewerte(p, [], { ziel: lage(regel({ max: 2 }), basis) }).find(
        (b) => b.personId === ANNA,
      );
      expect(anna).toMatchObject({ passt: true, ziel: { zahl: 0, block: 'Okt–Dez' } });
      // Grenze des Blocks: der 31.12. gehört noch zu Okt–Dez, der 01.01. nicht.
      const grenze = [einsatz(ANNA, '2026-12-31'), einsatz(ANNA, '2027-01-01')];
      const anna2 = bewerte(platz('a', '2026-10-04', ANNA_BEN_CLARA), [], {
        ziel: lage(regel({ max: 2 }), grenze),
      }).find((b) => b.personId === ANNA);
      expect(anna2?.ziel?.zahl).toBe(1);
    });

    it('Höchstwert 0 = nie; erreicht ohne einen einzigen Einsatz', () => {
      const r = regel({ personen: { [ANNA]: [null, 0] } });
      const p = platz('a', '2026-10-04', ANNA_BEN_CLARA);
      expect(vorschlagen([p], { ziel: lage(r) }).get('a')).toBe(BEN);
    });

    it('Genau der Höchstwert minus eins ist noch frei (zahl 1 bei max 2)', () => {
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      const v = vorschlagen([p], { ziel: lage(regel({ max: 2 }), [einsatz(ANNA, '2026-10-04')]) });
      expect(v.get('a')).toBe(ANNA);
    });
  });

  describe('Mindestwert rückt vor – nur innerhalb der Stufe', () => {
    it('wer unter dem Mindestwert liegt, geht vor besseren Punkten', () => {
      const basis = [einsatz(ANNA, '2026-10-04')];
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      // Anna hat ihr eines, Ben und Clara sind unter 1 – Ben (besser von den beiden) zuerst, dann Clara, dann Anna.
      const r = bewerte(p, [], { ziel: lage(regel({ min: 1 }), basis) });
      expect(namen(r)).toEqual(['Ben', 'Clara', 'Anna']);
    });

    it('nicht über eine Antwort-Stufe hinweg: Ja vor Vielleicht bleibt', () => {
      const daten: PersonenAntworten = {
        jePerson: new Map([
          [ANNA, { 20: antwortBereinigt({ a: 'ja', tag: '2026-12-13' }) }],
          [BEN, { 20: antwortBereinigt({ a: 'vielleicht', tag: '2026-12-13' }) }],
        ]),
        sichtbar: new Set([MUSIK]),
      };
      const antworten = antwortenFuerPlatz(daten, {
        gruppeId: MUSIK,
        terminId: 20,
        dienstId: 6,
        dienstName: () => undefined,
      });
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA, {
        terminId: 20,
        ...(antworten ? { antworten } : {}),
      });
      // Anna (Ja) hat ihr Mindestziel schon, Ben (Vielleicht) liegt darunter – Anna bleibt trotzdem vorn.
      const r = bewerte(p, [], { ziel: lage(regel({ min: 1 }), [einsatz(ANNA, '2026-10-04')]) });
      expect(namen(r)).toEqual(['Anna', 'Ben', 'Clara']);
      expect(r.map((b) => b.stufe)).toEqual(['ja', 'vielleicht', 'keine']);
    });

    it('Abweichung je Person: nur wer einen eigenen Mindestwert hat, rückt vor', () => {
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      const r = bewerte(p, [], { ziel: lage(regel({ personen: { [CLARA]: [1, null] } })) });
      expect(namen(r)).toEqual(['Clara', 'Anna', 'Ben']);
    });
  });

  describe('Zählung', () => {
    it('„je Tag“ zählt zwei Dienste am selben Tag einmal, „je Dienst“ zweimal', () => {
      const basis = [einsatz(ANNA, '2026-10-04', 'T1|6|-'), einsatz(ANNA, '2026-10-04', 'T1|9|-')];
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      const zahl = (zaehlen: 'tag' | 'dienst') =>
        bewerte(p, [], { ziel: lage(regel({ zaehlen }), basis) }).find((b) => b.personId === ANNA)
          ?.ziel?.zahl;
      expect(zahl('tag')).toBe(1);
      expect(zahl('dienst')).toBe(2);
    });

    it('ein Entwurf, der im Plan UND im Lauf steht (gleicher Platz), zählt einmal', () => {
      const ort = '77|6|-';
      const basis = [einsatz(ANNA, '2026-10-04', ort)];
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      const r = regel({ zaehlen: 'dienst', max: 2 });
      const anna = bewerte(p, [{ personId: ANNA, tag: '2026-10-04', ort }], {
        ziel: lage(r, basis),
      }).find((b) => b.personId === ANNA);
      expect(anna).toMatchObject({ passt: true, ziel: { zahl: 1 } });
      // Ein Lauf-Eintrag ohne Platz ist ein eigener Platz, kein Doppelgänger.
      const ohneOrt = bewerte(p, [{ personId: ANNA, tag: '2026-10-04' }], {
        ziel: lage(r, basis),
      }).find((b) => b.personId === ANNA);
      expect(ohneOrt).toMatchObject({ passt: false, ziel: { zahl: 2 } });
    });
  });

  describe('Unvollständige Zählung hat keine Wirkung', () => {
    it('niemand ausgeschlossen, niemand vorgerückt – die Zahl ist „unbekannt“', () => {
      const basis = [einsatz(ANNA, '2026-10-04'), einsatz(ANNA, '2026-11-01')];
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      const r = bewerte(p, [], { ziel: lage(regel({ min: 1, max: 2 }), basis, () => false) });
      expect(namen(r)).toEqual(['Anna', 'Ben', 'Clara']);
      expect(r.every((b) => b.passt && b.ziel?.zahl === null)).toBe(true);
    });

    it('gefragt wird mit dem Anfang des Blocks – ein anderer Block darf vollständig sein', () => {
      const gefragt: string[] = [];
      const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
      bewerte(p, [], {
        ziel: lage(regel(), [], (von) => {
          gefragt.push(von);
          return true;
        }),
      });
      expect(new Set(gefragt)).toEqual(new Set(['2026-10-01']));
    });
  });

  describe('Zusammenspiel mit „höchstens N× im Monat“', () => {
    const anna = (maxPerMonth: number) => [
      roh(ANNA, 'Anna', {
        serviceGroupPreferences: { maxPerMonth },
        monthlyUtilization: { '2026-11': 0 },
      }),
      roh(BEN, 'Ben', { score: -20 }),
    ];
    const eingeplant = [{ personId: ANNA, tag: '2026-11-01' }];

    it('der Monat ist strenger: ausgeschlossen mit dem Grund des Monats', () => {
      const p = platz('a', '2026-11-29', anna(1));
      const a = bewerte(p, eingeplant, { ziel: lage(regel({ max: 5 })) }).find(
        (b) => b.personId === ANNA,
      );
      expect(a).toMatchObject({ passt: false, laufGrund: 'hoechstens' });
    });

    it('das Ziel ist strenger: ausgeschlossen mit dem Grund des Ziels', () => {
      const p = platz('a', '2026-11-29', anna(5));
      const a = bewerte(p, eingeplant, { ziel: lage(regel({ max: 1 })) }).find(
        (b) => b.personId === ANNA,
      );
      expect(a).toMatchObject({ passt: false, laufGrund: 'ziel-erreicht' });
    });

    it('beide locker: Anna passt', () => {
      const p = platz('a', '2026-11-29', anna(5));
      const a = bewerte(p, eingeplant, { ziel: lage(regel({ max: 5 })) }).find(
        (b) => b.personId === ANNA,
      );
      expect(a?.passt).toBe(true);
    });
  });

  it('ein Entwurf aus der Schublade zählt fürs Ziel nur, wenn er in der Basis steht (gültig) – sonst nicht', () => {
    const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
    const alt = { personId: ANNA, tag: '2026-11-01', ort: '9|6|-', entwurf: true as const };
    const zahl = (basis: ZielEinsatz[]) =>
      bewerte(p, [alt], { ziel: lage(regel({ max: 3 }), basis) }).find((b) => b.personId === ANNA)
        ?.ziel?.zahl;
    expect(zahl([])).toBe(0);
    expect(zahl([einsatz(ANNA, '2026-11-01', '9|6|-')])).toBe(1);
  });

  it('ohne Regel (an: false) gibt es kein `ziel` am Ergebnis', () => {
    const p = platz('a', '2026-12-13', ANNA_BEN_CLARA);
    const r = bewerte(p, [], { ziel: lage(regel({ an: false, max: 0 })) });
    expect(r.some((b) => 'ziel' in b)).toBe(false);
    expect(r.every((b) => b.passt)).toBe(true);
  });
});
