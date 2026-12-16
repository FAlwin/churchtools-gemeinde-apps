import { describe, expect, it } from 'vitest';
import { diensteAus } from '@shared/ct/dienste';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';
import { istGesperrt } from '@shared/dienstplan/sperren';
import { sperren as sperrenAus } from '@shared/dienstplan/sperren.testutil';
import { daten, entwurf } from './entwurfAnschluss.testutil';
import { gesperrtAm, sperrbarePlaetze, sperrLage, zauberZeilen } from './planEntwuerfe';

/** Z2: gesperrte Plätze – der Zauberstab lässt sie frei; dieselben Bedingungen für das Schloss (`sperrbarePlaetze`). */
const DIENSTE = diensteAus([
  { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7], sortKey: 1 },
  { id: 7, name: 'Licht', serviceGroupId: 3, groupIds: [8], sortKey: 2 },
]);
const termin = (id: number, startDate: string, extra = {}): RohTermin => ({
  id,
  name: 'Gottesdienst',
  startDate,
  endDate: startDate,
  eventServices: [
    { serviceId: 6, personId: 5, name: 'Anna Test', isAccepted: true, index: 1 },
    { serviceId: 6, personId: null, name: null, index: 2 },
    { serviceId: 6, personId: null, name: null, index: 3 },
    { serviceId: 7, personId: null, name: null, index: null },
  ],
  ...extra,
});
const PLAN = planAus(
  [
    termin(1, '2026-11-10T09:00:00Z'), // vergangen
    termin(2, '2026-11-22T09:00:00Z'),
    termin(3, '2026-11-29T09:00:00Z', { isCanceled: true }),
  ],
  {
    ichId: 1,
    dienste: DIENSTE,
    dienstgruppen: [{ id: 3, name: 'Technik', fuerAlle: false }],
    zeitzone: 'Europe/Berlin',
    planbar: () => true,
    ganzSichtbar: () => true,
  },
);
const G = PLAN.gruppen[0];
const HEUTE = '2026-11-16';
const ALLE = [0, 1, 2];
const sp = (...nr: [number, number, number][]) =>
  sperrenAus({
    termine: Object.fromEntries(
      [...new Set(nr.map((n) => n[0]))].map((e) => [
        String(e),
        [
          e === 1 ? '2026-11-10' : '2026-11-22',
          Object.fromEntries(
            [...new Set(nr.filter((n) => n[0] === e).map((n) => n[1]))].map((s) => [
              String(s),
              nr.filter((n) => n[0] === e && n[1] === s).map((n) => n[2]),
            ]),
          ),
        ],
      ]),
    ),
  });
const schluessel = (r: ReturnType<typeof zauberZeilen>) => r.zeilen.map((z) => z.schluessel);

