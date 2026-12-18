import { describe, expect, it } from 'vitest';
import type { Plan, PlanPlatz } from './plan';
import {
  diensttageAus,
  einsatzTageVon,
  folgeLaenge,
  folgeSicht,
  folgeUm,
  QUARTAL,
  quartalNach,
  type FolgeQuartal,
} from './folge';
import { zielBlock, zielEinsaetzeAus, type ZielEntwurf } from './zauberRegeln';

const platz = (o: Partial<PlanPlatz> = {}): PlanPlatz =>
  ({
    art: 'zugesagt',
    belegung: null,
    name: 'X',
    gast: false,
    verborgen: false,
    ich: false,
    personId: 1,
    index: null,
    ...o,
  }) as unknown as PlanPlatz;
const FREI = platz({ art: 'frei', personId: null, name: null, index: 1 });

/** Ein Plan aus Terminen `[id, tag, abgesagt]` und Diensten `[dienstId, dienstgruppeId, Plätze je Termin]` (`null` = nicht vorgesehen). */
function plan(
  termine: [number, string, boolean][],
  dienste: [number, number, (PlanPlatz[] | null)[]][],
): Plan {
  return {
    spalten: termine.map(([id, tag, abgesagt]) => ({ id, tag, abgesagt })),
    gruppen: [
      {
        gruppe: null,
        zeilen: dienste.map(([id, dienstgruppeId, zellen]) => ({
          dienst: { id, name: `D${id}`, dienstgruppeId },
          zellen,
        })),
      },
    ],
  } as unknown as Plan;
}

describe('diensttageAus', () => {
  it('abgesagte Termine, Dienste anderer Gruppen und „nicht vorgesehen“ zählen nicht; ein freier Platz schon', () => {
    const p = plan(
      [
        [1, '2026-10-04', false],
        [2, '2026-10-11', true], // abgesagt
        [3, '2026-10-18', false], // Dienst nicht vorgesehen
        [4, '2026-10-25', false], // nur ein leerer Dienst (0 Plätze)
        [5, '2026-11-01', false], // nur ein Dienst der anderen Gruppe
        [6, '2026-11-08', false], // nur ein freier Platz
      ],
      [
        [6, 4, [[platz()], [platz()], null, [], null, [FREI]]],
        [7, 5, [null, null, null, null, [platz()], null]],
      ],
    );
    expect(diensttageAus(p, 4)).toEqual(['2026-10-04', '2026-11-08']);
    expect(diensttageAus(p, 5)).toEqual(['2026-11-01']);
    expect(diensttageAus(p, 9)).toEqual([]);
  });

  it('zwei Termine am selben Tag sind ein Diensttag; aufsteigend, auch bei Diensten über mehrere Zeilen', () => {
    const p = plan(
      [
        [2, '2026-10-11', false],
        [1, '2026-10-04', false],
        [3, '2026-10-04', false], // zweiter Termin am selben Tag
      ],
      [
        [6, 4, [[platz()], null, [platz()]]],
        [8, 4, [null, [FREI], null]],
      ],
    );
    expect(diensttageAus(p, 4)).toEqual(['2026-10-04', '2026-10-11']);
  });
});

describe('quartalNach', () => {
  it.each([
    ['2026-10-01', 1, '2027-01-01'],
    ['2026-10-01', 2, '2027-04-01'],
    ['2026-10-01', -1, '2026-07-01'],
    ['2026-01-01', -1, '2025-10-01'],
    ['2026-01-01', -2, '2025-07-01'],
    ['2026-04-01', 0, '2026-04-01'],
  ])('%s %i Quartale → %s', (von, n, soll) => {
    expect(quartalNach(von, n).von).toBe(soll);
  });
});

