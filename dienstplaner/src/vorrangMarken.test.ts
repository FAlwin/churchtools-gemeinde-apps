import { describe, expect, it } from 'vitest';
import type { Plan } from '@shared/dienstplan/plan';
import type { VorrangRegel } from '@shared/dienstplan/zauberRegeln';
import { vorrangMarken } from './vorrangMarken';
import { planVon, termin } from './zielLage.testutil';

/** „zuerst“/„später“ im Terminkopf (Z1-3): welche Dienstgruppen zählen. Der Plan kommt aus `planAus`, Technik (Ton) und Musik (Gesang). */
const gesang = { serviceId: 9, personId: null, name: null, isAccepted: false, index: 1 };
const PLAN: Plan = planVon(
  [termin(1, '2026-10-04', [[null, null]]), termin(2, '2026-10-11', [[null, null]])].map((r) => ({
    ...r,
    eventServices: [...(r.eventServices ?? []), gesang],
  })),
);
const REGEL: VorrangRegel = { an: true, woerter: ['Gottesdienst'], termine: {} };
const marken = (plan: Plan, spalte: number, gruppen = plan.gruppen) =>
  vorrangMarken(plan, spalte, gruppen, '2026-10-01', () => REGEL).map((m) => m.text);

describe('vorrangMarken', () => {
  it('beide Dienstgruppen gezeigt: mit Namen', () => {
    expect(marken(PLAN, 0)).toEqual(['zuerst: Technik, Musik']);
  });

  it('der Filter zeigt nur eine: nur das Wort – die ausgeblendete zählt nicht', () => {
    expect(
      marken(
        PLAN,
        0,
        PLAN.gruppen.filter((g) => g.gruppe?.id === 3),
      ),
    ).toEqual(['zuerst']);
  });

  it('nur an Terminen, an denen man planen darf (Termin-Admin am zweiten Termin)', () => {
    const nurZweiter: Plan = {
      ...PLAN,
      spalten: PLAN.spalten.map((s, i) => ({ ...s, admin: i === 1 })),
      gruppen: PLAN.gruppen.map((g) => ({
        ...g,
        zeilen: g.zeilen.map((z) => ({ ...z, planbar: false })),
      })),
    };
    expect(marken(nurZweiter, 0)).toEqual([]);
    expect(marken(nurZweiter, 1)).toEqual(['zuerst: Technik, Musik']);
  });
});
