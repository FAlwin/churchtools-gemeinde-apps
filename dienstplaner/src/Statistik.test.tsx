// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { Statistik as StatistikDaten } from '@shared/dienstplan/statistik';
import { Statistik } from './Statistik';

/**
 * Die Karten der Statistik (Z6-2b). Gerechnet wird in `shared/dienstplan/statistik.ts` (dort geprüft); hier: was die Karte sagt,
 * wenn die Rechnung „keine Plätze“ liefert – nicht „0 %, 0 von 0“ über leeren Säulen.
 */
afterEach(cleanup);

const OHNE_PLAETZE: StatistikDaten = {
  rueckblick: false,
  gemischt: false,
  monate: [
    { monat: '2026-12', besetzt: 0, frei: 0, entwuerfeBesetzt: 0, entwuerfeFrei: 0, abTag: 17 },
    { monat: '2027-01', besetzt: 0, frei: 0, entwuerfeBesetzt: 0, entwuerfeFrei: 0 },
  ],
  plaetze: { besetzt: 0, frei: 0 },
  dienste: { je: 'dienst', zeilen: [], besetzt: 0, frei: 0, nurKommende: false },
  verteilung: null,
};

describe('Statistik – Zeitraum ohne einen Platz', () => {
  it('„Plätze je Monat“ sagt „keine Plätze“ – kein „0 %“, kein „0 von 0“, keine leeren Säulen', () => {
    render(
      <Statistik
        s={OHNE_PLAETZE}
        kommende={4}
        alsTage={false}
        personenLaden={false}
        mitgliederVerborgen={false}
      />,
    );
    const monat = screen.getByRole('region', { name: 'Plätze je Monat' });
    expect(within(monat).getByText('In diesem Zeitraum gibt es hier keine Plätze.')).toBeTruthy();
    expect(within(monat).queryByRole('group')).toBeNull();
    expect(within(monat).queryByText(/von 0/)).toBeNull();
    expect(within(monat).queryByText(/%/)).toBeNull();
  });

  it('mit Plätzen stehen die Säulen und der Satz', () => {
    const mit: StatistikDaten = {
      ...OHNE_PLAETZE,
      monate: [{ ...OHNE_PLAETZE.monate[0], besetzt: 2, frei: 1 }],
      plaetze: { besetzt: 2, frei: 1 },
    };
    render(
      <Statistik
        s={mit}
        kommende={4}
        alsTage={false}
        personenLaden={false}
        mitgliederVerborgen={false}
      />,
    );
    const monat = screen.getByRole('region', { name: 'Plätze je Monat' });
    expect(within(monat).getByRole('group', { name: 'Plätze je Monat' })).toBeTruthy();
    expect(within(monat).getByText(/67/)).toBeTruthy();
  });
});
