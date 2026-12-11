// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ablageBilderAus, type AblageBild } from '@shared/website/bilder';
import { LOGO_NAME, bildBenutzung, benutztText } from '@shared/website/bildBenutzung';
import type { Einstellungen } from '@shared/website/modell';
import type { WebsiteStand } from '@shared/website/speicher';
import { abschnitt, baustein, einstellungen, seite } from '@shared/website/website.testdaten';
import * as A from './bildablage';
import * as D from './daten';
import { Aussehen } from './Aussehen';
import { BILD_WEG } from './bildAuskunft';
import { BilderProvider } from './BilderProvider';
import { EinstellungenProvider } from './EinstellungenQuelle';
import { SPEICHER_VERZOEGERUNG_MS } from './einstellungenKontext';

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
}));
const d = vi.mocked(D);
const a = vi.mocked(A);

/**
 * Das Logo im Reiter „Aussehen“ (W4-3a): die Karte, das Fenster „Bild wählen“ darin, „Entfernen“, die Vorschau – und dass die
 * Zeile „Wird benutzt auf …“ das Logo „Logo“ nennt. Die Dateiliste kommt durch `ablageBilderAus`, die Benutzung durch die echte
 * `bildBenutzung` (nicht aus handgeschriebenen Literalen).
 */
const ORT = { modul: 7, kategorie: 20 };
const KATEGORIEN = { modul: 7, entwuerfe: 20, veroeffentlicht: 21 };
const ICH = { person: 1, name: 'Helene Wiebe', fenster: 'f1' };
const ABLAGE = { art: 'website-bilder' as const, fassung: 1 as const, kategorie: 951, seite: 's1' };
const hashZu = (id: number) => id.toString(16).padStart(8, '0').repeat(4);
const roh = (id: number, name: string, angelegt: string, w: number, h: number) => ({
  id,
  name,
  imageUrl: `https://ct.example/images/${id}/${hashZu(id)}`,
  imageMetadata: { width: w, height: h },
  size: 1000,
  meta: { createdDate: angelegt },
});
const LISTE: AblageBild[] = ablageBilderAus([
  roh(1, 'logo-alt.png', '2026-12-01T10:00:00Z', 600, 240),
  roh(2, 'logo-neu.png', '2026-12-11T09:11:33Z', 800, 300),
]);
const alt = LISTE.find((b) => b.name === 'logo-alt.png')!;
const neu = LISTE.find((b) => b.name === 'logo-neu.png')!;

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

const zeige = async (e: Einstellungen | null) => {
  server = { einstellungen: e };
  const s = stand(e);
  d.ladeWebsite.mockResolvedValue(s);
  render(
    <EinstellungenProvider ort={ORT} gemeinde="ECG" ich={ICH}>
      <BilderProvider ort={ORT} loeschen={KATEGORIEN}>
        <Aussehen />
      </BilderProvider>
    </EinstellungenProvider>,
  );
  await act(async () => {});
};

const karte = () => screen.getByRole('region', { name: 'Logo' });
const fenster = () => screen.getByRole('dialog', { name: 'Bild wählen' });
const srcdoc = () =>
  screen.getByTitle<HTMLIFrameElement>('Vorschau: Start').getAttribute('srcdoc') ?? '';
const warte = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const oeffnen = async (knopf: string) => {
  fireEvent.click(within(karte()).getByRole('button', { name: knopf }));
  await act(async () => {});
};
/** Im Fenster ein Bild wählen und übernehmen. */
const waehlenUndUebernehmen = async (name: string) => {
  fireEvent.click(within(fenster()).getByRole('button', { name }));
  fireEvent.click(within(fenster()).getByRole('button', { name: 'Übernehmen' }));
  await act(async () => {});
};
const adresse = (b: AblageBild) => `/images/${b.bild.id}?`;

