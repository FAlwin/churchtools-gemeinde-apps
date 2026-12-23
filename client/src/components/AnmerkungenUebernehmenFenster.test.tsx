// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { AnmerkungenUebernehmenFenster, type QuelleZeile } from './AnmerkungenUebernehmenFenster';

/**
 * „Anmerkungen übernehmen“ (Alwin, 21.12.2026). Festgehalten wird, was entschieden wurde: immer erst die Rückfrage,
 * die Wahl „Dazulegen | Ersetzen“ nur, wenn das Blatt schon Anmerkungen hat (vorausgewählt Dazulegen – nie still
 * überschreiben), die Warnung bei Seiten ohne Gegenstück, und „Übernehmen“ wartet, bis das Blatt steht.
 */
const VERSION: QuelleZeile = {
  id: 'v:original',
  titel: 'Original',
  unter: 'Akkorde & Text · 2 Seiten mit Anmerkungen',
  datei: false,
  zuordnung: [
    { von: 1, nach: 1 },
    { von: 2, nach: 2 },
  ],
  uebrig: [],
  zielBelegt: false,
};
const DATEI: QuelleZeile = {
  id: 'd:900',
  titel: 'Treu.pdf',
  unter: 'PDF · 3 Seiten mit Anmerkungen',
  datei: true,
  dateiArt: 'PDF',
  zuordnung: [
    { von: 1, nach: 1 },
    { von: 2, nach: 2 },
  ],
  uebrig: [3, 4],
  zielBelegt: true,
};

function zeige(over: Partial<Parameters<typeof AnmerkungenUebernehmenFenster>[0]> = {}) {
  const uebernehmen = vi.fn(() => Promise.resolve());
  const onClose = vi.fn();
  const zurueck = vi.fn();
  render(
    <AnmerkungenUebernehmenFenster
      zielName="Gottesdienst · Akkorde & Text"
      zielSeiten={2}
      quellen={[VERSION, DATEI]}
      bereit
      uebernehmen={uebernehmen}
      onClose={onClose}
      zurueck={zurueck}
      {...over}
    />,
  );
  return { uebernehmen, onClose, zurueck };
}

const knopf = (name: RegExp | string) => screen.getByRole('button', { name });

describe('AnmerkungenUebernehmenFenster', () => {
  it('listet Versionen und Dateien getrennt, Dateien „nur auf diesem Gerät“', () => {
    zeige();
    const versionen = screen.getByRole('region', { name: 'Versionen' });
    const dateien = screen.getByRole('region', { name: 'Dateien' });
    expect(within(versionen).getByText('Original')).toBeTruthy();
    expect(within(dateien).getByText('Treu.pdf')).toBeTruthy();
    expect(screen.getByText('Dateien · nur auf diesem Gerät')).toBeTruthy();
  });

  it('ohne Quellen ein Satz statt einer leeren Liste', () => {
    zeige({ quellen: [] });
    expect(screen.getByText(/Auf keiner anderen Version oder Datei/)).toBeTruthy();
  });

  it('ein Tipp kopiert noch nichts – erst die Rückfrage mit Seiten und Lasso-Hinweis', () => {
    const { uebernehmen } = zeige();
    fireEvent.click(knopf(/^Original/));
    expect(uebernehmen).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Seiten').textContent).toBe('Seite 1 → 1Seite 2 → 2');
    expect(screen.getByText(/mit dem Lasso/)).toBeTruthy();
  });

  it('leeres Blatt: keine Wahl, Übernehmen legt dazu', async () => {
    const { uebernehmen, onClose } = zeige();
    fireEvent.click(knopf(/^Original/));
    expect(screen.queryByRole('group', { name: 'Vorhandene Anmerkungen' })).toBeNull();
    await act(async () => fireEvent.click(knopf('Übernehmen')));
    expect(uebernehmen).toHaveBeenCalledWith('v:original', 'dazu');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('belegtes Blatt: Wahl mit Dazulegen vorausgewählt, Ersetzen nur auf Wunsch', async () => {
    const { uebernehmen } = zeige();
    fireEvent.click(knopf(/^Treu\.pdf/));
    const wahl = screen.getByRole('group', { name: 'Vorhandene Anmerkungen' });
    expect(
      within(wahl).getByRole('button', { name: 'Dazulegen' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(within(wahl).getByRole('button', { name: 'Ersetzen' }));
    expect(screen.getByText(/werden gelöscht/)).toBeTruthy();
    await act(async () => fireEvent.click(knopf('Übernehmen')));
    expect(uebernehmen).toHaveBeenCalledWith('d:900', 'ersetzen');
  });

  it('Seiten ohne Gegenstück werden genannt und bleiben in der Quelle', () => {
    zeige();
    fireEvent.click(knopf(/^Treu\.pdf/));
    expect(
      screen.getByText(/Das Blatt hat nur 2 Seiten\. Seite 3–4 werden nicht übernommen/),
    ).toBeTruthy();
    expect(screen.getByText(/Striche an anderen Stellen/)).toBeTruthy();
  });

  it('Abbrechen aus der Liste führt zur Liste zurück, nicht zu', () => {
    const { onClose } = zeige();
    fireEvent.click(knopf(/^Original/));
    fireEvent.click(knopf('Abbrechen'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: 'Versionen' })).toBeTruthy();
  });

  it('aus der Meldung: direkt die Rückfrage, Abbrechen schließt', () => {
    const { onClose } = zeige({ start: 'v:original', zurueck: undefined });
    expect(screen.getByLabelText('Seiten')).toBeTruthy();
    fireEvent.click(knopf('Abbrechen'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('aus der Meldung, das Blatt steht noch auf dem Original: warten statt Liste', () => {
    zeige({ start: 'v:original', quellen: [DATEI], bereit: false });
    expect(screen.getByText(/wird gerade aufgebaut/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Dateien' })).toBeNull();
  });

  it('solange das Blatt nicht bereit ist, kopiert Übernehmen nichts', () => {
    const { uebernehmen } = zeige({ bereit: false });
    fireEvent.click(knopf(/^Original/));
    const los = knopf('Blatt wird aufgebaut …') as HTMLButtonElement;
    expect(los.disabled).toBe(true);
    fireEvent.click(los);
    expect(uebernehmen).not.toHaveBeenCalled();
  });

  it('am Teil (OSN N7d): keine Seitenliste, „Übernehmen“ auch ohne Seitenpaar, Ersetzen gilt dem ganzen Blatt', async () => {
    const AM_TEIL: QuelleZeile = {
      ...VERSION,
      id: 'v:lyr',
      titel: 'Nur Text',
      zuordnung: [],
      uebrig: [3],
      zielBelegt: true,
      amTeil: true,
    };
    const { uebernehmen } = zeige({ quellen: [AM_TEIL] });
    fireEvent.click(knopf(/^Nur Text/));
    expect(screen.queryByLabelText('Seiten')).toBeNull();
    expect(screen.queryByText(/Das Blatt hat nur/)).toBeNull();
    expect(screen.getByText(/an Teil, Zeile und Wort/)).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Vorhandene Anmerkungen' })).getByRole('button', {
        name: 'Ersetzen',
      }),
    );
    expect(screen.getByText(/auf diesem Blatt werden gelöscht/)).toBeTruthy();
    expect((knopf('Übernehmen') as HTMLButtonElement).disabled).toBe(false);
    await act(async () => fireEvent.click(knopf('Übernehmen')));
    expect(uebernehmen).toHaveBeenCalledWith('v:lyr', 'ersetzen');
  });
});
