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
  enge: null,
  rueckmeldungen: null,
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

describe('Statistik – Enge Termine und Rückmeldungen (Z6-2c)', () => {
  const zeigen = (s: StatistikDaten) =>
    render(
      <Statistik
        s={s}
        kommende={4}
        alsTage={false}
        personenLaden={false}
        mitgliederVerborgen={false}
      />,
    );
  const MIT_PLAETZEN: StatistikDaten = {
    ...OHNE_PLAETZE,
    monate: [{ monat: '2026-12', besetzt: 3, frei: 3, entwuerfeBesetzt: 0, entwuerfeFrei: 0 }],
    plaetze: { besetzt: 3, frei: 3 },
  };

  it('Enge Termine: Tag, Dienste mit Zahl, „Zu wenig Leute“ und wie viele könnten', () => {
    zeigen({
      ...MIT_PLAETZEN,
      enge: {
        zusagen: true,
        weitere: 2,
        zeilen: [
          {
            spalte: 3,
            tag: '2027-01-03',
            frei: 3,
            dienste: [
              { name: 'Gesang', frei: 2 },
              { name: 'Gitarre', frei: 1 },
            ],
            koennten: 1,
            zuWenig: ['Gesang'],
          },
          {
            spalte: 1,
            tag: '2026-12-20',
            frei: 1,
            dienste: [{ name: 'Ton', frei: 1 }],
            koennten: 0,
            zuWenig: ['Ton'],
          },
        ],
      },
    });
    const k = screen.getByRole('region', { name: 'Enge Termine' });
    expect(within(k).getByText('So, 03.01.')).toBeTruthy();
    expect(within(k).getByText('2× Gesang, Gitarre')).toBeTruthy();
    expect(within(k).getByText('Zu wenig Leute: Gesang')).toBeTruthy();
    expect(within(k).getByText('1 könnte')).toBeTruthy();
    expect(within(k).getByText('niemand könnte')).toBeTruthy();
    expect(within(k).getByText('2 weitere Termine mit freien Plätzen')).toBeTruthy();
  });

  it('ohne verlässliche Antworten: kein „könnte“ und kein „Zu wenig Leute“ – nie eine falsche 0', () => {
    zeigen({
      ...MIT_PLAETZEN,
      enge: {
        zusagen: true,
        weitere: 0,
        zeilen: [
          {
            spalte: 1,
            tag: '2026-12-20',
            frei: 1,
            dienste: [{ name: 'Ton', frei: 1 }],
            koennten: null,
            zuWenig: [],
          },
        ],
      },
    });
    const k = screen.getByRole('region', { name: 'Enge Termine' });
    expect(within(k).getByText('1 frei')).toBeTruthy();
    expect(within(k).queryByText(/könnte/)).toBeNull();
    expect(within(k).queryByText(/Zu wenig/)).toBeNull();
  });

  it('keine engen Termine: „Alle kommenden Termine sind besetzt.“', () => {
    zeigen({ ...MIT_PLAETZEN, enge: { zusagen: true, weitere: 0, zeilen: [] } });
    expect(screen.getByText('Alle kommenden Termine sind besetzt.')).toBeTruthy();
  });

  it('Rückblick (enge und rueckmeldungen null): beide Karten fehlen', () => {
    zeigen(MIT_PLAETZEN);
    expect(screen.queryByRole('region', { name: 'Enge Termine' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Rückmeldungen' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Abwesenheiten' })).toBeNull();
  });

  it('Rückmeldungen: wer alles beantwortet hat, wer nichts und wer teilweise', () => {
    zeigen({
      ...MIT_PLAETZEN,
      rueckmeldungen: {
        art: 'zusagen',
        zahlen: { ja: 5, vielleicht: 1, nein: 2, offen: 12 },
        personen: 4,
        voll: 1,
        keine: ['Anna', 'Dana'],
        teilweise: [{ name: 'Ben', offen: 3 }],
      },
    });
    const k = screen.getByRole('region', { name: 'Rückmeldungen' });
    expect(within(k).getByText('1 von 4')).toBeTruthy();
    expect(within(k).getByText(/30 % Ja oder Vielleicht/)).toBeTruthy();
    expect(within(k).getByText('Noch nichts:').parentElement?.textContent).toContain('Anna, Dana');
    expect(within(k).getByText('Teilweise:').parentElement?.textContent).toContain('Ben (3 offen)');
  });

  it('eine Gruppe ohne Zusagen: „Abwesenheiten“ statt „Rückmeldungen“, ohne Ja und Vielleicht', () => {
    zeigen({
      ...MIT_PLAETZEN,
      rueckmeldungen: {
        art: 'abwesend',
        zahlen: { ja: 0, vielleicht: 0, nein: 3, offen: 17 },
        personen: 5,
        voll: 0,
        keine: [],
        teilweise: [],
      },
    });
    const k = screen.getByRole('region', { name: 'Abwesenheiten' });
    expect(within(k).getByText('15 %')).toBeTruthy();
    expect(within(k).queryByText(/Ja \(/)).toBeNull();
    expect(within(k).getByText('Nicht abwesend (17)')).toBeTruthy();
  });
});