describe('folgeUm', () => {
  const sicht = (diensttage: string[], davorEnde = true, danachEnde = true) => ({
    diensttage,
    davorEnde,
    danachEnde,
  });
  const TAGE = ['2026-10-04', '2026-10-11', '2026-10-18', '2026-10-25', '2026-11-01'];

  it('zählt die Diensttage davor und danach ohne Unterbrechung', () => {
    const dran = new Set(['2026-10-04', '2026-10-11', '2026-10-25', '2026-11-01']);
    // Um den 18.: davor zwei, danach zwei – der Tag selbst zählt nicht, aber in der Länge.
    const st = folgeUm(dran, sicht(TAGE), '2026-10-18');
    expect(st).toMatchObject({ davor: 2, danach: 2 });
    expect(folgeLaenge(st)).toBe(5);
  });

  it('ein Diensttag ohne die Person unterbricht – ein Tag ohne Termin der Gruppe nicht', () => {
    const dran = new Set(['2026-10-04', '2026-10-18']);
    // Der 11. ist ein Diensttag ohne sie: davor nur 0 vor dem 18.
    expect(folgeUm(dran, sicht(TAGE), '2026-10-18')).toMatchObject({ davor: 0, danach: 0 });
    // Ist der 11. gefüllt, schließt die Folge: zwischen 04. und 18. liegt kein weiterer Diensttag der Gruppe.
    expect(folgeUm(new Set([...dran, '2026-10-11']), sicht(TAGE), '2026-10-18').davor).toBe(2);
    // Wochen ohne Diensttag der Gruppe (nicht in der Liste) trennen nicht.
    expect(
      folgeUm(
        new Set(['2026-10-04', '2026-11-01']),
        sicht(['2026-10-04', '2026-11-01']),
        '2026-11-01',
      ).davor,
    ).toBe(1);
  });

  it('Rand: reicht die Folge bis an den Rand des Bekannten, ist sie womöglich länger – außer zwei Quartale weit geladen', () => {
    const dran = new Set(TAGE.slice(0, 3));
    const offen = folgeUm(dran, sicht(TAGE, false, false), '2026-10-18');
    expect(offen).toMatchObject({ davor: 2, davorPlus: true, danach: 0, danachPlus: false });
    // Nach vorn reicht die Folge bis zum Rand, aber dort ist zwei Quartale weit alles geladen.
    expect(folgeUm(dran, sicht(TAGE, true, false), '2026-10-18').davorPlus).toBe(false);
    // Unterbrochen vor dem Rand: genau, kein Plus.
    expect(
      folgeUm(new Set(['2026-10-11']), sicht(TAGE, false, false), '2026-10-18').davorPlus,
    ).toBe(false);
  });
});

describe('Quartale der Folge sind fest – der Zeitraum des Ziels verschiebt sie nicht (EO-2b)', () => {
  it('Kalenderquartal, auch wenn die Ziel-Regel im September beginnt', () => {
    const ziel = { monate: 4, start: 9 };
    // Das Ziel rechnet Sep–Dez; die Folge lädt weiter Okt–Dez.
    expect(zielBlock('2026-10-11', ziel).von).toBe('2026-09-01');
    expect(zielBlock('2026-10-11', QUARTAL)).toMatchObject({
      von: '2026-10-01',
      bis: '2026-12-31',
    });
    // Die Folge fragt für einen Tag genau das Kalenderquartal – unabhängig von jeder Ziel-Regel.
    const gefragt: string[] = [];
    folgeSicht('2026-10-11', 2, (b) => {
      gefragt.push(b.von);
      return { art: 'neu' };
    });
    expect(gefragt).toEqual(['2026-10-01']);
    expect(quartalNach('2026-10-01', 1).von).toBe('2027-01-01');
  });
});

