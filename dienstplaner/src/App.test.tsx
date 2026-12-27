// @vitest-environment jsdom
import { Profiler } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { zeitraumDazu } from './mehrMenue.testutil';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { App } from './App';
import { ladeStart, type Start } from './start';
import { ladeTermin, ladeTermine, ladeZeitraum } from './ladeTermine';
import { startFuer } from './start.testutil';
import { kategorienNachziehen } from './kategorienNachziehen';
import { LEERER_PLAN, zeile, mein } from '@shared/dienstplan/zeile.testutil';
import { planAus } from '@shared/dienstplan/plan';
import type { RohTermin } from '@shared/dienstplan/termine';

const KEINE_TERMINE = { zeilen: [], plan: LEERER_PLAN };

// Nur das Laden wird ersetzt – die Regeln aus start.ts (wer planen darf) laufen echt.
vi.mock('./start', async (original) => ({
  ...(await original<typeof import('./start')>()),
  ladeStart: vi.fn(),
}));
vi.mock('./ladeTermine', () => ({
  ladeTermine: vi.fn(),
  ladeTermin: vi.fn(),
  ladeZeitraum: vi.fn(),
  WOCHEN_JE_SCHRITT: 8,
  MAX_WOCHEN: 52,
}));
// Das Beiwerk der Startseite (Lieder, Abwesenheiten, Musik-App) – hier ohne Netz.
vi.mock('./ladeBeiwerk', () => ({
  ladeTerminVorlagen: vi.fn(() => Promise.resolve([])),
  ladeLieder: vi.fn(() => Promise.resolve(null)),
  ladeAbwesenheiten: vi.fn(() => Promise.resolve([])),
  ladeMusikApp: vi.fn(() => Promise.resolve(null)),
  ladeAblauf: vi.fn(() => Promise.resolve(null)),
  ladeLiedDaten: vi.fn(() => Promise.resolve(new Map())),
  autorVon: () => null,
}));
// „Einstellungen“ (L4-2): gelesen wird hier nichts aus ChurchTools.
vi.mock('./ladeEinstellungen', () => ({
  ladeEinstellungen: vi.fn(() =>
    Promise.resolve({
      betriebsart: 'bis-beginn',
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    }),
  ),
  speichereEinstellungen: vi.fn(),
}));
// „Meine Anzeige“ (L4-5): ChurchTools ist hier nicht erreichbar – die Wahl bleibt im Gerät (das prüft `MeineAnzeigeAnschluss.test`).
vi.mock('@ui/ct/ablagePort', async () => ({
  ablagePort: (await import('./ablageOffline.testutil')).ablagePortOffline,
}));
// Z-K: Das Nachziehen der Kategorienamen prüft `kategorienNachziehen.test.ts` – hier nur, dass der Start es anstößt.
vi.mock('./kategorienNachziehen', () => ({ kategorienNachziehen: vi.fn() }));
const laden = vi.mocked(ladeStart);
const termineLaden = vi.mocked(ladeTermine);

// Ohne eigene Vorgabe im Test: keine Termine (sonst gäbe die Attrappe `undefined` zurück).
beforeEach(() => termineLaden.mockResolvedValue(KEINE_TERMINE));

function start(planbar: number[] | null, gruppen: Start['gruppen'] = []): Start {
  return startFuer({
    gruppen,
    rechte: {
      planbareDienstgruppen: planbar,
      sichtbareDienstgruppen: [],
      ablaufKalender: [],
      terminKalender: [],
      abwesenheitenAller: false,
    },
  });
}

