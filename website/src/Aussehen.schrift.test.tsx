// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { ablageSchriftenAus, type AblageSchrift } from '@shared/website/bilder';
import type { Einstellungen } from '@shared/website/modell';
import type { WebsiteStand } from '@shared/website/speicher';
import { abschnitt, baustein, einstellungen, seite } from '@shared/website/website.testdaten';
import * as A from './bildablage';
import * as D from './daten';
import { Aussehen } from './Aussehen';
import { BilderProvider } from './BilderProvider';
import { EinstellungenProvider } from './EinstellungenQuelle';
import { SPEICHER_VERZOEGERUNG_MS } from './einstellungenKontext';
import { SCHRIFT_PROBE } from './SchriftWaehlen';

vi.mock('./daten', () => ({
  ladeWebsite: vi.fn(),
  speichereEinstellungen: vi.fn(),
  beginneEinstellungen: vi.fn(),
  uebernimmEinstellungen: vi.fn(),
  beendeEinstellungen: vi.fn(),
  ladeBenutzung: vi.fn(),
}));
vi.mock('./bildablage', () => ({
  bilderLageLesen: vi.fn(),
  bilderNeuLesen: vi.fn(),
  bildHochladen: vi.fn(),
  bildLoeschen: vi.fn(),
  schriftHochladen: vi.fn(),
}));
// Die Datei einer eigenen Schrift holt `ctDatei` (nur Adressen der eigenen Instanz, mit der Sitzung): hier ein Nachbau.
const holen = vi.hoisted(() => vi.fn());
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDatei: holen,
}));
const d = vi.mocked(D);
const a = vi.mocked(A);

/**
 * Eigene Schriften im Reiter „Aussehen“ (W4-3b): das Fenster „Eigene Schrift“, die Gruppe „Eigene“ im Auswahlfeld, die Wirkung in
 * der Vorschau. Die Liste der Ablage kommt durch `ablageSchriftenAus` aus einer Dateiliste, wie ChurchTools sie liefert (nicht
 * aus handgeschriebenen Literalen).
 */
const ORT = { modul: 7, kategorie: 20 };
const ICH = { person: 1, name: 'Helene Wiebe', fenster: 'f1' };
const ABLAGE = { art: 'website-bilder' as const, fassung: 1 as const, kategorie: 951, seite: 's1' };
const BASIS = 'https://ct.example';
const woffEintrag = (id: number, name: string, angelegt: string) => ({
  id,
  name,
  fileUrl: `${BASIS}/?q=public/filedownload&id=${id}&filename=${name}`,
  type: 'file',
  size: 41_000,
  meta: { createdDate: angelegt },
});
const WOFF2_BYTES = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1, 2, 3, 4]);

const START = seite({
  id: 's',
  titel: 'Start',
  pfad: 'start',
  abschnitte: [
    abschnitt([baustein('ueberschrift', { id: 'u', text: 'Willkommen' })], { id: 'a0' }),
  ],
});
const stand = (e: Einstellungen | null = null): WebsiteStand => ({
  seiten: [START],
  menue: null,
  einstellungen: e,
  probleme: [],
  verwaist: 0,
  sperren: {},
  einstellungenSperre: null,
  status: {},
  staende: [],
});

let server: { einstellungen: Einstellungen | null };
let gespeichertes: (Einstellungen | null)[];
/** Was ChurchTools gerade in der Ablage führt. */
let schriftenInAblage: AblageSchrift[];

const zeige = async (e: Einstellungen | null = null) => {
  server = { einstellungen: e };
  d.ladeWebsite.mockResolvedValue(stand(e));
  render(
    <EinstellungenProvider ort={ORT} gemeinde="ECG" ich={ICH}>
      <BilderProvider ort={ORT}>
        <Aussehen />
      </BilderProvider>
    </EinstellungenProvider>,
  );
  await act(async () => {});
  await warte(50);
};

const fenster = () => screen.getByRole('dialog', { name: 'Eigene Schrift' });
const auswahl = (name: string) =>
  screen.getByLabelText<HTMLSelectElement>(name, { selector: 'select' });
