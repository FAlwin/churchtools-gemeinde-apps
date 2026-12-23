// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { diensteAus } from '@shared/ct/dienste';
import type { GruppenStand } from '@shared/dienstplan/personenDaten';
import { planAus } from '@shared/dienstplan/plan';
import type { PlanBlatt } from '@shared/dienstplan/planBlatt';
import type { PersonenLader } from './ladePersonen';

/**
 * **„Plan teilen“ → „Personen“** (E8-5): Das Fenster lädt Mitglieder und Abwesenheiten selbst. Bis alles da ist, gibt es
 * kein PDF – sondern „wird geladen“ bzw. den Fehler mit „Erneut versuchen“. Alle Namen erfunden.
 */
const blaetter = vi.hoisted(() => [] as unknown[]);
vi.mock('@ui/teilen/planBlattPdf', () => ({
  planBlattPdf: vi.fn(async (b: unknown) => {
    blaetter.push(b);
    const { jsPDF } = await import('jspdf');
    return new jsPDF();
  }),
}));
vi.mock('@ui/teilen/pdfSeiten', () => ({
  renderPdfToCanvases: vi.fn(() => Promise.resolve([])),
  renderPdfSeite: vi.fn(() => Promise.reject(new Error('jsdom'))),
}));
const { PlanTeilenFenster } = await import('./PlanTeilenFenster');

const PLAN = planAus(
  [
    {
      id: 10,
      name: 'Gottesdienst',
      startDate: '2027-01-03T09:00:00Z',
      endDate: '2027-01-03T10:30:00Z',
      eventServices: [{ serviceId: 6, personId: 11, name: 'Berta Beispiel', isAccepted: true }],
    },
  ],
  {
    ichId: 1,
    dienste: diensteAus([{ id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7] }]),
    dienstgruppen: [{ id: 3, name: 'Technik', fuerAlle: false }],
    zeitzone: 'Europe/Berlin',
    planbar: () => true,
    ganzSichtbar: () => true,
  },
);
const QUELLE = {
  plan: PLAN,
  spalten: [0],
  gruppen: PLAN.gruppen,
  gemeinde: null,
  app: 'Dienstplaner',
};
const DA: GruppenStand = {
  art: 'da',
  mitglieder: [{ id: 12, name: 'Carl Muster', initialen: 'CM', bild: null }],
  abwesenheiten: [],
};
const FEHLER: GruppenStand = { art: 'fehler', text: 'ChurchTools bremst gerade.', nochmal: true };

const dialog = () => within(screen.getByRole('dialog', { name: 'Plan teilen' }));
const gesperrt = () =>
  dialog()
    .getByRole('button', { name: /Herunterladen/ })
    .hasAttribute('disabled');
const letztes = () => blaetter.at(-1) as PlanBlatt;
const zeilen = () => letztes().personen![0].bloecke[0].zeilen.map((z) => z.name);
const zeige = (lader: PersonenLader, x: Partial<Parameters<typeof PlanTeilenFenster>[0]> = {}) =>
  render(<PlanTeilenFenster quelle={QUELLE} lader={lader} onClose={vi.fn()} {...x} />);

beforeEach(() => {
  blaetter.length = 0;
  localStorage.clear();
  localStorage.setItem(
    'teilen.planBlatt',
    JSON.stringify({ was: 'plan', ansicht: 'personen', seiten: 'seite' }),
  );
});
afterEach(cleanup);

