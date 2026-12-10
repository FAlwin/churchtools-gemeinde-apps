// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { ChurchToolsBremst } from '@ui/ct/verbindung';
import { App } from './App';
import { fehlerZustand } from './zustand';
import { NichtUebernommen } from './einrichten';
import { datumText } from './anzeige';
import { tagAusIso } from '@shared/ct/zeit';
import { ladeStart } from './start';
import { ladeUebersicht, type Uebersicht } from './veranstaltungen';
import { anlegenMoeglich, istGruppenAdmin } from './einrichten';
import { gemeindeEinstellungen } from './gemeinde';
import { nachweisEinstieg } from './nachweisArten';

vi.mock('./start', () => ({ ladeStart: vi.fn() }));
// Die Veranstaltungsseite als Attrappe: Ein Knopf meldet „archiviert“ – wie „Verwalten → Löschen“.
const zurueckholen = vi.fn().mockResolvedValue(undefined);
vi.mock('./VeranstaltungSeite', () => ({
  VeranstaltungSeite: ({
    onGeaendert,
  }: {
    onGeaendert: (a: { text: string; rueckgaengig: () => Promise<void> }, weg: boolean) => void;
  }) => (
    <button
      type="button"
      onClick={() => onGeaendert({ text: '„X“ ist im Archiv.', rueckgaengig: zurueckholen }, true)}
    >
      archivieren
    </button>
  ),
}));
vi.mock('./veranstaltungen', () => ({ ladeUebersicht: vi.fn() }));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  anlegenMoeglich: vi.fn(),
  anmeldungsArt: vi.fn().mockResolvedValue(5),
  istGruppenAdmin: vi.fn().mockResolvedValue(false),
}));
vi.mock('./gemeinde', () => ({ gemeindeEinstellungen: vi.fn() }));
// Der Einstieg „Nachweise“ (N1b) liest ChurchTools – hier gibt es ihn (oder nicht) auf Zuruf.
vi.mock('./nachweisArten', () => ({ nachweisEinstieg: vi.fn() }));
const nachweisEinstiegMock = vi.mocked(nachweisEinstieg);
// Die Seite „Nachweise“ selbst prüft `NachweisSeite.test.tsx`; hier zählt, welche Ansicht die Adresse ihr gibt.
vi.mock('./NachweisSeite', () => ({
  NachweisSeite: ({ filter, onFilter }: { filter: string; onFilter: (f: string) => void }) => (
    <div>
      <span>Seite Nachweise: {filter}</span>
      <button type="button" onClick={() => onFilter(filter === 'alle' ? 'aufmerksam' : 'alle')}>
        Ansicht wechseln
      </button>
    </div>
  ),
}));
const gemeinde = vi.mocked(gemeindeEinstellungen);
/** Die Adresse der Formular-Seite in den Einstellungen der Gemeinde (A6-2; seit A7-2 mit den Zahlarten geladen). */
const adresse = {
  mockResolvedValue: (formularAdresse: string | null) =>
    gemeinde.mockResolvedValue({ neuePersonen: null, formularAdresse, zahlarten: ['Überweisung'] }),
};
const admin = vi.mocked(istGruppenAdmin);
const laden = vi.mocked(ladeStart);
const ladenUebersicht = vi.mocked(ladeUebersicht);
const anlegen = vi.mocked(anlegenMoeglich);

const LEER: Uebersicht = {
  einteilung: { anstehend: [], entwuerfe: [], vorbei: [] },
  hinweise: [],
  offen: new Map(),
  verborgen: new Map(),
};

beforeEach(() => {
  adresse.mockResolvedValue('https://anmeldung.beispiel.de/');
  admin.mockResolvedValue(false);
  nachweisEinstiegMock.mockResolvedValue(null);
});

