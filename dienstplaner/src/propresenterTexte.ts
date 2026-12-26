/**
 * **Die Worte zu ProPresenter im Dienstplaner** (A17-3) – Wortlaut nach dem Entwurf `a17-propresenter.html` (Teil 2 und 3).
 * Die Zustände selbst stehen in `shared/propresenter/anzeige.ts`; hier wird nur gesagt, was sie heißen.
 */
import type { EtikettTon } from '@ui/bedienung/Etikett';
import { wannText } from '@shared/ct/zeit';
import type { PauseGrund } from '@shared/propresenter/abgleich';
import type { Rechner } from '@shared/propresenter/ablage';
import type { BandStand, RechnerZustand } from '@shared/propresenter/anzeige';
import { uhrText } from '@shared/ct/zeit';
import type { ErklaerungPunkt } from './Erklaerung';

const ISO = (ms: number) => new Date(ms).toISOString();

/** „20 s“, „12 Min“, „3 Std“ – eine Dauer, gröber, je länger sie ist (Tage zählen als Stunden). */
export function dauerText(ms: number): string {
  const sek = Math.max(0, Math.round(ms / 1000));
  if (sek < 60) return `${sek} s`;
  const min = Math.floor(sek / 60);
  if (min < 60) return `${min} Min`;
  return `${Math.floor(min / 60)} Std`;
}

/** „vor 20 s“, „vor 12 Min“, „vor 3 Std“ – wie lange etwas her ist; über einen Tag „am 12.10. 18:42“. */
export function vorText(zeit: number, jetzt: number, zeitzone: string): string {
  if (jetzt - zeit >= 24 * 60 * 60_000)
    return `am ${wannText(ISO(zeit), zeitzone, new Date(jetzt))}`;
  return `vor ${dauerText(jetzt - zeit)}`;
}

export const ZUSTAND_ETIKETT: Record<RechnerZustand, { ton: EtikettTon; text: string }> = {
  verbunden: { ton: 'gruen', text: 'verbunden' },
  pausiert: { ton: 'blau', text: 'pausiert' },
  'meldet-sich-nicht': { ton: 'rot', text: 'meldet sich nicht' },
};

/** Das Etikett im Titel des Abschnitts: der schlechteste Zustand aller Rechner. */
export function abschnittEtikett(zustaende: readonly RechnerZustand[]): {
  ton: EtikettTon;
  text: string;
} {
  if (zustaende.includes('meldet-sich-nicht')) return { ton: 'rot', text: 'Meldet sich nicht' };
  return { ton: 'gruen', text: 'Verbunden' };
}

/**
 * „Mac-mini-von-ECG · ProPresenter 22“ – `version.pp` ist der ganze Text aus ProPresenter (`host_description` von `/version`,
 * gemessen „ProPresenter 22“), also nichts davorsetzen (in der Test-Instanz stand am 11.12.2026 „ProPresenter ProPresenter 22“).
 */
export const rechnerTitel = (r: Rechner): string =>
  r.version.pp ? `${r.name} · ${r.version.pp}` : r.name;

/** Die Zeile darunter: wann die Brücke sich zuletzt gemeldet hat und ihre Version. */
export function rechnerUnterzeile(
  r: Rechner,
  zustand: RechnerZustand,
  jetzt: number,
  zeitzone: string,
): string {
  const wann =
    zustand === 'meldet-sich-nicht'
      ? `letzte Meldung ${wannText(ISO(r.zeit), zeitzone, new Date(jetzt))} (${vorText(r.zeit, jetzt, zeitzone)})`
      : `meldet sich · ${vorText(r.zeit, jetzt, zeitzone)}`;
  return `${wann} · Brücke ${r.version.bruecke}`;
}

const PAUSE_WARUM: Record<PauseGrund, string> = {
  'live-ansicht': 'die Live-Ansicht läuft',
  'playlist-live': 'die Playlist in ProPresenter läuft',
};

/** „weil die Live-Ansicht läuft“ bzw. „… und die Playlist in ProPresenter läuft“. */
export const pauseWarum = (gruende: readonly PauseGrund[]): string =>
  gruende.map((g) => PAUSE_WARUM[g]).join(' und ');

