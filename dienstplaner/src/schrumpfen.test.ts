import { describe, expect, it } from 'vitest';
import { KLEIN_NUR_MIT_REST, SCHRUMPF_AB, schrumpfLage } from './schrumpfen';

const AUS = { schmal: false, klein: false };
const viel = KLEIN_NUR_MIT_REST;

describe('schrumpfLage – wann „Personen“ am Handy schrumpft', () => {
  it('waagerecht gewischt → schmal; erst ganz links wieder breit', () => {
    expect(schrumpfLage(AUS, { links: SCHRUMPF_AB, oben: 0, scrollbarHoch: viel }).schmal).toBe(
      false,
    );
    const an = schrumpfLage(AUS, { links: SCHRUMPF_AB + 1, oben: 0, scrollbarHoch: viel });
    expect(an.schmal).toBe(true);
    expect(schrumpfLage(an, { links: 1, oben: 0, scrollbarHoch: viel }).schmal).toBe(true);
    expect(schrumpfLage(an, { links: 0, oben: 0, scrollbarHoch: viel }).schmal).toBe(false);
  });

  it('nach unten gescrollt → klein; erst ganz oben wieder groß', () => {
    const an = schrumpfLage(AUS, { links: 0, oben: SCHRUMPF_AB + 1, scrollbarHoch: viel });
    expect(an.klein).toBe(true);
    expect(schrumpfLage(an, { links: 0, oben: 1, scrollbarHoch: 0 }).klein).toBe(true);
    expect(schrumpfLage(an, { links: 0, oben: 0, scrollbarHoch: viel }).klein).toBe(false);
  });

  it('klein nur, wenn darunter genug zu scrollen ist – sonst flackerte der Kopf', () => {
    expect(
      schrumpfLage(AUS, { links: 0, oben: 100, scrollbarHoch: KLEIN_NUR_MIT_REST - 1 }).klein,
    ).toBe(false);
  });

  it('ohne Änderung kommt derselbe Wert zurück (kein neues Rendern beim Scrollen)', () => {
    expect(schrumpfLage(AUS, { links: 3, oben: 3, scrollbarHoch: viel })).toBe(AUS);
  });
});
