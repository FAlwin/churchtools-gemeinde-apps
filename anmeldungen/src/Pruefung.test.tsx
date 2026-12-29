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
  FRAGE_ANMELDEN: 3,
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
      ohneAnmelden: false,
    });
    const onAssistent = vi.fn();
    render(<Pruefung onAssistent={onAssistent} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Beheben …' }));
    expect(onAssistent).toHaveBeenCalledWith(ziel);
  });
});

describe('Abschnitt „Anmelden“', () => {
  const abschnitt = () =>
    screen.findByRole('region', { name: 'Wer darf sich mit eigenem Zugang anmelden?' });
  const mit = (ohneAnmelden: boolean) => {
    vi.mocked(ladePruefung).mockResolvedValue({
      befunde: [],
      ohneAuswahl: false,
      vorgabenOffen: false,
      neu: false,
      ohneAnmelden,
    });
    render(<Pruefung onAssistent={vi.fn()} />);
  };
  it('nicht installiert: sagt, was gebraucht wird – kein „fehlt“, kein „nichts gewählt“', async () => {
    mit(true);
    const text = (await abschnitt()).textContent;
    expect(text).toContain('braucht ihr die zweite Erweiterung „Anmelden“');
    expect(text).not.toMatch(/nichts gewählt|fehlt/);
  });
  it('installiert, niemand gewählt: „nichts gewählt“', async () => {
    mit(false);
    expect((await abschnitt()).textContent).toContain('nichts gewählt');
  });
});