/** „1 Änderung“ / „3 Änderungen“ */
export const aenderungenZahl = (n: number): string => (n === 1 ? '1 Änderung' : `${n} Änderungen`);

/**
 * **Was die Brücke gerade mit der Playlist macht** – die zweite Zeile je Rechner. `fehler`: der Abgleich ist schiefgegangen
 * (rot zeigen). Meldet sich die Brücke nicht, steht dort, was man am Rechner prüft.
 */
export function abgleichZeile(
  r: Rechner,
  zustand: RechnerZustand,
  zeitzone: string,
  jetzt: number,
): { titel: string; unter: string; fehler: boolean } {
  if (zustand === 'meldet-sich-nicht')
    return {
      titel: 'ProPresenter-Rechner an? Brücke läuft?',
      unter: 'Solange sie sich nicht meldet, kommen Änderungen am Ablauf nicht in ProPresenter an.',
      fehler: false,
    };
  if (!r.termin) {
    // Scheiterte schon das Lesen, weiß die Brücke nicht, ob es einen Termin gibt.
    const l = r.abgleich;
    if (l && !l.ok)
      return {
        titel: 'Playlist',
        unter: `Abgleich ${wannText(ISO(l.zeit), zeitzone, new Date(jetzt))} fehlgeschlagen${l.text ? `: ${l.text}` : ''}`,
        fehler: true,
      };
    return {
      titel: 'Kein Termin mit Ablauf in Sicht',
      unter:
        'Die Brücke legt die Playlist an, sobald ein Termin mit Ablauf ansteht. Steht schon einer an? Die Seite der Brücke sagt, was fehlt.',
      fehler: false,
    };
  }
  const titel = r.termin.playlist ? `Playlist „${r.termin.playlist}“` : 'Playlist';
  if (r.pause.length > 0) {
    const warten =
      r.offen.length > 0
        ? ` ${aenderungenZahl(r.offen.length)} ${r.offen.length === 1 ? 'wartet' : 'warten'} (Knopf in der Live-Ansicht).`
        : '';
    return {
      titel,
      unter: `Abgleich pausiert – ${pauseWarum(r.pause)}.${warten}`,
      fehler: false,
    };
  }
  const a = r.abgleich;
  if (!a) return { titel, unter: 'noch nicht abgeglichen', fehler: false };
  const um = wannText(ISO(a.zeit), zeitzone, new Date(jetzt));
  return a.ok
    ? { titel, unter: `abgeglichen ${um} · gleicht bis zum Beginn von selbst ab`, fehler: false }
    : {
        titel,
        unter: `Abgleich ${um} fehlgeschlagen${a.text ? `: ${a.text}` : ''}`,
        fehler: true,
      };
}

// ── Band „In ProPresenter aktualisieren“ (Entwurf Teil 4) ──────────────────────────────────────────────────────────────────

/** Was das Band sagt: Ton (Farbe), fett der Kern, danach der Rest der Zeile, darunter klein die Erklärung. */
export interface BandText {
  ton: 'blau' | 'gruen' | 'rot';
  titel: string;
  rest: string;
  unter: string;
}

const namen = (rechner: readonly Rechner[]): string =>
  [...new Set(rechner.map((r) => r.name))].join(', ');

