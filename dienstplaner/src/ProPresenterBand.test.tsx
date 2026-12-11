// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import type { Wert } from '@shared/ct/modulDaten';
import {
  auftragText,
  rechnerText,
  type Auftrag,
  type Quittung,
  type Rechner,
} from '@shared/propresenter/ablage';
import type { PpAblage } from './ladePropresenter';
import { ProPresenterBand } from './ProPresenterBand';
import { BAND_TAKT_UNTERWEGS_MS, darfPpAuftrag, ppBandUeberAblauf } from './ppBand';
import { BAND_KNOPF, RUECKFRAGE_WARNUNG } from './propresenterTexte';

vi.mock('./ladeEntwuerfe', () => ({ port: {}, modulId: () => Promise.resolve(16) }));

/**
 * **Band „In ProPresenter aktualisieren“** (A17-3, Entwurf Teil 4): jeder Stand des Auftrags, die Rückfrage mit den Zeilen der
 * Brücke, Schreiben ohne Wiederholen, schneller nachsehen solange unterwegs – und gar nichts lesen ohne Recht.
 */
const T = 397;
const JETZT = Date.now();
const ICH = { personId: 1, name: 'Alwin' };
let id = 0;

const rechner = (teil: Partial<Rechner> = {}): Wert => ({
  id: ++id,
  dataCategoryId: 148,
  value: rechnerText({
    kennung: '3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e51',
    name: 'Mac-mini-von-ECG',
    zeit: JETZT - 20_000,
    version: { bruecke: '0.1.0', pp: 'ProPresenter 22' },
    termin: { id: T, playlist: '13.12.2026' },
    abgleich: { zeit: JETZT - 600_000, ok: true },
    pause: [],
    offen: [],
    quittung: null,
    ...teil,
  }),
});
const AUFTRAG: Auftrag = { terminId: T, id: 'a-1', wer: ICH, zeit: JETZT - 3_000 };
const auftrag = (): Wert => ({ id: ++id, dataCategoryId: 148, value: auftragText(AUFTRAG) });
const quittung = (q: Partial<Quittung> = {}): Quittung => ({
  auftrag: 'a-1',
  ergebnis: 'erledigt',
  zeit: JETZT - 1_000,
  ...q,
});
const ablage = (werte: Wert[]): PpAblage => ({ kategorie: 148, werte, jetzt: JETZT });
const PAUSIERT = {
  pause: ['live-ansicht' as const],
  offen: ['Begrüßung: 10 → 12 Min', '+ Kinder segnen (5 Min)', '− Testposition'],
};