describe('App der Anmeldungen (#474, #480)', () => {
  beforeEach(() => anlegen.mockResolvedValue({ artId: 5, teamIds: [] }));

  it('zeigt Gruß, App-Name (ohne Gemeinde) und die Gruppen mit Leitung/Mitglied', async () => {
    laden.mockResolvedValue({
      vorname: 'Alwin',
      gemeinde: 'Evangeliumschristen- Gemeinde e.V.',
      gruppen: [
        { id: 9, name: 'Lobpreisteam', leitung: true },
        { id: 7, name: 'Technik', leitung: false },
      ],
    });
    ladenUebersicht.mockResolvedValue(LEER);
    render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    // Der Gemeindename steht nur in der ChurchTools-Leiste, nicht im Kopf (R8/E24, B8b).
    expect(screen.queryByText(/Evangeliumschristen- Gemeinde e\.V\./)).toBeNull();
    expect(screen.getByText('Anmeldungen')).toBeTruthy();
    // Neben dem Gruß steht das heutige Datum („Di, 13.10.2026“) – über den gemeinsamen Rahmen.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(screen.getByText(datumText(tagAusIso(new Date().toISOString(), zone)))).toBeTruthy();
    const zeilen = screen.getAllByRole('listitem').map((z) => z.textContent);
    expect(zeilen).toEqual(['Lobpreisteamnichts geplantLeitung', 'Techniknichts geplantMitglied']);
    // Die Übersicht wird mit genau den Gruppen der Person geladen.
    // Dazu die Gruppenart (A5: erkennt Veranstaltungen, deren Einstellungen überschrieben wurden).
    expect(ladenUebersicht).toHaveBeenCalledWith(
      [
        { id: 9, name: 'Lobpreisteam', leitung: true },
        { id: 7, name: 'Technik', leitung: false },
      ],
      expect.any(Date),
      5,
    );
  });

  it('Nachweise (N1b): die Karte gibt es nur, wenn der Einstieg etwas liefert – und „Öffnen“ geht zu #/nachweise', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    const erst = render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Nachweise' })).toBeNull();
    erst.unmount();

    nachweisEinstiegMock.mockResolvedValue({ darfEinrichten: false, arten: [] });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Nachweise' })).toBeTruthy();
    // Die ganze Zeile „Führungszeugnis & Co.“ ist der Knopf (E24, B7).
    fireEvent.click(screen.getByRole('button', { name: /Führungszeugnis/ }));
    expect(window.location.hash).toBe('#/nachweise');
    window.location.hash = '';
  });

  it('Nachweise (N2a): #/nachweise = alle, #/nachweise/aufmerksam = „Braucht Aufmerksamkeit“; der Umschalter ändert die Adresse', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    window.location.hash = '#/nachweise';
    const a = render(<App />);
    expect(await screen.findByText('Seite Nachweise: alle')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ansicht wechseln' }));
    expect(window.location.hash).toBe('#/nachweise/aufmerksam');
    expect(await screen.findByText('Seite Nachweise: aufmerksam')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ansicht wechseln' }));
    expect(window.location.hash).toBe('#/nachweise');
    a.unmount();

    window.location.hash = '#/nachweise/aufmerksam';
    render(<App />);
    expect(await screen.findByText('Seite Nachweise: aufmerksam')).toBeTruthy();
    window.location.hash = '';
  });

  it('Nachweise nicht lesbar (null): die Startseite bleibt ganz, nur die Karte fehlt', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    nachweisEinstiegMock.mockResolvedValue(null);
    render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Führungszeugnis/ })).toBeNull();
  });

  it('keine Gruppen → erklärt, warum', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    render(<App />);
    expect(await screen.findByText(/Du bist in keiner Gruppe/)).toBeTruthy();
  });

  it('Übersicht scheitert vorübergehend → „Erneut versuchen" lädt beides neu', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockRejectedValueOnce(new ApiError(502, 'x')).mockResolvedValueOnce(LEER);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(laden).toHaveBeenCalledTimes(2);
    expect(ladenUebersicht).toHaveBeenCalledTimes(2);
  });
});

describe('fehlerZustand – die Zweige einzeln', () => {
  it('abgemeldet (401) → kein „Erneut versuchen", sondern neu anmelden', () => {
    expect(fehlerZustand(new ApiError(401, ''))).toMatchObject({ nochmal: false });
  });
  it('Bremse, 5xx und Netzfehler → vorübergehend, mit „Erneut versuchen"', () => {
    for (const e of [
      new ChurchToolsBremst(5000),
      new ApiError(504, ''),
      new TypeError('Failed to fetch'),
    ]) {
      expect(fehlerZustand(e)).toMatchObject({
        nochmal: true,
        text: expect.stringContaining('antwortet gerade nicht'),
      });
    }
  });
  it('nicht übernommen (A3) → genau das, NICHT „antwortet gerade nicht“, obwohl es ein 502 ist', () => {
    expect(fehlerZustand(new NichtUebernommen('die Freigabe'))).toMatchObject({
      text: expect.stringContaining('nicht übernommen'),
      nochmal: true,
    });
  });
  it('anderer Fehler (z. B. fehlendes Recht) → die Meldung von ChurchTools', () => {
    expect(fehlerZustand(new ApiError(403, 'Keine ausreichende Berechtigung.'))).toMatchObject({
      text: 'Keine ausreichende Berechtigung.',
    });
  });
});

