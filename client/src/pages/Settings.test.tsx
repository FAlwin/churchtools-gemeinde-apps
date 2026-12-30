// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Fragment, StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent, within, waitFor, act } from '@testing-library/react';
import { DEFAULT_SITE_CONFIG, type SiteConfig } from '@shared/types/index';
import { speicherFehler } from '../utils/speicherFehler';

/**
 * **„Einstellungen" (früher „Mehr") – was die Seite tut, festgehalten VOR dem Aufteilen** (#407, 23.09.2026).
 *
 * `Settings.tsx` hatte 623 Zeilen und keinen einzigen Test. Diese Tests wurden gegen den alten Stand
 * geschrieben und dort grün gesehen; danach wurde die Seite in Bereiche geschnitten. Sie halten fest,
 * was ein Umbau still verändern könnte: welche Bereiche wem erscheinen, dass jede Schalter-Zeile
 * über Zeile UND Schalter genau einmal schaltet, dass die Verwaltungs-Fenster sich öffnen und ihre
 * Entwürfe mit dem gespeicherten Stand beginnen, und dass „Speichern" nur bei einer Änderung kommt.
 */
const speichern = vi.fn();
vi.mock('../hooks/useSiteConfig', () => ({
  useUpdateSiteConfig: () => ({ mutate: speichern, isPending: false, isError: false }),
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
const autoOffline = vi.fn();
vi.mock('../services/offlineAuto', () => ({
  isOfflineAutoEnabled: () => false,
  setOfflineAutoEnabled: (v: boolean) => autoOffline(v),
}));
const teilen = vi.fn();
vi.mock('../hooks/useSharing', () => ({
  useSharing: () => ({ enabled: false, error: null, toggle: teilen }),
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
// Die Update-Suche hat ihren eigenen Test (`UpdateSuche.test.tsx`) – hier braucht sie keinen Service Worker.
vi.mock('../components/UpdateSuche', () => ({ UpdateSuche: () => <div>Update-Suche</div> }));

const { Settings } = await import('./Settings');
const { useEinstellungenSeite } = await import('../hooks/useEinstellungenSeite');
type Props = Omit<Parameters<typeof Settings>[0], 'seite'>;
/** Die Seite mit dem echten Zustand „welcher Bereich ist offen“, wie in `App`. */
function MitSeite(p: Props) {
  const seite = useEinstellungenSeite();
  return (
    <>
      <button onClick={seite.zurueck}>Reiter erneut</button>
      <Settings {...p} seite={seite} />
    </>
  );
}
/** Am Handy ist `matchMedia` wahr, sonst (jsdom ohne `matchMedia`) gilt der Aufbau für iPad/Rechner. */
function alsHandy() {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}
/** Öffnet einen Bereich über seine Zeile in der Übersicht. */
function bereich(name: string) {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}`) }));
}

const SITE: SiteConfig = {
  ...DEFAULT_SITE_CONFIG,
  orgName: 'ECG Donrath',
  links: [{ id: 'a', label: 'Liederliste', url: 'https://example.org', showOnLogin: false }],
  musicianGroupIds: [1],
  noteRoles: [],
};

function zeige(
  p: {
    isAdmin?: boolean;
    canUseGlobalNotes?: boolean;
    siteGeladen?: boolean;
    /** Zusätzliche Eigenschaften, die die Seite NICHT mehr kennt (alte Aufrufer) – sie müssen wirkungslos bleiben. */
    alt?: object;
    streng?: boolean;
  } = {},
) {
  const onToggleWake = vi.fn();
  const onLogout = vi.fn();
  const onReplayIntro = vi.fn();
  const Huelle = p.streng ? StrictMode : Fragment;
  render(
    <Huelle>
      <QueryClientProvider client={new QueryClient()}>
        <MitSeite
          site={SITE}
          siteGeladen={p.siteGeladen ?? true}
          theme="light"
          themePref="system"
          setThemePref={vi.fn()}
          wakePref={false}
          onToggleWake={onToggleWake}
          isAdmin={p.isAdmin ?? false}
          canUseGlobalNotes={p.canUseGlobalNotes ?? false}
          userName="Alwin Friesen"
          onLogout={onLogout}
          onReplayIntro={onReplayIntro}
          {...p.alt}
        />
      </QueryClientProvider>
    </Huelle>,
  );
  return { onToggleWake, onLogout, onReplayIntro };
}

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, '');
});
afterEach(() => vi.unstubAllGlobals());

describe('Einstellungen – Aufbau', () => {
  it('zeigt Überschrift, Gemeinde, Konto, die Bereiche und am iPad „Aussehen“', () => {
    zeige();
    expect(screen.getByRole('button', { name: /^Aussehen/ }).getAttribute('aria-current')).toBe(
      'true',
    );
    expect(
      screen.getByRole('button', { name: /^Liedblatt/ }).getAttribute('aria-current'),
    ).toBeNull();
    expect(screen.getByRole('heading', { name: 'Einstellungen' })).toBeTruthy();
    expect(screen.getByText('ECG Donrath')).toBeTruthy();
    expect(screen.getByText('Angemeldet als Alwin Friesen')).toBeTruthy();
    for (const name of [
      'Aussehen',
      'Liedblatt',
      'Blättern und Tippen',
      'Im Gottesdienst',
      'Weitere Angebote',
    ]) {
      expect(screen.getByRole('button', { name: new RegExp(`^${name}`) })).toBeTruthy();
    }
    expect(screen.getByRole('heading', { name: 'Aussehen' })).toBeTruthy();
    expect(screen.getByText('Erscheinungsbild')).toBeTruthy();
    bereich('Weitere Angebote');
    expect(screen.getByRole('link', { name: 'Liederliste' })).toBeTruthy();
  });

  it('zeigt Verwaltung und Team-Notizen nur, wer sie darf', () => {
    zeige();
    expect(screen.queryByRole('button', { name: /^Verwaltung/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Team-Notizen/ })).toBeNull();
  });

  it('die Verwaltung erst mit GELADENEN Einstellungen – sonst übernähmen ihre Fenster die Vorgaben', () => {
    zeige({ isAdmin: true, siteGeladen: false });
    expect(screen.queryByRole('button', { name: /^Verwaltung/ })).toBeNull();
    expect(
      screen.getByText(/Die Verwaltung erscheint, sobald die Einstellungen geladen sind/),
    ).toBeTruthy();
  });

  it('zeigt beides mit den Rechten dazu', () => {
    zeige({ isAdmin: true, canUseGlobalNotes: true });
    expect(screen.getByRole('button', { name: /^Verwaltung/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Team-Notizen/ })).toBeTruthy();
  });

  it('jede Zeile der Übersicht sagt, was eingestellt ist', () => {
    localStorage.clear();
    zeige();
    expect(screen.getByRole('button', { name: /^Aussehen/ }).textContent).toContain(
      'App: Auto · Blatt: Hell',
    );
    expect(screen.getByRole('button', { name: /^Blättern und Tippen/ }).textContent).toContain(
      'Blättern',
    );
    bereich('Blättern und Tippen');
    fireEvent.click(screen.getByRole('button', { name: 'Scrollen' }));
    // Die Liste links zieht sofort nach.
    expect(screen.getByRole('button', { name: /^Blättern und Tippen/ }).textContent).toContain(
      'Scrollen',
    );
    localStorage.clear();
  });
});

describe('Einstellungen – Unterseiten am Handy', () => {
  beforeEach(() => alsHandy());

  it('zeigt erst nur die Übersicht, eine Zeile öffnet die Unterseite, „‹ Einstellungen“ führt zurück', async () => {
    zeige();
    expect(screen.queryByText('Erscheinungsbild')).toBeNull();
    expect(screen.getByText('Einführung ansehen')).toBeTruthy();
    bereich('Aussehen');
    expect(screen.getByRole('heading', { name: 'Aussehen' })).toBeTruthy();
    expect(screen.getByText('Erscheinungsbild')).toBeTruthy();
    expect(screen.queryByText('Einführung ansehen')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Einstellungen$/ }));
    await waitFor(() => expect(screen.getByText('Einführung ansehen')).toBeTruthy());
    expect(screen.queryByText('Erscheinungsbild')).toBeNull();
  });

  it('die Zurück-Taste (popstate) führt zur Übersicht', async () => {
    zeige();
    bereich('Liedblatt');
    expect(screen.getByText('Lieder öffnen mit')).toBeTruthy();
    window.history.back();
    await waitFor(() => expect(screen.queryByText('Lieder öffnen mit')).toBeNull());
    expect(screen.getByText('Einführung ansehen')).toBeTruthy();
  });

  it('der erneute Tipp auf den Reiter schließt die Unterseite und baut den Verlaufseintrag ab', async () => {
    zeige();
    bereich('Liedblatt');
    fireEvent.click(screen.getByRole('button', { name: 'Reiter erneut' }));
    expect(screen.queryByText('Lieder öffnen mit')).toBeNull();
    await waitFor(() => expect(window.history.state?.einstellungenBereich).toBeUndefined());
  });
});

describe('Einstellungen – ein Bereich ohne Recht', () => {
  it('ein gemerkter Bereich, den man nicht sehen darf, zeigt am Handy die Übersicht', () => {
    alsHandy();
    window.history.replaceState({ einstellungenBereich: 'verwaltung' }, '');
    zeige();
    expect(screen.getByRole('button', { name: /^Aussehen/ })).toBeTruthy();
    expect(screen.queryByText('Links verwalten')).toBeNull();
  });

  it('am iPad steht dann „Aussehen“ offen', () => {
    window.history.replaceState({ einstellungenBereich: 'verwaltung' }, '');
    zeige();
    expect(screen.getByRole('heading', { name: 'Aussehen' })).toBeTruthy();
    expect(screen.queryByText('Links verwalten')).toBeNull();
  });
});

describe('Einstellungen – was nicht wirkt, ist ausgeblendet', () => {
  it('Aufleuchten, Sprungleiste und Weiterschalten gibt es nur bei „Scrollen“', () => {
    localStorage.clear();
    zeige();
    bereich('Blättern und Tippen');
    expect(screen.queryByRole('button', { name: /Sprungleiste am Rand/ })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Weiterschalten' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Scrollen' }));
    expect(screen.getByRole('button', { name: /Sprungleiste am Rand/ })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Weiterschalten' })).toBeTruthy();
    localStorage.clear();
  });

  it('„Ablauf darstellen“ und „Eigene Einträge“ bleiben auch bei „Wie im Text“ (ein Lied kann „Wie gesungen“ sein)', () => {
    localStorage.clear();
    zeige();
    bereich('Liedblatt');
    expect(screen.getByRole('group', { name: 'Ablauf darstellen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Eigene Einträge auch im Blatt/ })).toBeTruthy();
  });
});

describe('Einstellungen – keine Arbeitsseiten (R13)', () => {
  it('die Ablaufvorlagen sind nicht mehr hier, sondern im „⋯“ der Termine – weder Abschnitt noch Zeile', () => {
    // Auch wenn die App noch `onVorlagen` reichte (alter Aufruf): Die Seite hat dafür nichts mehr – sonst käme die Zeile zurück.
    zeige({ isAdmin: true, canUseGlobalNotes: true, alt: { onVorlagen: vi.fn() } });
    expect(screen.queryByText('Abläufe')).toBeNull();
    expect(screen.queryByText('Ablaufvorlagen')).toBeNull();
    expect(document.querySelector('[data-tour="ablaufvorlagen"]')).toBeNull();
  });
});

describe('Einstellungen – Schalter-Zeilen schalten genau einmal, über Zeile ODER Schalter', () => {
  it('sagt den Zustand an – ein Knopf mit aria-pressed, kein Knopf im Knopf', () => {
    zeige();
    bereich('Im Gottesdienst');
    const schalter = screen.getByRole('button', { name: 'Display aktiv halten' });
    expect(schalter.getAttribute('aria-pressed')).toBe('false');
    expect(schalter.querySelector('button')).toBeNull();
  });

  it('Display aktiv halten', () => {
    const { onToggleWake } = zeige();
    bereich('Im Gottesdienst');
    fireEvent.click(screen.getByText('Display aktiv halten'));
    fireEvent.click(screen.getByRole('button', { name: 'Display aktiv halten' }));
    expect(onToggleWake).toHaveBeenCalledTimes(2);
  });

  it('Kommende Gottesdienste offline halten', () => {
    zeige();
    bereich('Im Gottesdienst');
    fireEvent.click(screen.getByRole('button', { name: 'Kommende Gottesdienste offline halten' }));
    expect(autoOffline).toHaveBeenCalledTimes(1);
    expect(autoOffline).toHaveBeenCalledWith(true);
  });

  it('Meine Anmerkungen teilen', () => {
    zeige({ canUseGlobalNotes: true });
    bereich('Team-Notizen');
    fireEvent.click(screen.getByText('Meine Anmerkungen teilen'));
    fireEvent.click(screen.getByRole('button', { name: 'Meine Anmerkungen teilen' }));
    expect(teilen).toHaveBeenCalledTimes(2);
  });
});

describe('Einstellungen – Liedansicht (#551)', () => {
  beforeEach(() => localStorage.removeItem('worship:liedansicht'));

  it('zeigt „Blättern" gewählt und merkt sich „Scrollen" auf diesem Gerät', () => {
    zeige();
    bereich('Blättern und Tippen');
    const gruppe = screen.getByRole('group', { name: 'Liedansicht' });
    const blaettern = gruppe.querySelector('button[aria-pressed="true"]');
    expect(blaettern?.textContent).toBe('Blättern');
    fireEvent.click(screen.getByRole('button', { name: 'Scrollen' }));
    expect(screen.getByRole('button', { name: 'Scrollen' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(localStorage.getItem('worship:liedansicht')).toBe('scrollen');
  });

  it('OS2: „Teil für Teil“ – drei Einstellungen dieses Geräts, bei „Scrollen“ unter der Liedansicht', async () => {
    const { getTeilFuerTeil, teilFuerTeilVergessen } = await import('../utils/devicePrefs');
    localStorage.clear();
    teilFuerTeilVergessen();
    zeige();
    bereich('Blättern und Tippen');
    fireEvent.click(screen.getByRole('button', { name: 'Scrollen' }));
    const leuchten = screen.getByRole('button', { name: /Nach dem Sprung aufleuchten/ });
    const leiste = screen.getByRole('button', { name: /Sprungleiste am Rand/ });
    expect(leuchten.getAttribute('aria-pressed')).toBe('true');
    expect(leiste.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(leuchten);
    fireEvent.click(leiste);
    fireEvent.click(screen.getByRole('button', { name: 'Sofort' }));
    expect(getTeilFuerTeil()).toEqual({
      aufleuchten: false,
      sprungleiste: false,
      weiterschalten: 'sofort',
    });
    expect(leuchten.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText(/„Sofort“ wirkt über Apple TV oft ruhiger/)).toBeTruthy();
    localStorage.clear();
    teilFuerTeilVergessen();
  });

  it('#1221: „Ablauf darstellen“ steht auf „Dezent“ und wählt Kürzel und Groß', async () => {
    const { ablaufSchrift, setAblaufSchrift } = await import('../utils/eigenerAblauf');
    setAblaufSchrift('dezent');
    zeige();
    bereich('Liedblatt');
    const gruppe = screen.getByRole('group', { name: 'Ablauf darstellen' });
    expect(gruppe.querySelector('button[aria-pressed="true"]')?.textContent).toBe('Dezent');
    fireEvent.click(screen.getByRole('button', { name: 'Groß' }));
    expect(ablaufSchrift()).toBe('gross');
    fireEvent.click(screen.getByRole('button', { name: 'Kürzel' }));
    expect(ablaufSchrift()).toBe('kuerzel');
    expect(gruppe.querySelector('button[aria-pressed="true"]')?.textContent).toBe('Kürzel');
    setAblaufSchrift('dezent');
  });

  it('#1216: „Eigener Ablauf“ steht auf „Wie im Text“ und wählt jede der drei Stufen', async () => {
    const { ablaufAnzeige, setAblaufVorgabe } = await import('../utils/eigenerAblauf');
    setAblaufVorgabe('text');
    zeige();
    bereich('Liedblatt');
    const gruppe = screen.getByRole('group', { name: 'Eigener Ablauf' });
    expect(gruppe.querySelector('button[aria-pressed="true"]')?.textContent).toBe('Wie im Text');
    fireEvent.click(screen.getByRole('button', { name: 'Wie gesungen' }));
    expect(ablaufAnzeige()).toBe('gesungen');
    fireEvent.click(screen.getByRole('button', { name: 'Mit Ablaufhinweis' }));
    expect(ablaufAnzeige()).toBe('hinweis');
    expect(gruppe.querySelector('button[aria-pressed="true"]')?.textContent).toBe(
      'Mit Ablaufhinweis',
    );
    setAblaufVorgabe('text');
  });
});

describe('Einstellungen – Hilfe und Konto', () => {
  it('Einführung und Abmelden rufen ihre Aktion', () => {
    const { onReplayIntro, onLogout } = zeige();
    fireEvent.click(screen.getByText('Einführung ansehen'));
    fireEvent.click(screen.getByText('Abmelden'));
    expect(onReplayIntro).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe('Einstellungen – Verwaltung', () => {
  it('„Organisation / Name" öffnet mit dem gespeicherten Namen und speichert den neuen', () => {
    zeige({ isAdmin: true });
    bereich('Verwaltung');
    fireEvent.click(screen.getByText('Organisation / Name'));
    const feld = screen.getByPlaceholderText<HTMLInputElement>('z. B. Meine Gemeinde');
    expect(feld.value).toBe('ECG Donrath');
    fireEvent.change(feld, { target: { value: 'ECG Lohmar' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(speichern.mock.calls[0][0]).toMatchObject({ orgName: 'ECG Lohmar' });
  });

  it('„Liedblatt: Logo zeigen" (19.10.2026): an, ein Tipp speichert „aus" für die Gemeinde', () => {
    zeige({ isAdmin: true });
    bereich('Verwaltung');
    const zeile = screen.getByRole('button', { name: /^Logo zeigen/ });
    expect(zeile.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(zeile);
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(speichern.mock.calls[0][0]).toMatchObject({
      orgName: 'ECG Donrath',
      liedblattLogo: false,
    });
  });

  it('scheitert das Speichern des Logo-Schalters, steht darunter warum', () => {
    const fehler = new Error('Netz weg');
    speichern.mockImplementationOnce((_cfg: unknown, o?: { onError?: (e: unknown) => void }) =>
      o?.onError?.(fehler),
    );
    zeige({ isAdmin: true });
    bereich('Verwaltung');
    fireEvent.click(screen.getByRole('button', { name: /^Logo zeigen/ }));
    expect(screen.getByText(speicherFehler(fehler))).toBeTruthy();
  });

  it('Links und Termin-Arten öffnen ihr Fenster', () => {
    zeige({ isAdmin: true });
    bereich('Verwaltung');
    fireEvent.click(screen.getByText('Links verwalten'));
    expect(screen.getByText('Links-Verwaltung')).toBeTruthy();
    fireEvent.click(screen.getByText('Termin-Arten'));
    expect(screen.getByText('Termin-Arten-Verwaltung')).toBeTruthy();
  });

  it('Gruppen-Zuweisung beginnt mit dem gespeicherten Stand; „Speichern" erst nach einer Änderung', () => {
    zeige({ isAdmin: true });
    bereich('Verwaltung');
    fireEvent.click(screen.getByText('Anmerkungen', { selector: 'span' }));
    fireEvent.click(screen.getByText('Gruppen-Zuweisung'));

    expect(screen.getByRole('checkbox', { name: /Musikteam/ }).getAttribute('aria-checked')).toBe(
      'true',
    );
    expect(screen.getByRole('checkbox', { name: /Technik/ }).getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(screen.queryByRole('button', { name: /^Speichern/ })).toBeNull();

    fireEvent.click(screen.getByRole('checkbox', { name: /Technik/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern (2 Gruppen)' }));
    expect(speichern.mock.calls[0][0]).toMatchObject({ musicianGroupIds: [1, 2] });
  });

  it('Rollen-Zuweisung speichert die angehakte Rolle je Gruppe', () => {
    zeige({ isAdmin: true });
    bereich('Verwaltung');
    fireEvent.click(screen.getByText('Anmerkungen', { selector: 'span' }));
    fireEvent.click(screen.getByText('Rollen-Zuweisung'));
    fireEvent.click(screen.getByRole('checkbox', { name: /Leitung/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(speichern.mock.calls[0][0]).toMatchObject({ noteRoles: [{ groupId: 1, roles: [9] }] });
  });
});

describe('Einstellungen – Liedblatt hell/dunkel (OS3)', () => {
  it('steht unter „Aussehen“ auf „Hell“ und merkt sich „Dunkel“ auf diesem Gerät', () => {
    localStorage.removeItem('worship:blatt');
    zeige();
    const gruppe = screen.getByRole('group', { name: 'Liedblatt' });
    expect(gruppe.querySelector('button[aria-pressed="true"]')?.textContent).toBe('Hell');
    fireEvent.click(within(gruppe).getByRole('button', { name: 'Dunkel' }));
    expect(
      within(gruppe).getByRole('button', { name: 'Dunkel' }).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(localStorage.getItem('worship:blatt')).toBe('dunkel');
    localStorage.removeItem('worship:blatt');
  });
});

describe('Einstellungen – Live mitschalten (LK2)', () => {
  it('ist zuerst aus und merkt sich „an“ auf diesem Gerät', () => {
    localStorage.removeItem('worship:live-mitschalten');
    zeige();
    bereich('Im Gottesdienst');
    const schalter = screen.getByRole('button', { name: /^Live mitschalten/ });
    expect(schalter.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(schalter);
    expect(schalter.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('worship:live-mitschalten')).toBe('1');
    localStorage.removeItem('worship:live-mitschalten');
  });
});

describe('Einstellungen – vom breiten Fenster auf Handybreite gedreht', () => {
  /** `matchMedia`, das sich während des Tests umstellen lässt. */
  function drehbar() {
    let schmal = false;
    const hoerer = new Set<() => void>();
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return schmal;
      },
      addEventListener: (_: string, f: () => void) => hoerer.add(f),
      removeEventListener: (_: string, f: () => void) => hoerer.delete(f),
    }));
    return (s: boolean) => {
      schmal = s;
      act(() => hoerer.forEach((f) => f()));
    };
  }

  it('holt den Verlaufseintrag genau einmal nach, „Zurück“ führt zur Übersicht (StrictMode)', async () => {
    const drehe = drehbar();
    const push = vi.spyOn(window.history, 'pushState');
    zeige({ streng: true });
    bereich('Liedblatt');
    expect(push).not.toHaveBeenCalled();
    drehe(true);
    expect(push).toHaveBeenCalledTimes(1);
    expect(window.history.state).toEqual({ einstellungenBereich: 'liedblatt' });
    drehe(false);
    drehe(true);
    expect(push).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /^Aussehen/ })).toBeNull();
    act(() => window.history.back());
    await waitFor(() => expect(screen.getByRole('button', { name: /^Aussehen/ })).toBeTruthy());
  });
});