describe('folgeSicht', () => {
  /** Ein Quartal-Lader aus einer Tabelle `von → Zustand`; nicht Genanntes ist `neu`. */
  const lader =
    (je: Record<string, FolgeQuartal>) =>
    (b: { von: string }): FolgeQuartal =>
      je[b.von] ?? { art: 'neu' };
  const da = (...tage: string[]): FolgeQuartal => ({ art: 'da', tage });
  const TAG = '2026-11-08'; // Quartal Okt–Dez 2026

  it('das Quartal des Tages fehlt: noch nichts bekannt, es wird verlangt', () => {
    const s = folgeSicht(TAG, 2, lader({}));
    expect(s).toMatchObject({ vollstaendig: false, lage: 'laedt', diensttage: [] });
    expect(s.laden.map((b) => b.von)).toEqual(['2026-10-01']);
    // Unterwegs heißt: der Aufrufer wartet mit (sonst fragte er die Nachbarquartale nie).
    const unterwegs = folgeSicht(TAG, 2, lader({ '2026-10-01': { art: 'laedt' } }));
    expect(unterwegs.laden.map((b) => b.von)).toEqual(['2026-10-01']);
    expect(folgeSicht(TAG, 2, lader({ '2026-10-01': { art: 'fehler' } }))).toMatchObject({
      lage: 'fehler',
      laden: [],
      vollstaendig: false,
    });
  });

  it('ein Nachbarquartal ist unterwegs: auch darauf wird gewartet (zwei Tage teilen sich den Nachbarn)', () => {
    const s = folgeSicht(
      TAG,
      2,
      lader({ '2026-10-01': da(TAG, '2026-11-15', '2026-11-22'), '2026-07-01': { art: 'laedt' } }),
    );
    expect(s.lage).toBe('laedt');
    expect(s.laden.map((b) => b.von)).toEqual(['2026-07-01']);
  });

  it('genug Diensttage im eigenen Quartal: vollständig, ohne Nachbarquartale', () => {
    const s = folgeSicht(
      TAG,
      2,
      lader({
        '2026-10-01': da('2026-10-04', '2026-10-11', '2026-11-08', '2026-11-15', '2026-11-22'),
      }),
    );
    expect(s).toMatchObject({
      vollstaendig: true,
      lage: 'da',
      laden: [],
      davorEnde: false,
      danachEnde: false,
    });
  });

  it('zu wenige davor oder danach: das Nachbarquartal wird verlangt, je Richtung eines', () => {
    const s = folgeSicht(TAG, 2, lader({ '2026-10-01': da('2026-11-08') }));
    expect(s.vollstaendig).toBe(false);
    expect(s.laden.map((b) => b.von).sort()).toEqual(['2026-07-01', '2027-01-01']);
  });

  it('zwei Quartale weit geladen: vollständig, dahinter gibt es nichts mehr (Ende)', () => {
    const s = folgeSicht(
      TAG,
      3,
      lader({
        '2026-10-01': da('2026-11-08'),
        '2026-07-01': da(),
        '2026-04-01': da(),
        '2027-01-01': da('2027-01-10'),
        '2027-04-01': da(),
      }),
    );
    expect(s).toMatchObject({ vollstaendig: true, laden: [], davorEnde: true, danachEnde: true });
    expect(s.diensttage).toEqual(['2026-11-08', '2027-01-10']);
  });

  it('das zweite Quartal wird erst verlangt, wenn das erste nicht reicht', () => {
    const s = folgeSicht(
      TAG,
      2,
      lader({
        '2026-10-01': da('2026-11-08', '2026-11-15', '2026-11-22'),
        '2026-07-01': da('2026-09-27'),
      }),
    );
    expect(s.laden.map((b) => b.von)).toEqual(['2026-04-01']);
    expect(s.vollstaendig).toBe(false);
  });

  it('ein gescheitertes Quartal hält die Richtung an – ein dahinter geladenes zählt nicht als Anschluss', () => {
    const s = folgeSicht(
      TAG,
      2,
      lader({
        '2026-10-01': da('2026-11-08', '2026-11-15'),
        '2026-07-01': { art: 'fehler' },
        '2026-04-01': da('2026-04-05', '2026-04-12'),
        '2027-01-01': da('2027-01-03', '2027-01-10'),
      }),
    );
    expect(s).toMatchObject({ vollstaendig: false, lage: 'fehler' });
    // Die Diensttage aus April stehen nicht in der Strecke (Juli fehlt dazwischen), die aus Januar schon.
    expect(s.diensttage).toEqual(['2026-11-08', '2026-11-15', '2027-01-03', '2027-01-10']);
    expect(s.laden).toEqual([]);
  });
});

describe('Einsätze kommen aus der Zählung des Ziels – alte Entwürfe zählen nicht', () => {
  const p = plan(
    [
      [1, '2026-10-04', false],
      [2, '2026-10-11', false],
    ],
    [[6, 4, [[platz({ personId: 1 })], [FREI]]]],
  );
  const entwurf = (): ZielEntwurf => ({
    entwurf: { ziel: { art: 'person', personId: 1, name: 'Anna' } },
    veraltet: false,
  });

  it('ein gültiger Entwurf an einem kommenden Termin zählt, ein alter (Termin vorbei) nicht', () => {
    const tage = (heute: string) =>
      einsatzTageVon(
        zielEinsaetzeAus(p, 4, (_s, _z, pl) => (pl.art === 'frei' ? entwurf() : null), heute),
        1,
      );
    // Was in ChurchTools steht (der 4.), zählt immer; der Entwurf am 11. nur, solange der Termin nicht vorbei ist.
    expect([...tage('2026-10-05')].sort()).toEqual(['2026-10-04', '2026-10-11']);
    expect([...tage('2026-10-12')]).toEqual(['2026-10-04']);
    expect(einsatzTageVon([], 1).size).toBe(0);
  });

  it('end-to-end: Diensttage und Einsätze aus demselben Plan ergeben die Folge', () => {
    const e = zielEinsaetzeAus(
      p,
      4,
      (_s, _z, pl) => (pl.art === 'frei' ? entwurf() : null),
      '2026-10-01',
    );
    const q: FolgeQuartal = { art: 'da', tage: diensttageAus(p, 4) };
    const s = folgeSicht('2026-10-11', 1, (b) =>
      b.von === zielBlock('2026-10-11', { monate: 3 }).von ? q : { art: 'da', tage: [] },
    );
    expect(s.vollstaendig).toBe(true);
    expect(folgeUm(einsatzTageVon(e, 1), s, '2026-10-11')).toMatchObject({ davor: 1, danach: 0 });
  });
});