describe('Anlegen auf der Startseite (A3, #486)', () => {
  const START = {
    vorname: 'Alwin',
    gemeinde: null,
    gruppen: [
      { id: 9, name: 'Lobpreisteam', leitung: true },
      { id: 7, name: 'Technik', leitung: false },
    ],
  };
  it('„Neue Veranstaltung“ nur, wenn man in einem Team anlegen darf – und nur mit diesen Teams', async () => {
    laden.mockResolvedValue(START);
    ladenUebersicht.mockResolvedValue(LEER);
    anlegen.mockResolvedValue({ artId: 5, teamIds: [7] });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Neue Veranstaltung/ }));
    const auswahl = await screen.findByRole('combobox', { name: 'Gehört zur Gruppe' });
    expect([...auswahl.querySelectorAll('option')].map((o) => o.textContent)).toEqual(['Technik']);
    expect(anlegen).toHaveBeenCalledWith([9, 7]);
  });
  it('am Handy (R3): „Neue Veranstaltung“ ist das schwebende Plus, kein grünes Quadrat im Kopf', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('max-width'),
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      laden.mockResolvedValue(START);
      ladenUebersicht.mockResolvedValue(LEER);
      anlegen.mockResolvedValue({ artId: 5, teamIds: [7] });
      render(<App />);
      const plus = await screen.findByRole('button', { name: 'Neue Veranstaltung' });
      expect(plus.className).toMatch(/plus/);
      expect(plus.className).not.toMatch(/(^|[\s_])neu([\s_]|$)/);
      fireEvent.click(plus);
      expect(await screen.findByRole('combobox', { name: 'Gehört zur Gruppe' })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it('ohne Anlege-Recht kein Knopf; fehlt die Gruppenart, sagt die Seite es', async () => {
    laden.mockResolvedValue(START);
    ladenUebersicht.mockResolvedValue(LEER);
    anlegen.mockResolvedValue({ artId: null, teamIds: [] });
    render(<App />);
    expect(await screen.findByText(/fehlt die Gruppenart „Anmeldung“/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Neue Veranstaltung/ })).toBeNull();
  });
  it('lädt das Anlegen-Recht neben der Übersicht, nicht davor (Fund 22)', async () => {
    laden.mockResolvedValue(START);
    ladenUebersicht.mockClear();
    ladenUebersicht.mockResolvedValue(LEER);
    let freigeben: (x: Awaited<ReturnType<typeof anlegenMoeglich>>) => void = () => {};
    anlegen.mockReturnValue(new Promise((r) => (freigeben = r)));
    render(<App />);
    // Die Übersicht startet, obwohl das Anlegen-Recht noch aussteht – mit der Gruppenart von `anmeldungsArt`.
    await waitFor(() =>
      expect(ladenUebersicht).toHaveBeenCalledWith(expect.anything(), expect.any(Date), 5),
    );
    expect(screen.queryByText('Hallo Alwin')).toBeNull();
    freigeben({ artId: 5, teamIds: [7] });
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
  });
});

describe('Kopf: „Einstellungen“ als letzter Reiter (E24, B8b)', () => {
  const START = {
    vorname: 'Alwin',
    gemeinde: null,
    gruppen: [{ id: 7, name: 'Technik', leitung: true }],
  };
  beforeEach(() => {
    laden.mockResolvedValue(START);
    ladenUebersicht.mockResolvedValue(LEER);
    anlegen.mockResolvedValue({ artId: 5, teamIds: [7] });
  });

  it('Admin: Reiter „Start“ · „Einstellungen“ (letzter), der Reiter öffnet das Fenster; „Neue Veranstaltung“ bleibt im Kopf', async () => {
    admin.mockResolvedValue(true);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Bereiche' });
    expect(
      within(nav)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Start', 'Einstellungen']);
    expect(screen.getAllByRole('button', { name: 'Einstellungen' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Neue Veranstaltung/ })).toBeTruthy();
    fireEvent.click(within(nav).getByRole('button', { name: 'Einstellungen' }));
    expect(await screen.findByRole('dialog', { name: 'Einstellungen der Gemeinde' })).toBeTruthy();
  });

  it('ohne Admin-Recht: kein Reiter „Einstellungen“, keine Leiste', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Einstellungen' })).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Bereiche' })).toBeNull();
  });
});

describe('Erst einrichten: ohne Adresse der Formular-Seite (A6-2)', () => {
  const START = {
    vorname: 'Alwin',
    gemeinde: null,
    gruppen: [{ id: 7, name: 'Technik', leitung: true }],
  };
  beforeEach(() => {
    laden.mockResolvedValue(START);
    ladenUebersicht.mockResolvedValue(LEER);
    anlegen.mockResolvedValue({ artId: 5, teamIds: [7] });
    adresse.mockResolvedValue(null);
  });
  it('Admin: Anleitung und „Einstellungen“; keine Übersicht, kein Anlegen', async () => {
    admin.mockResolvedValue(true);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Erst einrichten' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Einstellungen öffnen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Einstellungen$/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Neue Veranstaltung/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Veranstaltungen' })).toBeNull();
  });
  it('ohne Admin-Recht: nur der Hinweis, wer es einrichten muss', async () => {
    render(<App />);
    expect(await screen.findByText(/Ein Gruppen-Admin muss zuerst die Adresse/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Einstellungen/ })).toBeNull();
  });
});

describe('Leiste „Rückgängig“ über den Seitenwechsel (A4-Nachtrag)', () => {
  beforeEach(() => anlegen.mockResolvedValue({ artId: 5, teamIds: [] }));

  it('archiviert → Übersicht mit „Rückgängig“; danach lädt sie neu und bietet es NICHT noch einmal an', async () => {
    window.location.hash = '#/v/91';
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'archivieren' }));
    expect(await screen.findByText('„X“ ist im Archiv.')).toBeTruthy();
    expect(window.location.hash).toBe('');
    const vorher = laden.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await waitFor(() => expect(laden.mock.calls.length).toBeGreaterThan(vorher));
    expect(await screen.findByText('Rückgängig gemacht.')).toBeTruthy();
    expect(zurueckholen).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
  });
});
