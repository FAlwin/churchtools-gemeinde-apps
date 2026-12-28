// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ALLES_SICHTBAR } from '@shared/organigramm/sichtbarkeit';
import { EinstellungenFenster } from './EinstellungenFenster';
import { speichereSichtbarkeit } from './sichtbarkeitSpeicher';
import type { Start } from './start';

vi.mock('./sichtbarkeitSpeicher', () => ({ speichereSichtbarkeit: vi.fn() }));
afterEach(cleanup);

it('nach der Einrichtung neu gelesen (ER-5b): Gespeichert wird mit der Version, aus der die Haken stammen – sonst überschriebe „alles sichtbar“ still, was andere ausgeblendet haben', async () => {
  const jetzt = {
    version: 7,
    zeit: '2026-12-28T10:00:00Z',
    von: { personId: 2, name: 'Bea' },
    inhalt: { typen: [9], gruppen: [], personen: 'zahl' as const },
  };
  vi.mocked(speichereSichtbarkeit).mockResolvedValue({ ok: false, grund: 'konflikt', jetzt });
  const start = {
    ichId: 1,
    vorname: 'Alex',
    gruppen: [],
    baum: [],
    typNamen: new Map(),
  } as unknown as Start;
  const fenster = (stand: typeof jetzt | null) => (
    <EinstellungenFenster start={start} stand={stand} onStand={() => {}} onSchliessen={() => {}} />
  );
  const { rerender } = render(fenster(null));
  // Das Leserecht ist jetzt da: Die Seite reicht den Stand nach, während das Fenster offen ist.
  rerender(fenster(jetzt));
  fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(() =>
    expect(speichereSichtbarkeit).toHaveBeenCalledWith(
      { ...ALLES_SICHTBAR },
      { personId: 1, name: 'Alex' },
      null,
    ),
  );
  expect(await screen.findByText(/Bea hat das inzwischen geändert/)).toBeTruthy();
});
