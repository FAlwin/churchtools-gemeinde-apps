// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { type Lauf } from '@shared/ct/lauf';
import { ApiError } from '@ui/ct/fehler';
import * as E from './einrichten';
import * as P from './einrichtungPruefen';
import { Verwaltung } from './Verwaltung';

vi.mock('./einrichten', async (orig) => ({
  ...(await orig<typeof import('./einrichten')>()),
  ladeVerwaltung: vi.fn(),
  ladeGruppe: vi.fn(),
  gruppeEinrichten: vi.fn(),
}));
vi.mock('./einrichtungPruefen', () => ({ gruppenPruefen: vi.fn() }));
const m = vi.mocked(E);
const pruefen = vi.mocked(P.gruppenPruefen);

const GRUPPEN = [
  { id: 1, name: 'Chor', versteckt: false, eingerichtet: true },
  { id: 2, name: 'Jugend', versteckt: false, eingerichtet: true },
  { id: 3, name: 'Technik', versteckt: false, eingerichtet: true },
];
const g = (id: number, abweichungen: string[] = [], ungeprueft: string[] = []) => ({
  id,
  name: GRUPPEN[id - 1].name,
  abweichungen,
  ungeprueft,
});
const pruefung = (teil: Partial<P.Pruefung> = {}): P.Pruefung => ({
  befunde: [],
  gruppen: [g(1), g(2, ['Der Rolle fehlt etwas.']), g(3, [], ['Ließ sich nicht lesen.'])],
  alle: { abweichungen: [], ungeprueft: [] },
  unbekannt: [],
  hinweise: [],
  versteckte: false,
  ...teil,
});

beforeEach(() => {
  vi.clearAllMocks();
  m.ladeVerwaltung.mockResolvedValue({ darf: true, gruppen: GRUPPEN, kalender: [] });
  m.ladeGruppe.mockResolvedValue({
    rollen: [{ id: 9, name: 'Leiter', leitung: true }],
    einstellung: null,
  });
  m.gruppeEinrichten.mockResolvedValue({} as never);
  pruefen.mockResolvedValue(pruefung());
});

