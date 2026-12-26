// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import type { Wert } from '@shared/ct/modulDaten';
import { rechnerText, VERBUNDEN_MS, type Rechner } from '@shared/propresenter/ablage';
import type { PpAblage } from './ladePropresenter';
import { ProPresenterAbschnitt } from './ProPresenterAbschnitt';
import { ppEtikett, ppLage, ppZeigen } from './ppLage';
import { usePpAblage } from './usePpAblage';
import { EINRICHTEN_OHNE_RECHT } from './propresenterTexte';

vi.mock('./ladeEntwuerfe', () => ({ port: {}, modulId: () => Promise.resolve(16) }));

const JETZT = Date.parse('2026-12-13T09:30:00Z');
let id = 0;
const rechner = (teil: Partial<Rechner> = {}): Wert => ({
  id: ++id,
  dataCategoryId: 148,
  value: rechnerText({
    kennung: `3f2a9c1e-7b4d-4e2a-9f10-0a1b2c3d4e5${id}`,
    name: 'Mac-mini-von-ECG',
    zeit: JETZT - 20_000,
    version: { bruecke: '0.1.0', pp: 'ProPresenter 22' },
    termin: { id: 397, playlist: '13.12.2026' },
    abgleich: { zeit: Date.parse('2026-12-13T08:12:00Z'), ok: true },
    pause: [],
    offen: [],
    quittung: null,
    ...teil,
  }),
});
const ablage = (werte: Wert[], kategorie: number | null = 148): PpAblage => ({
  kategorie,
  werte,
  jetzt: JETZT,
});
/** So verdrahtet die Einstellungen-Seite den Bereich: die Ablage einmal lesen, die Lage daraus. */
function Probe({ lesen }: { lesen: () => Promise<PpAblage> }) {
  const { ablage: a, fehler } = usePpAblage(true, 30_000, lesen);
  const lage = ppLage(a, fehler);
  return (
    <>
      <p data-testid="etikett">{ppEtikett(lage)?.text ?? '-'}</p>
      <p data-testid="zeile">{ppZeigen(lage) ? 'ja' : 'nein'}</p>
      <ProPresenterAbschnitt
        lage={lage}
        zeitzone="Europe/Berlin"
        kinder={<p>Schalter</p>}
        brueckeOffen
      />
    </>
  );
}
const zeige = (lesen: () => Promise<PpAblage>) => render(<Probe lesen={lesen} />);

