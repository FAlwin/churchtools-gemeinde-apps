// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { offeneVeranstaltungAus, type OffeneVeranstaltung } from '@shared/anmeldung/offene';
import { beschreibungMit, publicGroup, signUpPerson } from '@shared/anmeldung/offene.testdaten';
import { App, LEER_TEXT } from './App';
import { ladeStart, type Start } from './laden';

vi.mock('./laden', () => ({ ladeStart: vi.fn() }));
const laden = vi.mocked(ladeStart);

const PERSONEN = (stand: [string, string, string]) => [
  signUpPerson(201, 'Anna Muster', stand[0]),
  signUpPerson(202, 'Ben Muster', stand[1]),
  signUpPerson(203, 'Lia Muster', stand[2]),
];

/** Eine Veranstaltung so, wie `ladeOffene` sie liefert – gebaut mit denselben Funktionen. */
const v = (
  id: number,
  name: string,
  stand: [string, string, string],
  termin: Parameters<typeof beschreibungMit>[0] = { beginn: '2026-12-05T10:00', ort: 'Saal' },
): OffeneVeranstaltung =>
  offeneVeranstaltungAus(id, publicGroup(name, beschreibungMit(termin), PERSONEN(stand)))!;

const start = (veranstaltungen: OffeneVeranstaltung[]): Start => ({
  ich: { id: 201, vor: 'Anna', nach: 'Muster', mail: 'anna@beispiel.test', geburt: '' },
  veranstaltungen,
  formularAdresse: null,
  gemeinde: null,
});

// Mit Klammern: Eine Rückgabe aus `beforeEach` gilt als Aufräum-Funktion – `mockReset()` gibt den Mock selbst zurück.
beforeEach(() => {
  laden.mockReset();
});
afterEach(cleanup);