describe('App des Dienstplaners (E2/E3-3)', () => {
  const planenKnoepfe = () =>
    within(screen.getByRole('region', { name: 'Planen' }))
      .getAllByRole('button')
      .map((b) => b.querySelector('b')?.textContent);

  it('Gruß, App-Name (ohne Gemeinde) und – für Planer – die Dienstgruppen in der Reihenfolge der Gemeinde', async () => {
    laden.mockResolvedValue(start([4, 3]));
    render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    // Nur der App-Name – der Gemeindename steht schon in der ChurchTools-Leiste (R8/E24, B8b).
    expect(screen.getByText('Dienstplaner')).toBeTruthy();
    expect(screen.queryByText(/Evangeliumschristen- Gemeinde e\.V\./)).toBeNull();
    expect(planenKnoepfe()).toEqual(['Technik', 'Musik']);
  });

  it('Z-K: Der geladene Start stößt das Nachziehen der Kategorienamen an – mit genau diesem Start, einmal je Laden', async () => {
    const geladen = startFuer({ kategorienUmbenennen: [33, 114] });
    laden.mockResolvedValue(geladen);
    render(<App />);
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(vi.mocked(kategorienNachziehen)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(kategorienNachziehen)).toHaveBeenCalledWith(geladen);
  });

  it('Z-K: Scheitert der Start, wird nichts nachgezogen', async () => {
    vi.mocked(kategorienNachziehen).mockClear();
    laden.mockRejectedValue(new ApiError(502, 'x'));
    render(<App />);
    await screen.findByRole('button', { name: 'Erneut versuchen' });
    expect(vi.mocked(kategorienNachziehen)).not.toHaveBeenCalled();
  });

  it('„Hallo …“ nur auf Start – auf „Dienste“ nicht, und Planen/Dienste stehen weiter in den Reitern (R8)', async () => {
    laden.mockResolvedValue(start([4, 3]));
    window.location.hash = '#/termine';
    render(<App />);
    await screen.findByRole('button', { name: 'Dienste' });
    expect(screen.queryByText('Hallo Alwin')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    window.location.hash = '';
  });

  it('Recht ohne Aufzählung (null) → alle Dienstgruppen', async () => {
    laden.mockResolvedValue(start(null));
    render(<App />);
    await screen.findByText('Hallo Alwin');
    expect(planenKnoepfe()).toHaveLength(3);
  });

  it('ohne Planer-Recht keine Karte „Planen“', async () => {
    laden.mockResolvedValue(start([]));
    render(<App />);
    await screen.findByText('Hallo Alwin');
    expect(screen.queryByRole('region', { name: 'Planen' })).toBeNull();
  });

  it('vorübergehender Fehler → „Erneut versuchen“ lädt neu', async () => {
    laden.mockRejectedValueOnce(new ApiError(502, 'x')).mockResolvedValueOnce(start([3]));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(laden).toHaveBeenCalledTimes(2);
  });

  it('abgemeldet (401) → Hinweis ohne „Erneut versuchen“', async () => {
    laden.mockRejectedValue(new ApiError(401, 'x'));
    render(<App />);
    expect(await screen.findByText(/nicht mehr angemeldet/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).toBeNull();
  });
});

/** `matchMedia` wie im Browser: `handy` = schmaler als 760 px. */
function breite(handy: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: handy && q.includes('max-width: 759px'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('Reiter des Dienstplaners (E3-1)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.location.hash = '';
  });

  it('Computer: Reiter oben (unterstrichen), Planen nur mit Recht; Gruß nur auf Start', async () => {
    breite(false);
    laden.mockResolvedValue(start([3]));
    render(<App />);
    const bereiche = await screen.findByRole('navigation', { name: 'Bereiche' });
    expect(
      within(bereiche)
        .getAllByRole('button')
        .map((b) => b.textContent),
      // „Einstellungen“ ist der letzte Reiter (R13) – für alle.
    ).toEqual(['Start', 'Dienste', 'Planen', 'Verfügbarkeit', 'Einstellungen']);
    // Im Kopf der Seite, eine Reiterzeile unter dem App-Namen – am Rechner (R4/E4).
    expect(bereiche.closest('header')).not.toBeNull();
    expect(screen.getByText('Hallo Alwin')).toBeTruthy();
    fireEvent.click(within(bereiche).getByRole('button', { name: 'Dienste' }));
    expect(window.location.hash).toBe('#/termine');
    expect(await screen.findByRole('region', { name: 'Dienste' })).toBeTruthy();
    expect(screen.queryByText('Hallo Alwin')).toBeNull();
  });

  it('ohne Planer-Recht kein Reiter „Planen“ – auch nicht über die Adresse', async () => {
    breite(false);
    window.location.hash = '#/planen';
    laden.mockResolvedValue(start([]));
    render(<App />);
    const bereiche = await screen.findByRole('navigation', { name: 'Bereiche' });
    expect(within(bereiche).queryByRole('button', { name: 'Planen' })).toBeNull();
    // Seit ER-3 sagt die Seite, was fehlt (vorher still die Startseite).
    expect(screen.getByText('Du kannst hier noch nichts planen')).toBeTruthy();
  });

  it('Handy: Reiter unten als Leiste, oben keine', async () => {
    breite(true);
    laden.mockResolvedValue(start([3]));
    render(<App />);
    const leiste = await screen.findByRole('navigation', { name: 'Bereiche' });
    expect(within(leiste).getAllByRole('button')).toHaveLength(5);
    // Nicht im Kopf der Seite – dort stehen die Reiter nur am Rechner.
    expect(leiste.closest('header')).toBeNull();
  });

  it('„Einstellungen“: letzter Reiter, öffnet die Seite – Planer dürfen ändern, andere nur ansehen (L4-2)', async () => {
    breite(false);
    laden.mockResolvedValue(start([3]));
    const planer = render(<App />);
    const bereiche = await screen.findByRole('navigation', { name: 'Bereiche' });
    const knoepfe = within(bereiche).getAllByRole('button');
    expect(knoepfe[knoepfe.length - 1].textContent).toBe('Einstellungen');
    fireEvent.click(knoepfe[knoepfe.length - 1]);
    // Übersicht: eine Zeile je Bereich; die Live-Ansicht öffnet ihre Unterseite.
    fireEvent.click(await screen.findByRole('button', { name: /Live-Ansicht/ }));
    expect(await screen.findByRole('radiogroup', { name: 'Live-Ansicht – für alle' })).toBeTruthy();
    // „Speichern“ steht in der Leiste – und die gibt es erst, wenn etwas geändert ist.
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Von Anfang an klicken/ }));
    expect(screen.getByRole('button', { name: 'Speichern' })).toBeTruthy();
    planer.unmount();
    window.location.hash = '';

    laden.mockResolvedValue(start([]));
    render(<App />);
    const b2 = await screen.findByRole('navigation', { name: 'Bereiche' });
    fireEvent.click(within(b2).getByRole('button', { name: 'Einstellungen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Live-Ansicht/ }));
    await screen.findByRole('radiogroup', { name: 'Live-Ansicht – für alle' });
    expect(screen.queryByRole('button', { name: 'Speichern' })).toBeNull();
    for (const r of screen.getAllByRole('radio'))
      expect((r as HTMLInputElement).disabled).toBe(true);
  });

  it('„Meine Anzeige“ (L4-5): auch wer nicht planen darf, ändert sie – gemerkt je Person im Gerät; ChurchTools ohne Antwort verliert nichts', async () => {
    breite(false);
    localStorage.clear();
    laden.mockResolvedValue(start([]));
    render(<App />);
    const bereiche = await screen.findByRole('navigation', { name: 'Bereiche' });
    fireEvent.click(within(bereiche).getByRole('button', { name: 'Einstellungen' }));
    fireEvent.click(await screen.findByRole('button', { name: /Meine Anzeige/ }));
    // Seit EO-3 ein Schalter (Knopf mit `aria-pressed`), kein Kästchen.
    const haken = await screen.findByRole<HTMLButtonElement>('button', { name: /^Rückblick/ });
    expect(haken.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(haken);
    expect(haken.getAttribute('aria-pressed')).toBe('false');
    // Ein Spiegel je Person (hier die Person 1), nur mit der gewählten Einstellung.
    const gemerkt = JSON.parse(localStorage.getItem('dienstplaner.anzeige.1') ?? 'null') as {
      v: number;
      felder: Record<string, { w: boolean }>;
    };
    expect(gemerkt.v).toBe(1);
    expect(Object.keys(gemerkt.felder)).toEqual(['rueckblick']);
    expect(gemerkt.felder.rueckblick.w).toBe(false);
    // Der Abgleich scheitert (offline) – leiser Hinweis, die Auswahl bleibt stehen.
    expect(await screen.findByText(/Noch nicht in ChurchTools gespeichert/)).toBeTruthy();
    expect(haken.getAttribute('aria-pressed')).toBe('false');
    // Die zwei Spalten gehören zum Rückblick.
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /^Spalte „±“/ }).disabled).toBe(
      true,
    );
  });

  it('beim Laden und im Fehlerfall noch keine Reiter', async () => {
    breite(false);
    laden.mockRejectedValue(new ApiError(502, 'x'));
    render(<App />);
    await screen.findByRole('button', { name: 'Erneut versuchen' });
    expect(screen.queryByRole('navigation', { name: 'Bereiche' })).toBeNull();
  });
});