/** Die Worte zu einem Stand des Bandes – `null` bei „keins“ (dann steht kein Band da). */
export function bandText(s: BandStand, zeitzone: string, jetzt: number): BandText | null {
  switch (s.art) {
    case 'keins':
      return null;
    case 'offen':
      return {
        ton: 'blau',
        titel: 'Ablauf geändert',
        rest: ` – ${aenderungenZahl(s.offen.length)} noch nicht in ProPresenter`,
        unter: `${namen(s.rechner)} · Abgleich pausiert, weil ${pauseWarum(s.gruende)}`,
      };
    case 'unterwegs':
      return {
        ton: 'blau',
        titel: 'Wird an ProPresenter geschickt …',
        rest: '',
        unter:
          'Die Brücke holt den Auftrag in höchstens 10 s ab und meldet sich, wenn die Playlist nachgelesen ist.',
      };
    case 'erledigt':
      return {
        ton: 'gruen',
        titel: 'In ProPresenter aktualisiert',
        rest: ` um ${uhrText(ISO(s.zeit), zeitzone)}`,
        unter: `${namen(s.rechner)} · Playlist nachgelesen`,
      };
    case 'fehlgeschlagen':
      return {
        ton: 'rot',
        titel: 'Nicht ausgeführt',
        rest: ` – ${s.rechner.name} um ${uhrText(ISO(s.zeit), zeitzone)}`,
        unter: s.text,
      };
    case 'meldet-sich-nicht':
      return {
        ton: 'rot',
        titel: 'Nicht ausgeführt',
        rest: ` – ${s.rechner.name} meldet sich seit ${dauerText(jetzt - s.seit)} nicht`,
        unter:
          'ProPresenter-Rechner an? Der Auftrag bleibt liegen und wird ausgeführt, sobald die Brücke wieder da ist.',
      };
    case 'keine-bruecke':
      return {
        ton: 'rot',
        titel: 'Nicht ausgeführt',
        rest: ' – kein ProPresenter-Rechner ist gerade auf diesem Termin',
        unter:
          'Die Brücke nimmt den nächsten Termin mit Ablauf. Der Auftrag bleibt bis zu 6 Stunden liegen.',
      };
  }
}

/** Der Knopf des Bandes (Neben-Knopf – „Weiter“ der Live-Ansicht bleibt gefüllt, R1). */
export const BAND_KNOPF = 'In ProPresenter aktualisieren …';
export const BAND_ZURUECKNEHMEN = 'Auftrag zurücknehmen';

/** Die Rückfrage vor dem Auftrag: Satz über der Liste der Änderungen (wie die Brücke sie gemeldet hat). */
export function rueckfrageSatz(rechner: readonly Rechner[], hatListe: boolean): string {
  const playlists = [...new Set(rechner.flatMap((r) => (r.termin ? [r.termin.playlist] : [])))];
  const pl = playlists.length > 0 ? `Die Playlist „${playlists.join('“, „')}“` : 'Die Playlist';
  return `${pl} auf ${namen(rechner)} wird an den Ablauf angeglichen${hatListe ? ':' : '.'}`;
}

export const RUECKFRAGE_WARNUNG =
  'Das Bild flackert kurz. Läuft gerade etwas, schickt die Brücke danach dieselbe Folie noch einmal, damit die Pfeiltasten weiter gehen.';

/**
 * „Wie funktioniert das?“ zu ProPresenter (EO-3): was die Brücke tut und was der Schalter „schaltet die Live-Ansicht mit“
 * bewirkt. Die Sätze standen vorher als Einleitung und unter dem Schalter.
 */
export const PP_ERKLAERUNG: readonly ErklaerungPunkt[] = [
  {
    wort: 'Die Brücke',
    text: 'Die Brücke auf dem ProPresenter-Rechner hält die Playlist des nächsten Termins aktuell.',
  },
  {
    wort: 'Schaltet mit',
    text: 'Geht ein Eintrag mit Inhalt (Lied, Folien) live, springt „Jetzt“ auf seinen Punkt. Leere Platzhalter schalten nicht.',
  },
];

// ── Brücke einrichten (A17-6d, Entwurf `a17-6d-einrichten.html`, Variante A) ────────────────────────────────────────────

/** Wer die Brücke nicht einrichten darf, liest, wer helfen kann. */
export const EINRICHTEN_OHNE_RECHT =
  'ProPresenter ist hier noch nicht eingerichtet. Einrichten kann, wer in ChurchTools beim Dienstplaner „Kategorien erstellen“ darf – meist die Verwaltung der Gemeinde.';

