import { describe, expect, it } from 'vitest';
import { fensterAnsicht } from './useChartOverlay';

/** Was aus dem EINEN Fenster-Feld folgt (#283, herausgelöst in #465) – vorher inline im JSX. */
describe('fensterAnsicht', () => {
  it('ChartOverlays sieht nur seine eigenen Namen', () => {
    for (const eigen of ['key', 'capo', 'sec', 'appearance', 'menu'] as const)
      expect(fensterAnsicht(eigen).chartOverlay).toBe(eigen);
    for (const fremd of [
      'tempo',
      'anhoeren',
      'files',
      'stammdaten',
      'notenblatt',
      'ablauf',
      'anmerkungen',
    ] as const)
      expect(fensterAnsicht(fremd).chartOverlay).toBeNull();
  });

  it('Werkzeug-Fenster: Aussehen, Tempo (das Werkzeuge-Menü gibt es seit Scheibe B1 nicht mehr)', () => {
    expect(fensterAnsicht('appearance').offenesWerkzeug).toBe('aussehen');
    expect(fensterAnsicht('tempo').offenesWerkzeug).toBe('tempo');
    expect(fensterAnsicht('anhoeren').offenesWerkzeug).toBe('anhoeren');
    expect(fensterAnsicht('menu').offenesWerkzeug).toBeNull();
  });

  it('Lied-Fenster: Menü, Tonart, Kapo, Abschnitte, Dateien, Stammdaten', () => {
    for (const o of [
      'menu',
      'key',
      'capo',
      'sec',
      'files',
      'stammdaten',
      'notenblatt',
      'ablauf',
      'anmerkungen',
    ] as const)
      expect(fensterAnsicht(o).liedFensterOffen).toBe(true);
    for (const o of ['appearance', 'tempo', 'anhoeren', null] as const)
      expect(fensterAnsicht(o).liedFensterOffen).toBe(false);
  });
});