describe('Einstellungen als Seite (V-6)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.location.hash = '';
  });
  const bereiche = () => screen.findByRole('navigation', { name: 'Bereiche' });
  const reiter = async (name: string) =>
    within(await bereiche()).getByRole<HTMLButtonElement>('button', { name });
  /** Die Unterseite „Live-Ansicht“ – von der Übersicht aus per Klick auf ihre Zeile geöffnet. */
  const funk = async () => {
    fireEvent.click(await screen.findByRole('button', { name: /Live-Ansicht/ }));
    return screen.findByRole('radiogroup', { name: 'Live-Ansicht – für alle' });
  };
  const radio = (label: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name: label });
  const leiste = () => screen.queryByRole('group', { name: 'Noch nicht gespeichert' });
  const frage = () => screen.queryByRole('alertdialog', { name: 'Änderungen verwerfen?' });
  /** Öffnet die Seite als Planer und ändert die Betriebsart – danach ist etwas ungespeichert. */
  async function geaendert() {
    breite(false);
    laden.mockResolvedValue(start([3]));
    render(<App />);
    fireEvent.click(await reiter('Einstellungen'));
    await funk();
    fireEvent.click(radio(/Von Anfang an klicken/));
    expect(leiste()).not.toBeNull();
  }

  it('der Reiter öffnet die Seite unter #/einstellungen und ist markiert – ohne Startseite, ohne „Hallo“, ohne Termine zu laden', async () => {
    breite(false);
    laden.mockResolvedValue(start([3]));
    termineLaden.mockClear();
    window.location.hash = '#/einstellungen';
    render(<App />);
    // Übersicht (Adresse ohne Bereich), von dort die Unterseite „Live-Ansicht“.
    expect(await screen.findByRole('heading', { level: 2, name: 'Einstellungen' })).toBeTruthy();
    await funk();
    expect(window.location.hash).toBe('#/einstellungen/live');
    expect(screen.getByRole('heading', { level: 2, name: 'Live-Ansicht' })).toBeTruthy();
    expect(screen.queryByText('Hallo Alwin')).toBeNull();
    // Keine Karte der Startseite („Planen“ mit den Dienstgruppen) und kein anderer Reiter-Inhalt.
    expect(screen.queryByRole('region', { name: 'Planen' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Dienste' })).toBeNull();
    expect((await reiter('Einstellungen')).getAttribute('aria-pressed')).toBe('true');
    expect((await reiter('Start')).getAttribute('aria-pressed')).toBe('false');
    expect(termineLaden).not.toHaveBeenCalled();
    // Von dort zurück auf Start: jetzt kommen die Termine und der Gruß.
    fireEvent.click(await reiter('Start'));
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(termineLaden).toHaveBeenCalledTimes(1);
    expect((await reiter('Einstellungen')).getAttribute('aria-pressed')).toBe('false');
  });

  it('Reiter „Einstellungen“ per Klick: Adresse #/einstellungen, auch am Handy', async () => {
    breite(true);
    laden.mockResolvedValue(start([3]));
    render(<App />);
    fireEvent.click(await reiter('Einstellungen'));
    expect(window.location.hash).toBe('#/einstellungen');
    await funk();
    expect(screen.queryByText('Hallo Alwin')).toBeNull();
  });

  it('Reiterklick ohne Änderungen: kein Rückfrage-Fenster, es geht direkt', async () => {
    breite(false);
    laden.mockResolvedValue(start([3]));
    render(<App />);
    fireEvent.click(await reiter('Einstellungen'));
    await funk();
    fireEvent.click(await reiter('Dienste'));
    expect(await screen.findByRole('region', { name: 'Dienste' })).toBeTruthy();
    expect(window.location.hash).toBe('#/termine');
    expect(frage()).toBeNull();
  });

  it('Reiterklick mit Änderungen – „Abbrechen“: bleibt auf der Seite, die Änderung bleibt', async () => {
    await geaendert();
    fireEvent.click(await reiter('Dienste'));
    expect(await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' })).toBeTruthy();
    expect(
      screen.getByText(
        'Die Einstellungen sind noch nicht gespeichert. Beim Wechsel gehen die Änderungen verloren.',
      ),
    ).toBeTruthy();
    expect(window.location.hash).toBe('#/einstellungen/live');
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    await waitFor(() => expect(frage()).toBeNull());
    expect(window.location.hash).toBe('#/einstellungen/live');
    expect(radio(/Von Anfang an klicken/).checked).toBe(true);
    expect(leiste()).not.toBeNull();
  });

  it('Reiterklick mit Änderungen – „Verwerfen und wechseln“: geht zum Reiter, die Änderung ist weg', async () => {
    await geaendert();
    fireEvent.click(await reiter('Dienste'));
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    expect(await screen.findByRole('region', { name: 'Dienste' })).toBeTruthy();
    expect(window.location.hash).toBe('#/termine');
    expect(frage()).toBeNull();
    // Wieder auf die Seite: frisch gelesen, nichts ungespeichert, keine Rückfrage beim nächsten Wechsel.
    fireEvent.click(await reiter('Einstellungen'));
    await funk();
    expect(radio(/Bis Beginn/).checked).toBe(true);
    expect(leiste()).toBeNull();
    fireEvent.click(await reiter('Start'));
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
    expect(frage()).toBeNull();
  });

  it('„Zurück“ weg von der Seite ohne Änderungen: kein Rückfrage-Fenster', async () => {
    breite(false);
    laden.mockResolvedValue(start([3]));
    window.location.hash = '#/termine';
    render(<App />);
    fireEvent.click(await reiter('Einstellungen'));
    await funk();
    window.location.hash = '#/termine';
    expect(await screen.findByRole('region', { name: 'Dienste' })).toBeTruthy();
    expect(frage()).toBeNull();
  });

  it('„Zurück“ mit Änderungen – „Abbrechen“: Adresse zurückgesetzt, genau eine Rückfrage (keine Schleife), Seite bleibt', async () => {
    await geaendert();
    // Was „Zurück“ im Browser tut: die Adresse wechselt weg von #/einstellungen.
    window.location.hash = '#/termine';
    expect(await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' })).toBeTruthy();
    // Das Zurücksetzen löst selbst ein `hashchange` aus – das darf nicht noch einmal fragen und nichts umschalten.
    await waitFor(() => expect(window.location.hash).toBe('#/einstellungen/live'));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.getAllByRole('alertdialog', { name: 'Änderungen verwerfen?' })).toHaveLength(1);
    expect(window.location.hash).toBe('#/einstellungen/live');
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
    await waitFor(() => expect(frage()).toBeNull());
    expect(radio(/Von Anfang an klicken/).checked).toBe(true);
    expect(leiste()).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Dienste' })).toBeNull();
    // Und ein zweites „Zurück“ fragt wieder.
    window.location.hash = '#/termine';
    expect(await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' })).toBeTruthy();
  });

  it('„Zurück“ mit Änderungen – „Verwerfen und wechseln“: geht zur Zielseite (nicht zum Start), ohne weitere Rückfrage', async () => {
    await geaendert();
    window.location.hash = '#/termine';
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    expect(await screen.findByRole('region', { name: 'Dienste' })).toBeTruthy();
    expect(window.location.hash).toBe('#/termine');
    await new Promise((r) => setTimeout(r, 50));
    expect(frage()).toBeNull();
    expect(screen.getByRole('region', { name: 'Dienste' })).toBeTruthy();
  });

  it('Neu laden mit Änderungen: der Browser-Hinweis kommt – ohne Änderungen nicht, und nicht mehr nach dem Verlassen', async () => {
    const haelt = () => {
      const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    await geaendert();
    expect(haelt()).toBe(true);
    fireEvent.click(await reiter('Dienste'));
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und wechseln' }));
    await screen.findByRole('region', { name: 'Dienste' });
    expect(haelt()).toBe(false);
  });

  describe('Übersicht und Unterseiten (EO-1)', () => {
    const uebersicht = () => screen.findByRole('heading', { level: 2, name: 'Einstellungen' });

    it('Wechsel Übersicht ↔ Unterseite ↔ andere Unterseite fragt nie nach – auch nicht mit Ungespeichertem, auch nicht mit „Zurück“ im Browser', async () => {
      await geaendert(); // Unterseite „Live-Ansicht“, Betriebsart geändert
      expect(window.location.hash).toBe('#/einstellungen/live');
      // Zurück zur Übersicht (der Knopf „‹ Einstellungen“ der Unterseite)
      fireEvent.click(screen.getByRole('button', { name: 'Zurück zu Einstellungen' }));
      await uebersicht();
      expect(window.location.hash).toBe('#/einstellungen');
      expect(frage()).toBeNull();
      // Die Änderung ist noch da: die Leiste, der Punkt in der Zeile, der gewählte Stand
      expect(leiste()).not.toBeNull();
      expect(screen.getByRole('img', { name: 'nicht gespeichert' })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Live-Ansicht/ }).textContent).toContain(
        'Von Anfang an klicken',
      );
      // in eine andere Unterseite
      fireEvent.click(screen.getByRole('button', { name: /Meine Anzeige/ }));
      await screen.findByRole('heading', { level: 2, name: 'Meine Anzeige' });
      expect(window.location.hash).toBe('#/einstellungen/anzeige');
      expect(frage()).toBeNull();
      // „Zurück“ im Browser: Adresse wechselt auf die Übersicht – keine Rückfrage, nichts verloren
      window.location.hash = '#/einstellungen';
      await uebersicht();
      await new Promise((r) => setTimeout(r, 50));
      expect(frage()).toBeNull();
      expect(leiste()).not.toBeNull();
    });

    it('Verlassen der Einstellungen von einer Unterseite aus fragt (Reiter und „Zurück“) – von der Übersicht aus ebenso', async () => {
      await geaendert();
      fireEvent.click(await reiter('Dienste'));
      expect(
        await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));
      await waitFor(() => expect(frage()).toBeNull());
      expect(window.location.hash).toBe('#/einstellungen/live');
      // zur Übersicht und von dort „Zurück“ weg
      fireEvent.click(screen.getByRole('button', { name: 'Zurück zu Einstellungen' }));
      await uebersicht();
      window.location.hash = '#/termine';
      expect(
        await screen.findByRole('alertdialog', { name: 'Änderungen verwerfen?' }),
      ).toBeTruthy();
      await waitFor(() => expect(window.location.hash).toBe('#/einstellungen'));
    });

    it('der Reiter „Einstellungen“ führt von einer Unterseite zur Übersicht, ohne Rückfrage', async () => {
      breite(false);
      laden.mockResolvedValue(start([3]));
      window.location.hash = '#/einstellungen/live';
      render(<App />);
      await screen.findByRole('radiogroup', { name: 'Live-Ansicht – für alle' });
      fireEvent.click(await reiter('Einstellungen'));
      await uebersicht();
      expect(window.location.hash).toBe('#/einstellungen');
      expect(frage()).toBeNull();
    });

    it('eine Unterseite, die man nicht sehen darf, zeigt die Übersicht (Mitglied auf #/einstellungen/zauberstab)', async () => {
      breite(false);
      laden.mockResolvedValue(start([]));
      window.location.hash = '#/einstellungen/zauberstab';
      render(<App />);
      await uebersicht();
      expect(screen.queryByRole('heading', { level: 2, name: 'Zauberstab' })).toBeNull();
      // Mitglieder sehen Meine Anzeige und die Live-Ansicht (nur lesend) – nicht Verfügbarkeit, Erinnerungen, Zauberstab, Bildschirme
      const zeilen = screen
        .getAllByRole('button')
        .map((k) => k.textContent ?? '')
        .filter((t) =>
          /^(Meine Anzeige|Live-Ansicht|Verfügbarkeit fragen|Erinnerungen per Mail|Zauberstab|Bildschirme)/.test(
            t,
          ),
        );
      expect(zeilen.map((t) => t.replace(/(Meine Anzeige|Live-Ansicht).*/, '$1'))).toEqual([
        'Meine Anzeige',
        'Live-Ansicht',
      ]);
    });
  });

  it('ohne Planer-Recht: Seite zum Ansehen, nie eine Leiste, nie eine Rückfrage', async () => {
    breite(false);
    laden.mockResolvedValue(start([]));
    render(<App />);
    fireEvent.click(await reiter('Einstellungen'));
    await funk();
    fireEvent.click(radio(/Von Anfang an klicken/));
    expect(leiste()).toBeNull();
    fireEvent.click(await reiter('Dienste'));
    expect(await screen.findByRole('region', { name: 'Dienste' })).toBeTruthy();
    expect(frage()).toBeNull();
  });
});

describe('Termine im Reiter (E3-2)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.location.hash = '';
  });

  it('Start und Dienste teilen eine Liste: einmal geladen, beim Wechseln nicht neu; „Weitere“ +8 Wochen', async () => {
    breite(false);
    laden.mockResolvedValue(start([3]));
    termineLaden.mockResolvedValue(KEINE_TERMINE);
    render(<App />);
    const bereiche = await screen.findByRole('navigation', { name: 'Bereiche' });
    // Schon die Startseite braucht die Termine („Als Nächstes“, deine Dienste).
    await waitFor(() => expect(termineLaden).toHaveBeenCalledTimes(1));
    fireEvent.click(within(bereiche).getByRole('button', { name: 'Dienste' }));
    await screen.findByRole('button', { name: 'Weitere Wochen laden' });
    fireEvent.click(within(bereiche).getByRole('button', { name: 'Start' }));
    // Erst warten, bis „Start“ gewählt ist (die Adresse wechselt über `hashchange`, nicht gleichzeitig).
    await waitFor(() =>
      expect(
        within(bereiche).getByRole('button', { name: 'Start' }).getAttribute('aria-pressed'),
      ).toBe('true'),
    );
    fireEvent.click(within(bereiche).getByRole('button', { name: 'Dienste' }));
    await screen.findByRole('button', { name: 'Weitere Wochen laden' });
    expect(termineLaden).toHaveBeenCalledTimes(1);
    expect(termineLaden.mock.calls[0][1]).toBe(8);
    fireEvent.click(screen.getByRole('button', { name: 'Weitere Wochen laden' }));
    expect(termineLaden).toHaveBeenCalledTimes(2);
    expect(termineLaden.mock.calls[1][1]).toBe(16);
  });

  it('Ladefehler der Termine → Fehlerkasten, „Erneut versuchen“ lädt neu', async () => {
    breite(false);
    window.location.hash = '#/termine';
    laden.mockResolvedValue(start([3]));
    termineLaden.mockRejectedValueOnce(new ApiError(502, 'x')).mockResolvedValueOnce(KEINE_TERMINE);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    await screen.findByRole('button', { name: 'Weitere Wochen laden' });
    expect(termineLaden).toHaveBeenCalledTimes(2);
  });

  it('Termine: im ersten Bild mit dem Fehler ist „Weitere Wochen laden“ wieder frei – nicht noch „wird geladen …“', async () => {
    breite(false);
    window.location.hash = '#/termine';
    laden.mockResolvedValue(start([3]));
    // Wie bei Planen: `onRender` sieht jeden Commit vor den Effekten – vorher räumte ein Effekt „läuft“ ein Bild zu spät.
    const imFehlerBild: string[] = [];
    const pruefen = () => {
      if (imFehlerBild.length > 0 || !screen.queryByRole('button', { name: 'Erneut versuchen' }))
        return;
      const knopf = screen
        .getAllByRole('button')
        .find((b) => /Wochen laden|wird geladen/.test(b.textContent ?? ''));
      imFehlerBild.push(
        `${knopf?.textContent} ${(knopf as HTMLButtonElement | undefined)?.disabled ? 'gesperrt' : 'frei'}`,
      );
    };
    render(
      <Profiler id="termine" onRender={pruefen}>
        <App />
      </Profiler>,
    );
    const mehr = await screen.findByRole('button', { name: 'Weitere Wochen laden' });
    termineLaden.mockRejectedValueOnce(new ApiError(502, 'x'));
    fireEvent.click(mehr);
    await screen.findByRole('button', { name: 'Erneut versuchen' });
    expect(imFehlerBild).toEqual(['Weitere Wochen laden frei']);
  });

  it('Nachladen ist still: das Bisherige bleibt stehen; ein Fehler dabei bleibt neben der Liste (14.10.2026)', async () => {
    breite(false);
    window.location.hash = '#/termine';
    laden.mockResolvedValue(start([3]));
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Weitere Wochen laden' }));
    // Nicht wieder „lädt …“ über die ganze Seite – die Liste und ihr Knopf bleiben.
    expect(screen.getByRole('button', { name: 'wird geladen …' })).toBeTruthy();
    termineLaden.mockRejectedValueOnce(new ApiError(502, 'x'));
    fireEvent.click(await screen.findByRole('button', { name: 'Weitere Wochen laden' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }));
    expect(screen.getByRole('button', { name: 'wird geladen …' })).toBeTruthy();
    expect(termineLaden.mock.calls.map((c) => c[1])).toEqual([8, 16, 24, 24]);
  });

  it('Planen: nach einem gescheiterten Nachladen zählt, was geladen ist – › bleibt bis zur Grenze möglich', async () => {
    breite(false);
    window.location.hash = '#/planen';
    localStorage.clear();
    laden.mockResolvedValue(start([3]));
    // Leer bis 48 Wochen, der Schritt auf 56 scheitert.
    termineLaden.mockImplementation((_s, w) =>
      w > 48 ? Promise.reject(new ApiError(502, 'x')) : Promise.resolve(KEINE_TERMINE),
    );
    // Schon im ERSTEN Bild mit dem Fehler muss ＋ wieder gehen. `onRender` läuft in jedem Commit nach dem Schreiben ins
    // DOM, aber vor den Effekten – genau dort stand ＋ vorher noch gesperrt (ein Bild lang; je nach Last sah der Test
    // es oder nicht).
    const imFehlerBild: { gesperrt: boolean; zeile: string }[] = [];
    const pruefen = () => {
      if (imFehlerBild.length > 0 || !screen.queryByRole('button', { name: 'Erneut versuchen' }))
        return;
      const plus = screen.getByRole('button', { name: 'Späteren Termin dazunehmen' });
      const leiste = plus.closest('[role="group"]');
      imFehlerBild.push({
        gesperrt: (plus as HTMLButtonElement).disabled,
        zeile: leiste?.textContent ?? '',
      });
    };
    render(
      <Profiler id="planen" onRender={pruefen}>
        <App />
      </Profiler>,
    );
    await screen.findByRole('button', { name: /^Zeitraum:/ });
    zeitraumDazu('Späteren Termin dazunehmen');
    await screen.findByRole('button', { name: 'Erneut versuchen' });
    expect(imFehlerBild).toHaveLength(1);
    expect(imFehlerBild[0].gesperrt).toBe(false);
    expect(imFehlerBild[0].zeile).not.toContain('werden geladen');
    expect(termineLaden.mock.calls.map((c) => c[1])).toEqual([8, 16, 24, 32, 40, 48, 56]);
    // Geladen sind 48 Wochen – also noch nicht am Ende, auch wenn der Versuch schon bei 56 war.
    expect(screen.getByRole('button', { name: 'Späteren Termin dazunehmen' })).toHaveProperty(
      'disabled',
      false,
    );
  });

  it('Planen: ein gewählter Monat lädt über `ladeZeitraum` genau diesen Monat', async () => {
    breite(false);
    window.location.hash = '#/planen';
    localStorage.clear();
    laden.mockResolvedValue(start([3]));
    vi.mocked(ladeZeitraum).mockResolvedValue(KEINE_TERMINE);
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /^Zeitraum:/ }));
    // Das Monatsfeld des laufenden Monats (mit dem Punkt, E9-3) – das Datum dieses Tests ist das echte.
    const laufend = screen
      .getAllByRole('button', { pressed: false })
      .find((b) => /heute/.test(b.className) && b.getAttribute('aria-label'));
    fireEvent.click(laufend!);
    await screen.findByText(/^Im .* stehen keine Termine an\.$/);
    const [, von, bis, zeitzone] = vi.mocked(ladeZeitraum).mock.calls[0];
    expect([von.slice(0, 7), von.slice(8)]).toEqual([bis.slice(0, 7), '01']);
    // Dieselbe Zeitzone wie „ab heute“ (die des Browsers – in der CI UTC, nicht fest „Europe/Berlin“).
    expect(zeitzone).toBe(termineLaden.mock.calls[0][2]);
    localStorage.clear();
  });
});

