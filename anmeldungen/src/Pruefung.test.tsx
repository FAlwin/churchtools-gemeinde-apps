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
      anmeldenNiemand: false,
      ablagen: [],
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
  /** Mit installierter Erweiterung steht die Altersgruppe immer im Abschnitt – sie allein sähe nach „alles fertig“ aus. */
  const inOrdnung = (id: string): Befund => ({
    punkt: { ...offen.punkt, id, titel: id },
    stand: { art: 'ok' },
  });
  const mit = (a: { ohneAnmelden?: boolean; anmeldenNiemand?: boolean; befunde?: Befund[] }) => {
    vi.mocked(ladePruefung).mockResolvedValue({
      befunde: [],
      ohneAuswahl: false,
      vorgabenOffen: false,
      neu: false,
      ohneAnmelden: false,
      anmeldenNiemand: false,
      ablagen: [],
      ...a,
    });
    render(<Pruefung onAssistent={vi.fn()} />);
  };
  it.each([
    ['ohne Einladung', []],
    ['mit eingerichteter Einladung', [inOrdnung('anmelden:einladung')]],
  ])('nicht installiert, %s: sagt, was gebraucht wird – kein „fehlt“', async (_, befunde) => {
    mit({ ohneAnmelden: true, befunde });
    const text = (await abschnitt()).textContent;
    expect(text).toContain('braucht ihr die zweite Erweiterung „Anmelden“');
    expect(text).not.toMatch(/nichts gewählt|fehlt/);
  });
  it('installiert, für niemanden ausgewählt: Das steht da, auch wenn sonst alles in Ordnung ist', async () => {
    const befunde = [inOrdnung('anmelden:altersgruppe')];
    mit({ anmeldenNiemand: true, befunde });
    expect((await abschnitt()).textContent).toContain('Bisher ist kein Status ausgewählt');
    // Ein Hinweis, kein Mangel.
    expect(screen.queryByText(/offen/)).toBeNull();
  });
  it('sonst steht dieser Satz nicht da', async () => {
    mit({ befunde: [inOrdnung('anmelden:status:3')] });
    expect((await abschnitt()).textContent).not.toContain('kein Status');
  });
});

describe('Abschnitt „Nachweise“ (ER-6d)', () => {
  const zeigen = (befunde: Befund[]) => {
    vi.mocked(ladePruefung).mockResolvedValue({
      befunde,
      ohneAuswahl: false,
      vorgabenOffen: false,
      neu: false,
      ohneAnmelden: false,
      anmeldenNiemand: false,
      ablagen: [],
    });
    render(<Pruefung onAssistent={vi.fn()} />);
  };
  it('steht nur da, wenn die Gemeinde Nachweise nutzt', async () => {
    zeigen([offen]);
    await screen.findByRole('region', { name: 'Gruppentyp' });
    expect(screen.queryByRole('region', { name: 'Nachweise' })).toBeNull();
  });
  it('mit einem Punkt: der Abschnitt mit dem Hinweis, was geprüft wird', async () => {
    zeigen([{ ...offen, punkt: { ...offen.punkt, id: 'nachweise:vertrauen', titel: 'X' } }]);
    const a = await screen.findByRole('region', { name: 'Nachweise' });
    expect(a.textContent).toContain('die du sehen darfst');
  });
});
