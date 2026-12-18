import { describe, expect, it } from 'vitest';
import {
  CHART_SCHRITT_SPRUNGLEISTE,
  CHART_STEPS,
  chartSchritte,
  TEIL_FUER_TEIL_SCHRITTE,
} from './onboarding';

/** Die Einführung darf im Scroll-Modus (#551) nichts erklären, was dort nicht geht. */
describe('chartSchritte', () => {
  it('beim Blättern: unverändert', () => {
    expect(chartSchritte(false)).toBe(CHART_STEPS);
  });

  it('beim Scrollen: erst „Teil für Teil“, dann die Sprungleiste – kein Wischen zur Seite und kein Zoomen', () => {
    const schritte = chartSchritte(true);
    expect(schritte).toHaveLength(CHART_STEPS.length + 1);
    expect(schritte[0].title).toBe('Teil für Teil');
    expect(schritte[0].body).not.toMatch(/seitwärts|zoom/i);
    expect(schritte[0].selector).toBe(CHART_STEPS[0].selector);
    expect(schritte[1]).toBe(CHART_SCHRITT_SPRUNGLEISTE);
    expect(schritte.slice(2)).toEqual(CHART_STEPS.slice(1));
  });

  it('die kurze Einführung zu „Teil für Teil“ (OS2) sind genau die beiden neuen Schritte', () => {
    expect(TEIL_FUER_TEIL_SCHRITTE).toEqual(chartSchritte(true).slice(0, 2));
  });
});