describe('Klare Sätze statt Stille (ER-3)', () => {
  const VERBORGEN = /gibt es Termine, aber keinen mit Diensten, die du sehen darfst/;
  const LEER = { dienstgruppen: [], dienste: new Map() };
  afterEach(() => {
    window.location.hash = '';
    localStorage.clear();
  });

  it.each(['#/planen', '#/planen/gruppe/3'])(
    '%s ohne Planungsrecht: sagt, was fehlt; die Startseite sagt davon nichts',
    async (hash) => {
      window.location.hash = hash;
      laden.mockResolvedValue(start([]));
      render(<App />);
      expect(await screen.findByText('Du kannst hier noch nichts planen')).toBeTruthy();
      expect(screen.queryByText('Hallo Alwin')).toBeNull();
      expect(screen.queryByRole('region', { name: 'Deine nächsten Dienste' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Start' }));
      expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
      expect(screen.queryByText('Du kannst hier noch nichts planen')).toBeNull();
    },
  );

  it('mit Planungsrecht bleibt Planen, wie es ist', async () => {
    window.location.hash = '#/planen';
    laden.mockResolvedValue(start([3]));
    render(<App />);
    expect(await screen.findByText(/stehen keine Termine an/)).toBeTruthy();
    expect(screen.queryByText('Du kannst hier noch nichts planen')).toBeNull();
  });

  it('Termine da, aber keine sichtbaren Dienste: Start, Dienste und Planen sagen genau das', async () => {
    termineLaden.mockResolvedValue({ ...KEINE_TERMINE, verborgen: ['2026-12-24'] });
    laden.mockResolvedValue(start([3]));
    render(<App />);
    expect(await screen.findByText(VERBORGEN)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Planen' }));
    expect(await screen.findByText(VERBORGEN)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dienste' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Alle Termine zeigen' }));
    expect(await screen.findByText(VERBORGEN)).toBeTruthy();
  });

  it('Planen, gewählter Zeitraum: Ein verborgener Termin nur im Vorlauf zählt nicht', async () => {
    window.location.hash = '#/planen';
    const satz = async (tag: string) => {
      localStorage.setItem(
        'dienstplaner.planen.ansicht',
        JSON.stringify({ zeitraum: { art: 'eigen', von: '2027-02-01', bis: '2027-02-10' } }),
      );
      vi.mocked(ladeZeitraum).mockResolvedValue({ ...KEINE_TERMINE, verborgen: [tag] });
      laden.mockResolvedValue(start([3]));
      const { unmount } = render(<App />);
      const text = (await screen.findByText(/^Vom /)).textContent;
      unmount();
      return text;
    };
    expect(await satz('2027-02-10')).toMatch(VERBORGEN);
    expect(await satz('2027-02-11')).toMatch(/stehen keine Termine an/);
  });

  it('noch keine Dienste angelegt: Admins sehen es auf Start und in #/planen mit dem Weg nach ChurchTools', async () => {
    laden.mockResolvedValue(startFuer({ ...LEER, verwalten: true }));
    render(<App />);
    const link = await screen.findByRole('link', { name: /Stammdaten der Events/ });
    expect(link.getAttribute('href')).toMatch(/\/\?q=churchservice#MaintainView\/$/);
    expect(screen.queryByText(/stehen keine Termine an/)).toBeNull();
    window.location.hash = '#/planen';
    expect(await screen.findByRole('link', { name: /Stammdaten der Events/ })).toBeTruthy();
  });

  it('… alle anderen lesen in #/planen, dass auch das Recht fehlen kann, und auf Start nichts davon', async () => {
    laden.mockResolvedValue(startFuer(LEER));
    render(<App />);
    expect(await screen.findByText(/stehen keine Termine an/)).toBeTruthy();
    expect(screen.queryByText('Noch keine Dienste in ChurchTools')).toBeNull();
    window.location.hash = '#/planen';
    expect(await screen.findByText(/oder dir fehlt das Recht, sie zu sehen/)).toBeTruthy();
  });
});

describe('Startseite → Termine (E3-3)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.location.hash = '';
  });

  it('„Alle“ bei „Deine nächsten Dienste“ öffnet die Termine in der Ansicht „Meine“ – auch wenn „Alle“ gemerkt war', async () => {
    breite(false);
    localStorage.setItem(
      'dienstplaner.termine.auswahl',
      JSON.stringify({ nurMeine: false, ausgeblendet: [] }),
    );
    laden.mockResolvedValue(start([3]));
    render(<App />);
    const dienste = await screen.findByRole('region', { name: 'Deine nächsten Dienste' });
    fireEvent.click(within(dienste).getByRole('button', { name: /Alle/ }));
    expect(window.location.hash).toBe('#/termine');
    const welche = await screen.findByRole('group', { name: 'Welche Termine' });
    expect(within(welche).getByRole('button', { name: 'Meine' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });
});

describe('Planen für Gruppenleiter (E3-4)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.location.hash = '';
  });

  it('Leitung der Gruppe eines Dienstes ohne globales Recht → Reiter „Planen“ mit der Matrix', async () => {
    breite(false);
    laden.mockResolvedValue(start([], [{ id: 7, name: 'Technik', leitung: true }]));
    render(<App />);
    const bereiche = await screen.findByRole('navigation', { name: 'Bereiche' });
    fireEvent.click(within(bereiche).getByRole('button', { name: 'Planen' }));
    expect(window.location.hash).toBe('#/planen');
    expect(
      await screen.findByText(/In den nächsten 8 Wochen stehen keine Termine an/),
    ).toBeTruthy();
  });

  it('nur Mitglied, ohne Recht → kein Reiter „Planen“', async () => {
    breite(false);
    laden.mockResolvedValue(start([], [{ id: 7, name: 'Technik', leitung: false }]));
    render(<App />);
    const bereiche = await screen.findByRole('navigation', { name: 'Bereiche' });
    expect(within(bereiche).queryByRole('button', { name: 'Planen' })).toBeNull();
  });
});

