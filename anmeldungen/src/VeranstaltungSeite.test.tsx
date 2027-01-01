// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { ApiError } from '@ui/ct/fehler';
import { ZEITRAUM_ZU } from '@shared/anmeldung/vorbereiten';
import { VERLAUF_BLEIBT } from './anzeige';
import * as E from './einrichten';
import * as G from './gemeinde';
import * as FF from './formularFelder';
import * as EF from './einteilungsFeld';
import * as NP from './nachpruefung';
import * as MG from './mitglieder';
import * as ZA from './zahlung';
import * as AB from './ablaeufe';
import * as BZ from './bezahlungSpeichern';
import * as NA from './nachweisArten';
import * as VA from './vorlagenAblage';
import * as GZ from './begrenzungNachziehen';
import { ZAEHL_TAKT_MS } from './useZaehlTakt';
import { OHNE_EIGENEN_TEXT } from '@shared/anmeldung/ablaeufe';
import * as TP from '@ui/teilen/sharePdf';
import * as TF from '@ui/teilen/shareFile';
import * as QR from '@ui/teilen/qr';
import {
  e as eListe,
  mitglieder as mitgliederListe,
  stand as standListe,
} from '@shared/anmeldung/liste.testdaten';
import { anfrageRegelSpeichern } from './anfrageSchalter';
import { VeranstaltungSeite, type Reiter } from './VeranstaltungSeite';
import type { Aenderung } from './Rueckgaengig';
import { VORLAGEN_NICHT_EINGERICHTET } from '@shared/anmeldung/vorlagenAblage';
import { NeueVeranstaltung } from './NeueVeranstaltung';
import { fensterKnoepfe, knopfFolge } from '@ui/fenster/fenster.testutil';

vi.mock('./einrichten', async (original) => {
  const echt = await original<typeof import('./einrichten')>();
  return {
    ...echt,
    kopfVon: vi.fn(),
    ladeFuerWenStammdaten: vi.fn().mockResolvedValue(null),
    belegungNachziehen: vi.fn().mockResolvedValue(false),
    einstellungenVon: vi.fn(),
    anmeldungVon: vi.fn(),
    anfrageRegelVon: vi.fn(async () => ({ an: false, haelt: false })),
    darfVeranstaltungEinrichten: vi.fn(),
    darfAnmeldungenBearbeiten: vi.fn(),
    bestaetigungLautGruppe: vi.fn().mockResolvedValue(false),
    darfAblaeufeEinrichten: vi.fn(),
    darfEinladen: vi.fn().mockResolvedValue(false),
    gemeindeLogo: vi.fn().mockResolvedValue(null),
    anmeldungenIn: vi.fn(),
    terminNachziehen: vi.fn(),
    freigeben: vi.fn(),
    leitungsKandidaten: vi.fn(),
    meineId: vi.fn(),
    stammdaten: vi.fn(),
    anmeldenVorbereiten: vi.fn(),
    standardMailAn: vi.fn(),
    anmeldeBedingungen: vi.fn(),
    aendereEinstellungen: vi.fn(),
    speichereAnmeldung: vi.fn(),
    kalenderListe: vi.fn(),
    termineIn: vi.fn(),
    legeTerminAn: vi.fn(),
    legeVeranstaltungAn: vi.fn(),
    kopiereVeranstaltung: vi.fn(),
    veranstaltungenVon: vi.fn(),
    anmeldungenZahl: vi.fn(),
    teamVon: vi.fn(),
    istGruppenAdmin: vi.fn(),
    wiederherstellen: vi.fn(),
    aenderePreise: vi.fn(),
  };
});
const m = vi.mocked(E);
vi.mock('./anfrageSchalter', async (original) => ({
  ...(await original<typeof import('./anfrageSchalter')>()),
  anfrageRegelSpeichern: vi.fn(),
  zaehlungZumUmstellen: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
}));
vi.mock('./bezahlungSpeichern', () => ({ speichereBezahlung: vi.fn(), schlussPruefen: vi.fn() }));
const bz = vi.mocked(BZ);
vi.mock('./gemeinde', () => ({ gemeindeVorgaben: vi.fn() }));
vi.mock('./mailVorlage', async (original) => ({
  ...(await original<typeof import('./mailVorlage')>()),
  mailVorlagenLaden: vi.fn(async () => []),
}));
vi.mock('./ablaeufe', async (original) => ({
  ...(await original<typeof import('./ablaeufe')>()),
  ablaeufeEinrichten: vi.fn(),
  ablaeufeLesen: vi.fn(),
  ablaeufeAbgleichen: vi.fn(),
  ablaeufeNachholen: vi.fn(),
}));
const ab = vi.mocked(AB);
// N3b: Die Karte „Nachweise“ liest die Arten aus ChurchTools – hier nachgestellt (die Karte selbst: `NachweiseKarte.test.tsx`).
vi.mock('./nachweisArten', async (original) => ({
  ...(await original<typeof import('./nachweisArten')>()),
  nachweisArtenKurz: vi.fn(),
}));
const na = vi.mocked(NA);
// A5: eigene Vorlagen (Fenster „Neue Veranstaltung“) und „Als Vorlage speichern“ (⋯-Menü) – die Ablage selbst: `vorlagenAblage.test.ts`.
vi.mock('./vorlagenAblage', () => ({
  eigeneVorlagen: vi.fn().mockResolvedValue([]),
  entfernenRechte: vi.fn().mockResolvedValue({ ich: null, admin: false }),
  entferneVorlage: vi.fn(),
  alsVorlageSpeichern: vi.fn(),
}));
const va = vi.mocked(VA);
// G3: Speichern und Rückgängig laufen echt (gegen das nachgestellte `einrichten`), nur das Zählen nicht.
vi.mock('./begrenzungNachziehen', async (original) => ({
  ...(await original<typeof import('./begrenzungNachziehen')>()),
  begrenzungNachziehen: vi.fn(),
}));
const gz = vi.mocked(GZ);
const gm = vi.mocked(G);
// „Neue Veranstaltung“ legt danach die Spalten an (A5) – hier nicht Gegenstand.
// Freigeben zieht ältere Veranstaltungen nach (#597).
vi.mock('./formularFelder', () => ({
  felderAnlegen: vi.fn().mockResolvedValue(undefined),
  pflichtNachziehen: vi.fn().mockResolvedValue(undefined),
}));
const ff = vi.mocked(FF);
// A6-5c/A7-1: Mitglieder laden und nachprüfen – hier nachgestellt (gerechnet wird in `shared`, dort getestet).
vi.mock('./mitglieder', () => ({ ladeMitglieder: vi.fn().mockResolvedValue(null) }));
const mg = vi.mocked(MG);
// H4: Hat die Veranstaltung eine Einteilung? Hier nachgestellt; Bereich und Fenster: `EinteilungBereich.test.tsx`.
vi.mock('./einteilungsFeld', () => ({ einteilungsFelder: vi.fn() }));
vi.mock('./EinteilungBereich', () => ({
  EinteilungBereich: ({
    lage,
    mitglieder,
  }: {
    lage: { daten?: { feld: number }[] };
    mitglieder?: { mitglieder: unknown[] };
  }) => (
    <>
      <p>Einteilung, Feld {String(lage.daten?.[0]?.feld)}</p>
      {mitglieder && <p>Stand ist da</p>}
    </>
  ),
  EinteilenStart: ({ onFertig }: { onFertig: (feld: number) => void }) => (
    <button onClick={() => onFertig(77)}>Einteilung angelegt</button>
  ),
}));
const ef = vi.mocked(EF);
vi.mock('./nachpruefung', () => ({ nachpruefungAus: vi.fn() }));
const np = vi.mocked(NP);
const STAND = { mitglieder: [], absagen: [], verlaufGekuerzt: false };
// A7-2: Zahlung schreiben – hier nur, ob die Seite danach richtig neu lädt.
vi.mock('./zahlung', () => ({
  zahlungSpeichern: vi.fn().mockResolvedValue(undefined),
  betragAendern: vi.fn(),
  betragWiederherstellen: vi.fn(),
}));
const za = vi.mocked(ZA);
vi.mock('@ui/teilen/sharePdf', () => ({ sharePdf: vi.fn(), downloadPdf: vi.fn() }));
const tp = vi.mocked(TP);
vi.mock('@ui/teilen/shareFile', async (original) => ({
  ...(await original<typeof import('@ui/teilen/shareFile')>()),
  shareOrDownload: vi.fn(),
}));
const tf = vi.mocked(TF);
// jsdom kann keine Leinwand – das PNG kommt nachgestellt, das Muster bleibt echt.
vi.mock('@ui/teilen/qr', async (original) => ({
  ...(await original<typeof import('@ui/teilen/qr')>()),
  qrPng: vi.fn(() => Promise.resolve(new Blob(['png'], { type: 'image/png' }))),
}));
const PRUEF_OK = {
  plaetze: { belegt: 9, wartend: 0, max: 10 },
  auswahl: null,
  betraege: [],
  geprueft: 3,
  bedingungen: [],
  ohneFormular: [],
  hinweise: 0,
};
const PRUEF_HINWEISE = {
  ...PRUEF_OK,
  plaetze: { belegt: 9, wartend: 2, max: 10 },
  betraege: [
    {
      grund: 'abweichend' as const,
      nr: 'K9P2XR',
      name: 'Erna Beispiel',
      personId: 7,
      gemeldetCent: 0,
      sollCent: 9000,
    },
    {
      grund: 'auswahl' as const,
      nr: '25QKHU',
      name: 'Erna Nummer',
      personId: 8,
      gemeldetCent: 1500,
      sollCent: null,
      auswahl: null,
    },
  ],
  hinweise: 3,
};

const ZONE = 'Europe/Berlin';

function stelle(
  darf: boolean,
  statusId = 2,
  einstellungen: Partial<OeffentlicheEinstellungen> = {},
) {
  m.kopfVon.mockResolvedValue({
    name: 'Gemeindeessen',
    statusId,
    bildUrl: null,
    fuerWen: { zielgruppeId: null, altersgruppeIds: [] },
    anfragen: { an: false, haelt: false },
  });
  m.einstellungenVon.mockResolvedValue({ ...neueEinstellungen('einfach'), ...einstellungen });
  m.anmeldungVon.mockResolvedValue({ maxPlaetze: null, warteliste: false, ab: null, bis: null });
  m.darfVeranstaltungEinrichten.mockResolvedValue(darf);
  m.darfAnmeldungenBearbeiten.mockResolvedValue(darf);
  m.aendereEinstellungen.mockResolvedValue(neueEinstellungen('einfach'));
  m.kalenderListe.mockResolvedValue([
    { id: 2, name: 'Gottesdienst', schreiben: false },
    { id: 1, name: 'Sonstige Veranstaltung', schreiben: true },
  ]);
  m.termineIn.mockResolvedValue([]);
  m.anmeldungenZahl.mockResolvedValue(0);
  m.teamVon.mockResolvedValue({ id: 9, name: 'Lobpreisteam' });
  m.istGruppenAdmin.mockResolvedValue(false);
}

/**
 * Die Karten stehen seit U1 im Bereich „Vorbereiten“ – die meisten Tests öffnen ihn darum ausdrücklich. `undefined`
 * = wie ohne Angabe in der Adresse (je nach Stand).
 */
function zeigen(
  formularAdresse: string | null = 'https://anmeldung.beispiel.de/',
  reiter: Reiter | undefined = 'vorbereiten',
  onReiter: (r: Reiter) => void = () => {},
  onGeaendert?: (a: Aenderung, zurUebersicht: boolean) => void,
) {
  render(
    <VeranstaltungSeite
      id={91}
      reiter={reiter}
      onReiter={onReiter}
      zeitzone={ZONE}
      formularAdresse={formularAdresse}
      onGeaendert={onGeaendert}
      onZurueck={() => {}}
    />,
  );
  schritteAufklappen();
}

/**
 * „Vorbereiten“ ist geführt (Paket A4): Bei einer freigegebenen Veranstaltung sind die fünf Schritte zugeklappt. Die
 * meisten Tests hier prüfen aber, was IN den Karten steht – für sie klappt eine Hand (der Beobachter) jeden Schritt
 * auf, sobald er erscheint, wie eine Person, die alles aufmacht. Ob zu und auf stimmt, prüft `Vorbereiten.test.tsx`.
 */
function schritteAufklappen() {
  const auf = () =>
    act(() => {
      document
        .querySelectorAll<HTMLButtonElement>(
          'section[aria-label^="Schritt "] button[aria-expanded="false"]',
        )
        .forEach((b) => b.click());
    });
  const beobachter = new MutationObserver(auf);
  beobachter.observe(document.body, { childList: true, subtree: true });
  onTestFinished(() => beobachter.disconnect());
}

/** Welcher Schritt von „Vorbereiten“ (Paket A4) eine Karte trägt. */
const SCHRITT_DER_KARTE: Record<string, string> = {
  Termin: 'Was & wann',
  Anmeldung: 'Was & wann',
  Formular: 'Formular',
  Preise: 'Preis & Bezahlen',
  Bezahlung: 'Preis & Bezahlen',
  Mails: 'Mails & Datenschutz',
  Datenschutz: 'Mails & Datenschutz',
  Nachweise: 'Mails & Datenschutz',
};

/**
 * Die Karte einer Veranstaltung finden. Im Entwurf zeigt „Vorbereiten“ nur den gewählten Schritt – dann wird er
 * zuerst in der Leiste angewählt wie von Hand; bei einer freigegebenen Veranstaltung klappt `schritteAufklappen` auf.
 */
async function karteIn(name: string) {
  await screen.findByRole('heading', { level: 1 });
  const leiste = screen.queryByRole('navigation', { name: 'Schritte' });
  if (leiste)
    fireEvent.click(
      within(leiste).getByRole('button', { name: new RegExp(SCHRITT_DER_KARTE[name]) }),
    );
  return screen.findByRole('region', { name });
}

/**
 * „Freigeben“ klicken, wo es gerade steht (E24, B7): als blauer Knopf im Band, sobald es dran ist – sonst im „⋯“-Menü.
 * Der Test fragt nicht, WO (das tut `Wandernder blauer Knopf` unten), sondern führt nur das Freigeben aus.
 */
async function freigebenKlicken() {
  await screen.findByRole('heading', { level: 1 });
  const direkt = screen.queryByRole('button', { name: 'Freigeben' });
  if (direkt) return void fireEvent.click(direkt);
  fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Freigeben' }));
}

const STAMM = {
  status: [{ id: 2, name: 'status.potential', nameTranslated: 'Interessent', isMember: false }],
  standorte: [{ id: 0, name: 'Zentrale' }],
  bereiche: [{ id: 1, name: 'Gemeindeliste' }],
};
/**
 * Hier geht nichts ins Netz. `vi.mock('./einrichten')` behält mit `...echt` jede Funktion, die dort nicht nachgestellt ist:
 * `darfEinladen` fragte so wirklich ChurchTools, und auf einem langsamen CI-Rechner blieb die Seite bei „Wird geladen …“
 * (CI rot am 16.12.2026). Fehlt wieder eine, wird der Test rot und nennt die Adresse.
 */