beforeEach(() => {
  vi.useFakeTimers();
  gespeichertes = [];
  a.bilderLageLesen.mockReset().mockResolvedValue({ ablage: ABLAGE, bilder: LISTE, schriften: [] });
  a.bildLoeschen.mockReset();
  a.bildHochladen.mockReset();
  // Die echte Regel statt eines Literals: Der Stand, gegen den geprüft wird, ist der gespeicherte (hier: ohne Logo).
  d.ladeBenutzung
    .mockReset()
    .mockImplementation(async (_o, bildId, ausserdem, name) =>
      bildBenutzung(bildId, [stand(einstellungen())], ausserdem, name),
    );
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

describe('Karte „Logo“ – ohne Logo', () => {
  it('zeigt „Noch kein Logo“, den Namen der Gemeinde, „Logo wählen“ und den Tipp – nicht mehr den Platzhalter', async () => {
    await zeige(einstellungen({ name: 'ECG Donrath' }));
    const k = within(karte());
    expect(
      k.getByText('Steht oben links auf jeder Seite. Ohne Logo steht dort der Name der Gemeinde.'),
    ).toBeTruthy();
    expect(k.getByText('Noch kein Logo')).toBeTruthy();
    expect(k.getByText('Oben steht jetzt:')).toBeTruthy();
    expect(k.getByText('ECG Donrath')).toBeTruthy();
    expect(k.getByRole('button', { name: 'Logo wählen' })).toBeTruthy();
    expect(k.queryByRole('button', { name: 'Entfernen' })).toBeNull();
    expect(
      k.getByText(/Am besten ein PNG mit durchsichtigem Hintergrund\. SVG geht nicht/),
    ).toBeTruthy();
    expect(k.queryByText(/Hochladen der Bilder/)).toBeNull();
  });

  it('„Logo wählen“ öffnet „Bild wählen“ (Einzelwahl, ohne Bildbeschreibung); die Wahl wird gespeichert und die Karte zeigt Name und Maße', async () => {
    await zeige(einstellungen());
    await oeffnen('Logo wählen');
    const f = within(fenster());
    expect(f.getByRole('button', { name: 'logo-neu.png' })).toBeTruthy();
    expect(f.queryByLabelText(/Bildbeschreibung/)).toBeNull();
    await waehlenUndUebernehmen('logo-neu.png');
    expect(screen.queryByRole('dialog', { name: 'Bild wählen' })).toBeNull();

    // Die Vorschau zeichnet sofort – noch bevor gespeichert ist.
    expect(d.speichereEinstellungen).not.toHaveBeenCalled();
    expect(srcdoc()).toContain(adresse(neu));
    expect(srcdoc()).not.toContain('w-logo-name');

    await warte(SPEICHER_VERZOEGERUNG_MS);
    expect(gespeichertes.at(-1)?.logo).toEqual(neu.bild);
    const k = within(karte());
    expect(k.getByText('logo-neu.png')).toBeTruthy();
    expect(k.getByText('800 × 300')).toBeTruthy();
    expect(k.getByRole('button', { name: 'Ändern' })).toBeTruthy();
  });
});

describe('Karte „Logo“ – mit Logo', () => {
  it('zeigt Vorschau, Dateiname und Maße aus der Ablage; „Ändern“ tauscht das Logo', async () => {
    await zeige(einstellungen({ logo: alt.bild }));
    await act(async () => {});
    const k = within(karte());
    expect(k.getByText('logo-alt.png')).toBeTruthy();
    expect(k.getByText('600 × 240')).toBeTruthy();
    expect(k.queryByText('Noch kein Logo')).toBeNull();
    const bild = karte().querySelector('img')!;
    expect(bild.getAttribute('src')).toContain(`/images/${alt.bild.id}`);
    expect(srcdoc()).toContain(adresse(alt));

    await oeffnen('Ändern');
    await waehlenUndUebernehmen('logo-neu.png');
    await warte(SPEICHER_VERZOEGERUNG_MS);
    expect(gespeichertes.at(-1)?.logo).toEqual(neu.bild);
  });

  it('fehlt das Bild in der Ablage, steht der gewohnte Hinweis', async () => {
    await zeige(einstellungen({ logo: { id: '99/' + hashZu(99), breite: 10, hoehe: 10 } }));
    await act(async () => {});
    expect(within(karte()).getByText(BILD_WEG)).toBeTruthy();
  });

  it('„Entfernen“ nimmt das Logo aus den Einstellungen – die Datei bleibt (keine Löschanfrage), die Vorschau zeigt wieder den Namen', async () => {
    await zeige(einstellungen({ name: 'ECG Donrath', logo: alt.bild }));
    await act(async () => {});
    expect(srcdoc()).toContain(adresse(alt));
    fireEvent.click(within(karte()).getByRole('button', { name: 'Entfernen' }));
    await act(async () => {});
    expect(srcdoc()).not.toContain(adresse(alt));
    expect(srcdoc()).toContain('w-logo-name');
    await warte(SPEICHER_VERZOEGERUNG_MS);
    expect(gespeichertes.at(-1)).not.toBeNull();
    expect(gespeichertes.at(-1)?.logo).toBeUndefined();
    expect(within(karte()).getByText('Noch kein Logo')).toBeTruthy();
    expect(a.bildLoeschen).not.toHaveBeenCalled();
  });
});

describe('„Wird benutzt auf …“ im Fenster aus dem Aussehen', () => {
  it('nennt das gewählte Logo „Logo“ – nie „Dieser Baustein“ –, und genau einmal, auch wenn es schon gespeichert ist', async () => {
    // Der gespeicherte Stand kennt das Logo schon: Es steht dort UND als „ausserdem“ – die Aufzählung nennt es nur einmal.
    d.ladeBenutzung.mockImplementation(async (_o, bildId, ausserdem, name) =>
      bildBenutzung(bildId, [stand(einstellungen({ logo: alt.bild }))], ausserdem, name),
    );
    await zeige(einstellungen({ logo: alt.bild }));
    await oeffnen('Ändern');
    await warte(50); // die Benutzung wird frisch gelesen (useLaden)
    expect(within(fenster()).getByText(benutztText([LOGO_NAME]))).toBeTruthy();
    expect(within(fenster()).queryByText(/Dieser Baustein/)).toBeNull();
  });

  it('auch wenn der gespeicherte Stand das Logo noch nicht kennt, kommt „Logo“ nur über den Namen-Parameter', async () => {
    await zeige(einstellungen({ logo: alt.bild }));
    await oeffnen('Ändern');
    await warte(50); // die Benutzung wird frisch gelesen (useLaden)
    expect(within(fenster()).getByText(benutztText([LOGO_NAME]))).toBeTruthy();
    // der Aufruf trägt den Namen
    expect(d.ladeBenutzung).toHaveBeenCalledWith(KATEGORIEN, alt.bild.id, [alt.bild.id], LOGO_NAME);
  });
});

describe('„Löschen“ im Fenster aus dem Aussehen (nur Leitung – der Reiter ist ihr vorbehalten)', () => {
  it('das gewählte Logo selbst lässt sich nicht löschen; ein anderes freies Bild schon – die frische Prüfung vor dem Löschen trägt wieder den Namen „Logo“', async () => {
    // Die Ablage nach dem Löschen: das Bild ist weg. Die Regel (`pruefen`) ruft der Anbieter – hier wie in `ablageBildLoeschen`.
    const geprueft: string[] = [];
    a.bildLoeschen.mockImplementation(async (_ablage, bild, pruefen) => {
      const lage = await pruefen();
      geprueft.push(lage.art);
      return LISTE.filter((b) => b.bild.id !== bild.bild.id);
    });
    await zeige(einstellungen({ logo: alt.bild }));
    await oeffnen('Ändern');
    await warte(50);
    const loeschen = () => within(fenster()).getByRole('button', { name: 'Löschen' });
    expect(loeschen()).toHaveProperty('disabled', true); // das Logo steckt in „Logo“

    fireEvent.click(within(fenster()).getByRole('button', { name: 'logo-neu.png' }));
    await warte(50);
    expect(loeschen()).toHaveProperty('disabled', false);
    fireEvent.click(loeschen());
    const frage = screen.getByRole('alertdialog');
    d.ladeBenutzung.mockClear();
    fireEvent.click(within(frage).getByRole('button', { name: 'Löschen' }));
    await act(async () => {});
    expect(geprueft).toEqual(['frei']);
    // Die Prüfung beim Löschen nennt den Namen für das Logo im Aussehen – nicht die Vorgabe „Dieser Baustein“.
    expect(d.ladeBenutzung).toHaveBeenCalledWith(KATEGORIEN, neu.bild.id, [alt.bild.id], LOGO_NAME);
  });
});