const oeffnen = async () => {
  render(<Verwaltung modul={24} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Alle prüfen' }));
};
const zeilen = () => screen.getAllByRole('button', { expanded: false }).map((b) => b.textContent);

describe('Alle prüfen (ER-7b)', () => {
  it('ohne Berechtigung gibt es den Knopf nicht und nichts wird geprüft', async () => {
    m.ladeVerwaltung.mockResolvedValue({ darf: false, gruppen: [], kalender: [] });
    render(<Verwaltung modul={24} />);
    await screen.findByText(/nur für Admins/);
    expect(screen.queryByRole('button', { name: 'Alle prüfen' })).toBeNull();
    expect(pruefen).not.toHaveBeenCalled();
  });

  it('Zusammenfassung, Abweichung zuerst, Stimmige zusammengeklappt, nie „Beheben“', async () => {
    await oeffnen();
    expect((await screen.findByRole('status')).textContent).toBe(
      '3 Gruppen geprüft · 1 mit Abweichung · 1 nicht prüfbar',
    );
    expect(zeilen().map((t) => t?.replace(/^\W+/, ''))).toEqual([
      'Jugend1 Abweichung',
      'Techniknicht prüfbar',
      '1 Gruppe stimmt',
    ]);
    expect(screen.queryByText('Chor')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Jugend/ }));
    expect(screen.getByText('Der Rolle fehlt etwas.')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/Beheben/i);
    expect(pruefen).toHaveBeenCalledTimes(1);
  });

  it('„Gruppe öffnen …“ nur bei Abweichung', async () => {
    await oeffnen();
    fireEvent.click(await screen.findByRole('button', { name: /Technik/ }));
    expect(screen.queryByRole('button', { name: 'Gruppe öffnen …' })).toBeNull();
  });

  it.each([
    ['alles geprüft', {}, 'alle stimmen'],
    [
      'ein Recht unbekannt',
      { unbekannt: ['Gruppentreffen pflegen'] },
      'keine Abweichung je Gruppe',
    ],
    ['versteckte Ablagen', { versteckte: true }, 'keine Abweichung je Gruppe'],
    [
      'Abweichung für alle',
      { alle: { abweichungen: ['Die Ablage fehlt.'], ungeprueft: [] } },
      'keine Abweichung je Gruppe',
    ],
    [
      'für alle nicht prüfbar',
      { alle: { abweichungen: [], ungeprueft: ['Unklar.'] } },
      'keine Abweichung je Gruppe',
    ],
  ])('„alle stimmen“ nur ohne Lücke: %s', async (_, teil, text) => {
    pruefen.mockResolvedValue(pruefung({ gruppen: [g(1), g(2)], ...teil }));
    await oeffnen();
    expect((await screen.findByRole('status')).textContent).toBe(`2 Gruppen geprüft · ${text}`);
  });

  it('Hinweise und unbekannte Rechte stehen da und ändern kein Urteil', async () => {
    pruefen.mockResolvedValue(
      pruefung({
        gruppen: [g(1)],
        unbekannt: ['Gruppentreffen pflegen'],
        hinweise: [{ gruppe: 1, gruppenName: 'Chor', rolle: 9, rollenName: 'Gast', rechte: 1 }],
        versteckte: true,
      }),
    );
    await oeffnen();
    expect((await screen.findByRole('status')).textContent).toBe('1 Gruppe geprüft · sie stimmt');
    expect(screen.getByText(/Rolle „Gast“ steht auf „Kein Zugriff“/)).toBeTruthy();
    expect(screen.getByText(/Ein Recht kann ChurchTools hier nicht nennen/).textContent).toContain(
      'Gruppentreffen pflegen.',
    );
    expect(screen.getByText(/können hier Gruppen fehlen/)).toBeTruthy();
  });

  it('nach dem Speichern wird nur diese Gruppe neu geprüft, der Rest bleibt', async () => {
    await oeffnen();
    fireEvent.click(await screen.findByRole('button', { name: /Jugend/ }));
    pruefen.mockResolvedValue(pruefung({ gruppen: [g(2)] }));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe öffnen …' }));
    fireEvent.click(await screen.findByRole('button', { name: /^(Speichern|Einrichten)$/ }));
    expect(await screen.findByRole('button', { name: /2 Gruppen stimmen/ })).toBeTruthy();
    expect(pruefen.mock.calls.map((c) => c[2])).toEqual([undefined, 2]);
    expect(screen.getByRole('button', { name: /Technik/ })).toBeTruthy();
    // Zurück: erst jetzt lädt die Liste neu.
    expect(m.ladeVerwaltung).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zu Gruppen' }));
    await screen.findByRole('button', { name: 'Alle prüfen' });
    expect(m.ladeVerwaltung).toHaveBeenCalledTimes(2);
  });

  it('Fenster ohne Speichern geschlossen: nichts wird neu geprüft', async () => {
    await oeffnen();
    fireEvent.click(await screen.findByRole('button', { name: /Jugend/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Gruppe öffnen …' }));
    const fenster = await screen.findByRole('dialog');
    fireEvent.click(within(fenster).getByRole('button', { name: /Abbrechen|Schließen/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(pruefen).toHaveBeenCalledTimes(1);
  });

  it('Anhalten; „Weiter prüfen“ fängt neu an', async () => {
    pruefen.mockImplementationOnce(
      (_modul, lauf?: Lauf) =>
        new Promise((_ok, nein) => {
          lauf!.fortschritt(0, 3);
          const uhr = setInterval(() => {
            try {
              lauf!.pruefeHalt();
            } catch (e) {
              clearInterval(uhr);
              nein(e instanceof Error ? e : new Error());
            }
          }, 5);
        }),
    );
    await oeffnen();
    expect(await screen.findByText(/0 von 3/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Anhalten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Weiter prüfen' }));
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(pruefen).toHaveBeenCalledTimes(2);
  });

  it('abgemeldet: die Anmelde-Meldung ohne „Erneut versuchen“', async () => {
    pruefen.mockRejectedValue(new ApiError(401, 'weg'));
    await oeffnen();
    expect((await screen.findByRole('alert')).textContent).toMatch(/nicht mehr angemeldet/);
    expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).toBeNull();
  });
});