const netz = vi.fn((adresse: unknown) =>
  Promise.reject(new TypeError(`Netzaufruf im Test: ${String(adresse)}`)),
);
afterEach(() => {
  expect(netz.mock.calls.map(([adresse]) => String(adresse))).toEqual([]);
});
beforeEach(() => {
  vi.stubGlobal('fetch', netz);
  vi.stubGlobal('window', Object.assign(window, { settings: { base_url: 'https://ct.test/' } }));
  // Freigeben (A6-2): Leitung, Vorgaben für neue Personen, Prüfung danach.
  ef.einteilungsFelder.mockResolvedValue([]);
  m.leitungsKandidaten.mockResolvedValue([
    { personId: 1, name: 'Alwin Friesen', leitung: false },
    { personId: 2, name: 'Bea Team', leitung: false },
  ]);
  m.meineId.mockResolvedValue(1);
  m.stammdaten.mockResolvedValue(STAMM);
  gm.gemeindeVorgaben.mockResolvedValue({ statusId: 2, campusId: 0, departmentId: 1 });
  m.anmeldenVorbereiten.mockResolvedValue();
  m.anmeldeBedingungen.mockResolvedValue([]);
  // A9-1: Bestätigungsmails – Recht da, eingerichtet.
  m.darfAblaeufeEinrichten.mockResolvedValue(true);
  ab.ablaeufeEinrichten.mockResolvedValue(null);
  ab.ablaeufeLesen.mockResolvedValue({
    platz: true,
    warte: true,
    standardMail: false,
    absender: 'Alwin Friesen',
    absenderId: 1,
    eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
    qr: false,
    loeschDatum: null,
    anmeldeschluss: null,
    erinnerungen: [],
    zweite: null,
    vorlage: null,
  });
  // A9-2a: Wer einrichten darf, gleicht ab – hier liefert der Abgleich, was ChurchTools hat.
  ab.ablaeufeAbgleichen.mockImplementation((id: number) => ab.ablaeufeLesen(id));
  // K1: ohne Termin aus dem Kalender gibt es nichts nachzuziehen.
  m.terminNachziehen.mockResolvedValue(null);
  na.nachweisArtenKurz.mockResolvedValue([{ id: 61, name: 'Führungszeugnis', fertig: true }]);
});