describe('Termin-Ansicht im Dienstplaner (E6-1b)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.location.hash = '';
  });

  // Drei Termine, wie sie die Liste geladen hat – ‹ › blättert in dieser Reihenfolge.
  const roh = (id: number, name: string, tag: string) =>
    ({
      id,
      name,
      startDate: `${tag}T08:00:00Z`,
      endDate: `${tag}T09:30:00Z`,
      eventServices: [],
    }) as RohTermin;
  const ROH = [
    roh(7, 'Gottesdienst', '2026-10-18'),
    roh(8, 'Gebetsabend', '2026-10-21'),
    roh(9, 'Jugend', '2026-10-24'),
  ];
  const s = start([3]);
  const plan = (r: RohTermin[]) =>
    planAus(r, {
      ichId: 1,
      dienste: s.dienste,
      dienstgruppen: s.dienstgruppen,
      zeitzone: 'Europe/Berlin',
      planbar: () => false,
      ganzSichtbar: () => true,
    });
  const MEIN = { meine: [mein('Ton', true)] };

  it('aus „Dienste“: Zeile antippen → #/termin/<id>; „Dienste“ bleibt hervorgehoben; ‹ › und zurück', async () => {
    breite(false);
    window.location.hash = '#/termine';
    laden.mockResolvedValue(s);
    termineLaden.mockResolvedValue({
      zeilen: ROH.map((r) => zeile(r.id, r.name, r.startDate.slice(0, 10), MEIN)),
      plan: plan(ROH),
    });
    vi.mocked(ladeTermin).mockImplementation((_s, id) =>
      Promise.resolve({ zeilen: [], plan: plan(ROH.filter((r) => r.id === id)) }),
    );
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Gebetsabend/ }));
    expect(window.location.hash).toBe('#/termin/8');
    expect(await screen.findByRole('heading', { name: 'Gebetsabend' })).toBeTruthy();
    // Statt der Liste, nicht daneben. (Über die Kennung – im Termin heißt die Karte der Dienste ebenfalls „Dienste“.)
    expect(document.getElementById('termine-titel')).toBeNull();
    const bereiche = screen.getByRole('navigation', { name: 'Bereiche' });
    expect(
      within(bereiche).getByRole('button', { name: 'Dienste' }).getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Nächster Termin' }));
    expect(await screen.findByRole('heading', { name: 'Jugend' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Nächster Termin' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Voriger Termin' }));
    expect(await screen.findByRole('heading', { name: 'Gebetsabend' })).toBeTruthy();

    const zurueck = screen
      .getAllByRole('button', { name: 'Dienste' })
      .find((b) => !bereiche.contains(b))!;
    fireEvent.click(zurueck);
    expect(window.location.hash).toBe('#/termine');
    expect(await screen.findByRole('region', { name: 'Dienste' })).toBeTruthy();
  });

  it('aus Planen mit einer Gruppe (Wunsch 7): Termin öffnen und „zurück“ → wieder nur diese Gruppe', async () => {
    breite(false);
    localStorage.clear();
    window.location.hash = '#/planen/gruppe/3';
    laden.mockResolvedValue(s);
    termineLaden.mockResolvedValue(KEINE_TERMINE);
    // Ton (Technik) an jedem Termin, damit die Matrix Spalten hat.
    const mitTon = ROH.map((r) => ({
      ...r,
      eventServices: [{ serviceId: 6, personId: null, name: null }],
    })) as RohTermin[];
    vi.mocked(ladeZeitraum).mockResolvedValue({ zeilen: [], plan: plan(mitTon) });
    vi.mocked(ladeTermin).mockImplementation((_s, id) =>
      Promise.resolve({ zeilen: [], plan: plan(mitTon.filter((r) => r.id === id)) }),
    );
    render(<App />);
    expect((await screen.findByRole('status', { name: 'Von der Startseite' })).textContent).toMatch(
      /^Nur Technik/,
    );
    const bereiche = screen.getByRole('navigation', { name: 'Bereiche' });
    expect(
      within(bereiche).getByRole('button', { name: 'Planen' }).getAttribute('aria-pressed'),
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Gebetsabend' }));
    expect(window.location.hash).toBe('#/termin/8');
    expect(await screen.findByRole('heading', { name: 'Gebetsabend' })).toBeTruthy();
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Planen' }).find((b) => !bereiche.contains(b))!,
    );
    expect(window.location.hash).toBe('#/planen/gruppe/3');
    expect(await screen.findByRole('status', { name: 'Von der Startseite' })).toBeTruthy();
    localStorage.clear();
  });

  it('direkt über die Adresse (Neuladen): Termin-Ansicht ohne Gruß, zurück zu „Start“', async () => {
    breite(false);
    window.location.hash = '#/termin/7';
    laden.mockResolvedValue(s);
    vi.mocked(ladeTermin).mockResolvedValue({ zeilen: [], plan: plan([ROH[0]]) });
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Gottesdienst' })).toBeTruthy();
    expect(vi.mocked(ladeTermin).mock.calls[0][1]).toBe(7);
    expect(screen.queryByText('Hallo Alwin')).toBeNull();
    const bereiche = screen.getByRole('navigation', { name: 'Bereiche' });
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Start' }).find((b) => !bereiche.contains(b))!,
    );
    expect(window.location.hash).toBe('');
    expect(await screen.findByText('Hallo Alwin')).toBeTruthy();
  });
});
