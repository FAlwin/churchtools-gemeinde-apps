// @vitest-environment jsdom
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render as rendern, screen, within } from '@testing-library/react';
import { DEFAULT_SITE_CONFIG } from '@shared/types/index';
import type { ReactNode } from 'react';
import type { Punkt } from '@shared/ct/einrichtung';
import type { KurzStand, PruefStand } from '../services/ctEinrichtung';

/**
 * **„Einstellungen" (früher „Mehr") in der ChurchTools-Erweiterung** (#336): Was es dort nicht gibt, erscheint nicht – kein
 * toter Knopf –, und an genau einer Stelle steht der Hinweis auf die Musik App mit eigenem Server.
 * Die Server-Variante prüft `Settings.test.tsx` (dort ist alles da). Aufbau der Attrappen von dort.
 */
vi.mock('../services/funktionen', async (original) => ({
  ...(await original<typeof import('../services/funktionen')>()),
  funktionen: {
    offline: false,
    installieren: false,
    abmelden: false,
    updateSuche: false,
    gemeindeName: false,
    abwesenheiten: false,
    liedtextSuche: false,
    hinweisAufServerVariante: true,
    einrichtung: true,
  },
}));
const kurzStand = vi.fn<() => Promise<KurzStand>>();
const ladePruefung = vi.fn<() => Promise<PruefStand>>();
vi.mock('../services/ctEinrichtung', () => ({
  kurzStand: () => kurzStand(),
  ladePruefung: () => ladePruefung(),
}));
const PUNKT: Punkt = {
  art: 'rechte',
  id: 'nutzer:status:1',
  titel: 'Status „Mitglied“',
  ziel: { art: 'status', id: 1 },
  rechte: [],
};
const liste = (art: 'ok' | 'fehlt' | 'nichtPruefbar'): PruefStand => ({
  art: 'liste',
  befunde: [{ punkt: PUNKT, stand: art === 'fehlt' ? { art, rechte: [] } : { art } }],
});
vi.mock('../hooks/useSiteConfig', () => ({
  useUpdateSiteConfig: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useGroups: () => ({
    isLoading: false,
    isError: false,
    data: [
      { id: 1, name: 'Musikteam' },
      { id: 2, name: 'Technik' },
    ],
  }),
  useGroupRoles: () => ({ isLoading: false, isError: false, data: [{ id: 9, name: 'Leitung' }] }),
}));
vi.mock('../hooks/useUpdateCheck', () => ({ useUpdateCheck: () => ({ available: false }) }));
vi.mock('../queryClient', () => ({ getOfflineStatus: () => Promise.resolve(null) }));
vi.mock('../services/offlineAuto', () => ({
  isOfflineAutoEnabled: () => false,
  setOfflineAutoEnabled: vi.fn(),
}));
vi.mock('../hooks/useSharing', () => ({
  useSharing: () => ({ enabled: false, error: null, toggle: vi.fn() }),
}));
vi.mock('../hooks/usePwaInstall', () => ({
  usePwaInstall: () => ({ standalone: true, canPrompt: false, platform: 'ios' }),
}));
vi.mock('../services/pwaInstall', () => ({ promptInstall: vi.fn() }));
vi.mock('../components/LinksManager', () => ({ LinksManager: () => <div>Links-Verwaltung</div> }));
vi.mock('../components/TerminArtenManager', () => ({
  TerminArtenManager: () => <div>Termin-Arten-Verwaltung</div>,
}));
vi.mock('../components/SupportBox', () => ({ SupportBox: () => null }));
vi.mock('../components/UpdateSuche', () => ({ UpdateSuche: () => <div>Update-Suche</div> }));

const { Settings } = await import('./Settings');
const { PROJEKT_ADRESSE } = await import('../services/funktionen');

