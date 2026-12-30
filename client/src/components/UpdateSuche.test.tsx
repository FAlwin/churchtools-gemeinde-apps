// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const pruefeJetzt = vi.fn();
let update = { available: false, latest: null as string | null, url: null };
vi.mock('../hooks/useSwUpdate', () => ({ useSwUpdate: () => ({ pruefeJetzt }) }));
vi.mock('../hooks/useUpdateCheck', () => ({ useUpdateCheck: () => update }));

const { UpdateSuche } = await import('./UpdateSuche');

beforeEach(() => {
  pruefeJetzt.mockReset();
  update = { available: false, latest: null, url: null };
});

async function suche(ergebnis: string): Promise<string> {
  pruefeJetzt.mockResolvedValueOnce(ergebnis);
  render(<UpdateSuche />);
  fireEvent.click(screen.getByRole('button', { name: /Nach Updates suchen/ }));
  await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
  return screen.getByRole('status').textContent ?? '';
}

describe('„Nach Updates suchen“', () => {
  it('zeigt die neue Version', async () => {
    expect(await suche('neu')).toContain('Neue Version gefunden');
  });

  it('ohne neue Version: „neueste Version“', async () => {
    expect(await suche('aktuell')).toBe('Du hast die neueste Version.');
  });

  it('nach einem Fehler NIE „neueste Version“', async () => {
    const text = await suche('fehler');
    expect(text).toContain('nicht prüfbar');
    expect(text).not.toContain('neueste');
  });

  it('noch beim Laden: das steht da, nicht „neueste Version“', async () => {
    expect(await suche('laedt')).toContain('wird noch geladen');
  });

  it('erschienen, aber auf dem Server noch nicht eingespielt: das steht da', async () => {
    update = { available: true, latest: '9.9.9', url: null };
    expect(await suche('aktuell')).toContain('Version 9.9.9 ist erschienen');
  });
});