// Die Komponente rechnet mit `max(ablage.jetzt, ctJetzt())` – ohne feste Uhr läuft der Test ab, sobald die echte Zeit
// hinter JETZT liegt (seit 13.12.2026 rot: „Meldet sich nicht“ statt „Verbunden“).
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(JETZT);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('ProPresenterAbschnitt', () => {
  it('vor dem ersten Lesen: „Wird geladen …“, noch keine Zeile in der Übersicht', async () => {
    zeige(() => new Promise<PpAblage>(() => {}));
    expect(screen.getByText('Wird geladen …')).toBeTruthy();
    expect(screen.getByTestId('zeile').textContent).toBe('nein');
  });

  it('nicht eingerichtet (keine Ablage): der Satz, keine Zeile in der Übersicht', async () => {
    const lesen = vi.fn(() => Promise.resolve(ablage([], null)));
    zeige(lesen);
    expect(await screen.findByText(EINRICHTEN_OHNE_RECHT)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Anleitung/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ablage anlegen' })).toBeNull();
    expect(screen.getByTestId('zeile').textContent).toBe('nein');
  });

  it('Ablage da, aber noch keine Brücke gemeldet: derselbe Satz, keine Zeile', async () => {
    const lesen = vi.fn(() => Promise.resolve(ablage([])));
    zeige(lesen);
    expect(await screen.findByText(EINRICHTEN_OHNE_RECHT)).toBeTruthy();
    expect(screen.getByTestId('zeile').textContent).toBe('nein');
  });

  it('ein Lesefehler steht da – er ist kein „nicht eingerichtet“, die Zeile gibt es', async () => {
    zeige(() => Promise.reject(new ApiError(503, 'weg')));
    expect((await screen.findByRole('alert')).textContent).toContain('antwortet gerade nicht');
    expect(screen.queryByText(EINRICHTEN_OHNE_RECHT)).toBeNull();
    expect(screen.getByTestId('zeile').textContent).toBe('ja');
  });

  it('verbunden: Name, Version, Abgleich – und der Teil darunter', async () => {
    zeige(() => Promise.resolve(ablage([rechner()])));
    const karte = await screen.findByRole('list', { name: /Mac-mini-von-ECG/ });
    expect(screen.getByTestId('etikett').textContent).toBe('Verbunden');
    expect(karte.textContent).toContain('Mac-mini-von-ECG · ProPresenter 22');
    expect(karte.textContent).toContain('meldet sich · vor 20 s · Brücke 0.1.0');
    expect(within(karte).getByText('verbunden')).toBeTruthy();
    expect(karte.textContent).toContain('Playlist „13.12.2026“');
    expect(karte.textContent).toContain('abgeglichen heute 09:12');
    expect(screen.getByText('Schalter')).toBeTruthy();
  });

  it('pausiert: Grund und Zahl der wartenden Änderungen', async () => {
    zeige(() =>
      Promise.resolve(
        ablage([rechner({ pause: ['live-ansicht'], offen: ['neu: A', 'entfernt: B'] })]),
      ),
    );
    const karte = await screen.findByRole('list', { name: /Mac-mini/ });
    expect(within(karte).getByText('pausiert')).toBeTruthy();
    expect(karte.textContent).toContain(
      'Abgleich pausiert – die Live-Ansicht läuft. 2 Änderungen warten (Knopf in der Live-Ansicht).',
    );
  });

  it('meldet sich nicht: rotes Etikett, letzte Meldung, was zu prüfen ist', async () => {
    zeige(() => Promise.resolve(ablage([rechner({ zeit: JETZT - VERBUNDEN_MS - 7 * 60_000 })])));
    const karte = await screen.findByRole('list', { name: /Mac-mini/ });
    expect(screen.getByTestId('etikett').textContent).toBe('Meldet sich nicht');
    expect(karte.textContent).toContain('letzte Meldung heute 10:18 (vor 12 Min)');
    expect(karte.textContent).toContain('ProPresenter-Rechner an? Brücke läuft?');
  });

  it('ohne Termin nach gescheitertem Lesen: der Fehler, nicht „Kein Termin“', async () => {
    zeige(() =>
      Promise.resolve(
        ablage([
          rechner({
            termin: null,
            abgleich: {
              zeit: Date.parse('2026-12-13T09:30:00Z'),
              ok: false,
              text: 'ChurchTools nicht erreichbar',
            },
          }),
        ]),
      ),
    );
    expect(
      await screen.findByText('Abgleich heute 10:30 fehlgeschlagen: ChurchTools nicht erreichbar'),
    ).toBeTruthy();
    expect(screen.queryByText('Kein Termin mit Ablauf in Sicht')).toBeNull();
  });

  it('ohne Termin: sagt, wo man nachsieht', async () => {
    zeige(() => Promise.resolve(ablage([rechner({ termin: null })])));
    expect(await screen.findByText('Kein Termin mit Ablauf in Sicht')).toBeTruthy();
    expect(screen.getByText(/Die Seite der Brücke sagt, was fehlt\./)).toBeTruthy();
  });

  it('Abgleich fehlgeschlagen: mit dem Text der Brücke', async () => {
    zeige(() =>
      Promise.resolve(
        ablage([
          rechner({ abgleich: { zeit: JETZT, ok: false, text: 'ProPresenter antwortet nicht' } }),
        ]),
      ),
    );
    expect((await screen.findByRole('list', { name: /Mac-mini/ })).textContent).toContain(
      'Abgleich heute 10:30 fehlgeschlagen: ProPresenter antwortet nicht',
    );
  });
});
