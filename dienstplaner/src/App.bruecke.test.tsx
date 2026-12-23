// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ERLAUBTE_INSTANZ } from '@shared/propresenter/einrichten';
import { App } from './App';
import { ladeStart } from './start';
import { startFuer } from './start.testutil';

/**
 * **ProPresenter einrichten nur, wo die Brücke arbeitet** (23.12.2026) – hier die Verdrahtung in `App`: welche Adresse
 * ChurchTools meldet. Was der Bereich dann zeigt, prüfen `ProPresenterAbschnitt`-, `PpEinrichten`- und die Seiten-Tests.
 */
vi.mock('./start', async (original) => ({
  ...(await original<typeof import('./start')>()),
  ladeStart: vi.fn(),
}));
vi.mock('./ladePropresenter', () => ({
  ladePpAblage: () => Promise.resolve({ kategorie: null, werte: [], jetzt: 0 }),
  ladePpEinstellung: () =>
    Promise.resolve({
      inhalt: { mitschalten: true },
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    }),
  speicherePpEinstellung: () => Promise.resolve({ ok: true, daten: null }),
}));
vi.mock('./ladeEinstellungen', () => ({
  ladeEinstellungen: () =>
    Promise.resolve({
      betriebsart: 'bis-beginn',
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    }),
  speichereEinstellungen: vi.fn(),
}));
vi.mock('@ui/ct/ablagePort', async () => ({
  ablagePort: (await import('./ablageOffline.testutil')).ablagePortOffline,
}));
vi.mock('./kategorienNachziehen', () => ({ kategorienNachziehen: vi.fn() }));

async function oeffne(adresse: string | undefined) {
  window.settings = adresse === undefined ? undefined : { base_url: adresse };
  window.location.hash = '#/einstellungen/propresenter';
  vi.mocked(ladeStart).mockResolvedValue(startFuer({ kategorienAnlegen: true, verwalten: true }));
  render(<App />);
}
const GESPERRT = 'ProPresenter ist hier nicht eingerichtet.';

afterEach(() => {
  cleanup();
  window.settings = undefined;
  window.location.hash = '';
  window.history.replaceState(null, '', '/');
});

describe('App – ProPresenter einrichten je Instanz', () => {
  it('Test-Instanz (mit Schrägstrich, wie ChurchTools sie meldet): die Schritte', async () => {
    await oeffne(`${ERLAUBTE_INSTANZ}/`);
    expect(await screen.findByRole('button', { name: 'Ablage anlegen' })).toBeTruthy();
  });

  it('eine andere Instanz: nichts zum Einrichten', async () => {
    await oeffne('https://ecg-donrath.church.tools/');
    expect(await screen.findByText(GESPERRT)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ablage anlegen' })).toBeNull();
  });

  it('ChurchTools meldet keine Adresse: nichts zum Einrichten', async () => {
    await oeffne(undefined);
    expect(await screen.findByText(GESPERRT)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ablage anlegen' })).toBeNull();
  });

  it('Demo (`?demo`, nur beim Entwickeln): die Schritte', async () => {
    window.history.replaceState(null, '', '/?demo');
    await oeffne(undefined);
    expect(await screen.findByRole('button', { name: 'Ablage anlegen' })).toBeTruthy();
  });
});
