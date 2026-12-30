// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { AnmeldungenReiter } from './AnmeldungenReiter';
import { STICHTAG, absage, dazu, e, mitglieder, stand } from '@shared/anmeldung/liste.testdaten';
import * as X from '@ui/teilen/excel';

vi.mock('./mitglieder', () => ({ gruppenfelderLaden: vi.fn() }));
// Das PDF wird nie fertig: Excel darf nicht darauf warten.
vi.mock('@ui/teilen/listenPdf', () => ({ listenPdf: vi.fn(() => new Promise(() => {})) }));
vi.mock('@ui/teilen/excel', () => ({ downloadExcel: vi.fn(), shareExcel: vi.fn() }));
const xm = vi.mocked(X);

/**
 * „Als Excel herunterladen“ und „Datei: Excel“ in der Druckliste (H2) – was in die Datei kommt, ist das, was gerade zu
 * sehen ist. Wie Werte zu Zahlen und Tagen werden, prüft `shared/anmeldung/excelListe.test.ts`.
 */
function zeigen() {
  const weg = mitglieder('CCCCCC', [true], 30)[0];
  render(
    <AnmeldungenReiter
      id={165}
      veranstaltung="Zeltlager"
      e={e()}
      maxPlaetze={20}
      warteliste
      anmeldeschluss={null}
      entwurf={false}
      zustand={{
        art: 'fertig',
        stand: {
          ...stand(
            [
              ...mitglieder('AAAAAA', [true, true], 10, { bezahlt: true }),
              ...mitglieder('BBBBBB', [false, false], 20),
            ],
            [dazu(10, '2026-10-17'), absage(weg, '2026-10-18', 1)],
          ),
          verlaufGekuerzt: false,
        },
      }}
      stichtag={STICHTAG}
      heute="2026-10-19"
      darf
      zahlarten={['Bar']}
      onNeuLaden={vi.fn()}
      onGespeichert={vi.fn()}
    />,
  );
}
const klick = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const menuPunkt = (name: string) => {
  klick('Mehr zur Liste');
  fireEvent.click(screen.getByRole('menuitem', { name }));
};
const alsExcel = () => {
  menuPunkt('Als Excel herunterladen');
  return xm.downloadExcel.mock.calls.at(-1)!;
};
const kopf = () =>
  screen
    .getAllByRole('columnheader')
    .map((x) => x.getAttribute('title'))
    .slice(1);
const fenster = () => within(screen.getByRole('dialog'));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Tabelle als Excel', () => {
  it('Spalten, Zeilen und Sortierung wie gerade zu sehen – mit Suche und Reiter', () => {
    zeigen();
    klick('Je Person');
    klick('Vorname');
    klick(/^Vorname/);
    const [blatt, datei] = alsExcel();
    expect(datei).toBe('Zeltlager – Personen');
    expect(blatt.kopf).toEqual(kopf());
    expect(blatt.zeilen.map((z) => z[0])).toEqual(['Lena', 'Lena', 'Jonas', 'Jonas']);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'AAAAAA' } });
    const [gesucht] = alsExcel();
    expect(gesucht.zeilen).toHaveLength(2);
    expect(gesucht.notizen).toContain('Gesucht: „AAAAAA“');
  });

  it('der Reiter Warteliste mit seiner Spalte „Warteplatz“', () => {
    zeigen();
    klick(/^Warteliste \d/);
    const [blatt, datei] = alsExcel();
    expect(datei).toBe('Zeltlager – Warteliste');
    expect(blatt.kopf).toEqual(kopf());
    expect(blatt.kopf).toContain('Warteplatz');
    expect(blatt.zeilen).toHaveLength(1);
  });

  it('Absagen ohne die Spalte „Zurückholen“', () => {
    zeigen();
    klick(/^Abgesagt/);
    const [blatt] = alsExcel();
    expect(blatt.kopf).toEqual(['Name', 'Nr.', 'Abgesagt', 'Gehörte zu']);
    expect(blatt.zeilen).toEqual([['Person 30', 'CCCCCC', 'am 18.10. vom Team entfernt', '']]);
  });

  it('ohne Zeilen gibt es nichts herunterzuladen', () => {
    zeigen();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'gibt es nicht' } });
    klick('Mehr zur Liste');
    expect(screen.queryByRole('menuitem', { name: 'Als Excel herunterladen' })).toBeNull();
  });
});

describe('Druckliste als Excel', () => {
  it('„Datei: Excel“ – Herunterladen und Teilen geben die Tabelle der Vorschau, ohne auf das PDF zu warten', () => {
    zeigen();
    menuPunkt('Druckliste');
    const knopf = () => fenster().getByRole<HTMLButtonElement>('button', { name: 'Herunterladen' });
    expect(knopf().disabled).toBe(true);
    fireEvent.click(fenster().getByRole('button', { name: 'Excel' }));
    fireEvent.click(knopf());
    fireEvent.click(fenster().getByRole('button', { name: 'Teilen …' }));
    const vorschau = within(fenster().getByLabelText('Vorschau'));
    for (const [blatt, datei] of [xm.downloadExcel.mock.calls[0], xm.shareExcel.mock.calls[0]]) {
      expect(datei).toBe('Zeltlager – Teilnehmer');
      expect(blatt.kopf).toEqual(vorschau.getAllByRole('columnheader').map((x) => x.textContent));
      expect(blatt.zeilen[0][0]).toBe('Beispiel, Jonas');
    }
    expect(fenster().getByRole('status').textContent).toBe('Heruntergeladen');
  });
});
