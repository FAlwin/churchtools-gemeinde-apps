// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { _vergissGemeindeZeitzone, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import { BAUSTATUS_ART, bauStatusSchema, type BauStatus } from '@shared/website/bauStatus';
import { BAUWUNSCH_ART, bauWunschSchema, type BauWunsch } from '@shared/website/bauWunsch';
import { nurWebsite } from '@shared/website/freigabe';
import { ENTWUERFE, ONLINE, fakeFreigabeSpeicher } from '@shared/website/freigabe.testutil';
import { websiteAusWerten } from '@shared/website/speicher';
import { WEBSITE_LEITUNG, WEBSITE_REDAKTEUR } from '@shared/website/zugang';
import * as D from './daten';
import type { FreigabeDaten } from './daten';
import { Freigaben } from './Freigaben';

vi.mock('./daten', () => ({
  gebeFrei: vi.fn(),
  gebeAllesFrei: vi.fn(),
  setzeStatus: vi.fn(),
  entferneStatus: vi.fn(),
  entferneSeiteUndOnline: vi.fn(),
  speichereMenue: vi.fn(),
  sendeBauwunsch: vi.fn(),
}));
vi.mock('./mailVersand', () => ({
  mailAnLeitung: vi.fn(),
  mailZurueck: vi.fn(),
  mailFreigaben: vi.fn(),
}));
const d = vi.mocked(D);

const KAT = { modul: 7, entwuerfe: ENTWUERFE, veroeffentlicht: ONLINE, baudienst: 9 };
/** „Jetzt“: 14.12.2026, 11:00 Uhr in Berlin. */
const JETZT = new Date('2026-12-14T10:00:00Z');
const MIN = 60_000;
const onGeaendert = vi.fn();

const status = (extra: Partial<BauStatus> = {}): BauStatus =>
  bauStatusSchema.parse({
    art: BAUSTATUS_ART,
    fassung: 1,
    zeit: new Date(JETZT.getTime() - MIN).toISOString(),
    ergebnis: 'online-unveraendert',
    onlineSeit: '2026-12-14T09:02:00Z',
    ...extra,
  });
const wunsch = (aktion: BauWunsch['aktion'], vorMs: number): BauWunsch =>
  bauWunschSchema.parse({
    art: BAUWUNSCH_ART,
    fassung: 1,
    aktion,
    zeit: new Date(JETZT.getTime() - vorMs).toISOString(),
  });

function leereDaten(extra: Partial<FreigabeDaten>): FreigabeDaten {
  const s = fakeFreigabeSpeicher();
  const entwurf = websiteAusWerten(s.werte[ENTWUERFE]);
  return { entwurf, online: nurWebsite(entwurf, websiteAusWerten(s.werte[ONLINE])), ...extra };
}

function zeigen(daten: FreigabeDaten, o: { darf?: boolean; zugang?: typeof WEBSITE_LEITUNG } = {}) {
  render(
    <Freigaben
      kategorien={KAT}
      daten={daten}
      zugang={o.zugang ?? WEBSITE_LEITUNG}
      ich={{ person: 1, name: 'Helene Wiebe', fenster: 'f1' }}
      gemeinde="ECG"
      gruppe={344}
      darfNotbremse={o.darf ?? true}
      onGeaendert={onGeaendert}
    />,
  );
}
const zeile = () => screen.queryByRole('status');
const knopfLeer = (name: RegExp) => screen.queryByRole('button', { name });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(JETZT);
  merkeGemeindeZeitzone({ timezone: 'Europe/Berlin' });
  d.sendeBauwunsch.mockReset();
  onGeaendert.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  _vergissGemeindeZeitzone();
});

describe('Knopf „Zurückschalten und anhalten …“ (W5-4b-2): wer ihn sieht', () => {
  it('Leitung mit dem Recht und einem Status: ja – leise, neben der Zeile', () => {
    zeigen(leereDaten({ baustatus: status() }));
    expect(screen.getByRole('button', { name: 'Zurückschalten und anhalten …' })).toBeTruthy();
    expect(zeile()?.textContent).toBe('Online seit 14.12., 10:02');
  });

  it('OHNE das Recht (Redakteur, Untergruppen-Leitung, Admin ohne Recht): nein – auch wenn die Zeile da ist', () => {
    zeigen(leereDaten({ baustatus: status() }), { darf: false });
    expect(knopfLeer(/Zurückschalten|Fortsetzen/)).toBeNull();
    expect(zeile()?.textContent).toBe('Online seit 14.12., 10:02');
  });

  it('Redakteur (Zugang) ohne das Recht: nein', () => {
    zeigen(leereDaten({ baustatus: status() }), { darf: false, zugang: WEBSITE_REDAKTEUR });
    expect(knopfLeer(/Zurückschalten|Fortsetzen/)).toBeNull();
  });

  it('ohne Status (kein Bau-Dienst, Lesefehler, Feld fehlt): nein – mit dem Recht, aber nichts, woran man es zeigen könnte', () => {
    zeigen(leereDaten({ baustatus: null }));
    expect(knopfLeer(/Zurückschalten|Fortsetzen/)).toBeNull();
    expect(zeile()).toBeNull();
  });
});