describe('Veranstaltung laden scheitert – gemeinsamer Fehlerkasten (ui/erweiterung)', () => {
  it('vorübergehend (502) → „antwortet gerade nicht“, „Erneut versuchen“ lädt neu', async () => {
    stelle(true);
    m.kopfVon.mockRejectedValueOnce(new ApiError(502, 'x'));
    zeigen();
    expect(await screen.findByText(/antwortet gerade nicht/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByText('Gemeindeessen')).toBeTruthy();
    expect(m.kopfVon).toHaveBeenCalledTimes(2);
  });

  it('abgemeldet (401) → Hinweis ohne „Erneut versuchen“, der Weg zurück bleibt', async () => {
    stelle(true);
    m.kopfVon.mockRejectedValueOnce(new ApiError(401, 'x'));
    zeigen();
    expect(await screen.findByText(/nicht mehr angemeldet/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).toBeNull();
    expect(screen.getByRole('button', { name: /Übersicht/ })).toBeTruthy();
  });
});

describe('Veranstaltung einrichten (A3, #486)', () => {
  it('N3b: Karte „Nachweise“ im Bereich „Vorbereiten“ – mit Recht änderbar, ohne nur zu sehen', async () => {
    stelle(true, 2, { nachweise: [{ artGruppeId: 61, fuer: 'alle' }] });
    zeigen();
    const karte = await karteIn('Nachweise');
    expect(await within(karte).findByText('alle Angemeldeten')).toBeTruthy();
    expect(within(karte).getByRole('button', { name: 'Bearbeiten' })).toBeTruthy();
    cleanup();
    stelle(false, 2, { nachweise: [{ artGruppeId: 61, fuer: 'alle' }] });
    zeigen();
    const nurAnsehen = await karteIn('Nachweise');
    expect(await within(nurAnsehen).findByText('alle Angemeldeten')).toBeTruthy();
    expect(within(nurAnsehen).queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
  });

  it('N3b: Nachweise speichern → „Rückgängig“ gibt den Stand davor zurück und die Seite lädt neu', async () => {
    stelle(true);
    const geaendert = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="vorbereiten"
        zeitzone={ZONE}
        formularAdresse={null}
        onZurueck={() => {}}
        onGeaendert={geaendert}
      />,
    );
    schritteAufklappen();
    const karte = await karteIn('Nachweise');
    fireEvent.click(await within(karte).findByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Führungszeugnis' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(geaendert.mock.calls[0][0].text).toBe('Nachweise gespeichert.');
    expect(geaendert.mock.calls[0][0].rueckgaengig).toBeTypeOf('function');
    expect(m.aendereEinstellungen).toHaveBeenCalledTimes(1);
    expect(m.einstellungenVon).toHaveBeenCalledTimes(2);
  });

  it('ohne Recht: alles sichtbar, aber kein Bearbeiten und kein Freigeben', async () => {
    stelle(false);
    zeigen();
    expect(await screen.findByText(/Einrichten und freigeben kann die Leitung/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Freigeben' })).toBeNull();
  });

  it('Mitarbeiter: kein Einrichten, aber der Hinweis sagt, was geht', async () => {
    stelle(false);
    m.darfAnmeldungenBearbeiten.mockResolvedValue(true);
    zeigen();
    expect(await screen.findByText(/Du kannst die Anmeldungen bearbeiten\./)).toBeTruthy();
    expect(screen.queryByText(/Du kannst alles ansehen/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
  });

  it('das Recht zum Bearbeiten lässt sich gerade nicht lesen: Fehler mit „Nochmal“, nie still „darf nicht“', async () => {
    stelle(true);
    m.darfAnmeldungenBearbeiten.mockRejectedValueOnce(new ApiError(502, 'weg'));
    zeigen();
    expect(await screen.findByText(/ChurchTools antwortet gerade nicht/)).toBeTruthy();
    expect(screen.queryByText(/Einrichten und freigeben kann/)).toBeNull();
  });

  it('A6-5b: mit Recht wird die Belegung der Auswahl beim Öffnen nachgezogen, ohne Recht nicht', async () => {
    m.belegungNachziehen.mockClear();
    stelle(false);
    zeigen();
    await screen.findByText(/Einrichten und freigeben kann die Leitung/);
    expect(m.belegungNachziehen).not.toHaveBeenCalled();
    cleanup();
    stelle(true);
    zeigen();
    await waitFor(() => expect(m.belegungNachziehen).toHaveBeenCalledWith(91));
  });

  it('A6-5b: Nachziehen scheitert → die Seite bleibt, kein Fehler', async () => {
    stelle(true);
    m.belegungNachziehen.mockRejectedValueOnce(new Error('503'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    zeigen();
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        'Belegung der Auswahl nicht nachgezogen',
        expect.objectContaining({ message: '503' }),
      ),
    );
    expect(await screen.findByRole('region', { name: 'Anmeldung' })).toBeTruthy();
    warn.mockRestore();
  });

  it('A9-4 D5: Freigeben entfernte sofort Anmeldungen (Löschdatum vorbei) → erst Rückfrage, dann mit Bestätigung', async () => {
    stelle(true);
    m.freigeben.mockResolvedValue();
    ab.ablaeufeEinrichten.mockRejectedValueOnce(new AB.LoeschdatumVorbei('2026-10-01', 12));
    zeigen();
    await freigebenKlicken();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    const frage = await screen.findByRole('dialog', { name: 'Sofort löschen?' });
    expect(within(frage).getByText(/alle 12 Anmeldungen/)).toBeTruthy();
    expect(within(frage).getByText(/Beim Freigeben entfernt ChurchTools/)).toBeTruthy();
    expect(m.freigeben).not.toHaveBeenCalled();
    fireEvent.click(within(frage).getByRole('button', { name: 'Trotzdem freigeben' }));
    await waitFor(() => expect(m.freigeben).toHaveBeenCalledWith(91));
    expect(ab.ablaeufeEinrichten).toHaveBeenLastCalledWith(91, 1, undefined, undefined, {
      loeschenBestaetigt: true,
    });
  });

  it('mit Recht: Entwurf freigeben (nach Rückfrage) – erst Leitung und Vorgaben, dann frei, dann neu geladen', async () => {
    stelle(true);
    m.freigeben.mockResolvedValue();
    zeigen();
    await freigebenKlicken();
    // Wer freigibt, ist als Leitung vorgewählt; die Vorgaben stehen in Worten da.
    expect(
      (await screen.findByRole('button', { name: 'Alwin Friesen' })).getAttribute('aria-pressed'),
    ).toBe('true');
    expect(screen.getByText(/Interessent · Zentrale · Gemeindeliste/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Bea Team' }));
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    await waitFor(() =>
      expect(m.anmeldenVorbereiten).toHaveBeenCalledWith(91, [1, 2], {
        statusId: 2,
        campusId: 0,
        departmentId: 1,
      }),
    );
    await waitFor(() => expect(m.freigeben).toHaveBeenCalledWith(91));
    expect(m.anmeldenVorbereiten.mock.invocationCallOrder[0]).toBeLessThan(
      m.freigeben.mock.invocationCallOrder[0],
    );
    // A9-1: Bestätigungsmails vor dem Freigeben einrichten – Absender ist, wer freigibt (Alwin, 1).
    expect(ab.ablaeufeEinrichten).toHaveBeenCalledWith(91, 1, undefined, undefined, {
      loeschenBestaetigt: false,
    });
    expect(ab.ablaeufeEinrichten.mock.invocationCallOrder[0]).toBeGreaterThan(
      m.anmeldenVorbereiten.mock.invocationCallOrder[0],
    );
    expect(ab.ablaeufeEinrichten.mock.invocationCallOrder[0]).toBeLessThan(
      m.freigeben.mock.invocationCallOrder[0],
    );
    // Echte Prüfung #866: Im Entwurf laufen Routinen nicht – schon Angemeldete holt erst das zweite Einrichten NACH dem
    // Freigeben nach (sonst liefen sie beim Freigeben über die Bestätigung).
    await waitFor(() => expect(ab.ablaeufeEinrichten).toHaveBeenCalledTimes(2));
    expect(ab.ablaeufeEinrichten.mock.invocationCallOrder[1]).toBeGreaterThan(
      m.freigeben.mock.invocationCallOrder[0],
    );
    expect(ab.ablaeufeEinrichten.mock.calls[1]).toEqual(ab.ablaeufeEinrichten.mock.calls[0]);
    // Mit Abläufen bleibt die Standard-Mail aus (Sicherheit 15.12.2026).
    expect(m.standardMailAn).not.toHaveBeenCalled();
    // #597: vor dem Freigeben „Pflicht“ von den Spalten der Anmeldung nehmen.
    expect(ff.pflichtNachziehen).toHaveBeenCalledWith(91);
    expect(ff.pflichtNachziehen.mock.invocationCallOrder[0]).toBeLessThan(
      m.freigeben.mock.invocationCallOrder[0],
    );
    await waitFor(() => expect(m.kopfVon).toHaveBeenCalledTimes(2));
  });

  it('A9-1: ohne Recht „Routinen verwalten“ trotzdem freigegeben – ohne Mails, die Meldung sagt es', async () => {
    stelle(true);
    m.freigeben.mockResolvedValue();
    m.darfAblaeufeEinrichten.mockResolvedValue(false);
    ab.ablaeufeEinrichten.mockClear();
    const gemeldet = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="vorbereiten"
        zeitzone={ZONE}
        formularAdresse="https://anmeldung.beispiel.de/"
        onZurueck={() => {}}
        onGeaendert={gemeldet}
      />,
    );
    schritteAufklappen();
    await freigebenKlicken();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    await waitFor(() => expect(m.freigeben).toHaveBeenCalledWith(91));
    expect(ab.ablaeufeEinrichten).not.toHaveBeenCalled();
    // Seit 15.12.2026 ist die Standard-Mail ab dem Anlegen aus – ohne Abläufe wieder an, und zwar vor dem Freigeben.
    expect(m.standardMailAn).toHaveBeenCalledWith(91);
    expect(m.standardMailAn.mock.invocationCallOrder[0]).toBeLessThan(
      m.freigeben.mock.invocationCallOrder[0],
    );
    await waitFor(() =>
      expect(gemeldet).toHaveBeenCalledWith(
        expect.objectContaining({
          text: expect.stringMatching(/Routinen verwalten.*Standard-Mail/),
        }),
        false,
      ),
    );
  });

  it('H3: Bestätigt die Leitung jede Anmeldung, geht Freigeben nicht ohne das Recht für die Mails', async () => {
    stelle(true);
    const kopf = await m.kopfVon(91);
    m.kopfVon.mockResolvedValue({ ...kopf, anfragen: { an: true, haelt: true } });
    m.darfAblaeufeEinrichten.mockResolvedValue(false);
    m.freigeben.mockClear();
    m.standardMailAn.mockClear();
    zeigen();
    schritteAufklappen();
    await freigebenKlicken();
    expect(await screen.findByText(/jeder Person „Anfrage eingegangen“/)).toBeTruthy();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    expect(await screen.findByText(/Bitte lass so jemanden freigeben/)).toBeTruthy();
    expect(m.freigeben).not.toHaveBeenCalled();
    expect(m.standardMailAn).not.toHaveBeenCalled();
  });

  it('H3: Karte „Anmeldung“ sagt, ob die Leitung bestätigt und ob eine Anfrage den Platz hält', async () => {
    stelle(true);
    const kopf = await m.kopfVon(91);
    const text = async (anfragen: { an: boolean; haelt: boolean }) => {
      m.kopfVon.mockResolvedValue({ ...kopf, anfragen });
      zeigen();
      const t = (await screen.findByRole('region', { name: 'Anmeldung' })).textContent;
      cleanup();
      return t;
    };
    expect(await text({ an: false, haelt: false })).toMatch(/Anmeldungen gelten sofort/);
    expect(await text({ an: true, haelt: true })).toMatch(/hält den Platz frei/);
    expect(await text({ an: true, haelt: false })).toMatch(/hält keinen Platz frei/);
  });

  it('H3: Schalter schon umgelegt, Plätze gescheitert, Fenster zu → die Seite liest neu', async () => {
    stelle(true);
    const kopf = await m.kopfVon(91);
    const regel = (an: boolean) => ({ ...kopf, anfragen: { an, haelt: an } });
    m.kopfVon.mockResolvedValue(regel(true));
    vi.mocked(anfrageRegelSpeichern).mockImplementationOnce(async (_id, _alt, neu, _e, merken) => {
      merken(neu);
      throw new TypeError('Failed to fetch');
    });
    zeigen();
    const karte = () => screen.findByRole('region', { name: 'Anmeldung' });
    fireEvent.click(within(await karte()).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Leitung bestätigt jede Anmeldung' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await screen.findByRole('alert');
    m.kopfVon.mockResolvedValue(regel(false));
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    await waitFor(async () =>
      expect((await karte()).textContent).toMatch(/Anmeldungen gelten sofort/),
    );
  });

  it('A9-1: Karte „Mails“ – Entwurf, eingerichtet, noch nicht eingerichtet', async () => {
    stelle(true, 2);
    zeigen();
    const karte = await karteIn('Mails');
    expect(within(karte).getByText('wird beim Freigeben eingerichtet')).toBeTruthy();
    expect(ab.ablaeufeLesen).not.toHaveBeenCalled();
    cleanup();
    stelle(true, 1);
    zeigen();
    const fertig = await karteIn('Mails');
    await waitFor(() => expect(within(fertig).getByText('✓ Mitteilung mit Platz')).toBeTruthy());
    expect(within(fertig).getByText('Alwin Friesen')).toBeTruthy();
    // A9-2b: der Check-in-Code steht in der Karte – aus, solange er in ChurchTools aus ist.
    expect(within(fertig).getByText('Check-in-Code').nextSibling?.textContent).toBe('aus');
    // A9-3b: ohne Erinnerungen steht „aus“.
    expect(within(fertig).getByText('Erinnerung').nextSibling?.textContent).toBe('aus');
    cleanup();
    ab.ablaeufeLesen.mockResolvedValue({
      platz: false,
      warte: false,
      standardMail: true,
      absender: null,
      absenderId: null,
      eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
      qr: false,
      loeschDatum: null,
      anmeldeschluss: null,
      erinnerungen: [],
      zweite: null,
      vorlage: null,
    });
    stelle(true, 1);
    zeigen();
    const alt = await karteIn('Mails');
    await waitFor(() => expect(within(alt).getByText('noch nicht eingerichtet')).toBeTruthy());
    expect(
      within(alt).getByText(
        'Bisher schickt ChurchTools seine Standard-Mail, und gelöscht wird nie.',
      ),
    ).toBeTruthy();
    // Noch nicht eingerichtet: nichts zu bearbeiten – A9-5 bietet „Jetzt einrichten“.
    expect(within(alt).queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    await waitFor(() =>
      expect(within(alt).getByRole('button', { name: 'Jetzt einrichten' })).toBeTruthy(),
    );
  });

  describe('A9-5: „Jetzt einrichten“ an der Karte „Mails“', () => {
    const ohne = (x: Partial<AB.AblaufStand> = {}) =>
      ab.ablaeufeLesen.mockResolvedValue({
        platz: false,
        warte: false,
        standardMail: true,
        absender: null,
        absenderId: null,
        eigen: {
          platz: OHNE_EIGENEN_TEXT,
          warte: OHNE_EIGENEN_TEXT,
          erinnerung: OHNE_EIGENEN_TEXT,
        },
        qr: false,
        loeschDatum: null,
        anmeldeschluss: null,
        erinnerungen: [],
        zweite: null,
        vorlage: null,
        ...x,
      });

    it('H3: Schalter an, nur „Anfrage eingegangen“ fehlt: „Jetzt einrichten“, das Fenster nennt sie', async () => {
      const regel = { an: true, haelt: true };
      ohne({ platz: true, warte: true, absenderId: 1 });
      stelle(true, 1);
      const kopf = await m.kopfVon(91);
      m.kopfVon.mockResolvedValue({ ...kopf, anfragen: regel });
      m.anfrageRegelVon.mockResolvedValueOnce(regel);
      m.anmeldungenIn.mockResolvedValue(0);
      zeigen();
      const karte = await karteIn('Mails');
      fireEvent.click(await within(karte).findByRole('button', { name: 'Jetzt einrichten' }));
      expect(await screen.findByText(/Vorher kommt „Anfrage eingegangen“/)).toBeTruthy();
    });

    it('lassen sich die Anmeldungen nicht zählen: Fehler im Fenster, Einrichten gesperrt', async () => {
      ohne();
      stelle(true, 1);
      m.anmeldungenIn.mockRejectedValue(new TypeError('Failed to fetch'));
      zeigen();
      const karte = await karteIn('Mails');
      fireEvent.click(await within(karte).findByRole('button', { name: 'Jetzt einrichten' }));
      const fenster = screen.getByRole('dialog', { name: 'Mails und Löschen einrichten?' });
      expect((await within(fenster).findByRole('alert')).textContent).toMatch(
        /antwortet gerade nicht/,
      );
      expect(within(fenster).queryByText('Wird geladen …')).toBeNull();
      expect(within(fenster).getByRole('button', { name: 'Jetzt einrichten' })).toHaveProperty(
        'disabled',
        true,
      );
    });

    it('öffnet die Rückfrage; ohne Termin „Ohne Termin wird nicht gelöscht.“; danach gemeldet und neu geladen', async () => {
      ohne();
      stelle(true, 1);
      m.anmeldungenIn.mockResolvedValue(3);
      ab.ablaeufeNachholen.mockResolvedValue();
      const geaendert = vi.fn();
      render(
        <VeranstaltungSeite
          id={91}
          reiter="vorbereiten"
          zeitzone={ZONE}
          onZurueck={() => {}}
          onGeaendert={geaendert}
        />,
      );
      schritteAufklappen();
      const karte = await karteIn('Mails');
      fireEvent.click(await within(karte).findByRole('button', { name: 'Jetzt einrichten' }));
      const fenster = screen.getByRole('dialog', { name: 'Mails und Löschen einrichten?' });
      expect(
        await within(fenster).findByText(
          'Die 3 schon Angemeldeten bekommen keine neue Mail. Ohne Termin wird nicht gelöscht.',
        ),
      ).toBeTruthy();
      expect(within(fenster).getByText(/Für „Gemeindeessen“ schickt ChurchTools/)).toBeTruthy();
      fireEvent.click(within(fenster).getByRole('button', { name: 'Jetzt einrichten' }));
      await waitFor(() => expect(geaendert).toHaveBeenCalled());
      expect(ab.ablaeufeNachholen).toHaveBeenCalledWith(91, { loeschenBestaetigt: false });
      expect(geaendert.mock.calls[0]).toEqual([
        { text: 'Mails und Löschen eingerichtet.', rueckgaengig: null },
        false,
      ]);
    });

    it('nur einer der beiden Abläufe da (z. B. einer aus): auch dann „Jetzt einrichten“ statt „Bearbeiten“', async () => {
      ohne({ platz: true, absender: 'Alwin Friesen', absenderId: 1 });
      stelle(true, 1);
      zeigen();
      const karte = await karteIn('Mails');
      expect(await within(karte).findByRole('button', { name: 'Jetzt einrichten' })).toBeTruthy();
      expect(within(karte).queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    });

    it('ohne Recht für Routinen: kein Knopf, dafür der Satz', async () => {
      ohne();
      stelle(true, 1);
      m.darfAblaeufeEinrichten.mockResolvedValue(false);
      zeigen();
      const karte = await karteIn('Mails');
      expect(
        await within(karte).findByText(
          /Einrichten kann, wer in ChurchTools Routinen verwalten darf/,
        ),
      ).toBeTruthy();
      expect(within(karte).queryByRole('button', { name: 'Jetzt einrichten' })).toBeNull();
    });

    it('eingerichtet: kein Rechte-Abruf – nur, wenn etwas fehlt', async () => {
      stelle(true, 1);
      m.darfAblaeufeEinrichten.mockClear();
      zeigen();
      const karte = await karteIn('Mails');
      await waitFor(() => expect(within(karte).getByText('✓ Mitteilung mit Platz')).toBeTruthy());
      expect(m.darfAblaeufeEinrichten).not.toHaveBeenCalled();
    });
  });

  it('A9-3b: Karte „Mails“ zeigt je Erinnerung ihren Tag – vorbeie mit Hinweis (R7)', async () => {
    const stand = await ab.ablaeufeLesen(91);
    ab.ablaeufeLesen.mockResolvedValue({
      ...stand,
      eigen: { ...stand.eigen, erinnerung: { betreff: 'Bald!', absatz: '', gruss: '' } },
      erinnerungen: [
        { datum: '2020-01-01', an: false },
        { datum: '2020-01-05', an: true },
        { datum: '2099-01-01', an: true },
      ],
    });
    stelle(false, 1);
    zeigen();
    const karte = await karteIn('Mails');
    await waitFor(() => expect(within(karte).getByText(/01\.01\.2099/)).toBeTruthy());
    expect(within(karte).getByText('Erinnerung', { selector: 'dt' }).nextSibling?.textContent).toBe(
      [
        'Mi, 01.01.2020 (vorbei)',
        'So, 05.01.2020 (vorbei – geht noch an Spätangemeldete)',
        'Do, 01.01.2099',
      ].join(''),
    );
    expect(within(karte).getByText('Eigener Text').nextSibling?.textContent).toBe('Erinnerung');
  });

  it('F7b: Karte „Mails“ nennt die zweite Mail mit Zeitpunkt – oder „aus“', async () => {
    const stand = await ab.ablaeufeLesen(91);
    ab.ablaeufeLesen.mockResolvedValue({
      ...stand,
      zweite: { wann: { art: 'tage', tage: 3 }, betreff: 'Infos', text: 'Hallo' },
    });
    stelle(false, 1);
    zeigen();
    const karte = await karteIn('Mails');
    await waitFor(() =>
      expect(
        within(karte).getByText('Zweite Mail', { selector: 'dt' }).nextSibling?.textContent,
      ).toBe('✓ 3 Tage nach der Anmeldung'),
    );
  });

  it('F7a: „Alle Angaben mitschicken“ steht in der Zeile der Bestätigung', async () => {
    const stand = await ab.ablaeufeLesen(91);
    ab.ablaeufeLesen.mockResolvedValue({
      ...stand,
      eigen: { ...stand.eigen, platz: { ...stand.eigen.platz, alle: true } },
    });
    stelle(false, 1);
    zeigen();
    const karte = await karteIn('Mails');
    await waitFor(() =>
      expect(
        within(karte).getByText(/✓ Bestätigung mit (.+, )?allen Angaben und Link/),
      ).toBeTruthy(),
    );
  });

  it('A9-2a: mit Recht wird abgeglichen, ohne nur gelesen; „Bearbeiten“ öffnet das Fenster „Mails“', async () => {
    stelle(false, 1);
    zeigen();
    const nurLesen = await karteIn('Mails');
    await waitFor(() => expect(within(nurLesen).getByText('✓ Mitteilung mit Platz')).toBeTruthy());
    expect(ab.ablaeufeAbgleichen).not.toHaveBeenCalled();
    expect(within(nurLesen).queryByRole('button', { name: 'Bearbeiten' })).toBeNull();
    cleanup();
    stelle(true, 1);
    zeigen();
    const karte = await karteIn('Mails');
    await waitFor(() => expect(ab.ablaeufeAbgleichen).toHaveBeenCalledWith(91));
    fireEvent.click(await within(karte).findByRole('button', { name: 'Bearbeiten' }));
    expect(await screen.findByRole('dialog', { name: 'Mails' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Betreff' })).toBeTruthy();
  });

  it('nimmt ChurchTools danach noch nicht an, sagt das Fenster, was fehlt', async () => {
    stelle(true);
    m.freigeben.mockResolvedValue();
    m.anmeldeBedingungen.mockResolvedValue([
      'Der Anmeldezeitraum hat noch nicht begonnen oder ist vorbei.',
    ]);
    zeigen();
    await freigebenKlicken();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    expect(await screen.findByText('Freigegeben – aber noch nicht offen')).toBeTruthy();
    expect(screen.getByText(/Anmeldezeitraum hat noch nicht begonnen/)).toBeTruthy();
  });

  it('ohne vollständige Vorgaben für neue Personen: Hinweis, Freigeben gesperrt', async () => {
    stelle(true);
    gm.gemeindeVorgaben.mockResolvedValue({ statusId: 2 });
    zeigen();
    await freigebenKlicken();
    expect(
      await screen.findByText(/legt ein Gruppen-Admin einmal für die Gemeinde fest/),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Jetzt freigeben' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('ohne Adresse der Formular-Seite: Hinweis, Freigeben gesperrt', async () => {
    stelle(true);
    zeigen(null);
    await freigebenKlicken();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    expect(screen.getByText(/keine Adresse für das Anmeldeformular/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Jetzt freigeben' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('ohne gewählte Leitung lässt sich nicht freigeben', async () => {
    stelle(true);
    zeigen();
    await freigebenKlicken();
    fireEvent.click(await screen.findByRole('button', { name: 'Alwin Friesen' }));
    expect(screen.getByRole('button', { name: 'Jetzt freigeben' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('Freigabe scheitert → Meldung im Fenster, das Fenster bleibt offen', async () => {
    stelle(true);
    m.freigeben.mockRejectedValue(new E.NichtUebernommen('die Freigabe'));
    zeigen();
    await freigebenKlicken();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    expect(await screen.findByText(/ChurchTools hat die Freigabe nicht übernommen/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Jetzt freigeben' })).toBeTruthy();
  });

  it('neuer Termin: nur beschreibbare Kalender, Ortszeit, danach in die Einstellungen übernommen', async () => {
    stelle(true, 2, {
      termin: { beginn: '2026-11-15T12:00', ende: '2026-11-15T14:00', ort: 'Saal', terminId: null },
    });
    m.legeTerminAn.mockResolvedValue({
      id: 61,
      startDate: '2026-11-15T11:00:00Z',
      endDate: '2026-11-15T13:00:00Z',
      address: { name: 'Saal' },
    });
    zeigen();
    const termin = await karteIn('Termin');
    fireEvent.click(within(termin).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Neu anlegen' }));
    const kalender = await screen.findByRole('combobox', { name: 'Kalender' });
    expect([...kalender.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Sonstige Veranstaltung',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Termin anlegen und übernehmen' }));
    await waitFor(() =>
      expect(m.legeTerminAn).toHaveBeenCalledWith({
        kalenderId: 1,
        titel: 'Gemeindeessen',
        beginn: '2026-11-15T12:00',
        ende: '2026-11-15T14:00',
        ort: 'Saal',
        // Der Link beginnt mit der Formular-Seite der Gemeinde (A6-2), nicht mit einer festen Adresse.
        link: 'https://anmeldung.beispiel.de/#ct.test/91',
        zeitzone: ZONE,
      }),
    );
    await waitFor(() => expect(m.aendereEinstellungen).toHaveBeenCalled());
    const aendern = m.aendereEinstellungen.mock.calls[0][1];
    expect(aendern(neueEinstellungen('einfach')).termin).toEqual({
      beginn: '2026-11-15T12:00',
      ende: '2026-11-15T14:00',
      ort: 'Saal',
      terminId: 61,
      // A5: der Kalender wird mit gemerkt – das Termin-Fenster beginnt dann dort.
      kalenderId: 1,
    });
    // K1: Ein neu gewählter Termin hat keine Verschiebung – der alte Hinweis fällt weg.
    const mitAltem = {
      ...neueEinstellungen('einfach'),
      terminVerschoben: { vorher: { beginn: '2026-11-01T10:00', ende: null, ort: '' }, am: 'x' },
    };
    expect(aendern(mitAltem).terminVerschoben).toBeUndefined();
  });

  it('vorhandenen Termin wählen: übernommen wie gewählt, ein alter Hinweis „verschoben“ fällt weg (K1)', async () => {
    stelle(true, 2);
    m.kalenderListe.mockResolvedValue([{ id: 1, name: 'Sonstige Veranstaltung', schreiben: true }]);
    m.termineIn.mockResolvedValue([
      {
        id: 77,
        title: 'Herbstfest',
        startDate: '2026-11-28T14:00:00Z',
        endDate: '2026-11-28T17:00:00Z',
        address: { name: 'Garten' },
      },
    ]);
    zeigen();
    const termin = await karteIn('Termin');
    fireEvent.click(within(termin).getByRole('button', { name: 'Bearbeiten' }));
    const wahl = await screen.findByRole('button', { name: /Herbstfest/ });
    expect(wahl.textContent).toContain('Sa, 28.11.2026, 15:00 Uhr · Garten');
    fireEvent.click(wahl);
    await waitFor(() => expect(m.aendereEinstellungen).toHaveBeenCalled());
    const aendern = m.aendereEinstellungen.mock.calls[0][1];
    const neu = aendern({
      ...neueEinstellungen('einfach'),
      terminVerschoben: { vorher: { beginn: '2026-11-01T10:00', ende: null, ort: '' }, am: 'x' },
    });
    expect(neu.termin).toMatchObject({ beginn: '2026-11-28T15:00', terminId: 77, kalenderId: 1 });
    expect(neu.terminVerschoben).toBeUndefined();
  });

  it('das Termin-Fenster beginnt beim Kalender des gewählten Termins (A5)', async () => {
    stelle(true, 2, {
      termin: { beginn: '2026-11-15T12:00', ende: null, ort: '', terminId: 7, kalenderId: 1 },
    });
    m.kalenderListe.mockResolvedValue([
      { id: 2, name: 'Bandproben', schreiben: false },
      { id: 1, name: 'Sonstige Veranstaltung', schreiben: true },
    ]);
    zeigen();
    const termin = await karteIn('Termin');
    fireEvent.click(within(termin).getByRole('button', { name: 'Bearbeiten' }));
    const kalender = await screen.findByRole('combobox', { name: 'Kalender' });
    expect(kalender).toHaveProperty('value', '1');
    await waitFor(() =>
      expect(m.termineIn).toHaveBeenCalledWith(1, expect.any(String), expect.any(String)),
    );
  });

  it('Ende vor Beginn → „anlegen“ gesperrt, mit Hinweis', async () => {
    stelle(true, 2, {
      termin: { beginn: '2026-11-15T19:00', ende: null, ort: '', terminId: null },
    });
    zeigen();
    const termin = await karteIn('Termin');
    fireEvent.click(within(termin).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Neu anlegen' }));
    expect(await screen.findByText('Das Ende muss nach dem Beginn liegen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Termin anlegen und übernehmen' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('vorhandener Termin: Link zur Anmeldung als Text zu sehen und mit einem Knopf zu kopieren', async () => {
    stelle(true);
    const kopieren = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: kopieren },
      configurable: true,
    });
    zeigen();
    const termin = await karteIn('Termin');
    fireEvent.click(within(termin).getByRole('button', { name: 'Bearbeiten' }));
    const link = await screen.findByRole('textbox', { name: 'Link zur Anmeldung' });
    expect(link).toHaveProperty('value', 'https://anmeldung.beispiel.de/#ct.test/91');
    fireEvent.click(screen.getByRole('button', { name: 'Link kopieren' }));
    expect(await screen.findByRole('button', { name: 'Link kopiert' })).toBeTruthy();
    expect(kopieren).toHaveBeenCalledWith('https://anmeldung.beispiel.de/#ct.test/91');
  });

  it('Kopieren verweigert → Link bleibt markiert, mit Hinweis zum Kopieren von Hand', async () => {
    stelle(true);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('nein')) },
      configurable: true,
    });
    zeigen();
    const termin = await karteIn('Termin');
    fireEvent.click(within(termin).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Link kopieren' }));
    expect(await screen.findByText(/kopiere ihn von Hand/)).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Link zur Anmeldung' })).toBeTruthy();
  });

  it('freigegeben: Karte „Anmeldelink“ oben – Kopieren (kurz „Kopiert“), Öffnen, Teilen', async () => {
    stelle(true, 1);
    const kopieren = vi.fn().mockResolvedValue(undefined);
    const teilen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: kopieren },
      configurable: true,
    });
    Object.defineProperty(navigator, 'share', { value: teilen, configurable: true });
    // Auch wenn der Test scheitert: Das Teilen-Menü darf nicht in den nächsten Test durchsickern.
    onTestFinished(() => void delete (navigator as { share?: unknown }).share);
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    const LINK = 'https://anmeldung.beispiel.de/#ct.test/91';
    expect(await within(karte).findByRole('textbox', { name: 'Anmeldelink' })).toHaveProperty(
      'value',
      LINK,
    );
    expect(within(karte).getByRole('link', { name: 'Öffnen' }).getAttribute('href')).toBe(LINK);
    vi.useFakeTimers();
    try {
      fireEvent.click(within(karte).getByRole('button', { name: 'Kopieren' }));
      await act(async () => {});
      expect(kopieren).toHaveBeenCalledWith(LINK);
      expect(within(karte).getByRole('button', { name: 'Kopiert' })).toBeTruthy();
      await act(async () => {
        vi.advanceTimersByTime(1600);
      });
      expect(within(karte).getByRole('button', { name: 'Kopieren' })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
    fireEvent.click(within(karte).getByRole('button', { name: 'Teilen' }));
    expect(teilen).toHaveBeenCalledWith({ title: 'Gemeindeessen', url: LINK });
  });

  it('Anmeldelink: nicht im Entwurf, nicht ohne Formular-Adresse; ohne Teilen-Menü kein „Teilen“', async () => {
    stelle(true, 2);
    zeigen();
    await karteIn('Termin');
    expect(screen.queryByRole('region', { name: 'Anmeldelink' })).toBeNull();
    cleanup();
    stelle(true, 1);
    zeigen(null);
    await karteIn('Termin');
    expect(screen.queryByRole('region', { name: 'Anmeldelink' })).toBeNull();
    cleanup();
    stelle(true, 1);
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    await within(karte).findByRole('button', { name: 'Kopieren' });
    expect(within(karte).queryByRole('button', { name: 'Teilen' })).toBeNull();
  });

  it('Anmeldelink: nimmt ChurchTools nichts an → kein Link, was fehlt, „Jetzt einrichten“ öffnet das Freigeben', async () => {
    stelle(true, 1);
    m.anmeldeBedingungen.mockResolvedValue(['Die Gruppe hat keine Leitung.']);
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    expect(await within(karte).findByText('Die Gruppe hat keine Leitung.')).toBeTruthy();
    expect(within(karte).queryByRole('textbox', { name: 'Anmeldelink' })).toBeNull();
    expect(m.anmeldeBedingungen).toHaveBeenCalledWith(91);
    fireEvent.click(within(karte).getByRole('button', { name: 'Jetzt einrichten' }));
    expect(await screen.findByRole('button', { name: 'Jetzt freigeben' })).toBeTruthy();
  });

  it('Anmeldelink: nach „Jetzt einrichten“ prüft die Karte neu und zeigt den Link', async () => {
    stelle(true, 1);
    m.freigeben.mockResolvedValue();
    // Erst gesperrt (Karte), danach nimmt ChurchTools an (Fenster nach dem Freigeben, Karte nach dem Neuladen).
    m.anmeldeBedingungen.mockResolvedValueOnce(['Die Gruppe hat keine Leitung.']);
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    fireEvent.click(await within(karte).findByRole('button', { name: 'Jetzt einrichten' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Jetzt freigeben' }));
    await waitFor(() => expect(m.freigeben).toHaveBeenCalledWith(91));
    expect(
      await within(await screen.findByRole('region', { name: 'Anmeldelink' })).findByRole(
        'textbox',
        { name: 'Anmeldelink' },
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Die Gruppe hat keine Leitung.')).toBeNull();
  });

  it('Anmeldelink: ohne Recht kein „Jetzt einrichten“, sondern wer es kann', async () => {
    stelle(false, 1);
    m.anmeldeBedingungen.mockResolvedValue(['Die Gruppe hat keine Leitung.']);
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    expect(await within(karte).findByText('Einrichten kann die Leitung der Gruppe.')).toBeTruthy();
    expect(within(karte).queryByRole('button', { name: 'Jetzt einrichten' })).toBeNull();
  });

  it('Anmeldelink: fehlt nur der laufende Zeitraum → Link bleibt, mit Hinweis', async () => {
    stelle(true, 1);
    m.anmeldeBedingungen.mockResolvedValue([ZEITRAUM_ZU]);
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    expect(await within(karte).findByRole('textbox', { name: 'Anmeldelink' })).toBeTruthy();
    expect(within(karte).getByText(/funktioniert, sobald er beginnt/)).toBeTruthy();
    expect(within(karte).queryByRole('alert')).toBeNull();
  });

  it('Anmeldelink: Prüfung scheitert vorübergehend → Link bleibt (nicht verstecken), mit Hinweis', async () => {
    stelle(true, 1);
    m.anmeldeBedingungen.mockRejectedValue(new ApiError(503, 'kurz weg'));
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    expect(await within(karte).findByRole('textbox', { name: 'Anmeldelink' })).toBeTruthy();
    expect(within(karte).getByText(/ließ sich gerade nicht prüfen/)).toBeTruthy();
  });

  it('Anmeldung: Beginn 0:00 und Schluss 23:59 in Ortszeit, als UTC gespeichert', async () => {
    stelle(true);
    m.speichereAnmeldung.mockResolvedValue();
    zeigen();
    const karte = await karteIn('Anmeldung');
    fireEvent.click(within(karte).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Anmeldung ab'), { target: { value: '2026-10-20' } });
    fireEvent.change(screen.getByLabelText('Anmeldeschluss'), { target: { value: '2026-11-12' } });
    fireEvent.change(screen.getByLabelText('Plätze (leer = unbegrenzt)'), {
      target: { value: '60' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() =>
      expect(m.speichereAnmeldung).toHaveBeenCalledWith(91, {
        maxPlaetze: 60,
        warteliste: false,
        ab: '2026-10-19T22:00:00Z',
        bis: '2026-11-12T22:59:00Z',
      }),
    );
  });

  it('Kontakt für Rückfragen (A6-4): ungültig → Speichern gesperrt; gültig → in die Einstellungen, auf der Karte', async () => {
    stelle(true);
    m.speichereAnmeldung.mockResolvedValue();
    zeigen();
    const karte = await karteIn('Anmeldung');
    expect(within(karte).getByText('Kontakt')).toBeTruthy();
    fireEvent.click(within(karte).getByRole('button', { name: 'Bearbeiten' }));
    const feld = screen.getByLabelText('Kontakt für Rückfragen (E-Mail)');
    fireEvent.change(feld, { target: { value: 'kinder@' } });
    expect(screen.getByText('Bitte eine gültige E-Mail-Adresse eintragen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Speichern' })).toHaveProperty('disabled', true);
    fireEvent.change(feld, { target: { value: ' kinder@gemeinde.test ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(m.aendereEinstellungen).toHaveBeenCalled());
    const aendern = m.aendereEinstellungen.mock.calls[0][1];
    expect(aendern(neueEinstellungen('einfach')).kontakt).toBe('kinder@gemeinde.test');
  });
});

describe('Bezahlung, Freigeben, Geburtsdatum (A4)', () => {
  const zwoelfEuro = {
    ...neueEinstellungen('einfach').preis,
    grundpreis: { ...neueEinstellungen('einfach').preis.grundpreis, betragCent: 1200 },
  };

  it('Preise ohne Bankverbindung: Karte sagt „fehlt noch“, Freigeben weist darauf hin', async () => {
    stelle(true, 2, { preis: zwoelfEuro });
    zeigen();
    const karte = await karteIn('Bezahlung');
    expect(within(karte).getByText('fehlt noch')).toBeTruthy();
    await freigebenKlicken();
    expect(screen.getByText(/Es gibt Preise, aber noch keine Bankverbindung/)).toBeTruthy();
  });

  it('kostenlos: kein Konto nötig, kein Hinweis', async () => {
    stelle(true);
    zeigen();
    const karte = await karteIn('Bezahlung');
    expect(within(karte).getByText('keine (kostenlos)')).toBeTruthy();
    await freigebenKlicken();
    expect(screen.queryByText(/noch keine Bankverbindung/)).toBeNull();
  });

  it('Bezahlung: Zahlarten der Gemeinde an- und abwählen (A7-2); keine gewählt → Speichern gesperrt', async () => {
    stelle(true, 2);
    bz.speichereBezahlung.mockResolvedValue();
    zeigen();
    const karte = await karteIn('Bezahlung');
    expect(within(karte).getByText('Überweisung, Bar, PayPal')).toBeTruthy();
    fireEvent.click(within(karte).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: '✓ PayPal' }));
    expect(screen.getByRole('button', { name: 'PayPal' })).toHaveProperty('ariaPressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: '✓ Überweisung' }));
    fireEvent.click(screen.getByRole('button', { name: '✓ Bar' }));
    expect(screen.getByText('Bitte mindestens eine Zahlart wählen.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Speichern' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Bar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() =>
      expect(bz.speichereBezahlung).toHaveBeenCalledWith(
        91,
        expect.objectContaining({ ohneZahlarten: ['PayPal', 'Überweisung'] }),
      ),
    );
  });

  it('Bezahlung: abgewählte Zahlarten fehlen auf der Karte (A7-2)', async () => {
    stelle(true, 2, {
      bezahlung: { ...neueEinstellungen('einfach').bezahlung, ohneZahlarten: ['PayPal'] },
    });
    zeigen();
    const karte = await karteIn('Bezahlung');
    expect(within(karte).getByText('Überweisung, Bar')).toBeTruthy();
  });

  it('Bezahlung: falsche IBAN → Meldung, Speichern gesperrt; richtige → gespeichert wie eingegeben', async () => {
    stelle(true, 2, { preis: zwoelfEuro });
    bz.speichereBezahlung.mockResolvedValue();
    zeigen();
    const karte = await karteIn('Bezahlung');
    fireEvent.click(within(karte).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Kontoinhaber'), { target: { value: 'Gemeinde e.V.' } });
    fireEvent.change(screen.getByLabelText('IBAN'), {
      target: { value: 'DE89 3704 0044 0532 0130 01' },
    });
    expect(screen.getByText(/Die IBAN stimmt nicht/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Speichern' })).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText('IBAN'), {
      target: { value: 'DE89 3704 0044 0532 0130 00' },
    });
    expect(screen.getByText(/IBAN stimmt \(Prüfziffer passt\)/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() =>
      expect(bz.speichereBezahlung).toHaveBeenCalledWith(91, {
        kontoinhaber: 'Gemeinde e.V.',
        iban: 'DE89370400440532013000',
        bic: '',
        fristTage: 14,
        zweck: '[Nachname]',
        ohneZahlarten: [],
      }),
    );
  });

  it('Karte Formular: sagt, ob das Geburtsdatum abgefragt wird – die Karte „Wer meldet sich an?“ gibt es nicht mehr (A2-4)', async () => {
    stelle(true);
    zeigen();
    const karte = await karteIn('Formular');
    expect(within(karte).getByText('wird nicht abgefragt')).toBeTruthy();
    expect(within(karte).getByText('Teilnehmende')).toBeTruthy();
    expect(screen.queryByText('Wer meldet sich an?')).toBeNull();
  });

  it('Preise nach Alter ohne Geburtsdatum: „Im Formular ergänzen“ springt in den Baukasten (dort steht der Hinweis mit dem Knopf)', async () => {
    stelle(true, 2, {
      preis: { ...zwoelfEuro, alter: [{ von: 0, bis: 2, art: 'frei', wert: 0 }] },
    });
    const onReiter = vi.fn();
    zeigen(undefined, undefined, onReiter);
    await karteIn('Preise');
    fireEvent.click(await screen.findByRole('button', { name: 'Im Formular ergänzen' }));
    expect(onReiter).toHaveBeenCalledWith('formular');
  });

  it('Anmeldungen werden gezählt und im Preis-Fenster genannt', async () => {
    stelle(true, 2, { preis: zwoelfEuro });
    m.anmeldungenZahl.mockResolvedValue(12);
    zeigen();
    const karte = await karteIn('Preise');
    fireEvent.click(within(karte).getByRole('button', { name: /Grundpreis/ }));
    expect(screen.getByText(/Es gibt schon 12 Anmeldungen/)).toBeTruthy();
  });
});

describe('Rückgängig nach dem Speichern (A4-Nachtrag)', () => {
  it('jedes Fenster meldet die Änderung mit dem Stand VOR dem Speichern als Weg zurück', async () => {
    stelle(true);
    m.aendereEinstellungen.mockResolvedValue(neueEinstellungen('einfach'));
    const geaendert = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="vorbereiten"
        zeitzone={ZONE}
        onZurueck={() => {}}
        onGeaendert={geaendert}
      />,
    );
    schritteAufklappen();
    const karte = await karteIn('Datenschutz');
    fireEvent.click(within(karte).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Monate nach dem Ende (1–36)'), {
      target: { value: '6' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    const [a, weg] = geaendert.mock.calls[0];
    expect(a.text).toBe('Löschfrist gespeichert.');
    expect(weg).toBe(false);
    await a.rueckgaengig();
    expect(m.wiederherstellen).toHaveBeenCalledWith(91, {
      name: 'Gemeindeessen',
      statusId: 2,
      einstellungen: neueEinstellungen('einfach'),
      anmeldung: { maxPlaetze: null, warteliste: false, ab: null, bis: null },
      fuerWen: { zielgruppeId: null, altersgruppeIds: [] },
      anfragen: { an: false, haelt: false },
    });
  });

  it('„Verwalten“ nur mit Recht', async () => {
    stelle(false);
    zeigen();
    await screen.findByText(/Einrichten und freigeben kann die Leitung/);
    expect(screen.queryByRole('button', { name: 'Verwalten' })).toBeNull();
  });
});

describe('Neue Veranstaltung (A3, #486)', () => {
  const TEAMS = [{ id: 7, name: 'Technik', leitung: false }];
  it('Vorlage: legt mit Name, Team, Art und Vorlage an', async () => {
    m.legeVeranstaltungAn.mockResolvedValue(91);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' Kindertag ' } });
    // Ohne eigene Vorlagen stehen die Vorschläge da – nach dem Laden.
    fireEvent.click(await screen.findByRole('button', { name: /Kinder-Event/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(91));
    expect(m.legeVeranstaltungAn).toHaveBeenCalledWith({
      name: 'Kindertag',
      teamId: 7,
      artId: 5,
      vorlage: 'kinder',
    });
  });
  it('wie eine frühere: kopiert die gewählte Veranstaltung des Teams', async () => {
    m.veranstaltungenVon.mockResolvedValue([
      { id: 40, name: 'Kindertag 2026' },
      { id: 41, name: 'Sommerfest' },
    ]);
    m.kopiereVeranstaltung.mockResolvedValue(95);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Kindertag 2027' } });
    fireEvent.click(screen.getByRole('button', { name: /Wie eine frühere/ }));
    fireEvent.change(await screen.findByLabelText('Welche?'), { target: { value: '41' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(fertig).toHaveBeenCalledWith(95));
    expect(m.kopiereVeranstaltung).toHaveBeenCalledWith(41, 'Kindertag 2027');
  });
  it('wie eine frühere: die erste ist vorgewählt', async () => {
    m.veranstaltungenVon.mockResolvedValue([
      { id: 40, name: 'Kindertag 2026' },
      { id: 41, name: 'Sommerfest' },
    ]);
    m.kopiereVeranstaltung.mockResolvedValue(95);
    const fertig = vi.fn();
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={fertig} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Kindertag 2027' } });
    fireEvent.click(screen.getByRole('button', { name: /Wie eine frühere/ }));
    expect(await screen.findByLabelText<HTMLSelectElement>('Welche?')).toHaveProperty(
      'value',
      '40',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() => expect(m.kopiereVeranstaltung).toHaveBeenCalledWith(40, 'Kindertag 2027'));
  });

  it('wie eine frühere, anderes Team: dessen erste ist gewählt – nicht die Wahl beim ersten Team', async () => {
    const ZWEI = [...TEAMS, { id: 8, name: 'Jugend', leitung: false }];
    m.veranstaltungenVon.mockImplementation((team: number) =>
      Promise.resolve(
        team === 7
          ? [
              { id: 40, name: 'Kindertag 2026' },
              { id: 41, name: 'Sommerfest' },
            ]
          : [{ id: 50, name: 'Jugendabend' }],
      ),
    );
    m.kopiereVeranstaltung.mockResolvedValue(95);
    render(<NeueVeranstaltung teams={ZWEI} artId={5} onFertig={() => {}} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Jugendabend 2027' } });
    fireEvent.click(screen.getByRole('button', { name: /Wie eine frühere/ }));
    fireEvent.change(await screen.findByLabelText('Welche?'), { target: { value: '41' } });
    fireEvent.change(screen.getByLabelText('Gehört zur Gruppe'), { target: { value: '8' } });
    await screen.findByRole('option', { name: 'Jugendabend' });
    // Angelegt wird, was gewählt ist – die Auswahlliste zeigt einen fremden Wert nur scheinbar als ersten.
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    await waitFor(() =>
      expect(m.kopiereVeranstaltung).toHaveBeenCalledWith(50, 'Jugendabend 2027'),
    );
  });

  it('wie eine frühere: lassen sie sich nicht laden, steht der Fehler da', async () => {
    m.veranstaltungenVon.mockRejectedValue(new TypeError('Failed to fetch'));
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={() => {}} onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /Wie eine frühere/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/antwortet gerade nicht/);
  });

  it('ohne Namen nicht anlegbar', () => {
    render(<NeueVeranstaltung teams={TEAMS} artId={5} onFertig={() => {}} onClose={() => {}} />);
    expect(screen.getByRole('button', { name: 'Anlegen' })).toHaveProperty('disabled', true);
  });
});

describe('Laden in den Fenstern (#845, Scheibe 3d)', () => {
  const fenster = () => screen.getByRole('dialog');
  const terminFenster = async () => {
    const termin = await karteIn('Termin');
    fireEvent.click(within(termin).getByRole('button', { name: 'Bearbeiten' }));
  };

  it('Freigeben: wer schon Leitung ist, ist vorgewählt – nicht, wer freigibt', async () => {
    stelle(true);
    m.leitungsKandidaten.mockResolvedValue([
      { personId: 1, name: 'Alwin Friesen', leitung: false },
      { personId: 2, name: 'Bea Team', leitung: true },
    ]);
    zeigen();
    await freigebenKlicken();
    const bea = await screen.findByRole('button', { name: 'Bea Team' });
    expect(bea.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Alwin Friesen' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
  });

  it('Freigeben: lässt sich die Leitung nicht laden, sagt es das Fenster', async () => {
    stelle(true);
    m.leitungsKandidaten.mockRejectedValue(new TypeError('Failed to fetch'));
    zeigen();
    await freigebenKlicken();
    expect((await within(fenster()).findByRole('alert')).textContent).toMatch(
      /antwortet gerade nicht/,
    );
  });

  it('Termin: lassen sich die Kalender nicht laden, sagt es das Fenster', async () => {
    stelle(true);
    m.kalenderListe.mockRejectedValue(new TypeError('Failed to fetch'));
    zeigen();
    await terminFenster();
    expect(await within(fenster()).findByText(/antwortet gerade nicht/)).toBeTruthy();
  });

  it('Termin: lassen sich die Termine nicht laden, sagt es das Fenster', async () => {
    stelle(true);
    m.termineIn.mockRejectedValue(new TypeError('Failed to fetch'));
    zeigen();
    await terminFenster();
    expect(await within(fenster()).findByText(/antwortet gerade nicht/)).toBeTruthy();
  });

  it('Termin: die Termine stehen nach Beginn sortiert, egal wie ChurchTools sie liefert', async () => {
    stelle(true);
    m.kalenderListe.mockResolvedValue([{ id: 1, name: 'Sonstige Veranstaltung', schreiben: true }]);
    const termin = (id: number, title: string, startDate: string) => ({
      id,
      title,
      startDate,
      endDate: startDate,
      address: null,
    });
    m.termineIn.mockResolvedValue([
      termin(2, 'Adventsfeier', '2026-12-05T14:00:00Z'),
      termin(1, 'Herbstfest', '2026-11-28T14:00:00Z'),
    ]);
    zeigen();
    await terminFenster();
    await within(fenster()).findByRole('button', { name: /Herbstfest/ });
    const namen = within(fenster())
      .getAllByRole('button', { name: /Herbstfest|Adventsfeier/ })
      .map((b) => b.textContent?.replace(/Sa,.*$/, ''));
    expect(namen).toEqual(['Herbstfest', 'Adventsfeier']);
  });

  it('QR-Code: lässt sich das Bild nicht bauen, sagt es das Fenster', async () => {
    stelle(true, 1);
    vi.mocked(QR).qrPng.mockRejectedValueOnce(new Error('Leinwand'));
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    fireEvent.click(await within(karte).findByRole('button', { name: 'QR-Code' }));
    expect((await within(fenster()).findByRole('alert')).textContent).toMatch(
      /antwortet gerade nicht/,
    );
  });
});

describe('Nachprüfung (A6-5c, #623)', () => {
  const karten = () =>
    [...document.querySelectorAll('section[aria-label]')].map((x) => x.getAttribute('aria-label'));

  it('Entwurf → keine Nachprüfung, nichts geladen', async () => {
    mg.ladeMitglieder.mockClear();
    stelle(true, 2);
    zeigen();
    await karteIn('Anmeldung');
    expect(mg.ladeMitglieder).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: 'Nachprüfung' })).toBeNull();
  });

  it('alles stimmt → klein unten bei den Anmeldungen (U1), „Alles stimmt ✓“; unter „Vorbereiten“ nicht', async () => {
    stelle(true, 1);
    mg.ladeMitglieder.mockResolvedValue(STAND);
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    zeigen(undefined, 'anmeldungen');
    expect(await screen.findByText('Alles stimmt ✓')).toBeTruthy();
    expect(screen.getByText('Alle 3 Beträge stimmen.')).toBeTruthy();
    expect(karten().indexOf('Nachprüfung')).toBeGreaterThan(karten().indexOf('Anmeldungen'));
    cleanup();
    zeigen();
    await karteIn('Anmeldung');
    expect(screen.queryByRole('region', { name: 'Nachprüfung' })).toBeNull();
  });

  it('mit Hinweisen → oben unter dem Anmeldelink, mit Grund und Beträgen', async () => {
    stelle(true, 1);
    mg.ladeMitglieder.mockResolvedValue(STAND);
    np.nachpruefungAus.mockReturnValue(PRUEF_HINWEISE);
    zeigen();
    expect(await screen.findByText('3 Hinweise')).toBeTruthy();
    // Auswahl fehlt: keine geratene Zahl.
    const nummer = screen.getByText(/Keine Auswahl gespeichert/).closest('li')!;
    expect(nummer.textContent).toMatch(/gemeldet 15,00 €$/);
    expect(karten().indexOf('Nachprüfung')).toBeLessThan(karten().indexOf('Anmeldung'));
    // „Platz frei – jemand wartet“ steht seit U2-1 in der Kachel und im Reiter Warteliste, nicht in der Nachprüfung.
    expect(screen.queryByText(/Platz ist frei, aber/)).toBeNull();
    expect(screen.getByText('Betrag weicht von den Regeln ab – bitte prüfen')).toBeTruthy();
    expect(screen.getByText(/gemeldet nichts|gemeldet 0,00 €/)).toBeTruthy();
  });

  it('E120: „Ohne Anmeldeformular“ – wer an der Erweiterung vorbei angemeldet ist, mit Tag und „Anmeldung öffnen“', async () => {
    stelle(true, 1);
    mg.ladeMitglieder.mockResolvedValue(STAND);
    np.nachpruefungAus.mockReturnValue({
      ...PRUEF_OK,
      ohneFormular: [
        { schluessel: 'p30', name: 'Pg Messung', personId: 30, angemeldetAm: '2026-12-11' },
      ],
      hinweise: 1,
    });
    zeigen();
    expect(await screen.findByText('1 Hinweis')).toBeTruthy();
    const teil = screen.getByRole('heading', { name: 'Ohne Anmeldeformular' }).parentElement!;
    const zeile = within(teil).getByText('Pg Messung').closest('li')!;
    expect(zeile.textContent).toMatch(/Angemeldet am Fr, 11\.12\.2026$/);
    expect(within(zeile).getByRole('button', { name: 'Anmeldung öffnen' })).toBeTruthy();
  });

  it('auch ohne Bearbeiten-Recht sichtbar; Mitglieder nicht lesbar (null) → keine Karte', async () => {
    stelle(false, 1);
    mg.ladeMitglieder.mockResolvedValue(null);
    zeigen();
    await screen.findByText(/Einrichten und freigeben kann die Leitung/);
    await waitFor(() => expect(mg.ladeMitglieder).toHaveBeenCalled());
    expect(screen.queryByRole('region', { name: 'Nachprüfung' })).toBeNull();
  });

  it('„Neu prüfen“: die Karte bleibt während des Prüfens oben (springt nicht)', async () => {
    stelle(true, 1);
    let fertig: (n: typeof STAND) => void = () => {};
    np.nachpruefungAus.mockReturnValue(PRUEF_HINWEISE);
    mg.ladeMitglieder
      .mockResolvedValueOnce(STAND)
      .mockImplementationOnce(() => new Promise((r) => (fertig = r)));
    zeigen();
    await screen.findByText('3 Hinweise');
    fireEvent.click(screen.getByRole('button', { name: 'Neu prüfen' }));
    expect(await screen.findByRole('button', { name: 'Prüft …' })).toHaveProperty('disabled', true);
    expect(karten().indexOf('Nachprüfung')).toBeLessThan(karten().indexOf('Anmeldung'));
    await act(async () => fertig(STAND));
    expect(screen.getByText('3 Hinweise')).toBeTruthy();
  });

  it('scheitert vorübergehend → Meldung, „Neu prüfen“ lädt noch einmal', async () => {
    stelle(true, 1);
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    mg.ladeMitglieder.mockRejectedValueOnce(new Error('502')).mockResolvedValueOnce(STAND);
    zeigen(undefined, 'anmeldungen');
    expect(await screen.findByText(/Ließ sich gerade nicht prüfen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Neu prüfen' }));
    expect(await screen.findByText('Alles stimmt ✓')).toBeTruthy();
  });
});

describe('Reiter Anmeldungen (A7-2)', () => {
  it('nach „bezahlt“ lädt die Seite auch die Einstellungen neu – das erste „bezahlt“ kann das Feld „Zahlart“ anlegen', async () => {
    stelle(true, 1, eListe());
    mg.ladeMitglieder.mockResolvedValue({
      ...standListe(mitgliederListe('AAAAAA', [true, true], 10)),
      verlaufGekuerzt: false,
    });
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    render(
      <VeranstaltungSeite
        id={91}
        reiter="anmeldungen"
        zeitzone={ZONE}
        formularAdresse="https://anmeldung.beispiel.de/"
        onZurueck={() => {}}
      />,
    );
    schritteAufklappen();
    fireEvent.click(await screen.findByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Als bezahlt markieren' }));
    await waitFor(() => expect(za.zahlungSpeichern).toHaveBeenCalled());
    await waitFor(() => expect(m.einstellungenVon).toHaveBeenCalledTimes(2));
    // Das Fenster bleibt dabei offen.
    expect(screen.getByText(/Für die ganze Anmeldung/)).toBeTruthy();
  });
});

describe('Reiter Anmeldungen als Mitarbeiter', () => {
  const oeffnen = async () => {
    stelle(false, 1, eListe());
    m.darfAnmeldungenBearbeiten.mockResolvedValue(true);
    mg.ladeMitglieder.mockResolvedValue({
      ...standListe(mitgliederListe('AAAAAA', [true, false], 10)),
      verlaufGekuerzt: false,
    });
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    zeigen(undefined, 'anmeldungen');
    fireEvent.click(await screen.findByRole('button', { name: /Maria Beispiel/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Nachrücken lassen' }));
  };

  it.each([
    [true, /ChurchTools schickt Lena die Bestätigung mit Betrag/],
    [false, /ChurchTools schickt nur „Deine Anmeldung war erfolgreich“/],
  ])(
    'Abläufe nicht lesbar: Die Einstellung der Gruppe sagt, ob ChurchTools die Bestätigung schickt (%s)',
    async (aus, satz) => {
      ab.ablaeufeLesen.mockRejectedValue(new ApiError(403, 'Forbidden'));
      m.bestaetigungLautGruppe.mockResolvedValue(aus);
      await oeffnen();
      await waitFor(() => expect(screen.getByRole('dialog').textContent).toMatch(satz));
      ab.ablaeufeLesen.mockReset();
    },
  );
});

describe('QR-Code und Aushang (A8-4)', () => {
  it('vierter Knopf der Karte: QR zum Link, Bild teilen, Aushang mit Termin und Anmeldeschluss in Ortszeit', async () => {
    stelle(true, 1, {
      termin: { beginn: '2026-11-21T12:00', ende: null, ort: 'Gemeindehaus', terminId: null },
    });
    // 0:30 Uhr Ortszeit am 11.11. ist in UTC noch der 10.11. – gezeigt wird der Tag in Ortszeit.
    m.anmeldungVon.mockResolvedValue({
      maxPlaetze: null,
      warteliste: false,
      ab: null,
      bis: '2026-11-10T23:30:00Z',
    });
    zeigen();
    const karte = await screen.findByRole('region', { name: 'Anmeldelink' });
    fireEvent.click(await within(karte).findByRole('button', { name: 'QR-Code' }));
    const LINK = 'https://anmeldung.beispiel.de/#ct.test/91';
    expect(screen.getByRole('img', { name: `QR-Code zu ${LINK}` })).toBeTruthy();
    const aushang = await screen.findByRole('button', { name: 'Aushang als PDF' });
    // Fenster wie ChurchTools (E6-O F4): beide Wege unten rechts, der Aushang als Hauptknopf zuletzt.
    expect(fensterKnoepfe()[0]).toBe('Fenster schließen');
    expect(fensterKnoepfe().slice(-3)).toEqual([
      'Abbrechen',
      'QR-Code als Bild',
      'Aushang als PDF',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'QR-Code als Bild' }));
    expect(tf.shareOrDownload.mock.calls[0][1]).toBe('Gemeindeessen – QR-Code.png');
    fireEvent.click(aushang);
    const [doc, name] = tp.sharePdf.mock.calls[0];
    expect(name).toBe('Gemeindeessen – Aushang');
    const roh = doc.output();
    for (const t of [
      '(Gemeindeessen)',
      '(Sa, 21.11.2026 · Gemeindehaus)',
      '(Jetzt anmelden)',
      `(${LINK})`,
      '(Anmeldung bis Mi, 11.11.2026)',
    ])
      expect(roh).toContain(t);
  });
});

/** Fenster wie ChurchTools (E6-O F4): X oben rechts, die Knöpfe unten rechts – der Hauptknopf zuletzt. */
describe('Fenster der Veranstaltung im ChurchTools-Aufbau', () => {
  const oeffne = async (karte: string) => {
    zeigen();
    const k = await karteIn(karte);
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
  };

  it('Anmeldung, Bezahlung, Datenschutz: unten „Abbrechen · Speichern“', async () => {
    for (const karte of ['Anmeldung', 'Bezahlung', 'Datenschutz']) {
      stelle(true);
      await oeffne(karte);
      expect(fensterKnoepfe()[0]).toBe('Fenster schließen');
      expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Speichern']);
      cleanup();
    }
  });

  it('Termin: „Aus dem Kalender“ wählt per Tipp – nur das X; „Neu anlegen“ mit Hauptknopf', async () => {
    stelle(true);
    await oeffne('Termin');
    // Erst wenn der Kalender geladen ist, gäbe es überhaupt einen Hauptknopf – davor prüfen hieße nichts prüfen.
    await screen.findByRole('textbox', { name: 'Link zur Anmeldung' });
    expect(fensterKnoepfe()).not.toContain('Abbrechen');
    fireEvent.click(await screen.findByRole('button', { name: 'Neu anlegen' }));
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Termin anlegen und übernehmen']);
  });

  it('Freigeben: „Abbrechen · Jetzt freigeben“; danach „noch nicht offen“ nur „Verstanden“', async () => {
    stelle(true);
    m.freigeben.mockResolvedValue();
    m.anmeldeBedingungen.mockResolvedValue(['Der Anmeldezeitraum hat noch nicht begonnen.']);
    zeigen();
    await freigebenKlicken();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    expect(fensterKnoepfe().slice(-2)).toEqual(['Abbrechen', 'Jetzt freigeben']);
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    await screen.findByText('Freigegeben – aber noch nicht offen');
    expect(fensterKnoepfe()).toEqual(['Fenster schließen', 'Verstanden']);
  });

  it('Freigeben: während es läuft, sind X und „Abbrechen“ gesperrt', async () => {
    stelle(true);
    m.freigeben.mockReturnValue(new Promise(() => {}));
    zeigen();
    await freigebenKlicken();
    await screen.findByRole('button', { name: 'Alwin Friesen' });
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt freigeben' }));
    await screen.findByRole('button', { name: 'Wird freigegeben …' });
    expect(screen.getByRole('button', { name: 'Fenster schließen' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Abbrechen' }),
    ).toHaveProperty('disabled', true);
  });

  it('Neue Veranstaltung: unten „Abbrechen · Anlegen“', () => {
    render(
      <NeueVeranstaltung
        teams={[{ id: 7, name: 'Technik', leitung: false }]}
        artId={5}
        onFertig={() => {}}
        onClose={() => {}}
      />,
    );
    expect(knopfFolge()[0]).toBe('Fenster schließen');
    expect(knopfFolge().slice(-2)).toEqual(['Abbrechen', 'Anlegen']);
  });
});

describe('Löschen (A9-3a)', () => {
  /** Termin weit in der Vergangenheit bzw. Zukunft – damit die Tests nicht am heutigen Datum hängen. */
  const termin = (tag: string) => ({
    termin: { beginn: `${tag}T10:00`, ende: `${tag}T18:00`, ort: '', terminId: 1 },
  });
  const stand = (x: Partial<AB.AblaufStand>) =>
    ab.ablaeufeLesen.mockResolvedValue({
      platz: true,
      warte: true,
      standardMail: false,
      absender: 'Alwin Friesen',
      absenderId: 1,
      eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
      qr: false,
      loeschDatum: null,
      anmeldeschluss: null,
      erinnerungen: [],
      zweite: null,
      vorlage: null,
      ...x,
    });
  const karte = () => karteIn('Datenschutz');

  it('Karte: das Datum aus ChurchTools; ohne Termin kein Löschdatum; erreicht und nicht eingetragen → Hinweis', async () => {
    stand({ loeschDatum: '2099-04-15' });
    stelle(true, 1, termin('2099-01-15'));
    zeigen();
    await waitFor(async () =>
      expect((await karte()).textContent).toMatch(
        /15\.04\.2099.*entfernt ChurchTools alle.*Anmeldeschluss ist darum spätestens .*14\.04\.2099\./,
      ),
    );
    cleanup();
    stelle(true, 1);
    zeigen();
    expect((await karte()).textContent).toMatch(/kein Löschdatum.*Ohne Termin/);
    cleanup();
    stand({ loeschDatum: '2099-04-15', loeschenOffen: '2020-04-15' });
    stelle(true, 1, termin('2020-01-15'));
    zeigen();
    await waitFor(async () =>
      expect((await karte()).textContent).toMatch(/15\.04\.2020 – schon erreicht/),
    );
    cleanup();
    // Schon eingetragen und erreicht (nach „Jetzt löschen“): nicht mehr „dann entfernt …“.
    stand({ loeschDatum: '2020-04-15' });
    stelle(true, 1, termin('2020-01-15'));
    zeigen();
    await waitFor(async () =>
      expect((await karte()).textContent).toMatch(
        /15\.04\.2020ChurchTools hat die Anmeldungen entfernt, die Anmeldung ist geschlossen\./,
      ),
    );
  });

  it('Frist so, dass das Datum erreicht ist: Rückfrage mit Zahl; „Zurück“ speichert nichts, „Jetzt … löschen“ ohne Rückgängig', async () => {
    stand({ loeschDatum: '2099-04-15' });
    stelle(true, 1, termin('2020-01-15'));
    m.anmeldungenZahl.mockResolvedValue(3);
    const geaendert = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="vorbereiten"
        zeitzone={ZONE}
        onZurueck={() => {}}
        onGeaendert={geaendert}
      />,
    );
    schritteAufklappen();
    const k = await karte();
    await waitFor(() => expect(within(k).getByRole('button', { name: 'Bearbeiten' })).toBeTruthy());
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
    expect(
      screen.getByText(
        /^Am .* entfernt ChurchTools alle Anmeldungen mit allen Angaben.*Anmeldeschluss ist darum spätestens/,
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(screen.getByText('Sofort löschen?')).toBeTruthy();
    expect(screen.getByText(/sofort alle 3 Anmeldungen/)).toBeTruthy();
    expect(screen.getByText(/die Anmeldung wird geschlossen/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(m.aendereEinstellungen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    fireEvent.click(screen.getByRole('button', { name: 'Jetzt 3 Anmeldungen löschen' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(ab.ablaeufeEinrichten).toHaveBeenCalledWith(91, 1, undefined, undefined, {
      loeschenBestaetigt: true,
      heute: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
    expect(geaendert.mock.calls[0][0]).toEqual({
      text: 'Löschfrist gespeichert – die Anmeldungen sind entfernt.',
      rueckgaengig: null,
    });
  });

  it('Rückfrage bei einer einzigen Anmeldung: „die eine Anmeldung“, nicht „alle 1 Anmeldungen“', async () => {
    stand({ loeschDatum: '2099-04-15' });
    stelle(true, 1, termin('2020-01-15'));
    m.anmeldungenZahl.mockResolvedValue(1);
    zeigen();
    const k = await karte();
    await waitFor(() => expect(within(k).getByRole('button', { name: 'Bearbeiten' })).toBeTruthy());
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(screen.getByText(/sofort die eine Anmeldung/)).toBeTruthy();
    expect(screen.queryByText(/alle 1 Anmeldungen/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Jetzt eine Anmeldung löschen' })).toBeTruthy();
  });

  it('Datum erreicht, aber niemand angemeldet: keine Rückfrage – es geht nichts verloren, Rückgängig bleibt', async () => {
    stand({ loeschDatum: '2099-04-15' });
    stelle(true, 1, termin('2020-01-15'));
    m.anmeldungenZahl.mockResolvedValue(0);
    const geaendert = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="vorbereiten"
        zeitzone={ZONE}
        onZurueck={() => {}}
        onGeaendert={geaendert}
      />,
    );
    schritteAufklappen();
    const k = await karte();
    await waitFor(() => expect(within(k).getByRole('button', { name: 'Bearbeiten' })).toBeTruthy());
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(screen.queryByText('Sofort löschen?')).toBeNull();
    expect(ab.ablaeufeEinrichten).toHaveBeenCalledWith(91, 1, undefined, undefined, {
      loeschenBestaetigt: false,
      heute: expect.any(String),
    });
    expect(geaendert.mock.calls[0][0].rueckgaengig).toBeTypeOf('function');
  });

  it('Karte „Datenschutz“: „1 Monat“, ab 2 „Monate“', async () => {
    stelle(true, 2, termin('2099-01-15'));
    zeigen();
    const k = await karte();
    expect(k.textContent).toMatch(/3 Monate nach dem Ende/);
    cleanup();
    stelle(true, 2, { ...termin('2099-01-15'), loeschfristMonate: 1 });
    zeigen();
    expect((await karte()).textContent).toMatch(/1 Monat nach dem Ende/);
  });

  it('Datum in der Zukunft: ohne Rückfrage gespeichert und in die Abläufe geschrieben, mit Rückgängig', async () => {
    stand({ loeschDatum: '2099-04-15' });
    stelle(true, 1, termin('2099-01-15'));
    const geaendert = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="vorbereiten"
        zeitzone={ZONE}
        onZurueck={() => {}}
        onGeaendert={geaendert}
      />,
    );
    schritteAufklappen();
    const k = await karte();
    await waitFor(() => expect(within(k).getByRole('button', { name: 'Bearbeiten' })).toBeTruthy());
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.change(screen.getByLabelText('Monate nach dem Ende (1–36)'), {
      target: { value: '6' },
    });
    expect(screen.getByText(/15\.07\.2099/)).toBeTruthy();
    // M16: Das Fenster sagt, dass der Verlauf der Personen bleibt (ein Wortlaut, `VERLAUF_BLEIBT`).
    expect(screen.getByText(new RegExp(VERLAUF_BLEIBT))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(screen.queryByText('Sofort löschen?')).toBeNull();
    expect(ab.ablaeufeEinrichten).toHaveBeenCalledWith(91, 1, undefined, undefined, {
      loeschenBestaetigt: false,
      heute: expect.any(String),
    });
    expect(geaendert.mock.calls[0][0].rueckgaengig).toBeTypeOf('function');
  });

  it('Abgleich zieht den Anmeldeschluss vor → die Karte „Anmeldung“ zeigt ihn gleich, ohne neu zu laden', async () => {
    stand({ loeschDatum: '2099-04-15', anmeldeschluss: '2099-04-14T21:59:00Z' });
    stelle(true, 1, termin('2099-01-15'));
    m.anmeldungVon.mockResolvedValue({
      maxPlaetze: null,
      warteliste: false,
      ab: '2099-01-01T00:00:00Z',
      bis: null,
    });
    zeigen();
    const k = await karteIn('Anmeldung');
    await waitFor(() => expect(k.textContent).toMatch(/bis .*14\.04\.2099/));
    expect(m.anmeldungVon).toHaveBeenCalledTimes(1);
  });

  it('Fenster „Anmeldung“ mit Löschdatum: Schluss nur bis zum Vortag – leer oder später lässt sich nicht speichern', async () => {
    stand({ loeschDatum: '2099-04-15', anmeldeschluss: '2099-04-14T21:59:00Z' });
    stelle(true, 1, termin('2099-01-15'));
    m.speichereAnmeldung.mockResolvedValue();
    zeigen();
    const k = await karteIn('Anmeldung');
    await waitFor(() => expect(k.textContent).toMatch(/14\.04\.2099/));
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
    const schluss = screen.getByLabelText('Anmeldeschluss');
    expect(schluss.getAttribute('max')).toBe('2099-04-14');
    expect(screen.getByText(/entfernt ChurchTools alle Anmeldungen \(Datenschutz\)/)).toBeTruthy();
    const speichern = () => screen.getByRole('button', { name: 'Speichern' });
    fireEvent.change(schluss, { target: { value: '' } });
    expect(speichern()).toHaveProperty('disabled', true);
    fireEvent.change(schluss, { target: { value: '2099-04-15' } });
    expect(speichern()).toHaveProperty('disabled', true);
    fireEvent.change(schluss, { target: { value: '2099-04-14' } });
    expect(speichern()).toHaveProperty('disabled', false);
    fireEvent.click(speichern());
    await waitFor(() =>
      expect(m.speichereAnmeldung).toHaveBeenCalledWith(
        91,
        expect.objectContaining({ bis: '2099-04-14T21:59:00Z' }),
      ),
    );
  });

  it('im Entwurf: nur die Frist – die Abläufe richtet erst das Freigeben ein', async () => {
    stelle(true, 2, termin('2020-01-15'));
    zeigen();
    const k = await karte();
    expect(k.textContent).toMatch(/wird beim Freigeben eingerichtet/);
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(m.aendereEinstellungen).toHaveBeenCalled());
    expect(screen.queryByText('Sofort löschen?')).toBeNull();
    expect(ab.ablaeufeEinrichten).not.toHaveBeenCalled();
  });
});

describe('Seitengerüst (U1): zwei Bereiche, Einstieg je nach Stand', () => {
  const seite = (reiter?: Reiter) => {
    const onReiter = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter={reiter}
        onReiter={onReiter}
        zeitzone={ZONE}
        formularAdresse="https://anmeldung.beispiel.de/"
        onZurueck={() => {}}
      />,
    );
    schritteAufklappen();
    return onReiter;
  };
  const bereich = (name: string) =>
    within(screen.getByRole('navigation', { name: 'Bereiche' })).getByRole('button', { name });

  it('Entwurf ohne Angabe → „Vorbereiten“ mit der Schrittleiste; „Anmeldungen“ führt in die Liste', async () => {
    stelle(true, 2);
    const onReiter = seite();
    expect(await karteIn('Termin')).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Schritte' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Nächster Schritt' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Kennzahlen' })).toBeNull();
    expect(bereich('Vorbereiten').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(bereich('Anmeldungen'));
    expect(onReiter).toHaveBeenCalledWith('anmeldungen');
  });

  it('freigegeben ohne Angabe → „Anmeldungen“ mit den Kennzahlen, ohne Schrittleiste', async () => {
    stelle(true, 1, eListe());
    mg.ladeMitglieder.mockResolvedValue({
      ...standListe(mitgliederListe('AAAAAA', [true, false], 10)),
      verlaufGekuerzt: false,
    });
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    seite();
    expect(await screen.findByRole('region', { name: 'Kennzahlen' })).toBeTruthy();
    expect(bereich('Anmeldungen').getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('region', { name: 'Termin' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Nächster Schritt' })).toBeNull();
  });

  it('H3: Die Einstellung der Gruppe kommt überall an – Kachel, Liste und beide Nachprüfungen', async () => {
    stelle(true, 1, eListe());
    const regel = { an: true, haelt: true };
    m.kopfVon.mockResolvedValue({
      name: 'Gemeindeessen',
      statusId: 1,
      bildUrl: null,
      fuerWen: { zielgruppeId: null, altersgruppeIds: [] },
      anfragen: regel,
    });
    mg.ladeMitglieder.mockResolvedValue({
      ...standListe(
        mitgliederListe('AAAAAA', [true, true], 10).map((x, i) =>
          i ? { ...x, groupMemberStatus: 'requested' } : x,
        ),
      ),
      verlaufGekuerzt: false,
    });
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    np.nachpruefungAus.mockClear();
    seite('anmeldungen');
    const kz = await screen.findByRole('region', { name: 'Kennzahlen' });
    await waitFor(() => expect(within(kz).getByText('1 fest · 1 angefragt')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /^Angefragt/ }));
    expect(screen.getByText(/Anfragen halten ihren Platz frei/)).toBeTruthy();
    expect(np.nachpruefungAus.mock.calls.length).toBeGreaterThan(1);
    expect(np.nachpruefungAus.mock.calls.every((c) => c[4] === regel)).toBe(true);
  });

  it('Kachel „Warteliste“ → Bereich „Anmeldungen“, die Liste beginnt mit der Warteliste', async () => {
    stelle(true, 1, eListe());
    mg.ladeMitglieder.mockResolvedValue({
      ...standListe(mitgliederListe('AAAAAA', [true, false], 10)),
      verlaufGekuerzt: false,
    });
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    const onReiter = seite('anmeldungen');
    const kz = await screen.findByRole('region', { name: 'Kennzahlen' });
    await waitFor(() => expect(within(kz).getByText('1 Anmeldung')).toBeTruthy());
    const chip = () =>
      within(screen.getByRole('region', { name: 'Anmeldungen' })).getByRole('button', {
        name: /^Warteliste/,
      });
    expect(chip().getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(within(kz).getByText('Warteliste'));
    expect(onReiter).toHaveBeenCalledWith('anmeldungen');
    expect(chip().getAttribute('aria-pressed')).toBe('true');
  });

  it('Karte „Formular“ öffnet den Baukasten; „‹ Zurück“ in seiner Kopfzeile führt zurück', async () => {
    stelle(true, 2);
    const onReiter = seite('vorbereiten');
    const karte = await karteIn('Formular');
    fireEvent.click(within(karte).getByRole('button', { name: 'Bearbeiten' }));
    expect(onReiter).toHaveBeenCalledWith('formular');
    cleanup();
    const zurueck = seite('formular');
    fireEvent.click(await screen.findByRole('button', { name: 'Zurück' }));
    expect(zurueck).toHaveBeenCalledWith('vorbereiten');
  });

  it('im Baukasten steht nur der Baukasten (A1): keine Kennzahlen, Nachprüfung, Bereiche, Übersicht', async () => {
    const freigegeben = () => {
      stelle(true, 1, eListe());
      mg.ladeMitglieder.mockResolvedValue({
        ...standListe(mitgliederListe('AAAAAA', [true, false], 10)),
        verlaufGekuerzt: false,
      });
      np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    };
    freigegeben();
    m.einstellungenVon.mockResolvedValue(neueEinstellungen('einfach'));
    seite('formular');
    // Die Kopfzeile des Baukastens ist da …
    expect(await screen.findByRole('button', { name: 'Zurück' })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: 'Formular oder Bedingungen' })).toBeTruthy();
    // … und alles, was zur Veranstaltung gehört, nicht.
    expect(screen.queryByRole('navigation', { name: 'Bereiche' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Kennzahlen' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Nachprüfung' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Übersicht' })).toBeNull();
    // Auch freigegeben, mit Kennzahlen im „Anmeldungen“-Bereich: Dort sind sie wieder da.
    cleanup();
    freigegeben();
    seite('anmeldungen');
    expect(await screen.findByRole('region', { name: 'Kennzahlen' })).toBeTruthy();
  });

  it('Band „Nächster Schritt“ (neben „Vorbereiten“): der Knopf des nächsten Schritts öffnet sein Fenster', async () => {
    stelle(true, 2, { termin: null });
    zeigen(undefined, 'anmeldungen');
    fireEvent.click(await screen.findByRole('button', { name: 'Termin wählen' }));
    expect(await screen.findByRole('dialog', { name: 'Termin' })).toBeTruthy();
  });
});

describe('Termin im Kalender verschoben (K1, V1–V7)', () => {
  const VORHER = { beginn: '2026-11-20T10:00', ende: '2026-11-20T12:00', ort: 'Saal A' };
  const JETZT = { beginn: '2026-11-21T15:00', ende: '2026-11-21T17:00', ort: 'Saal A' };
  const mitTermin = (x: Partial<OeffentlicheEinstellungen> = {}) => ({
    ...neueEinstellungen('einfach'),
    termin: { ...JETZT, terminId: 263, kalenderId: 1 },
    ...x,
  });
  const verschoben = (am = '2026-11-05T12:00:00.000Z', vorher = VORHER) =>
    mitTermin({ terminVerschoben: { vorher, am } });
  beforeEach(() => localStorage.clear());
  const hinweis = () => screen.queryByRole('region', { name: 'Termin verschoben' });

  it('Hinweis: vorher – jetzt, angepasst, Angemeldete wissen es nicht; „Rundmail schreiben“ führt in die Liste', async () => {
    stelle(true, 1, verschoben());
    m.anmeldungenZahl.mockResolvedValue(12);
    const onReiter = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="vorbereiten"
        onReiter={onReiter}
        zeitzone={ZONE}
        onZurueck={() => {}}
      />,
    );
    schritteAufklappen();
    const h = await screen.findByRole('region', { name: 'Termin verschoben' });
    expect(h.textContent).toContain(
      'Der Termin wurde im Kalender verschoben: vorher Fr, 20.11.2026, 10:00 Uhr bis 12:00 Uhr – jetzt Sa, 21.11.2026, 15:00 Uhr bis 17:00 Uhr.',
    );
    expect(h.textContent).toContain('Formular, Löschdatum und Erinnerungen sind angepasst.');
    expect(h.textContent).toContain('Die 12 Angemeldeten wissen davon noch nichts.');
    fireEvent.click(within(h).getByRole('button', { name: 'Rundmail schreiben' }));
    expect(onReiter).toHaveBeenCalledWith('anmeldungen');
  });

  it('„Verstanden“: für diese Person weg (auch nach neuem Öffnen); eine neue Verschiebung zeigt ihn wieder', async () => {
    stelle(true, 1, verschoben());
    zeigen();
    fireEvent.click(
      within(await screen.findByRole('region', { name: 'Termin verschoben' })).getByRole('button', {
        name: 'Verstanden',
      }),
    );
    expect(hinweis()).toBeNull();
    cleanup();
    zeigen();
    await karteIn('Termin');
    expect(hinweis()).toBeNull();
    cleanup();
    stelle(true, 1, verschoben('2026-11-09T08:00:00.000Z'));
    zeigen();
    expect(await screen.findByRole('region', { name: 'Termin verschoben' })).toBeTruthy();
  });

  it('nur der Ort: „Der Ort wurde im Kalender geändert“ – das Formular ist angepasst', async () => {
    stelle(true, 1, verschoben(undefined, { ...JETZT, ort: 'Saal B' }));
    zeigen();
    const h = await screen.findByRole('region', { name: 'Termin verschoben' });
    expect(h.textContent).toContain(
      'Der Ort wurde im Kalender geändert: vorher „Saal B“ – jetzt „Saal A“.',
    );
    expect(h.textContent).toContain('Das Formular ist angepasst.');
    expect(within(h).queryByRole('button', { name: 'Rundmail schreiben' })).toBeNull();
  });

  it('beim Öffnen nachgezogen: der Abgleich der Mails startet erst, wenn der Termin fertig ist; Karte und Hinweis zeigen den neuen Stand', async () => {
    stelle(true, 1, mitTermin({ termin: { ...VORHER, terminId: 263, kalenderId: 1 } }));
    // Selbst aufgelöst: So zeigt sich, ob der Abgleich wirklich auf das Ende wartet – nicht nur später beginnt.
    let fertig: (r: Awaited<ReturnType<typeof E.terminNachziehen>>) => void = () => {};
    m.terminNachziehen.mockReturnValue(new Promise((r) => (fertig = r)));
    zeigen();
    await karteIn('Termin');
    await waitFor(() => expect(m.terminNachziehen).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(ab.ablaeufeAbgleichen).not.toHaveBeenCalled();
    fertig({
      vergleich: {
        art: 'geaendert',
        sichtbar: true,
        neu: { ...JETZT, terminId: 263, kalenderId: 1 },
      },
      einstellungen: verschoben(),
    });
    expect(await screen.findByRole('region', { name: 'Termin verschoben' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Termin' }).textContent).toContain(
      'Sa, 21.11.2026, 15:00 Uhr bis 17:00 Uhr',
    );
    await waitFor(() => expect(ab.ablaeufeAbgleichen).toHaveBeenCalled());
  });

  it('im Kalender nicht mehr da: Hinweis an der Karte, das Datum bleibt', async () => {
    stelle(true, 1, mitTermin());
    m.terminNachziehen.mockResolvedValue({ vergleich: { art: 'weg' }, einstellungen: mitTermin() });
    zeigen();
    const karte = await karteIn('Termin');
    await waitFor(() =>
      expect(karte.textContent).toContain(
        'Im Kalender nicht mehr da (gelöscht, verschoben oder abgesagt)',
      ),
    );
    expect(karte.textContent).toContain('Sa, 21.11.2026, 15:00 Uhr bis 17:00 Uhr');
  });

  it('ohne Bearbeiten-Recht: nichts nachgezogen (V2)', async () => {
    stelle(false, 1, mitTermin());
    zeigen();
    await karteIn('Termin');
    expect(m.terminNachziehen).not.toHaveBeenCalled();
  });

  it('Lesen scheitert (vorübergehend): Seite und Mails laufen weiter, kein Hinweis', async () => {
    stelle(true, 1, mitTermin());
    m.terminNachziehen.mockRejectedValue(new ApiError(502, 'x'));
    zeigen();
    await waitFor(() => expect(ab.ablaeufeAbgleichen).toHaveBeenCalled());
    expect(screen.getByRole('region', { name: 'Termin' }).textContent).not.toContain(
      'nicht mehr da',
    );
  });
});

// ── F1e: Bedingungen in der Nachprüfung (Klick-Runde 6, 16.11.2026) ──
describe('Nachprüfung: Bedingungen (F1e)', () => {
  const MIT_BEDINGUNG = {
    ...PRUEF_OK,
    bedingungen: [
      {
        schluessel: 'AAAAAA',
        nr: 'AAAAAA',
        name: 'Jonas Beispiel',
        art: 'antwort' as const,
        frage: 'Fotos',
        antwort: 'Ja',
        bedingung: '„Telefon“ ist leer',
        grund: 'nur ohne Telefon',
      },
    ],
    hinweise: 1,
  };

  it('der Befund steht in der Karte; „Anmeldung öffnen“ springt ins Fenster dieser Anmeldung', async () => {
    stelle(true, 1, eListe());
    mg.ladeMitglieder.mockResolvedValue({
      ...standListe(mitgliederListe('AAAAAA', [true, true], 10)),
      verlaufGekuerzt: false,
    });
    np.nachpruefungAus.mockReturnValue(MIT_BEDINGUNG);
    const onReiter = vi.fn();
    render(
      <VeranstaltungSeite
        id={91}
        reiter="anmeldungen"
        zeitzone={ZONE}
        formularAdresse="https://anmeldung.beispiel.de/"
        onZurueck={() => {}}
        onReiter={onReiter}
      />,
    );
    schritteAufklappen();
    // Erst warten, bis geprüft ist – die Karte steht schon während „Wird geprüft …“ da.
    expect(await screen.findByText('1 Hinweis')).toBeTruthy();
    const karte = screen.getByRole('region', { name: 'Nachprüfung' });
    expect(within(karte).getByText('„Fotos“: „Ja“ gewählt – nur ohne Telefon')).toBeTruthy();
    // Gerechnet mit dem ersten Tag der Veranstaltung – wie die Liste.
    expect(np.nachpruefungAus.mock.calls.at(-1)![3]).toBe('2026-11-20');
    expect(screen.queryByText(/Für die ganze Anmeldung/)).toBeNull();
    fireEvent.click(within(karte).getByRole('button', { name: 'Anmeldung öffnen' }));
    expect(onReiter).toHaveBeenCalledWith('anmeldungen');
    expect(await screen.findByText(/Für die ganze Anmeldung/)).toBeTruthy();
  });

  it('ohne Befund kein Abschnitt „Bedingungen“', async () => {
    stelle(true, 1);
    mg.ladeMitglieder.mockResolvedValue(STAND);
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    zeigen(undefined, 'anmeldungen');
    expect(await screen.findByText('Alles stimmt ✓')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Bedingungen' })).toBeNull();
  });
});

describe('Wandernder blauer Knopf (E24, B7)', () => {
  const TERMIN = { beginn: '2026-11-15T10:00', ende: null, ort: '', terminId: 1 };
  const AB = '2026-10-01T22:00:00Z';
  const kostet = (iban: string) => {
    const x = neueEinstellungen('einfach');
    return {
      termin: TERMIN,
      preis: { ...x.preis, grundpreis: { ...x.preis.grundpreis, betragCent: 1000 } },
      bezahlung: { ...x.bezahlung, iban },
    };
  };
  /** Gefüllte blaue Knöpfe der ganzen Seite – die Stufe „Haupt“ aus `FensterKnopf`. */
  const blaue = () =>
    [...document.querySelectorAll<HTMLElement>('button, a')]
      .filter((x) => /haupt/.test(x.className))
      .map((x) => x.textContent);
  const menue = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    const namen = screen.getAllByRole('menuitem').map((x) => x.textContent);
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    return namen;
  };
  async function oeffne(
    darf: boolean,
    status: number,
    einstellungen: Partial<OeffentlicheEinstellungen>,
    ab: string | null,
    // Das Band „Nächster Schritt“ steht nicht unter „Vorbereiten“ (A4: dort führt die Schrittleiste), sondern daneben.
    reiter: Reiter = 'anmeldungen',
  ) {
    stelle(darf, status, einstellungen);
    m.anmeldungVon.mockResolvedValue({ maxPlaetze: null, warteliste: false, ab, bis: null });
    zeigen(undefined, reiter);
    await screen.findByRole('heading', { level: 1 });
  }

  // Jeder Stand vor der Freigabe: genau EIN blauer Knopf, der den nächsten Schritt trägt; „Freigeben“ erst, wenn es dran ist.
  const ENTWURF = [
    ['ohne Termin', {}, null, 'Termin wählen', true],
    ['Termin, kein Anmeldebeginn', { termin: TERMIN }, null, 'Anmeldung einstellen', true],
    ['Termin und Beginn, kostenlos', { termin: TERMIN }, AB, 'Freigeben', false],
    ['kostet, Bankverbindung fehlt', kostet(''), AB, 'Bezahlung eintragen', true],
    ['kostet, Bankverbindung da', kostet('DE02120300000000202051'), AB, 'Freigeben', false],
  ] as const;
  for (const [name, einstellungen, ab, blau, freigebenImMenue] of ENTWURF)
    it(`Entwurf, ${name}: blau ist „${blau}“, „Freigeben“ ${freigebenImMenue ? 'im ⋯-Menü' : 'im Band'}`, async () => {
      await oeffne(true, 2, einstellungen, ab);
      expect(blaue()).toEqual([blau]);
      expect(
        within(screen.getByRole('region', { name: 'Nächster Schritt' })).getByRole('button', {
          name: blau,
        }),
      ).toBeTruthy();
      expect(menue()).toEqual(
        freigebenImMenue
          ? ['Freigeben', 'Als Vorlage speichern', 'Verwalten']
          : ['Als Vorlage speichern', 'Verwalten'],
      );
    });

  it('unter „Vorbereiten“ gibt es kein Band: „Freigeben“ im Schritt 5 ist der eine blaue Knopf, das Menü hat es auch', async () => {
    await oeffne(true, 2, kostet('DE02120300000000202051'), AB, 'vorbereiten');
    expect(screen.queryByRole('region', { name: 'Nächster Schritt' })).toBeNull();
    // Alles erledigt → die Seite beginnt beim letzten Schritt.
    expect(blaue()).toEqual(['Freigeben']);
    expect(menue()).toEqual(['Freigeben', 'Als Vorlage speichern', 'Verwalten']);
    cleanup();
    await oeffne(true, 2, {}, null, 'vorbereiten');
    expect(blaue()).toEqual([]);
    expect(menue()).toEqual(['Freigeben', 'Als Vorlage speichern', 'Verwalten']);
  });

  it('der blaue Knopf wandert: nach „Termin wählen“ ist der Anmeldebeginn dran', async () => {
    await oeffne(true, 2, {}, null);
    expect(blaue()).toEqual(['Termin wählen']);
    cleanup();
    await oeffne(true, 2, { termin: TERMIN }, null);
    expect(blaue()).toEqual(['Anmeldung einstellen']);
  });

  it('der blaue Knopf öffnet den Schritt; „Freigeben“ aus dem Menü öffnet das Fenster, ohne dass das Schließen es zurücksetzt', async () => {
    await oeffne(true, 2, {}, null);
    fireEvent.click(screen.getByRole('button', { name: 'Termin wählen' }));
    expect(await screen.findByRole('dialog', { name: /Termin/ })).toBeTruthy();
    cleanup();
    await oeffne(true, 2, {}, null);
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Freigeben' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('dialog', { name: /Freigeben/ })).toBeTruthy();
  });

  it('„Verwalten“ im Menü öffnet sein Fenster und schließt das Menü', async () => {
    await oeffne(true, 2, {}, null);
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Verwalten' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('dialog', { name: /verwalten/i })).toBeTruthy();
  });

  it('freigegeben: kein blauer Knopf, kein „Freigeben“, nur „Verwalten“ im Menü', async () => {
    m.istGruppenAdmin.mockResolvedValue(false);
    await oeffne(true, 1, { termin: TERMIN }, AB);
    expect(blaue()).toEqual([]);
    expect(screen.queryByRole('region', { name: 'Nächster Schritt' })).toBeNull();
    expect(menue()).toEqual(['Als Vorlage speichern', 'Verwalten']);
  });

  it('ohne Recht: kein blauer Knopf, kein Menü; „In ChurchTools“ bleibt, still', async () => {
    await oeffne(false, 2, {}, null);
    expect(blaue()).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Mehr' })).toBeNull();
    expect(screen.getByRole('link', { name: 'In ChurchTools' }).getAttribute('href')).toMatch(
      /\/groups\/91$/,
    );
  });

  it('„Bearbeiten“ an den Karten ist stiller Text, kein Knopf mit Rahmen', async () => {
    await oeffne(true, 2, {}, null, 'vorbereiten');
    // Vor der Freigabe zeigt „Vorbereiten“ einen Schritt – alle Schritte der Reihe nach, wie jemand, der alles durchgeht.
    const bearbeiten: HTMLElement[] = [];
    for (const schritt of ['Was & wann', 'Formular', 'Preis & Bezahlen', 'Mails & Datenschutz']) {
      fireEvent.click(
        within(screen.getByRole('navigation', { name: 'Schritte' })).getByRole('button', {
          name: new RegExp(schritt),
        }),
      );
      bearbeiten.push(...screen.getAllByRole('button', { name: 'Bearbeiten' }));
    }
    expect(bearbeiten.length).toBeGreaterThan(3);
    for (const b of bearbeiten) expect(b.className).toMatch(/knopf/);
    for (const b of bearbeiten) expect(b.className).not.toMatch(/zweit|haupt/);
  });
});

describe('„Als Vorlage speichern“ im ⋯-Menü (A5)', () => {
  const speichern = async (onGeaendert = vi.fn<(a: Aenderung, weg: boolean) => void>()) => {
    stelle(true, 2);
    zeigen(undefined, 'vorbereiten', () => {}, onGeaendert);
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Als Vorlage speichern' }));
    return onGeaendert;
  };

  it('speichert sofort unter dem Namen der Veranstaltung (mit Gruppe und Einstellungen) und meldet den Erfolg', async () => {
    va.alsVorlageSpeichern.mockResolvedValue('neu');
    const geaendert = await speichern();
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(va.alsVorlageSpeichern).toHaveBeenCalledWith({
      name: 'Gemeindeessen',
      gruppe: 'Lobpreisteam',
      einstellungen: neueEinstellungen('einfach'),
      plaetze: { max: null, warteliste: false, anfragen: { an: false, haelt: false } },
    });
    expect(geaendert).toHaveBeenCalledWith(
      {
        text: 'Gespeichert – die Vorlage steht jetzt unter „Eure Vorlagen“.',
        rueckgaengig: null,
      },
      false,
    );
    expect(screen.queryByRole('alert')).toBeNull();
    // Kein eigenes Fenster.
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Plätze und Warteliste kommen aus der Veranstaltung (A5c), nicht der Zeitraum', async () => {
    va.alsVorlageSpeichern.mockResolvedValue('neu');
    stelle(true, 2);
    m.anmeldungVon.mockResolvedValue({
      maxPlaetze: 12,
      warteliste: true,
      ab: '2026-10-20T00:00:00Z',
      bis: null,
    });
    zeigen(undefined, 'vorbereiten', () => {}, vi.fn());
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Als Vorlage speichern' }));
    await waitFor(() => expect(va.alsVorlageSpeichern).toHaveBeenCalled());
    expect(va.alsVorlageSpeichern.mock.calls[0][0].plaetze).toEqual({
      max: 12,
      warteliste: true,
      // H3: wie die Gruppe in ChurchTools – gespeichert wird es nur, wenn es an ist (`plaetzeAus`).
      anfragen: { an: false, haelt: false },
    });
  });

  it('gleicher Name: die Meldung sagt, dass die Vorlage ersetzt wurde', async () => {
    va.alsVorlageSpeichern.mockResolvedValue('ersetzt');
    const geaendert = await speichern();
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    const text = geaendert.mock.calls[0][0].text;
    expect(text).toMatch(/ersetzt/);
    expect(text).toContain('Gemeindeessen');
  });

  it('kein Recht / Ablage nicht eingerichtet (403): die klare Meldung steht da, nichts wird als gespeichert gemeldet', async () => {
    va.alsVorlageSpeichern.mockRejectedValue(new ApiError(403, VORLAGEN_NICHT_EINGERICHTET));
    const geaendert = await speichern();
    expect((await screen.findByRole('alert')).textContent).toBe(VORLAGEN_NICHT_EINGERICHTET);
    expect(geaendert).not.toHaveBeenCalled();
  });

  it('Netz oder 5xx: „antwortet gerade nicht“ – vorübergehend, kein Erfolg gemeldet', async () => {
    va.alsVorlageSpeichern.mockRejectedValue(new TypeError('Failed to fetch'));
    const geaendert = await speichern();
    expect((await screen.findByRole('alert')).textContent).toMatch(/antwortet gerade nicht/);
    expect(geaendert).not.toHaveBeenCalled();
  });

  it('ein neuer Versuch räumt die alte Fehlermeldung weg', async () => {
    va.alsVorlageSpeichern.mockRejectedValueOnce(new ApiError(403, VORLAGEN_NICHT_EINGERICHTET));
    va.alsVorlageSpeichern.mockResolvedValueOnce('neu');
    const geaendert = await speichern();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Als Vorlage speichern' }));
    await waitFor(() => expect(geaendert).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('„Höchstens … Anmeldungen“ (G3): zählen und nachziehen', () => {
  const einst: Partial<OeffentlicheEinstellungen> = {
    wer: 'familie',
    begrenzung: { anmeldungen: 20, personen: null },
  };
  beforeEach(() => {
    gz.begrenzungNachziehen.mockReset().mockResolvedValue({ maxPlaetze: 20, geaendert: true });
  });
  afterEach(() => vi.useRealTimers());

  it('beim Öffnen: erst der Abgleich der Mails, dann gezählt; danach stehen die neuen Zahlen da', async () => {
    const folge: string[] = [];
    ab.ablaeufeAbgleichen.mockImplementation(async (id: number) => {
      folge.push('mails');
      return ab.ablaeufeLesen(id);
    });
    gz.begrenzungNachziehen.mockImplementation(async () => {
      folge.push('zählen');
      return { maxPlaetze: 20, geaendert: true };
    });
    stelle(true, 1, einst);
    mg.ladeMitglieder.mockClear();
    zeigen();
    await waitFor(() => expect(gz.begrenzungNachziehen).toHaveBeenCalledWith(91));
    expect(folge).toEqual(['mails', 'zählen']);
    // Eben voll geworden: Mitglieder leise neu geladen.
    await waitFor(() => expect(mg.ladeMitglieder).toHaveBeenCalledTimes(2));
  });

  it('auch wenn der Mail-Abgleich scheitert', async () => {
    ab.ablaeufeAbgleichen.mockRejectedValue(new Error('x'));
    ab.ablaeufeLesen.mockRejectedValue(new Error('x'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stelle(true, 1, einst);
    zeigen();
    await waitFor(() => expect(gz.begrenzungNachziehen).toHaveBeenCalled());
  });

  it('im Entwurf auch – wer nichts bearbeiten darf oder nach Personen begrenzt, zählt nie', async () => {
    stelle(true, 2, einst);
    zeigen();
    await waitFor(() => expect(gz.begrenzungNachziehen).toHaveBeenCalledTimes(1));
    cleanup();
    for (const [darf, x] of [
      [false, einst],
      [true, {}],
    ] as const) {
      gz.begrenzungNachziehen.mockClear();
      stelle(darf, 1, x);
      zeigen();
      await screen.findByRole('heading', { level: 1 });
      await act(async () => void (await new Promise((r) => setTimeout(r, 20))));
      expect(gz.begrenzungNachziehen).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('alle zwei Minuten, solange die Veranstaltung offen ist – ein offenes Fenster bleibt samt Eingabe stehen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    stelle(true, 1, einst);
    zeigen();
    const k = await karteIn('Anmeldung');
    await waitFor(() => expect(gz.begrenzungNachziehen).toHaveBeenCalledTimes(1));
    fireEvent.click(within(k).getByRole('button', { name: 'Bearbeiten' }));
    const feld = () => screen.getByLabelText<HTMLInputElement>('Höchstens … Anmeldungen');
    fireEvent.change(feld(), { target: { value: '25' } });
    await act(() => vi.advanceTimersByTimeAsync(ZAEHL_TAKT_MS));
    expect(gz.begrenzungNachziehen).toHaveBeenCalledTimes(2);
    expect(feld().value).toBe('25');
    cleanup();
    await vi.advanceTimersByTimeAsync(3 * ZAEHL_TAKT_MS);
    expect(gz.begrenzungNachziehen).toHaveBeenCalledTimes(2);
  });

  it('„Von Hand“ mit Eingabe bleibt offen, wenn der Takt neu lädt – auch wenn das Laden scheitert', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stand = { ...standListe(mitgliederListe('AAAAAA', [true], 10)), verlaufGekuerzt: false };
    mg.ladeMitglieder.mockResolvedValue(stand);
    onTestFinished(() => void mg.ladeMitglieder.mockReset().mockResolvedValue(null));
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
    gz.begrenzungNachziehen.mockResolvedValue({ maxPlaetze: 20, geaendert: false });
    stelle(true, 1, { ...eListe(), ...einst });
    zeigen(undefined, 'anmeldungen');
    fireEvent.click(await screen.findByRole('button', { name: 'Von Hand' }));
    const feld = () => screen.getByRole<HTMLInputElement>('searchbox', { name: 'Name' });
    fireEvent.change(feld(), { target: { value: 'Probe' } });
    gz.begrenzungNachziehen.mockResolvedValue({ maxPlaetze: 20, geaendert: true });
    for (const scheitert of [false, true]) {
      mg.ladeMitglieder.mockClear();
      if (scheitert) mg.ladeMitglieder.mockRejectedValue(new ApiError(502, 'x'));
      await act(() => vi.advanceTimersByTimeAsync(ZAEHL_TAKT_MS));
      expect(mg.ladeMitglieder).toHaveBeenCalledTimes(1);
      expect(feld().value).toBe('Probe');
    }
  });

  it('scheitert das Zählen, bleibt die Seite, wie sie ist', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    gz.begrenzungNachziehen.mockRejectedValue(new ApiError(502, 'x'));
    stelle(true, 1, einst);
    zeigen();
    const k = await karteIn('Anmeldung');
    await waitFor(() => expect(console.warn).toHaveBeenCalled());
    expect(k.textContent).toMatch(/höchstens 20 Anmeldungen/);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('„Als Vorlage speichern“ einer vollen Veranstaltung nimmt nie die Sperrzahl mit', async () => {
    va.alsVorlageSpeichern.mockResolvedValue('neu');
    stelle(true, 1, einst);
    m.anmeldungVon.mockResolvedValue({ maxPlaetze: 20, warteliste: true, ab: null, bis: null });
    zeigen(undefined, 'vorbereiten', () => {}, vi.fn());
    await screen.findByRole('heading', { level: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Als Vorlage speichern' }));
    await waitFor(() => expect(va.alsVorlageSpeichern).toHaveBeenCalled());
    expect(va.alsVorlageSpeichern.mock.lastCall![0].plaetze).toEqual({
      max: null,
      warteliste: true,
      anfragen: { an: false, haelt: false },
    });
  });
});

describe('Einteilung in Gruppen (H4)', () => {
  const reiter = () => screen.queryByRole('button', { name: 'Einteilung' });
  const menue = () => fireEvent.click(screen.getByRole('button', { name: 'Mehr zur Liste' }));
  /** Eine Anmeldung, damit es die Liste samt Menü gibt; der Reiter folgt wie über die Adresse. */
  function mitListe(darf = true) {
    stelle(darf, 1, eListe());
    m.anmeldungenZahl.mockResolvedValue(1);
    mg.ladeMitglieder.mockResolvedValue({
      ...standListe(mitgliederListe('AAAAAA', [true, false], 10)),
      verlaufGekuerzt: false,
    });
    np.nachpruefungAus.mockReturnValue(PRUEF_OK);
  }

  it('keine Einteilung: kein Reiter; „Einteilen …“ im Menü, danach steht man in der Einteilung', async () => {
    mitListe();
    const onReiter = vi.fn();
    zeigen(undefined, 'anmeldungen', onReiter);
    await screen.findByRole('button', { name: 'Mehr zur Liste' });
    expect(reiter()).toBeNull();
    menue();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Einteilen …' }));
    ef.einteilungsFelder.mockResolvedValue([{ feld: 77, name: 'Zimmer' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Einteilung angelegt' }));
    expect(onReiter).toHaveBeenCalledWith('einteilung');
    await waitFor(() => expect(reiter()).toBeTruthy());
  });

  it('es gibt eine: Reiter da, kein zweites „Einteilen …“', async () => {
    ef.einteilungsFelder.mockResolvedValue([{ feld: 50, name: 'Zimmer' }]);
    mitListe();
    zeigen(undefined, 'anmeldungen');
    await screen.findByRole('button', { name: 'Mehr zur Liste' });
    await waitFor(() => expect(reiter()).toBeTruthy());
    menue();
    expect(screen.queryByRole('menuitem', { name: 'Einteilen …' })).toBeNull();
  });

  it('lässt sie sich nicht lesen: Reiter da (dort steht die Meldung), aber kein „Einteilen …“', async () => {
    ef.einteilungsFelder.mockRejectedValue(new ApiError(503, 'x'));
    mitListe();
    zeigen(undefined, 'anmeldungen');
    await screen.findByRole('button', { name: 'Mehr zur Liste' });
    await waitFor(() => expect(reiter()).toBeTruthy());
    menue();
    expect(screen.queryByRole('menuitem', { name: 'Einteilen …' })).toBeNull();
  });

  it('ohne das Recht einzurichten: kein „Einteilen …“', async () => {
    mitListe(false);
    zeigen(undefined, 'anmeldungen');
    await screen.findByRole('button', { name: 'Mehr zur Liste' });
    menue();
    expect(screen.queryByRole('menuitem', { name: 'Einteilen …' })).toBeNull();
  });

  it('Bereich „Einteilung“: ohne Kennzahlen und ohne Schrittleiste', async () => {
    ef.einteilungsFelder.mockResolvedValue([{ feld: 50, name: 'Zimmer' }]);
    mitListe();
    zeigen(undefined, 'einteilung');
    expect(await screen.findByText('Einteilung, Feld 50')).toBeTruthy();
    // Für die Zeile „abgesagt, Warteliste“: derselbe Stand, keine zweite Abfrage.
    expect(await screen.findByText('Stand ist da')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Kennzahlen' })).toBeNull();
    cleanup();
    // Entwurf, in dem nur noch das Freigeben fehlt.
    stelle(true, 2, {
      termin: { beginn: '2027-07-01T08:00:00Z', ende: '2027-07-08T10:00:00Z' } as never,
    });
    m.anmeldungVon.mockResolvedValue({
      maxPlaetze: null,
      warteliste: false,
      ab: '2027-01-01T08:00:00Z',
      bis: null,
    });
    zeigen(undefined, 'einteilung');
    expect(await screen.findByText('Einteilung, Feld 50')).toBeTruthy();
    // Das Band mit „Freigeben“ fehlt hier, also steht es im Menü.
    expect(screen.queryByRole('button', { name: /Freigeben/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mehr' }));
    expect(screen.getByRole('menuitem', { name: 'Freigeben' })).toBeTruthy();
  });
});