function zeige(
  werte: Wert[],
  o: {
    an?: boolean;
    geben?: () => Promise<PpAblage>;
    zuruecknehmen?: () => Promise<PpAblage>;
  } = {},
) {
  // Ein kleiner Speicher: Was geschrieben wurde, liest das nächste Nachsehen auch (wie in ChurchTools).
  let jetzt = werte;
  const lesen = vi.fn(() => Promise.resolve(ablage(jetzt)));
  const schreibt =
    (f: () => Promise<PpAblage>) =>
    async (..._args: unknown[]) => {
      const a = await f();
      jetzt = a.werte;
      return a;
    };
  const geben = vi.fn(
    schreibt(o.geben ?? (() => Promise.resolve(ablage([rechner(PAUSIERT), auftrag()])))),
  );
  const zuruecknehmen = vi.fn(
    schreibt(o.zuruecknehmen ?? (() => Promise.resolve(ablage([rechner()])))),
  );
  const r = render(
    <ProPresenterBand
      an={o.an ?? true}
      terminId={T}
      wer={ICH}
      zeitzone="Europe/Berlin"
      taktMs={30_000}
      lesen={lesen}
      geben={geben}
      zuruecknehmen={zuruecknehmen}
    />,
  );
  return { lesen, geben, zuruecknehmen, ...r };
}
const band = () => screen.findByRole('status', { name: 'ProPresenter' });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ProPresenterBand', () => {
  it('ohne Recht (an: false): nichts gelesen, nichts gezeigt', async () => {
    const { lesen, container } = zeige([rechner(PAUSIERT)], { an: false });
    await act(() => Promise.resolve());
    expect(lesen).not.toHaveBeenCalled();
    expect(container.innerHTML).toBe('');
  });

  it('nichts offen, kein Auftrag: kein Band', async () => {
    const { lesen, container } = zeige([rechner()]);
    await waitFor(() => expect(lesen).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('offen → Rückfrage mit den Zeilen der Brücke → Auftrag, danach „unterwegs“', async () => {
    const { geben } = zeige([rechner(PAUSIERT)]);
    const b = await band();
    expect(b.textContent).toContain('Ablauf geändert – 3 Änderungen noch nicht in ProPresenter');
    expect(b.textContent).toContain(
      'Mac-mini-von-ECG · Abgleich pausiert, weil die Live-Ansicht läuft',
    );
    fireEvent.click(within(b).getByRole('button', { name: BAND_KNOPF }));

    const fenster = await screen.findByRole('alertdialog');
    expect(fenster.textContent).toContain(
      'Die Playlist „13.12.2026“ auf Mac-mini-von-ECG wird an den Ablauf angeglichen:',
    );
    expect(
      within(fenster)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(PAUSIERT.offen);
    expect(fenster.textContent).toContain(RUECKFRAGE_WARNUNG);
    fireEvent.click(within(fenster).getByRole('button', { name: 'Aktualisieren' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(geben).toHaveBeenCalledWith(T, ICH);
    expect((await band()).textContent).toContain('Wird an ProPresenter geschickt');
  });

  it('Abbrechen gibt keinen Auftrag', async () => {
    const { geben } = zeige([rechner(PAUSIERT)]);
    fireEvent.click(within(await band()).getByRole('button', { name: BAND_KNOPF }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Abbrechen' }),
    );
    expect(geben).not.toHaveBeenCalled();
  });

  it('Schreiben scheitert: Meldung unter dem Band, kein zweiter Versuch', async () => {
    const { geben } = zeige([rechner(PAUSIERT)], {
      geben: () => Promise.reject(new ApiError(403, 'ChurchTools erlaubt dir das nicht.')),
    });
    fireEvent.click(within(await band()).getByRole('button', { name: BAND_KNOPF }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Aktualisieren' }),
    );
    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(geben).toHaveBeenCalledTimes(1);
  });

  it('unterwegs: kein Knopf, nachgesehen wird alle 5 s', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { lesen } = zeige([rechner(PAUSIERT), auftrag()]);
    await act(() => vi.advanceTimersByTimeAsync(0));
    const b = screen.getByRole('status', { name: 'ProPresenter' });
    expect(b.textContent).toContain('Wird an ProPresenter geschickt');
    expect(within(b).queryByRole('button', { name: BAND_KNOPF })).toBeNull();
    const vorher = lesen.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(BAND_TAKT_UNTERWEGS_MS + 100));
    expect(lesen.mock.calls.length).toBeGreaterThan(vorher);
  });

  it('nichts unterwegs: es bleibt beim langsamen Takt', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { lesen } = zeige([rechner(PAUSIERT)]);
    await act(() => vi.advanceTimersByTimeAsync(0));
    const vorher = lesen.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(BAND_TAKT_UNTERWEGS_MS + 100));
    expect(lesen.mock.calls.length).toBe(vorher);
  });

  it('erledigt: grün mit Uhrzeit', async () => {
    zeige([rechner({ quittung: quittung() }), auftrag()]);
    const b = await band();
    expect(b.textContent).toMatch(/In ProPresenter aktualisiert um \d\d:\d\d/);
    expect(within(b).queryByRole('button')).toBeNull();
  });

  it('fehlgeschlagen: der Text der Brücke, der Knopf wieder da', async () => {
    zeige([
      rechner({
        ...PAUSIERT,
        quittung: quittung({ ergebnis: 'fehlgeschlagen', text: 'ProPresenter antwortet nicht.' }),
      }),
      auftrag(),
    ]);
    const b = await band();
    expect(b.textContent).toContain('Nicht ausgeführt – Mac-mini-von-ECG um');
    expect(b.textContent).toContain('ProPresenter antwortet nicht.');
    expect(within(b).getByRole('button', { name: BAND_KNOPF })).toBeTruthy();
  });

  it('meldet sich nicht: „Auftrag zurücknehmen“ löscht ihn', async () => {
    const { zuruecknehmen } = zeige([rechner({ zeit: JETZT - 3 * 60 * 60_000 }), auftrag()]);
    const b = await band();
    expect(b.textContent).toContain('Mac-mini-von-ECG meldet sich seit 3 Std nicht');
    fireEvent.click(within(b).getByRole('button', { name: 'Auftrag zurücknehmen' }));
    await waitFor(() => expect(zuruecknehmen).toHaveBeenCalledWith(T));
    await waitFor(() => expect(screen.queryByRole('status', { name: 'ProPresenter' })).toBeNull());
  });

  it('keine Brücke auf dem Termin: Auftrag liegt, zurücknehmen geht', async () => {
    zeige([rechner({ termin: { id: 999, playlist: 'x' } }), auftrag()]);
    const b = await band();
    expect(b.textContent).toContain('kein ProPresenter-Rechner ist gerade auf diesem Termin');
    expect(within(b).getByRole('button', { name: 'Auftrag zurücknehmen' })).toBeTruthy();
  });
});

describe('wer und wo (A17-3)', () => {
  it('Planer oder Steuer-Recht – sonst niemand', () => {
    expect(darfPpAuftrag(true, false)).toBe(true);
    expect(darfPpAuftrag(false, true)).toBe(true);
    expect(darfPpAuftrag(false, false)).toBe(false);
  });

  it('über dem Ablauf nur in der Termin-Ansicht, mit Ablauf, ohne offenes „Live“', () => {
    const da = { schmal: false, liveOffen: false, mitAblauf: true };
    expect(ppBandUeberAblauf(true, da)).toBe(true);
    expect(ppBandUeberAblauf(false, da)).toBe(false);
    expect(ppBandUeberAblauf(true, { ...da, schmal: true })).toBe(false);
    expect(ppBandUeberAblauf(true, { ...da, liveOffen: true })).toBe(false);
    expect(ppBandUeberAblauf(true, { ...da, mitAblauf: false })).toBe(false);
  });
});