const srcdoc = () =>
  screen.getByTitle<HTMLIFrameElement>('Vorschau: Start').getAttribute('srcdoc') ?? '';
const warte = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const waehle = async (feld: HTMLSelectElement, wert: string) => {
  await act(async () => {
    fireEvent.change(feld, { target: { value: wert } });
  });
  await warte(50);
};
const oeffnen = async (rolle = 'Text') => {
  await waehle(auswahl(rolle), '__eigene');
  await warte(50);
};
const hochladen = async (name: string) => {
  const eingabe = within(fenster()).getByTestId('schrift-datei');
  await act(async () => {
    fireEvent.change(eingabe, { target: { files: [new File(['wOF2'], name)] } });
  });
  await warte(50);
};
const nameFeld = () => within(fenster()).getByLabelText<HTMLInputElement>('Name der Schrift');
const uebernehmen = () =>
  within(fenster()).getByRole<HTMLButtonElement>('button', { name: 'Übernehmen' });

beforeEach(() => {
  vi.useFakeTimers();
  gespeichertes = [];
  schriftenInAblage = ablageSchriftenAus([
    woffEintrag(2563, 'Meine_Schrift.woff2', '2026-12-11T09:00:00Z'),
    woffEintrag(2562, 'Alte-Schrift.woff2', '2026-12-01T09:00:00Z'),
  ]);
  a.bilderLageLesen.mockReset().mockImplementation(async () => ({
    ablage: ABLAGE,
    bilder: [],
    schriften: schriftenInAblage,
  }));
  a.schriftHochladen.mockReset().mockImplementation(async (_ablage, datei) => {
    const neu = ablageSchriftenAus([woffEintrag(2570, datei.name, '2026-12-11T12:00:00Z')])[0];
    schriftenInAblage = [neu, ...schriftenInAblage];
    return { neu, bilder: [], schriften: schriftenInAblage };
  });
  holen.mockReset().mockImplementation(async () => new Blob([WOFF2_BYTES]));
  d.beginneEinstellungen.mockImplementation(async () => ({
    art: 'ok',
    einstellungen: server.einstellungen,
  }));
  d.uebernimmEinstellungen.mockImplementation(async () => ({
    art: 'ok',
    einstellungen: server.einstellungen,
  }));
  d.beendeEinstellungen.mockImplementation(async () => {});
  d.speichereEinstellungen.mockImplementation(async (_o, e) => {
    gespeichertes.push(e);
    server.einstellungen = e;
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('Auswahl „Eigene Schrift …“ öffnet das Fenster', () => {
  it('die Gruppe „Eigene“ hat zunächst nur „Eigene Schrift …“; das Fenster zeigt die Schriften der Ablage mit Probe und Dateiname – der alte Hinweistext ist weg', async () => {
    await zeige();
    const gruppe = [...auswahl('Text').querySelectorAll('optgroup')].find(
      (g) => g.label === 'Eigene',
    )!;
    expect([...gruppe.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Eigene Schrift …',
    ]);
    await oeffnen();
    const f = within(fenster());
    expect(f.getAllByRole('radio')).toHaveLength(2);
    expect(f.getByText('Meine_Schrift.woff2')).toBeTruthy();
    expect(f.getByText('Alte-Schrift.woff2')).toBeTruthy();
    expect(f.getAllByText(SCHRIFT_PROBE)).toHaveLength(2);
    expect(
      f.getByText(/Nur WOFF2-Dateien bis 1 MB\. Nur Schriften hochladen, die wir/),
    ).toBeTruthy();
    expect(f.getByRole('button', { name: 'Schrift hochladen' })).toBeTruthy();
    expect(f.getByText(/So heißt sie in der Auswahl\./)).toBeTruthy();
    expect(screen.queryByText(/mit dem Hochladen der Bilder hoch/)).toBeNull();
    // nichts gewählt → „Übernehmen“ gesperrt
    expect(uebernehmen().disabled).toBe(true);
  });

  it('eine leere Ablage: „Noch keine Schrift hochgeladen.“', async () => {
    schriftenInAblage = [];
    await zeige();
    await oeffnen();
    expect(within(fenster()).getByText('Noch keine Schrift hochgeladen.')).toBeTruthy();
  });

  it('keine Ablage eingerichtet: derselbe Hinweis wie bei „Bild wählen“', async () => {
    a.bilderLageLesen.mockImplementation(async () => ({ ablage: null, bilder: [], schriften: [] }));
    await zeige();
    await oeffnen();
    expect(within(fenster()).getByText(/Die Bildablage ist noch nicht eingerichtet/)).toBeTruthy();
  });

  it('Lesefehler der Liste: Meldung mit „Erneut versuchen“, das Lesen klappt danach', async () => {
    a.bilderLageLesen.mockRejectedValueOnce(new ApiError(504, 'x'));
    await zeige();
    await oeffnen();
    const erneut = within(fenster()).getByRole('button', { name: 'Erneut versuchen' });
    await act(async () => fireEvent.click(erneut));
    await warte(50);
    expect(within(fenster()).getAllByRole('radio')).toHaveLength(2);
  });
});

describe('Auswählen, Namen prüfen, Übernehmen', () => {
  it('eine Schrift anklicken füllt den Namen aus dem Dateinamen vor; „Übernehmen“ setzt sie als { art: eigene, name, datei } für die Rolle – gespeichert und in der Vorschau', async () => {
    await zeige();
    await oeffnen();
    fireEvent.click(within(fenster()).getByRole('radio', { name: /Meine_Schrift\.woff2/ }));
    expect(nameFeld().value).toBe('Meine Schrift');
    expect(uebernehmen().disabled).toBe(false);
    await act(async () => fireEvent.click(uebernehmen()));
    await warte(SPEICHER_VERZOEGERUNG_MS);
    expect(screen.queryByRole('dialog', { name: 'Eigene Schrift' })).toBeNull();
    const eigene = { art: 'eigene', name: 'Meine Schrift', datei: '2563' };
    // die erste Wahl gilt für Text UND Überschriften
    expect(gespeichertes.at(-1)?.schriften).toEqual({ text: eigene, ueberschrift: eigene });
    // die Vorschau trägt die interne Familie und lädt die Datei (als data:-Adresse)
    expect(srcdoc()).toContain("font-family:'w-eigen-2563'");
    expect(srcdoc()).toContain('url("data:font/woff2;base64,');
  });

  it('ein ungültiger Name sperrt „Übernehmen“ und nennt den Grund; ein leerer ebenfalls', async () => {
    await zeige();
    await oeffnen();
    fireEvent.click(within(fenster()).getByRole('radio', { name: /Meine_Schrift\.woff2/ }));
    fireEvent.change(nameFeld(), { target: { value: "x';}</style>" } });
    expect(uebernehmen().disabled).toBe(true);
    expect(within(fenster()).getByRole('alert').textContent).toMatch(/nur Buchstaben, Ziffern/);
    fireEvent.change(nameFeld(), { target: { value: '   ' } });
    expect(uebernehmen().disabled).toBe(true);
    expect(within(fenster()).getByRole('alert').textContent).toMatch(/Namen/);
    fireEvent.change(nameFeld(), { target: { value: 'Gemeinde-Schrift 2' } });
    expect(uebernehmen().disabled).toBe(false);
    expect(within(fenster()).queryByRole('alert')).toBeNull();
  });

  it('„Abbrechen“ ändert und speichert nichts', async () => {
    await zeige();
    await oeffnen();
    fireEvent.click(within(fenster()).getByRole('radio', { name: /Meine_Schrift\.woff2/ }));
    await act(async () =>
      fireEvent.click(within(fenster()).getByRole('button', { name: 'Abbrechen' })),
    );
    await warte(SPEICHER_VERZOEGERUNG_MS * 2);
    expect(screen.queryByRole('dialog', { name: 'Eigene Schrift' })).toBeNull();
    expect(d.speichereEinstellungen).not.toHaveBeenCalled();
    expect(d.beginneEinstellungen).not.toHaveBeenCalled();
    expect(auswahl('Text').value).toBe('');
  });
});

describe('Hochladen', () => {
  it('eine hochgeladene Schrift ist sofort gewählt, der Name aus dem Dateinamen vorbelegt (. und _ zu Leerzeichen)', async () => {
    await zeige();
    await oeffnen();
    await hochladen('Neue.Gemeinde_Schrift.woff2');
    expect(a.schriftHochladen).toHaveBeenCalledTimes(1);
    expect(within(fenster()).getAllByRole('radio')).toHaveLength(3);
    const radio = within(fenster()).getByRole<HTMLInputElement>('radio', {
      name: /Neue\.Gemeinde_Schrift\.woff2/,
    });
    expect(radio.checked).toBe(true);
    expect(nameFeld().value).toBe('Neue Gemeinde Schrift');
    await act(async () => fireEvent.click(uebernehmen()));
    await warte(SPEICHER_VERZOEGERUNG_MS);
    expect(gespeichertes.at(-1)?.schriften?.text).toEqual({
      art: 'eigene',
      name: 'Neue Gemeinde Schrift',
      datei: '2570',
    });
  });

  it('eine abgelehnte Datei (falsche Endung, zu groß): die Meldung steht im Fenster, die Auswahl bleibt, die Liste wird nicht neu gelesen', async () => {
    await zeige();
    await oeffnen();
    fireEvent.click(within(fenster()).getByRole('radio', { name: /Alte-Schrift\.woff2/ }));
    a.schriftHochladen.mockRejectedValueOnce(
      new ApiError(422, '„x.ttf“ ist keine WOFF2-Datei. Wandle die Schrift vorher in WOFF2 um.'),
    );
    const gelesen = a.bilderLageLesen.mock.calls.length;
    await hochladen('x.ttf');
    expect(within(fenster()).getByRole('alert').textContent).toMatch(/keine WOFF2-Datei/);
    expect(
      within(fenster()).getByRole<HTMLInputElement>('radio', { name: /Alte-Schrift\.woff2/ })
        .checked,
    ).toBe(true);
    expect(a.bilderLageLesen.mock.calls.length).toBe(gelesen);
  });

  it('ein Fehler beim Hochladen (504): Meldung, und die Liste wird leise neu gelesen – vielleicht ist sie doch angekommen', async () => {
    await zeige();
    await oeffnen();
    a.schriftHochladen.mockRejectedValueOnce(new ApiError(504, 'ChurchTools antwortet nicht.'));
    const gelesen = a.bilderLageLesen.mock.calls.length;
    await hochladen('y.woff2');
    expect(within(fenster()).getByRole('alert')).toBeTruthy();
    expect(a.bilderLageLesen.mock.calls.length).toBeGreaterThan(gelesen);
  });
});

describe('Zeilenschrift', () => {
  it('lässt sich eine Schrift nicht laden, steht in ihrer Zeile „Vorschau nicht verfügbar“ – wählbar bleibt sie', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    // Eigene Ziffern, denn der Zwischenspeicher der Erweiterung ist einer für die ganze Testdatei.
    schriftenInAblage = ablageSchriftenAus([
      woffEintrag(2581, 'Kaputte-Schrift.woff2', '2026-12-11T09:00:00Z'),
    ]);
    holen.mockImplementation(async () => {
      throw new ApiError(504, 'x');
    });
    await zeige();
    await oeffnen();
    const zeile = within(fenster())
      .getByRole('radio', { name: /Kaputte-Schrift\.woff2/ })
      .closest('label') as HTMLElement;
    expect(within(zeile).getByText('Vorschau nicht verfügbar')).toBeTruthy();
    fireEvent.click(within(zeile).getByRole('radio'));
    expect(nameFeld().value).toBe('Kaputte-Schrift');
    expect(uebernehmen().disabled).toBe(false);
  });
});

describe('Gruppe „Eigene“ im Auswahlfeld', () => {
  const E1 = { art: 'eigene', name: 'Meine Schrift', datei: '2563' } as const;
  const E2 = { art: 'eigene', name: 'Alte Schrift', datei: '2562' } as const;

  it('zeigt jede benutzte eigene Schrift einmal (über alle Rollen) als „Name (eigene Schrift)“, danach „Eigene Schrift …“ – und wer eine wählt, setzt sie direkt', async () => {
    await zeige(
      einstellungen({
        schriften: { text: E1, ueberschrift: E1, akzent: E2 },
      }),
    );
    const optionen = (rolle: string) =>
      [...auswahl(rolle).querySelectorAll('optgroup')]
        .find((g) => g.label === 'Eigene')!
        .querySelectorAll('option');
    expect([...optionen('Text')].map((o) => o.textContent)).toEqual([
      'Meine Schrift (eigene Schrift)',
      'Alte Schrift (eigene Schrift)',
      'Eigene Schrift …',
    ]);
    expect(auswahl('Text').value).toBe('eigene:2563');
    expect(auswahl('Handschrift-Zeile').value).toBe('eigene:2562');
    // direkt setzen, ohne Fenster – der Wert hängt an der Datei
    await waehle(auswahl('Überschriften'), 'eigene:2562');
    expect(screen.queryByRole('dialog', { name: 'Eigene Schrift' })).toBeNull();
    await warte(SPEICHER_VERZOEGERUNG_MS);
    expect(gespeichertes.at(-1)?.schriften).toEqual({ text: E1, ueberschrift: E2, akzent: E2 });
  });

  it('zwei eigene Schriften mit demselben Namen und verschiedenen Dateien bleiben getrennt wählbar', async () => {
    const gleichA = { art: 'eigene', name: 'Inter', datei: '2563' } as const;
    const gleichB = { art: 'eigene', name: 'Inter', datei: '2562' } as const;
    await zeige(einstellungen({ schriften: { text: gleichA, ueberschrift: gleichB } }));
    expect(auswahl('Text').value).toBe('eigene:2563');
    expect(auswahl('Überschriften').value).toBe('eigene:2562');
    await waehle(auswahl('Handschrift-Zeile'), 'eigene:2562');
    await warte(SPEICHER_VERZOEGERUNG_MS);
    expect(gespeichertes.at(-1)?.schriften?.akzent).toEqual(gleichB);
  });
});

describe('Vorschau', () => {
  it('eine gewählte eigene Schrift wirkt in der Vorschau: erst die Ersatzschrift, dann – sobald die Liste da ist – die Schrift als data:-Adresse; fehlt die Datei in der Liste, steht der leise Hinweis', async () => {
    schriftenInAblage = ablageSchriftenAus([
      woffEintrag(2590, 'Vorschau.woff2', '2026-12-11T09:00:00Z'),
    ]);
    const E = { art: 'eigene', name: 'Meine Schrift', datei: '2590' } as const;
    await zeige(einstellungen({ schriften: { text: E, ueberschrift: E } }));
    expect(srcdoc()).toContain("font-family:'w-eigen-2590'");
    expect(srcdoc()).toContain('url("data:font/woff2;base64,');
    expect(screen.queryByText(/Schrift fehlt/)).toBeNull();
    // geholt wird von der Adresse aus der Liste (nicht selbst gebaut), eine Datei einmal
    expect(holen).toHaveBeenCalledTimes(1);
    expect(holen).toHaveBeenCalledWith(schriftenInAblage[0].adresse);
  });

  it('(b) steht die Datei nicht in der fertig gelesenen Liste: „Schrift fehlt: <Name> – sie ist nicht mehr in der Ablage.“ – die Einstellungen bleiben', async () => {
    schriftenInAblage = [];
    const E = { art: 'eigene', name: 'Verlorene', datei: '2595' } as const;
    await zeige(einstellungen({ schriften: { text: E, ueberschrift: E } }));
    expect(
      screen.getByText('Schrift fehlt: Verlorene – sie ist nicht mehr in der Ablage.'),
    ).toBeTruthy();
    expect(srcdoc()).toContain('url("data:,")');
    expect(d.speichereEinstellungen).not.toHaveBeenCalled();
  });
});
