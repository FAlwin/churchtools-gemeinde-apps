// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import { ladeLage } from './einrichtungDaten';
import type { Verlassen } from './EinteilungReiter';

vi.mock('./start', () => ({ ladeStart: vi.fn() }));
// Die Veranstaltungsseite als Attrappe: Ein Knopf meldet „archiviert“ – wie „Verwalten → Löschen“.
const zurueckholen = vi.fn().mockResolvedValue(undefined);
vi.mock('./VeranstaltungSeite', () => ({
  VeranstaltungSeite: ({
    reiter,
    onGeaendert,
    verlassen,
  }: {
    reiter?: string;
    onGeaendert: (a: { text: string; rueckgaengig: () => Promise<void> }, weg: boolean) => void;
    verlassen: Verlassen;
  }) => (
    <>
      <p>Reiter: {reiter ?? 'je nach Stand'}</p>
      <button
        type="button"
        onClick={() =>
          onGeaendert({ text: '„X“ ist im Archiv.', rueckgaengig: zurueckholen }, true)
        }
      >
        archivieren
      </button>
      <button type="button" onClick={() => verlassen.onGeaendert(true)}>
        etwas ändern
      </button>
      {verlassen.frage && <button onClick={verlassen.onWeiter}>trotzdem weiter</button>}
    </>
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
vi.mock('./einrichtungDaten', () => ({ ladeLage: vi.fn() }));
vi.mock('./Assistent', () => ({
  FRAGE_ZUGRIFF: 0,
  FRAGE_TEAMS: 1,
  Assistent: ({ onSchliessen }: { onSchliessen: (gelaufen: boolean) => void }) => (
    <>
      <p>Assistent offen</p>
      <button onClick={() => onSchliessen(true)}>Assistent zu</button>
    </>
  ),
}));
vi.mock('./Pruefung', () => ({ Pruefung: () => <p>Prüfliste</p> }));
const lage = vi.mocked(ladeLage);
/** Eingerichtet, die Person hat keine Rechte zum Einrichten. */
const LAGE = {
  einstellungen: true,
  alleAblagen: true,
  darfAnlegen: false,
  verwalten: false,
  angefangen: false,
};
const nachweisEinstiegMock = vi.mocked(nachweisEinstieg);
// Die Seite „Nachweise“ selbst prüft `NachweisSeite.test.tsx`; hier zählt, welche Ansicht die Adresse ihr gibt.
vi.mock('./NachweisSeite', () => ({
  NachweisSeite: ({
    filter,
    onFilter,
    onZurueck,
  }: {
    filter: string;
    onFilter: (f: string) => void;
    onZurueck: () => void;
  }) => (
    <div>
      <button type="button" onClick={onZurueck}>
        Zurück zur Übersicht
      </button>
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

// Welcher Reiter offen ist, steht in der Adresse – jeder Test fängt wieder auf Start an.
afterEach(() => {
  vi.useRealTimers();
  window.location.hash = '';
});

beforeEach(() => {
  adresse.mockResolvedValue('https://anmeldung.beispiel.de/');
  admin.mockResolvedValue(false);
  nachweisEinstiegMock.mockResolvedValue(null);
  lage.mockResolvedValue(LAGE);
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
    // „Deine Gruppen“ steht seit Paket A3 im Reiter „Veranstaltungen“, nicht auf Start.
    expect(screen.queryByRole('region', { name: 'Deine Gruppen' })).toBeNull();
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Bereiche' })).getByRole('button', {
        name: 'Veranstaltungen',
      }),
    );
    const zeilen = (await screen.findAllByRole('listitem')).map((z) => z.textContent);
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

  it('Einteilung (H4): eigene Adresse; mit offenen Änderungen fragt sie vor dem Weggehen', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    window.location.hash = '#/v/91/einteilung';
    render(<App />);
    expect(await screen.findByText('Reiter: einteilung')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'etwas ändern' }));
    window.location.hash = '#/v/91/anmeldungen';
    const weiter = await screen.findByRole('button', { name: 'trotzdem weiter' });
    expect(window.location.hash).toBe('#/v/91/einteilung');
    fireEvent.click(weiter);
    expect(await screen.findByText('Reiter: anmeldungen')).toBeTruthy();
  });

  it('Nachweise (N1b, A3): der Reiter „Nachweise“ gibt es nur, wenn der Einstieg etwas liefert – die Zeile dort öffnet #/nachweise/arten', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    const erst = render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    const nav = () => screen.getByRole('navigation', { name: 'Bereiche' });
    expect(within(nav()).queryByRole('button', { name: 'Nachweise' })).toBeNull();
    // Auch die Adresse allein macht ihn nicht auf.
    window.location.hash = '#/nachweise';
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Nachweise' })).toBeNull();
    window.location.hash = '';
    erst.unmount();

    nachweisEinstiegMock.mockResolvedValue({ darfEinrichten: false, arten: [] });
    render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    // Auf Start steht die Karte nicht mehr (A3) – sie wohnt im Reiter „Nachweise“.
    expect(screen.queryByRole('heading', { name: 'Nachweise' })).toBeNull();
    fireEvent.click(within(nav()).getByRole('button', { name: 'Nachweise' }));
    expect(window.location.hash).toBe('#/nachweise');
    expect(await screen.findByRole('heading', { name: 'Nachweise' })).toBeTruthy();
    // Die ganze Zeile „Führungszeugnis & Co.“ ist der Knopf (E24, B7).
    fireEvent.click(screen.getByRole('button', { name: /Führungszeugnis/ }));
    expect(window.location.hash).toBe('#/nachweise/arten');
  });

  it('Nachweise (N2a): #/nachweise/arten = alle, #/nachweise/aufmerksam = „Braucht Aufmerksamkeit“; der Umschalter ändert die Adresse', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    ladenUebersicht.mockResolvedValue(LEER);
    window.location.hash = '#/nachweise/arten';
    const a = render(<App />);
    expect(await screen.findByText('Seite Nachweise: alle')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ansicht wechseln' }));
    expect(window.location.hash).toBe('#/nachweise/aufmerksam');
    expect(await screen.findByText('Seite Nachweise: aufmerksam')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ansicht wechseln' }));
    expect(window.location.hash).toBe('#/nachweise/arten');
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

  it('Nachweise (A3b): der Reiter trägt die Zahl der Themen, die auf dich warten – ohne Themen keine Zahl', async () => {
    laden.mockResolvedValue({ vorname: 'Alwin', gemeinde: null, gruppen: [] });
    nachweisEinstiegMock.mockResolvedValue({ darfEinrichten: false, arten: [] });
    ladenUebersicht.mockResolvedValue({
      ...LEER,
      hinweise: [{ art: 'nachweise', v: { id: 5, name: 'Camp' } as never, n: 2 }],
    });
    const mit = render(<App />);
    const nav = () => screen.getByRole('navigation', { name: 'Bereiche' });
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(within(nav()).getByRole('button', { name: 'Nachweise, 1 brauchen dich' })).toBeTruthy();
    mit.unmount();

    ladenUebersicht.mockResolvedValue(LEER);
    render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(within(nav()).getByRole('button', { name: 'Nachweise' })).toBeTruthy();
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
    expect(await screen.findByText(/fehlt der Gruppentyp „Anmeldung“/)).toBeTruthy();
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

  it('Admin: Reiter „Start“ · „Veranstaltungen“ · „Einstellungen“ (letzter), der Reiter öffnet das Fenster; „Neue Veranstaltung“ bleibt im Kopf', async () => {
    admin.mockResolvedValue(true);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
    const nav = screen.getByRole('navigation', { name: 'Bereiche' });
    expect(
      within(nav)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Start', 'Veranstaltungen', 'Einstellungen']);
    expect(screen.getAllByRole('button', { name: 'Einstellungen' })).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Neue Veranstaltung/ })).toBeTruthy();
    fireEvent.click(within(nav).getByRole('button', { name: 'Einstellungen' }));
    expect(await screen.findByRole('dialog', { name: 'Einstellungen der Gemeinde' })).toBeTruthy();
  });

  it('ohne Admin-Recht: kein Reiter „Einstellungen“, aber Start und Veranstaltungen', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Einstellungen' })).toBeNull();
    const nav = screen.getByRole('navigation', { name: 'Bereiche' });
    expect(
      within(nav)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Start', 'Veranstaltungen']);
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
  it('eingerichtet, Admin: Anleitung zur Adresse und „Einstellungen“; keine Übersicht, kein Anlegen', async () => {
    admin.mockResolvedValue(true);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Jetzt noch die Adresse' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Einstellungen öffnen' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Einstellungen$/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Neue Veranstaltung/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Veranstaltungen' })).toBeNull();
  });
  it('eingerichtet, ohne Admin-Recht: nur der Hinweis, wer die Adresse einträgt', async () => {
    render(<App />);
    expect(await screen.findByText(/Ein Gruppen-Admin trägt sie/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Einstellungen/ })).toBeNull();
  });

  const NEU = { ...LAGE, einstellungen: false, alleAblagen: false };
  it('neu, mit beiden Rechten: „Einrichten“ öffnet den Assistenten; der Reiter „Einstellungen“ ist da', async () => {
    lage.mockResolvedValue({ ...NEU, darfAnlegen: true, verwalten: true });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Einrichten' }));
    expect(screen.getByText('Assistent offen')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Einstellungen$/ })).toBeTruthy();
  });
  it('Assistent in einer Pause geschlossen: keine Fehlerseite, danach „Weiter einrichten“', async () => {
    lage.mockResolvedValue({ ...NEU, darfAnlegen: true, verwalten: true });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Einrichten' }));
    vi.useFakeTimers();
    laden.mockRejectedValueOnce(new ChurchToolsBremst(20_000));
    lage.mockResolvedValue({ ...LAGE, darfAnlegen: true, verwalten: true, angefangen: true });
    fireEvent.click(screen.getByRole('button', { name: 'Assistent zu' }));
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByRole('button', { name: 'Einrichten' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    vi.useRealTimers();
    expect(screen.getByRole('button', { name: 'Weiter einrichten' })).toBeTruthy();
  });
  it('angefangen: „Weiter einrichten“', async () => {
    lage.mockResolvedValue({ ...LAGE, verwalten: true, angefangen: true });
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Weiter einrichten' })).toBeTruthy();
  });
  it.each([
    [
      '„Kategorien erstellen“ fehlt',
      { verwalten: true },
      /kannst du dir in der Rechteverwaltung von ChurchTools/,
    ],
    ['„Berechtigungen verwalten“ fehlt', { darfAnlegen: true }, /Bitte jemanden/],
  ])('nur eines der zwei Rechte (%s): beide genannt, kein „Einrichten“', async (_, teil, satz) => {
    lage.mockResolvedValue({ ...NEU, ...teil });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Dir fehlt noch ein Recht' })).toBeTruthy();
    expect(screen.getByText(/^Kategorien erstellen/)).toBeTruthy();
    expect(screen.getByText('Berechtigungen verwalten')).toBeTruthy();
    expect(screen.getByText(satz)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Einrichten' })).toBeNull();
  });
  it('ohne beide Rechte: ein klarer Satz mit beiden Möglichkeiten und dem Weg', async () => {
    lage.mockResolvedValue(NEU);
    render(<App />);
    expect(
      await screen.findByText(/noch nicht eingerichtet, oder dir fehlt.*„Einrichtung“/),
    ).toBeTruthy();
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
    // Direkt in eine Veranstaltung geöffnet (Lesezeichen): zurück in den Reiter „Veranstaltungen“.
    expect(window.location.hash).toBe('#/veranstaltungen');
    const vorher = laden.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await waitFor(() => expect(laden.mock.calls.length).toBeGreaterThan(vorher));
    expect(await screen.findByText('Rückgängig gemacht.')).toBeTruthy();
    expect(zurueckholen).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Rückgängig' })).toBeNull();
  });
});

describe('Reiter der Startseite in der Adresse (Paket A3, Fund 8)', () => {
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
  const nav = () => screen.getByRole('navigation', { name: 'Bereiche' });

  it('ein Reiterklick setzt die Adresse; Start hat keine; „Hallo …“ steht nur auf Start', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Als Nächstes' })).toBeTruthy();
    fireEvent.click(within(nav()).getByRole('button', { name: 'Veranstaltungen' }));
    expect(window.location.hash).toBe('#/veranstaltungen');
    expect(await screen.findByRole('region', { name: 'Deine Gruppen' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Hallo Alwin' })).toBeNull();
    fireEvent.click(within(nav()).getByRole('button', { name: 'Start' }));
    expect(window.location.hash).toBe('');
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
  });

  it('die Adresse #/veranstaltungen öffnet gleich den Reiter (Neuladen, Lesezeichen)', async () => {
    window.location.hash = '#/veranstaltungen';
    render(<App />);
    expect(await screen.findByRole('region', { name: 'Deine Gruppen' })).toBeTruthy();
  });

  it('„Neue Veranstaltung“ ist auch im Reiter „Veranstaltungen“ erreichbar', async () => {
    window.location.hash = '#/veranstaltungen';
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Neue Veranstaltung/ }));
    expect(await screen.findByRole('combobox', { name: 'Gehört zur Gruppe' })).toBeTruthy();
  });

  it('Zurück aus einer Veranstaltung führt in den Reiter, von dem man kam', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
    // Von Start (z. B. „Als Nächstes“) in eine Veranstaltung – zurück auf Start …
    window.location.hash = '#/v/91';
    fireEvent.click(await screen.findByRole('button', { name: 'archivieren' }));
    expect(await screen.findByRole('heading', { name: 'Hallo Alwin' })).toBeTruthy();
    expect(window.location.hash).toBe('');
    // … aus dem Reiter „Veranstaltungen“ zurück dorthin.
    fireEvent.click(within(nav()).getByRole('button', { name: 'Veranstaltungen' }));
    expect(await screen.findByRole('region', { name: 'Deine Gruppen' })).toBeTruthy();
    window.location.hash = '#/v/91';
    fireEvent.click(await screen.findByRole('button', { name: 'archivieren' }));
    expect(await screen.findByRole('region', { name: 'Deine Gruppen' })).toBeTruthy();
    expect(window.location.hash).toBe('#/veranstaltungen');
  });

  it('Zurück von der Nachweis-Seite führt in den Reiter „Nachweise“', async () => {
    nachweisEinstiegMock.mockResolvedValue({ darfEinrichten: false, arten: [] });
    window.location.hash = '#/nachweise';
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Führungszeugnis/ }));
    expect(window.location.hash).toBe('#/nachweise/arten');
    expect(await screen.findByText('Seite Nachweise: alle')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück zur Übersicht' }));
    expect(window.location.hash).toBe('#/nachweise');
    expect(await screen.findByRole('heading', { name: 'Nachweise' })).toBeTruthy();
  });
});
