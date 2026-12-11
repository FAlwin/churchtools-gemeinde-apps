/**
 * **Die Worte zu ProPresenter im Dienstplaner** (A17-3) – Wortlaut nach dem Entwurf `a17-propresenter.html` (Teil 2 und 3).
 * Die Zustände selbst stehen in `shared/propresenter/anzeige.ts`; hier wird nur gesagt, was sie heißen.
 */
import type { EtikettTon } from '@ui/bedienung/Etikett';
import { wannText } from '@shared/ct/zeit';
import type { PauseGrund } from '@shared/propresenter/abgleich';
import type { Rechner } from '@shared/propresenter/ablage';
import type { RechnerZustand } from '@shared/propresenter/anzeige';

const ISO = (ms: number) => new Date(ms).toISOString();

/** „vor 20 s“, „vor 12 Min“, „vor 3 Std“ – wie lange etwas her ist; über einen Tag „am 12.10. 18:42“. */
export function vorText(zeit: number, jetzt: number, zeitzone: string): string {
  const sek = Math.max(0, Math.round((jetzt - zeit) / 1000));
  if (sek < 60) return `vor ${sek} s`;
  const min = Math.floor(sek / 60);
  if (min < 60) return `vor ${min} Min`;
  const std = Math.floor(min / 60);
  if (std < 24) return `vor ${std} Std`;
  return `am ${wannText(ISO(zeit), zeitzone, new Date(jetzt))}`;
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

/** „Mac-mini-von-ECG · ProPresenter 22“ */
export const rechnerTitel = (r: Rechner): string =>
  r.version.pp ? `${r.name} · ProPresenter ${r.version.pp}` : r.name;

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
  if (!r.termin)
    return {
      titel: 'Kein Termin mit Ablauf in Sicht',
      unter: 'Die Brücke legt die Playlist an, sobald ein Termin mit Ablauf ansteht.',
      fehler: false,
    };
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
