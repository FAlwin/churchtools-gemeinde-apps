// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { arbeitBeginnen, type EinteilungsStand } from '@shared/anmeldung/einteilung';
import * as A from './einteilungAnlegen';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { EinteilenFenster } from './EinteilenFenster';

vi.mock('./einteilungAnlegen', () => ({ einteilungNeu: vi.fn(), feldUebernehmen: vi.fn() }));
const m = vi.mocked(A);

const stand: EinteilungsStand = {
  gruppen: [],
  zu: { 1: '800', 2: '800' },
  leiter: [],
  zusammen: [],
  wuensche: {},
  regeln: { wer: 'tn', gross: 'stehen' },
  personen: { mitarbeiter: null, wunschFelder: [], angaben: [] },
};
const WO = { id: 165, e: neueEinstellungen('einfach'), schon: [] };
const KANDIDATEN = [
  { id: 7, name: 'Stamm', art: 'text' as const, gruppen: ['Rot', 'Blau'], personen: 12 },
  { id: 8, name: 'Zimmer', art: 'auswahl' as const, gruppen: ['A'], personen: 1 },
];

beforeEach(() => {
  m.einteilungNeu.mockReset();
  m.feldUebernehmen.mockReset();
});

function zeigen(kandidaten = KANDIDATEN) {
  const onFertig = vi.fn();
  render(
    <EinteilenFenster wo={WO} kandidaten={kandidaten} onClose={vi.fn()} onFertig={onFertig} />,
  );
  return { onFertig };
}
const knopf = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const tippe = (name: string) => fireEvent.click(knopf(name));

describe('Einteilen beginnen', () => {
  it('neu: erst mit Namen, dann anlegen', async () => {
    m.einteilungNeu.mockResolvedValue(55);
    const { onFertig } = zeigen([]);
    expect(screen.queryByRole('button', { name: 'Feld übernehmen' })).toBeNull();
    expect(knopf('Anlegen').disabled).toBe(true);
    fireEvent.change(screen.getByRole('textbox', { name: /Wie heißt die Einteilung/ }), {
      target: { value: 'Zimmer' },
    });
    tippe('Anlegen');
    await waitFor(() => expect(onFertig).toHaveBeenCalledWith(55));
    expect(m.einteilungNeu).toHaveBeenCalledWith(WO, 'Zimmer');
  });

  it('der Fehler steht im Fenster', async () => {
    m.einteilungNeu.mockRejectedValue(new ApiError(422, 'Ein Feld „Zimmer“ gibt es schon.'));
    zeigen([]);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Zimmer' } });
    tippe('Anlegen');
    expect((await screen.findByRole('alert')).textContent).toContain('gibt es schon');
    expect(knopf('Anlegen').disabled).toBe(false);
  });

  it('Feld übernehmen: Gruppen, Anzahl, Satz beim Textfeld', async () => {
    m.feldUebernehmen.mockResolvedValue({ feld: 8, ausgang: null });
    const { onFertig } = zeigen();
    tippe('Feld übernehmen');
    expect(screen.getByText('Rot, Blau · 12 Personen')).toBeTruthy();
    expect(screen.getByText('A · 1 Person')).toBeTruthy();
    expect(screen.getByText(/Das alte Feld bleibt, wie es ist/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /Zimmer/ }));
    expect(screen.queryByText(/Das alte Feld bleibt/)).toBeNull();
    tippe('Übernehmen');
    await waitFor(() => expect(onFertig).toHaveBeenCalledWith(8));
    expect(m.feldUebernehmen.mock.calls[0][1]).toBe(KANDIDATEN[1]);
  });

  it('nicht alles übernommen: sagt, wie viele zugeordnet sind, dann „Weiter“', async () => {
    m.feldUebernehmen.mockResolvedValue({
      feld: 60,
      ausgang: {
        arbeit: arbeitBeginnen(stand),
        gespeichert: 2,
        personenStoesse: [],
        blockStoesse: [],
        weg: [],
        nichtGeloescht: [],
        fehler: new Error('Nicht alles wurde gespeichert.'),
      },
    });
    const { onFertig } = zeigen();
    tippe('Feld übernehmen');
    tippe('Übernehmen');
    expect((await screen.findByRole('alert')).textContent).toContain('2 Personen sind zugeordnet');
    expect(onFertig).not.toHaveBeenCalled();
    tippe('Weiter');
    expect(onFertig).toHaveBeenCalledWith(60);
  });
});