const render = (ui: ReactNode) =>
  rendern(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

beforeEach(() => {
  kurzStand.mockReset().mockResolvedValue('fertig');
});

function zeige(isAdmin = true): void {
  render(
    <Settings
      site={{ ...DEFAULT_SITE_CONFIG, orgName: 'ECG Donrath' }}
      siteGeladen
      theme="light"
      themePref="system"
      setThemePref={vi.fn()}
      wakePref={false}
      onToggleWake={vi.fn()}
      isAdmin={isAdmin}
      canUseGlobalNotes={false}
      userName="Alwin Friesen"
      onLogout={vi.fn()}
      onReplayIntro={vi.fn()}
      seite={{ bereich: null, oeffnen: vi.fn(), zurueck: vi.fn() }}
    />,
  );
}

/** Am iPad-Aufbau (jsdom): Die Zeile der Übersicht öffnet den Bereich rechts – der Zustand kommt hier von außen. */
function zeigeBereich(bereich: 'verwaltung' | 'gottesdienst', isAdmin = true): void {
  render(
    <Settings
      site={{ ...DEFAULT_SITE_CONFIG, orgName: 'ECG Donrath' }}
      siteGeladen
      theme="light"
      themePref="system"
      setThemePref={vi.fn()}
      wakePref={false}
      onToggleWake={vi.fn()}
      isAdmin={isAdmin}
      canUseGlobalNotes={false}
      userName="Alwin Friesen"
      onLogout={vi.fn()}
      onReplayIntro={vi.fn()}
      seite={{ bereich, oeffnen: vi.fn(), zurueck: vi.fn() }}
    />,
  );
}

describe('„Einstellungen" in der ChurchTools-Erweiterung', () => {
  it('kein Abmelden, keine Update-Suche, kein Offline, kein Installieren', () => {
    zeige();
    expect(screen.queryByText('Abmelden')).toBeNull();
    expect(screen.queryByText('Update-Suche')).toBeNull();
    expect(screen.queryByText(/Als App installieren/)).toBeNull();
    expect(screen.getByRole('button', { name: /^Im Gottesdienst/ }).textContent).not.toContain(
      'Offline',
    );
  });

  it('unter „Im Gottesdienst“ fehlt das Offlinehalten', () => {
    zeigeBereich('gottesdienst');
    expect(screen.getByText('Display aktiv halten')).toBeTruthy();
    expect(screen.queryByText('Kommende Gottesdienste offline halten')).toBeNull();
  });

  /**
   * Seit 3b-4 gibt es die Verwaltung auch hier (Daten der Erweiterung) – aber nur, was wirkt: Der Name
   * kommt aus ChurchTools, die Abwesenheiten folgen erst (3b-3). Team-Notizen seit 3b-4b.
   */
  it('Verwaltung für Admins: Links, Standard-Ansicht, Anmerkungen – ohne Name und Termin-Arten', () => {
    zeigeBereich('verwaltung');
    expect(screen.getByText('Links verwalten')).toBeTruthy();
    expect(screen.getByText('Standard-Ansicht')).toBeTruthy();
    expect(screen.getByText('Anmerkungen')).toBeTruthy();
    expect(screen.queryByText('Organisation / Name')).toBeNull();
    expect(screen.queryByText('Termin-Arten')).toBeNull();
  });

  describe('Einrichtung (ER-5a)', () => {
    const zeile = () => screen.getByRole('button', { name: /^Einrichtung/ });

    it('einmal fertig, heute noch nicht geprüft: kein Etikett, auch kein grünes', async () => {
      zeigeBereich('verwaltung');
      await vi.waitFor(() => expect(kurzStand).toHaveBeenCalled());
      expect(await within(zeile()).findByText(/Prüfen, ob/)).toBeTruthy();
      expect(screen.queryByText('eingerichtet')).toBeNull();
      expect(screen.queryByText('offen')).toBeNull();
    });

    it.each<[string, PruefStand | Error, string | null]>([
      ['alles in Ordnung', liste('ok'), 'eingerichtet'],
      ['ein Recht fehlt', liste('fehlt'), 'offen'],
      ['nicht prüfbar', liste('nichtPruefbar'), null],
      ['eigene Rechte fehlen', { art: 'zugang', punkt: PUNKT }, 'offen'],
      ['ChurchTools antwortet nicht', new Error('weg'), null],
    ])('nach der Prüfung – %s', async (_name, ergebnis, etikett) => {
      if (ergebnis instanceof Error) ladePruefung.mockRejectedValue(ergebnis);
      else ladePruefung.mockResolvedValue(ergebnis);
      zeigeBereich('verwaltung');
      fireEvent.click(zeile());
      const fenster = await screen.findByRole('dialog', {}, { timeout: 4000 }); // wird nachgeladen
      await vi.waitFor(() => expect(ladePruefung).toHaveBeenCalled());
      fireEvent.click(await within(fenster).findByRole('button', { name: 'Fenster schließen' }));
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      for (const text of ['eingerichtet', 'offen'])
        expect(within(zeile()).queryAllByText(text)).toHaveLength(text === etikett ? 1 : 0);
    });

    it('nicht eingerichtet: „offen“ an der Zeile und schon in der Übersicht', async () => {
      kurzStand.mockResolvedValue('offen');
      zeigeBereich('verwaltung');
      expect(await within(zeile()).findByText('offen')).toBeTruthy();
      expect(
        within(screen.getByRole('button', { name: /^Verwaltung/ })).getByText('offen'),
      ).toBeTruthy();
    });

    it('ChurchTools antwortet nicht: die Zeile bleibt, behauptet aber nichts', async () => {
      kurzStand.mockRejectedValue(new Error('weg'));
      zeigeBereich('verwaltung');
      await vi.waitFor(() => expect(kurzStand).toHaveBeenCalled());
      expect(zeile()).toBeTruthy();
      expect(screen.queryByText('offen')).toBeNull();
      expect(screen.queryByText('eingerichtet')).toBeNull();
    });

    it('ohne Admin-Recht: keine Zeile, keine Abfrage', async () => {
      zeige(false);
      await Promise.resolve();
      expect(screen.queryByText('offen')).toBeNull();
      expect(screen.queryByRole('button', { name: /^Einrichtung/ })).toBeNull();
      expect(kurzStand).not.toHaveBeenCalled();
    });
  });

  it('der eine Hinweis mit „Mehr erfahren" zur Projektseite', () => {
    zeige();
    expect(screen.getByText('Erweiterung für ChurchTools')).toBeTruthy();
    expect(screen.getByText('Mehr erfahren').getAttribute('href')).toBe(PROJEKT_ADRESSE);
  });

  it('was es gibt, bleibt: Aussehen und Einführung', () => {
    zeige();
    expect(screen.getByText('Erscheinungsbild')).toBeTruthy();
    expect(screen.getByText('Einführung ansehen')).toBeTruthy();
  });
});