describe('zauberZeilen mit gesperrten Plätzen', () => {
  it('ohne Sperren – und mit einem leeren Sperr-Dokument – genau wie heute; nichts gezählt', () => {
    const ohne = zauberZeilen(PLAN, daten(), HEUTE, ALLE, G);
    const leer = zauberZeilen(
      PLAN,
      daten([], {}, [], [[3, sperrenAus({ termine: {} })]]),
      HEUTE,
      ALLE,
      G,
    );
    expect(leer).toEqual(ohne);
    expect(ohne.gesperrt).toBe(0);
    expect(schluessel(ohne)).toEqual(['2|6|2', '2|6|3', '2|7|-']);
  });

  it('ein gesperrter freier Platz kommt nicht in die Zeilen, sondern wird gezählt', () => {
    const r = zauberZeilen(
      PLAN,
      daten([], {}, [], [[3, sp([2, 6, 2], [2, 7, 1])]]),
      HEUTE,
      ALLE,
      G,
    );
    expect(schluessel(r)).toEqual(['2|6|3']);
    expect(r.gesperrt).toBe(2);
    expect(r.mitEntwurf).toBe(0);
  });

  it('Sperre und Platz sind über `istGesperrt` verbunden: ein einziger Platz (index null) ist Platz 1', () => {
    const d = daten([], {}, [], [[3, sp([2, 7, 1])]]);
    const s = PLAN.spalten[1];
    const licht = G.zeilen.find((z) => z.dienst.id === 7)!;
    expect(gesperrtAm(d, s, licht, licht.zellen[1]![0])).toBe(true);
    expect(istGesperrt(sp([2, 7, 1]), { eventId: 2, serviceId: 7, index: null })).toBe(true);
  });

  it('ein Platz MIT Entwurf zählt nur als Entwurf, auch wenn er gesperrt ist', () => {
    const e = entwurf({ ort: { eventId: 2, serviceId: 6, index: 2 } });
    const r = zauberZeilen(PLAN, daten([e], {}, [], [[3, sp([2, 6, 2])]]), HEUTE, ALLE, G);
    expect(r.mitEntwurf).toBe(1);
    expect(r.gesperrt).toBe(0);
    expect(schluessel(r)).toEqual(['2|6|3', '2|7|-']);
  });

  it('besetzte Plätze zählen nirgends – auch wenn sie gesperrt sind', () => {
    const r = zauberZeilen(PLAN, daten([], {}, [], [[3, sp([2, 6, 1])]]), HEUTE, ALLE, G);
    expect(r.gesperrt).toBe(0);
    expect(schluessel(r)).toEqual(['2|6|2', '2|6|3', '2|7|-']);
  });

  it('Sperren an vergangenen oder abgesagten Terminen wirken nicht (der Zauberstab füllt dort ohnehin nicht)', () => {
    const r = zauberZeilen(
      PLAN,
      daten([], {}, [], [[3, sp([1, 6, 2], [3, 6, 2])]]),
      HEUTE,
      ALLE,
      G,
    );
    expect(r.gesperrt).toBe(0);
    expect(schluessel(r)).toEqual(['2|6|2', '2|6|3', '2|7|-']);
  });

  it('unklare Lage (unlesbare Sperren oder Schublade mit Ladefehler): keine Zeilen dieser Gruppe', () => {
    for (const d of [
      daten([], {}, [], [[3, 'unlesbar']]),
      daten([], { fehler: 'voruebergehend' }),
    ]) {
      const r = zauberZeilen(PLAN, d, HEUTE, ALLE, G);
      expect(r.zeilen).toEqual([]);
      expect(r.gesperrt).toBe(0);
    }
    expect(sperrLage(daten([], {}, [], [[3, 'unlesbar']]), 3)).toBe('unklar');
    expect(sperrLage(daten(), 3)).toBeNull();
  });

  it('nur ein Dienst: die Sperre eines anderen Dienstes zählt nicht', () => {
    const d = daten([], {}, [], [[3, sp([2, 6, 2])]]);
    expect(zauberZeilen(PLAN, d, HEUTE, ALLE, G, 7).gesperrt).toBe(0);
    expect(zauberZeilen(PLAN, d, HEUTE, ALLE, G, 6).gesperrt).toBe(1);
  });
});

describe('sperrbarePlaetze – was das Schloss betrifft', () => {
  const orte = (r: ReturnType<typeof sperrbarePlaetze>) =>
    r.map((x) => `${x.ort.eventId}|${x.ort.serviceId}|${x.ort.index ?? '-'}@${x.tag}`);

  it('bleibt = true: alle Plätze der Zellen, auch besetzte – nur an Terminen, die der Zauberstab ansieht', () => {
    const r = sperrbarePlaetze(PLAN, daten(), HEUTE, ALLE, G, true);
    expect(orte(r)).toEqual([
      '2|6|1@2026-11-22',
      '2|6|2@2026-11-22',
      '2|6|3@2026-11-22',
      '2|7|-@2026-11-22',
    ]);
  });

  it('bleibt = false: nur freie Plätze ohne Entwurf', () => {
    const e = entwurf({ ort: { eventId: 2, serviceId: 6, index: 3 } });
    const r = sperrbarePlaetze(PLAN, daten([e]), HEUTE, ALLE, G, false);
    expect(orte(r)).toEqual(['2|6|2@2026-11-22', '2|7|-@2026-11-22']);
  });

  it('dieselben Bedingungen wie der Zauberstab: ohne Recht an den Entwürfen nichts, unklar nichts, Dienst-Filter', () => {
    expect(sperrbarePlaetze(PLAN, daten([], { stand: 'nur-lesen' }), HEUTE, ALLE, G, true)).toEqual(
      [],
    );
    expect(
      sperrbarePlaetze(PLAN, daten([], {}, [], [[3, 'unlesbar']]), HEUTE, ALLE, G, true),
    ).toEqual([]);
    expect(sperrbarePlaetze(null, daten(), HEUTE, ALLE, G, true)).toEqual([]);
    expect(orte(sperrbarePlaetze(PLAN, daten(), HEUTE, ALLE, G, true, 7))).toEqual([
      '2|7|-@2026-11-22',
    ]);
    // Dieselbe Menge freier Plätze wie die Zeilen des Zauberstabs (ohne Sperren).
    const frei = zauberZeilen(PLAN, daten(), HEUTE, ALLE, G).zeilen.map((z) => z.schluessel);
    const sperrbar = sperrbarePlaetze(PLAN, daten(), HEUTE, ALLE, G, false).map(
      (x) => `${x.ort.eventId}|${x.ort.serviceId}|${x.ort.index ?? '-'}`,
    );
    expect(sperrbar).toEqual(frei);
  });
});