describe('Zurückschalten und anhalten', () => {
  it('Klick → Rückfrage im Fenster mit dem Wortlaut; „Abbrechen“ schreibt nichts', () => {
    zeigen(leereDaten({ baustatus: status() }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurückschalten und anhalten …' }));
    const dialog = screen.getByRole('alertdialog');
    expect(
      within(dialog).getByText(/Die Website wird auf die vorige Fassung zurückgeschaltet/),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(
        /Beiträge und Fotos, die seitdem in ChurchTools gelöscht wurden, stehen dann wieder online/,
      ),
    ).toBeTruthy();
    expect(within(dialog).getByText(/bis jemand „Fortsetzen“ wählt/)).toBeTruthy();
    expect(within(dialog).getByText(/nach einer Freigabe kaputt aussieht/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }));
    expect(d.sendeBauwunsch).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('bestätigen schreibt den Wunsch „zurueckschalten“ und lässt neu lesen', async () => {
    d.sendeBauwunsch.mockResolvedValueOnce(wunsch('zurueckschalten', 0));
    zeigen(leereDaten({ baustatus: status() }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurückschalten und anhalten …' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Zurückschalten und anhalten',
      }),
    );
    await waitFor(() => expect(d.sendeBauwunsch).toHaveBeenCalledWith(KAT, 'zurueckschalten'));
    await waitFor(() => expect(onGeaendert).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('kein Recht (403): verständliche Meldung im Fenster, nichts Rotes im Reiter, das Fenster bleibt für einen neuen Versuch', async () => {
    d.sendeBauwunsch.mockRejectedValueOnce(
      new ApiError(403, 'Dir fehlt das Recht, den Bau-Dienst anzuhalten oder fortzusetzen.'),
    );
    zeigen(leereDaten({ baustatus: status() }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurückschalten und anhalten …' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Zurückschalten und anhalten',
      }),
    );
    const meldung = await within(screen.getByRole('alertdialog')).findByRole('alert');
    expect(meldung.textContent).toMatch(/wurde nicht abgeschickt/);
    expect(meldung.textContent).toMatch(/Dir fehlt das Recht/);
    expect(onGeaendert).not.toHaveBeenCalled();
  });

  it('ChurchTools antwortet nicht (503): „nicht abgeschickt“ UND „noch einmal versuchen“ – nicht „kein Recht“', async () => {
    d.sendeBauwunsch.mockRejectedValueOnce(new ApiError(503, 'weg'));
    zeigen(leereDaten({ baustatus: status() }));
    fireEvent.click(screen.getByRole('button', { name: 'Zurückschalten und anhalten …' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', {
        name: 'Zurückschalten und anhalten',
      }),
    );
    const meldung = await within(screen.getByRole('alertdialog')).findByRole('alert');
    expect(meldung.textContent).toMatch(/nicht abgeschickt/);
    expect(meldung.textContent).toMatch(/noch einmal versuchen/);
    expect(meldung.textContent).not.toMatch(/Dir fehlt das Recht/);
  });
});

describe('Fortsetzen', () => {
  const angehalten = () =>
    status({ ergebnis: 'angehalten', angehaltenSeit: '2026-12-14T09:30:00Z' });

  it('angehalten: der Knopf heißt „Fortsetzen …“ (und nicht „Zurückschalten“); Rückfrage, dann der Wunsch „fortsetzen“', async () => {
    d.sendeBauwunsch.mockResolvedValueOnce(wunsch('fortsetzen', 0));
    zeigen(leereDaten({ baustatus: angehalten() }));
    expect(knopfLeer(/Zurückschalten/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fortsetzen …' }));
    const dialog = screen.getByRole('alertdialog');
    expect(
      within(dialog).getByText(/Der Bau-Dienst stellt neue Freigaben wieder online/),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Fortsetzen' }));
    await waitFor(() => expect(d.sendeBauwunsch).toHaveBeenCalledWith(KAT, 'fortsetzen'));
  });
});

describe('bis zur Quittung', () => {
  it('„Wird angehalten …“ (ruhig), solange der Wunsch nicht quittiert ist – und kein Knopf mehr', () => {
    zeigen(leereDaten({ baustatus: status(), bauwunsch: wunsch('zurueckschalten', 2 * MIN) }));
    expect(zeile()?.textContent).toBe('Wird angehalten …');
    expect(zeile()?.className).not.toMatch(/bauZeileWarnung/);
    expect(knopfLeer(/Zurückschalten|Fortsetzen/)).toBeNull();
  });

  it('„Wird fortgesetzt …“ bei „fortsetzen“', () => {
    zeigen(
      leereDaten({
        baustatus: status({ ergebnis: 'angehalten' }),
        bauwunsch: wunsch('fortsetzen', 2 * MIN),
      }),
    );
    expect(zeile()?.textContent).toBe('Wird fortgesetzt …');
  });

  it('nach 15 Minuten ohne Quittung: die Warnung mit dem Beginn, in Warnfarbe', () => {
    zeigen(leereDaten({ baustatus: status(), bauwunsch: wunsch('zurueckschalten', 16 * MIN) }));
    expect(zeile()?.textContent).toBe(
      'Der Bau-Dienst hat den Wunsch noch nicht ausgeführt (seit 14.12., 10:44)',
    );
    expect(zeile()?.className).toMatch(/bauZeileWarnung/);
  });

  it('quittiert: wieder die gewöhnliche Zeile samt Knopf', () => {
    const w = wunsch('zurueckschalten', 5 * MIN);
    zeigen(
      leereDaten({
        baustatus: status({ ergebnis: 'angehalten', wunschZeit: w.zeit }),
        bauwunsch: w,
      }),
    );
    expect(zeile()?.textContent).toMatch(/Online-Stellen ist angehalten/);
    expect(screen.getByRole('button', { name: 'Fortsetzen …' })).toBeTruthy();
  });

  it('die Zeile „Wird angehalten …“ sehen auch die, die den Knopf nicht haben (Redakteur)', () => {
    zeigen(leereDaten({ baustatus: status(), bauwunsch: wunsch('zurueckschalten', 2 * MIN) }), {
      darf: false,
      zugang: WEBSITE_REDAKTEUR,
    });
    expect(zeile()?.textContent).toBe('Wird angehalten …');
  });
});