/** Neue Version, aber kein Recht zum Einrichten (Entscheidung Alwin 21.12.2026: die Zeile sehen nur, wer einrichten darf). */
export const AKTUALISIEREN_OHNE_RECHT =
  'Aktualisieren kann, wer in ChurchTools beim Dienstplaner „Kategorien erstellen“ darf – meist die Verwaltung der Gemeinde.';

export const EINRICHTEN_ANLEITUNG = 'Anleitung: ProPresenter-Brücke';

export const SCHRITT_ABLAGE = {
  titel: 'Ablage in ChurchTools',
  text: 'Legt beim Dienstplaner die Kategorie „Dienstplaner: ProPresenter“ an. Darin meldet sich die Brücke. Rechte setzt der Dienstplaner nicht – welche das Konto der Brücke braucht, steht in der Anleitung.',
  knopf: 'Ablage anlegen',
  laeuft: 'Wird angelegt …',
  erledigt: 'angelegt',
  nochmal: 'Nochmal versuchen',
};

export const SCHRITT_ZEILE = {
  titel: 'Brücke auf dem ProPresenter-Rechner',
  text: 'Zeile kopieren und dort einfügen.',
};

export const SCHRITT_ANMELDEN = {
  titel: 'Auf der Seite der Brücke anmelden',
  text: 'Die Seite öffnet sich von selbst. Dort mit dem Konto „ProPresenter“ anmelden – welche Rechte es braucht, steht in der Anleitung.',
};

/**
 * Keine Ablage zu sehen, aber ohne „Berechtigungen verwalten“ (Einrichtungs-Bauplan, Regel 3): ChurchTools zeigt eine Kategorie
 * ohne Sichtrecht gar nicht – „fehlt“ und „nicht sichtbar“ sehen gleich aus. Dann wird nichts angelegt (sonst droht eine zweite).
 */
export const ABLAGE_NICHT_PRUEFBAR =
  'Ob die Ablage fehlt oder du sie nur nicht sehen darfst, lässt sich ohne „Berechtigungen verwalten“ nicht prüfen – darum legt der Dienstplaner hier nichts an. Bitte jemanden mit diesem Recht (meist die Verwaltung der Gemeinde), sie anzulegen.';

/** Der Satz über den Schritten. */
export const einrichtenSatz = (ablage: boolean, pruefbar: boolean): string =>
  ablage
    ? 'Die Ablage ist da. Noch meldet sich keine Brücke.'
    : pruefbar
      ? 'ProPresenter ist hier noch nicht eingerichtet. Drei Schritte:'
      : 'Keine Ablage zu sehen – nicht prüfbar. Drei Schritte:';

/** Was nach einem Fehler beim Anlegen dasteht: abgelehnt = nichts geändert; sonst ist unklar, ob sie entstanden ist. */
export function anlegenFehlerText(abgelehnt: boolean, meldung: string): string {
  return abgelehnt
    ? `Nicht angelegt – ${meldung}`
    : `Ob die Ablage angelegt wurde, ist unklar: ${meldung} „Nochmal versuchen“ prüft zuerst und legt nichts doppelt an.`;
}

/** Unter der Zeile: wo man sie einfügt, je System. */
export const zeileHinweis = (system: 'mac' | 'windows', version: string): string =>
  `${
    system === 'mac'
      ? 'Auf dem ProPresenter-Rechner im Terminal einfügen – nicht über den Browser laden, der Mac sperrt die Datei sonst.'
      : 'Auf dem ProPresenter-Rechner in PowerShell einfügen – kein Administrator nötig.'
  } Richtet Brücke ${version} ein und startet sie bei jeder Anmeldung von selbst. Dieselbe Zeile aktualisiert eine ältere Brücke.`;

/** Die zusammengeklappte Zeile unter den Rechnern. */
export const einrichtenKlappTitel = (veraltet: boolean): string =>
  veraltet ? 'Brücke aktualisieren' : 'Brücke einrichten oder aktualisieren';

/** In der Karte eines Rechners mit älterer Brücke. */
export const neueVersionSatz = (version: string): string =>
  `Brücke ${version} ist da – auf diesem Rechner die Zeile unten noch einmal ausführen. Anmeldung und Einstellungen bleiben.`;
