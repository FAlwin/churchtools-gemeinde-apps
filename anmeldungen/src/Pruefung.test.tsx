// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { VORGABEN_PUNKT } from '@shared/anmeldung/einrichtungSoll';
import type { Befund } from '@shared/ct/einrichtung';
import { ladePruefung } from './einrichtungDaten';
import { Pruefung } from './Pruefung';

vi.mock('./einrichtungDaten', () => ({ ladePruefung: vi.fn() }));
vi.mock('./Assistent', () => ({
  FRAGE_ZUGRIFF: 0,
  FRAGE_TEAMS: 1,
  FRAGE_NEUE_PERSONEN: 2,
}));

const offen: Befund = {
  punkt: {
    art: 'eigen',
    id: VORGABEN_PUNKT,
    titel: 'Angaben für neue Personen',
    zeilen: [],
    stimmt: () => Promise.resolve(false),
    tun: () => Promise.resolve(),
  },
  stand: { art: 'fehlt', rechte: [] },
};

describe('Prüfliste: wohin „Beheben …“ führt', () => {
  it.each([
    ['noch nie eingerichtet: erst fragen, wer Zugriff bekommt', true, false, 0],
    ['eine Angabe für neue Personen fehlt: diese Frage', false, true, 2],
    ['sonst gleich die Vorschau', false, false, null],
  ])('%s', async (_, neu, vorgabenOffen, ziel) => {
    vi.mocked(ladePruefung).mockResolvedValue({
      befunde: [offen],
      ohneAuswahl: true,
      vorgabenOffen,
      neu,
    });
    const onAssistent = vi.fn();
    render(<Pruefung onAssistent={onAssistent} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Beheben …' }));
    expect(onAssistent).toHaveBeenCalledWith(ziel);
  });
});