describe('Anmelden: die Seite', () => {
  it('Kopf „Anmelden“, „Für wen?“ mit den Personen, die Liste mit Datum, Ort und Etiketten', async () => {
    laden.mockResolvedValue(
      start([
        v(1, 'Kindertag', ['NOT_CLICKED', 'IN_GROUP', 'NOT_CLICKED']),
        v(2, 'Gemeindefreizeit', ['NOT_CLICKED', 'NOT_CLICKED', 'REQUESTED'], {
          beginn: '2026-12-11T17:00',
          ende: '2026-12-13T14:00',
          ort: 'Eifelblick',
        }),
        v(3, 'Frauentreff', ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']),
      ]),
    );
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hallo Anna' })).toBeTruthy();
    expect(screen.getAllByText('Anmelden').length).toBeGreaterThan(0);

    // „Für wen?“: die Personen aus signUpPersons – Anzeige, keine Knöpfe.
    const fuer = screen.getByRole('region', { name: 'Für wen?' });
    expect(
      within(fuer)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['AMAnna Muster', 'BMBen Muster', 'LMLia Muster']);
    expect(within(fuer).queryByRole('button')).toBeNull();

    // Die Liste: Name, Datum + Ort (Zeile des Formulars), Etiketten mit Vornamen (mehrere Personen).
    const offen = screen.getByRole('region', { name: 'Offene Veranstaltungen' });
    const zeilen = within(offen).getAllByRole('listitem');
    expect(zeilen).toHaveLength(3);
    expect(zeilen[0].textContent).toContain('Kindertag');
    expect(zeilen[0].textContent).toContain('Sa, 05.12.2026 · Saal');
    expect(zeilen[0].textContent).toContain('Ben: angemeldet');
    expect(zeilen[1].textContent).toContain('Gemeindefreizeit');
    expect(zeilen[1].textContent).toContain('Fr, 11.12.2026 – So, 13.12.2026 · Eifelblick');
    expect(zeilen[1].textContent).toContain('Lia: angefragt');
    expect(zeilen[2].textContent).toContain('Frauentreff');
    expect(zeilen[2].textContent).not.toMatch(/angemeldet|angefragt/);
    // L2: „Anmelden“ in jeder Zeile, solange jemand noch nicht dabei ist.
    expect(within(zeilen[0]).getByRole('button', { name: 'Kindertag anmelden' })).toBeTruthy();
    expect(within(zeilen[2]).getByRole('button', { name: 'Frauentreff anmelden' })).toBeTruthy();
  });

  it('R2-1: In der Zeile einer Veranstaltung, die man leitet, steht „Leitung“ statt „angemeldet“', async () => {
    const geleitet = offeneVeranstaltungAus(
      1,
      publicGroup(
        'Lobpreisabend',
        beschreibungMit({ beginn: '2026-12-05T10:00', ort: 'Saal' }, { leitung: [201] }),
        PERSONEN(['IN_GROUP', 'NOT_CLICKED', 'NOT_CLICKED']),
      ),
    )!;
    laden.mockResolvedValue(start([geleitet]));
    render(<App />);
    await screen.findByText('Lobpreisabend');
    const offen = screen.getByRole('region', { name: 'Offene Veranstaltungen' });
    expect(offen.textContent).toContain('Anna: Leitung');
    expect(offen.textContent).not.toMatch(/angemeldet/);
  });

  it('alle schon dabei (angemeldet oder angefragt): kein „Anmelden“ in der Zeile', async () => {
    laden.mockResolvedValue(start([v(1, 'Kindertag', ['IN_GROUP', 'REQUESTED', 'IN_GROUP'])]));
    render(<App />);
    await screen.findByText('Kindertag');
    expect(screen.queryByRole('button', { name: /anmelden/i })).toBeNull();
  });

  it('nichts offen: der Leertext, kein „Für wen?“', async () => {
    laden.mockResolvedValue(start([]));
    render(<App />);
    expect(await screen.findByText(LEER_TEXT)).toBeTruthy();
    expect(LEER_TEXT).toBe('Gerade ist nichts offen – über einen Anmelde-Link geht es wie bisher.');
    expect(screen.queryByRole('region', { name: 'Für wen?' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Offene Veranstaltungen' })).toBeNull();
  });

  it('eine Person: das Etikett ohne Vornamen', async () => {
    const eine = offeneVeranstaltungAus(
      1,
      publicGroup('Männerabend', beschreibungMit(null), [
        signUpPerson(201, 'Anna Muster', 'IN_GROUP'),
      ]),
    )!;
    laden.mockResolvedValue(start([eine]));
    render(<App />);
    const zeile = (await screen.findByText('Männerabend')).closest('li')!;
    expect(zeile.textContent).toContain('Termin folgt');
    expect(within(zeile).getByText('angemeldet')).toBeTruthy();
  });
});

describe('Anmelden: sortiert nach „Für wen?“ (L3, E105)', () => {
  const mit = (
    id: number,
    name: string,
    fuer: { targetGroup?: unknown; ageGroups?: unknown },
    personen = PERSONEN(['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED']),
  ) =>
    offeneVeranstaltungAus(
      id,
      publicGroup(name, beschreibungMit({ beginn: '2026-12-05T10:00' }), personen, fuer),
    )!;
  const maenner = { targetGroup: { id: 2, name: 'men', nameTranslated: 'Männer' } };
  const frauen = { targetGroup: { id: 3, name: 'women', nameTranslated: 'Frauen' } };
  // Alle drei Personen sind Frauen/Mädchen – das Männerfrühstück passt zu niemandem.
  const frauenPersonen = [
    signUpPerson(201, 'Anna Muster', 'NOT_CLICKED', { sexId: 2 }),
    signUpPerson(202, 'Ben Muster', 'NOT_CLICKED', { sexId: 2 }),
    signUpPerson(203, 'Lia Muster', 'NOT_CLICKED', { sexId: 2 }),
  ];

  it('Passendes oben mit „passt für …“; der Rest zugeklappt unter „Weitere offene Veranstaltungen (N)“', async () => {
    laden.mockResolvedValue(
      start([
        mit(1, 'Männerfrühstück', maenner, frauenPersonen),
        mit(2, 'Frauentreff', frauen, frauenPersonen),
        mit(3, 'Lobpreisabend', {}, frauenPersonen),
      ]),
    );
    render(<App />);
    const offen = await screen.findByRole('region', { name: 'Offene Veranstaltungen' });
    const zeilen = within(offen).getAllByRole('listitem');
    expect(zeilen.map((z) => z.textContent)).toEqual([
      expect.stringContaining('Frauentreff'),
      expect.stringContaining('Lobpreisabend'),
    ]);
    expect(zeilen[0].textContent).toContain('passt für Anna, Ben und Lia');
    expect(zeilen[0].textContent).toContain('Für Frauen');
    // Für alle: nichts zu sagen.
    expect(zeilen[1].textContent).not.toContain('passt für');

    const knopf = screen.getByRole('button', { name: /Weitere offene Veranstaltungen \(1\)/ });
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Männerfrühstück')).toBeNull();
    fireEvent.click(knopf);
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    const weitere = (await screen.findByText('Männerfrühstück')).closest('li')!;
    // Auch das Unpassende lässt sich anmelden (sortieren, nicht sperren).
    expect(within(weitere).getByRole('button', { name: 'Männerfrühstück anmelden' })).toBeTruthy();
    fireEvent.click(knopf);
    expect(screen.queryByText('Männerfrühstück')).toBeNull();
  });

  it('gibt es nichts Unpassendes, gibt es keinen Klappbereich', async () => {
    laden.mockResolvedValue(start([mit(1, 'Lobpreisabend', {}), mit(2, 'Frauentreff', frauen)]));
    render(<App />);
    await screen.findByText('Lobpreisabend');
    expect(screen.queryByRole('button', { name: /Weitere offene Veranstaltungen/ })).toBeNull();
  });

  it('wo alle schon angemeldet sind, bleibt die Veranstaltung oben wie bisher – auch bei Einschränkung', async () => {
    laden.mockResolvedValue(
      start([mit(1, 'Männerfrühstück', maenner, PERSONEN(['IN_GROUP', 'IN_GROUP', 'IN_GROUP']))]),
    );
    render(<App />);
    const offen = await screen.findByRole('region', { name: 'Offene Veranstaltungen' });
    expect(within(offen).getByText('Männerfrühstück')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Weitere offene Veranstaltungen/ })).toBeNull();
  });

  it('passt gar nichts: ein Satz oben, die Veranstaltungen unter „Weitere“', async () => {
    laden.mockResolvedValue(start([mit(1, 'Männerfrühstück', maenner, frauenPersonen)]));
    render(<App />);
    expect(await screen.findByText(/Gerade passt nichts zu euch/)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Weitere offene Veranstaltungen \(1\)/ }),
    ).toBeTruthy();
  });
});