describe('„Plan teilen“ → „Personen“', () => {
  it('während des Ladens steht es da, ohne PDF; danach das Blatt mit den Mitgliedern', async () => {
    let fertig!: (d: Map<number, GruppenStand>) => void;
    const lader = vi.fn<PersonenLader>(() => new Promise((r) => (fertig = r)));
    zeige(lader);
    expect(dialog().getByText('Mitglieder und Abwesenheiten werden geladen …')).toBeTruthy();
    expect(gesperrt()).toBe(true);
    expect(blaetter).toHaveLength(0);
    expect(lader).toHaveBeenCalledWith([7], '2027-01-03', '2027-01-03');
    fertig(new Map([[7, DA]]));
    await waitFor(() => expect(zeilen()).toEqual(['Berta Beispiel', 'Carl Muster']));
    await waitFor(() => expect(gesperrt()).toBe(false));
  });

  it('scheitert eine Gruppe: Meldung mit „Erneut versuchen“, kein PDF; der zweite Versuch gelingt', async () => {
    const lader = vi
      .fn<PersonenLader>()
      .mockResolvedValueOnce(new Map([[7, FEHLER]]))
      .mockResolvedValue(new Map([[7, DA]]));
    zeige(lader);
    expect((await dialog().findByRole('alert')).textContent).toContain('ChurchTools bremst');
    expect(gesperrt()).toBe(true);
    expect(blaetter).toHaveLength(0);
    fireEvent.click(dialog().getByRole('button', { name: 'Erneut versuchen' }));
    await waitFor(() => expect(zeilen()).toContain('Carl Muster'));
    expect(dialog().queryByRole('alert')).toBeNull();
  });

  it('scheitert alles: ebenfalls Meldung und neuer Versuch', async () => {
    const lader = vi
      .fn<PersonenLader>()
      .mockRejectedValueOnce(new ApiError(502, 'Netz weg'))
      .mockResolvedValue(new Map([[7, DA]]));
    zeige(lader);
    fireEvent.click(await dialog().findByRole('button', { name: 'Erneut versuchen' }));
    await waitFor(() => expect(zeilen()).toContain('Carl Muster'));
  });

  it('ohne die Personenlisten (Pause) kein PDF: lädt bzw. Fehler mit neuem Versuch', async () => {
    const lader = vi.fn<PersonenLader>(() => Promise.resolve(new Map([[7, DA]])));
    zeige(lader, { listen: { art: 'laedt' } });
    await waitFor(() => expect(lader).toHaveBeenCalled());
    expect(gesperrt()).toBe(true);
    expect(blaetter).toHaveLength(0);
    cleanup();
    const nochmal = vi.fn();
    zeige(lader, {
      listen: { art: 'fehler', fehler: { text: 'Listen fehlen.', nochmal: true }, nochmal },
    });
    expect((await dialog().findByRole('alert')).textContent).toContain('Listen fehlen.');
    fireEvent.click(dialog().getByRole('button', { name: 'Erneut versuchen' }));
    expect(nochmal).toHaveBeenCalled();
    expect(blaetter).toHaveLength(0);
  });

  it('was man nicht sehen darf, hält nicht auf, steht aber da', async () => {
    zeige(() =>
      Promise.resolve(
        new Map<number, GruppenStand>([
          [7, { art: 'da', mitglieder: 'verborgen', abwesenheiten: 'nichtSichtbar' }],
        ]),
      ),
    );
    expect(await dialog().findByText(/Nicht alle Mitglieder oder Abwesenheiten/)).toBeTruthy();
    await waitFor(() => expect(gesperrt()).toBe(false));
  });

  it('nur Abwesenheiten verborgen: der Hinweis geht mit dem Schalter, wie auf dem Blatt', async () => {
    zeige(() =>
      Promise.resolve(
        new Map<number, GruppenStand>([[7, { ...DA, abwesenheiten: 'nichtSichtbar' }]]),
      ),
    );
    expect(await dialog().findByText(/Nicht alle Mitglieder oder Abwesenheiten/)).toBeTruthy();
    fireEvent.click(dialog().getByRole('button', { name: 'Abwesenheiten zeigen' }));
    await waitFor(() =>
      expect(dialog().queryByText(/Nicht alle Mitglieder oder Abwesenheiten/)).toBeNull(),
    );
    expect(letztes().personen![0].bloecke[0].hinweis).toBeNull();
  });

  it('der Schalter „Abwesenheiten zeigen“: an, merkt sich „aus“, nur bei „Personen“', async () => {
    zeige(() => Promise.resolve(new Map([[7, DA]])));
    const schalter = () => dialog().getByRole('button', { name: 'Abwesenheiten zeigen' });
    expect(schalter().getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(letztes()?.mitAbwesenheiten).toBe(true));
    fireEvent.click(schalter());
    await waitFor(() => expect(letztes().mitAbwesenheiten).toBe(false));
    expect(JSON.parse(localStorage.getItem('teilen.planBlatt')!).abwesenheiten).toBe(false);
    // Der Wechsel von „Was“ behält die Wahl.
    fireEvent.click(dialog().getByRole('button', { name: 'Eine Gruppe' }));
    expect(schalter().getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(dialog().getByRole('button', { name: 'Termine' }));
    expect(dialog().queryByRole('button', { name: 'Abwesenheiten zeigen' })).toBeNull();
    cleanup();
    zeige(() => Promise.resolve(new Map([[7, DA]])));
    fireEvent.click(dialog().getByRole('button', { name: 'Personen' }));
    expect(schalter().getAttribute('aria-pressed')).toBe('false');
  });

  it('die Reihe „Liste“ gibt es erst ab zwei Diensten; „Alle zusammen“ ist gewählt und „Nach Dienst“ wird gemerkt', async () => {
    zeige(() => Promise.resolve(new Map([[7, DA]])));
    await waitFor(() => expect(gesperrt()).toBe(false));
    expect(dialog().queryByRole('button', { name: 'Alle zusammen' })).toBeNull();
    cleanup();
    const plan = planAus(
      [
        {
          id: 10,
          name: 'Gottesdienst',
          startDate: '2027-01-03T09:00:00Z',
          endDate: '2027-01-03T10:30:00Z',
          eventServices: [
            { serviceId: 6, personId: 11, name: 'Berta Beispiel', isAccepted: true },
            { serviceId: 7, personId: null, name: null },
          ],
        },
      ],
      {
        ichId: 1,
        dienste: diensteAus([
          { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7] },
          { id: 7, name: 'Licht', serviceGroupId: 3, groupIds: [7] },
        ]),
        dienstgruppen: [{ id: 3, name: 'Technik', fuerAlle: false }],
        zeitzone: 'Europe/Berlin',
        planbar: () => true,
        ganzSichtbar: () => true,
      },
    );
    zeige(() => Promise.resolve(new Map([[7, DA]])), {
      quelle: { ...QUELLE, plan, gruppen: plan.gruppen },
    });
    const knopf = (name: string) => dialog().getByRole('button', { name });
    expect(knopf('Alle zusammen').getAttribute('aria-pressed')).toBe('true');
    await waitFor(() =>
      expect(letztes()?.personen![0].bloecke.map((b) => b.dienst)).toEqual([null]),
    );
    fireEvent.click(knopf('Nach Dienst'));
    await waitFor(() =>
      expect(letztes().personen![0].bloecke.map((b) => b.dienst)).toEqual(['Licht', 'Ton']),
    );
    expect(JSON.parse(localStorage.getItem('teilen.planBlatt')!).liste).toBe('dienst');
    fireEvent.click(knopf('Eine Gruppe'));
    expect(knopf('Nach Dienst').getAttribute('aria-pressed')).toBe('true');
  });

  it('andere Ansichten laden nichts und warten auf nichts', async () => {
    localStorage.clear();
    const lader = vi.fn<PersonenLader>(() => new Promise(() => {}));
    zeige(lader, { listen: { art: 'laedt' } });
    await waitFor(() => expect(gesperrt()).toBe(false));
    expect(lader).not.toHaveBeenCalled();
  });
});
