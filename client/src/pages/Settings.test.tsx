// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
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

const { Settings } = await import('./Settings');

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
  } = {},
) {
  const onToggleWake = vi.fn();
  const onLogout = vi.fn();
  const onReplayIntro = vi.fn();
  render(
    <Settings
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
    />,
  );
  return { onToggleWake, onLogout, onReplayIntro };
}

beforeEach(() => vi.clearAllMocks());

describe('Einstellungen – Aufbau', () => {
  it('zeigt Überschrift, Gemeinde, Konto und die Links für alle', () => {
    zeige();
    expect(screen.getByRole('heading', { name: 'Einstellungen' })).toBeTruthy();
    expect(screen.getByText('ECG Donrath')).toBeTruthy();
    expect(screen.getByText('Angemeldet als Alwin Friesen')).toBeTruthy();
    expect(screen.getByText('Liederliste')).toBeTruthy();
  });

  it('zeigt Verwaltung und Team-Notizen nur, wer sie darf', () => {
    zeige();
    expect(screen.queryByText('Verwaltung')).toBeNull();
    expect(screen.queryByText('Team-Notizen')).toBeNull();
  });

  it('die Verwaltung erst mit GELADENEN Einstellungen – sonst übernähmen ihre Fenster die Vorgaben', () => {
    zeige({ isAdmin: true, siteGeladen: false });
    expect(screen.queryByText('Verwaltung')).toBeNull();
    expect(
      screen.getByText(/Die Verwaltung erscheint, sobald die Einstellungen geladen sind/),
    ).toBeTruthy();
  });

  it('zeigt beides mit den Rechten dazu', () => {
    zeige({ isAdmin: true, canUseGlobalNotes: true });
    expect(screen.getByText('Verwaltung')).toBeTruthy();
    expect(screen.getByText('Team-Notizen')).toBeTruthy();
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
    const schalter = screen.getByRole('button', { name: 'Display aktiv halten' });
    expect(schalter.getAttribute('aria-pressed')).toBe('false');
    expect(schalter.querySelector('button')).toBeNull();
  });

  it('Display aktiv halten', () => {
    const { onToggleWake } = zeige();
    fireEvent.click(screen.getByText('Display aktiv halten'));
    fireEvent.click(screen.getByRole('button', { name: 'Display aktiv halten' }));
    expect(onToggleWake).toHaveBeenCalledTimes(2);
  });

  it('Kommende Gottesdienste offline halten', () => {
    zeige();
    fireEvent.click(screen.getByRole('button', { name: 'Kommende Gottesdienste offline halten' }));
    expect(autoOffline).toHaveBeenCalledTimes(1);
    expect(autoOffline).toHaveBeenCalledWith(true);
  });

  it('Meine Anmerkungen teilen', () => {
    zeige({ canUseGlobalNotes: true });
    fireEvent.click(screen.getByText('Meine Anmerkungen teilen'));
    fireEvent.click(screen.getByRole('button', { name: 'Meine Anmerkungen teilen' }));
    expect(teilen).toHaveBeenCalledTimes(2);
  });
});

describe('Einstellungen – Liedansicht (#551)', () => {
  beforeEach(() => localStorage.removeItem('worship:liedansicht'));

  it('zeigt „Blättern" gewählt und merkt sich „Scrollen" auf diesem Gerät', () => {
    zeige();
    const gruppe = screen.getByRole('group', { name: 'Liedansicht' });
    const blaettern = gruppe.querySelector('button[aria-pressed="true"]');
    expect(blaettern?.textContent).toBe('Blättern');
    fireEvent.click(screen.getByRole('button', { name: 'Scrollen' }));
    expect(screen.getByRole('button', { name: 'Scrollen' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(localStorage.getItem('worship:liedansicht')).toBe('scrollen');
  });

  it('OS2: „Teil für Teil“ – drei Einstellungen dieses Geräts, gleich nach der Liedansicht', async () => {
    const { getTeilFuerTeil, teilFuerTeilVergessen } = await import('../utils/devicePrefs');
    localStorage.clear();
    teilFuerTeilVergessen();
    zeige();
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
    fireEvent.click(screen.getByText('Einführung nochmal ansehen'));
    fireEvent.click(screen.getByText('Abmelden'));
    expect(onReplayIntro).toHaveBeenCalledTimes(1);
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});

describe('Einstellungen – Verwaltung', () => {
  it('„Organisation / Name" öffnet mit dem gespeicherten Namen und speichert den neuen', () => {
    zeige({ isAdmin: true });
    fireEvent.click(screen.getByText('Organisation / Name'));
    const feld = screen.getByPlaceholderText<HTMLInputElement>('z. B. Meine Gemeinde');
    expect(feld.value).toBe('ECG Donrath');
    fireEvent.change(feld, { target: { value: 'ECG Lohmar' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(speichern.mock.calls[0][0]).toMatchObject({ orgName: 'ECG Lohmar' });
  });

  it('„Liedblatt: Logo zeigen" (19.10.2026): an, ein Tipp speichert „aus" für die Gemeinde', () => {
    zeige({ isAdmin: true });
    const zeile = screen.getByRole('button', { name: /Liedblatt: Logo zeigen/ });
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
    fireEvent.click(screen.getByRole('button', { name: /Liedblatt: Logo zeigen/ }));
    expect(screen.getByText(speicherFehler(fehler))).toBeTruthy();
  });

  it('Links und Termin-Arten öffnen ihr Fenster', () => {
    zeige({ isAdmin: true });
    fireEvent.click(screen.getByText('Links verwalten'));
    expect(screen.getByText('Links-Verwaltung')).toBeTruthy();
    fireEvent.click(screen.getByText('Abwesenheiten: Termin-Arten'));
    expect(screen.getByText('Termin-Arten-Verwaltung')).toBeTruthy();
  });

  it('Gruppen-Zuweisung beginnt mit dem gespeicherten Stand; „Speichern" erst nach einer Änderung', () => {
    zeige({ isAdmin: true });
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
    fireEvent.click(screen.getByText('Anmerkungen', { selector: 'span' }));
    fireEvent.click(screen.getByText('Rollen-Zuweisung'));
    fireEvent.click(screen.getByRole('checkbox', { name: /Leitung/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(speichern.mock.calls[0][0]).toMatchObject({ noteRoles: [{ groupId: 1, roles: [9] }] });
  });
});

describe('Einstellungen – Liedblatt hell/dunkel (OS3)', () => {
  it('steht unter „Darstellung“ auf „Hell“ und merkt sich „Dunkel“ auf diesem Gerät', () => {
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
    const schalter = screen.getByRole('button', { name: /^Live mitschalten/ });
    expect(schalter.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(schalter);
    expect(schalter.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('worship:live-mitschalten')).toBe('1');
    localStorage.removeItem('worship:live-mitschalten');
  });
});