describe('Anmelden: Laden und Fehler', () => {
  it('beim Laden steht „Wird geladen …“', () => {
    laden.mockReturnValue(new Promise(() => {}));
    render(<App />);
    expect(screen.getByText('Wird geladen …')).toBeTruthy();
  });

  it('ein vorübergehender Fehler: Meldung mit „Erneut versuchen“ – nicht der Leertext; der Knopf lädt neu', async () => {
    laden
      .mockRejectedValueOnce(new ApiError(503, 'down'))
      .mockResolvedValue(start([v(1, 'Kindertag', ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'])]));
    render(<App />);
    const alarm = await screen.findByRole('alert');
    expect(alarm.textContent).toContain('ChurchTools antwortet gerade nicht');
    expect(screen.queryByText(LEER_TEXT)).toBeNull();
    fireEvent.click(within(alarm).getByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByText('Kindertag')).toBeTruthy();
    expect(laden).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('abgemeldet (401): Meldung ohne „Erneut versuchen“', async () => {
    laden.mockRejectedValue(new ApiError(401, 'weg'));
    render(<App />);
    const alarm = await screen.findByRole('alert');
    expect(alarm.textContent).toContain('nicht mehr angemeldet');
    expect(within(alarm).queryByRole('button')).toBeNull();
  });
});
