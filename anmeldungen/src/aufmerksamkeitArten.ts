import type { Hinweis } from '@shared/anmeldung/uebersicht';
import {
  aufmerksamkeitZaehlen,
  type Aufmerksamkeit,
  type EtikettTonNachweis,
  type NachweisStand,
} from '@shared/anmeldung/nachweisStand';
import type { IconName } from '@ui/icons/icons';
import { anzahlText, datumText } from './anzeige';
import type { NachweisEinstiegDaten } from './nachweisArten';
import { personenMitStand } from './nachweisPersonen';

/**
 * **„Braucht deine Aufmerksamkeit“ nach Art gebündelt** (Paket A3b, Fund 25; Entwurf `a3-aufmerksamkeit-v1`, Fassung A; seit A3c „Art mit Symbol“, Entwurf `a3-aufmerksamkeit-v2`, Fassung 1).
 * Die EINE Stelle, die entscheidet, was auf Start steht, was in den Reiter „Nachweise“ und was in den Reiter
 * „Veranstaltungen“ gehört – rein, ohne Oberfläche. Die Art-Kennung ist die der Hinweise (`Hinweis.art`).
 */

export type StartArt = Exclude<Hinweis['art'], 'einrichten'>;

/** Die Tönung einer Art (Symbol im Kreis, Linie links im aufgeklappten Kasten) – je Ton ein Token-Paar in `Startseite.module.scss`. */
export type ArtTon = 'blau' | 'orange' | 'gruen' | 'grau' | 'rot';

export interface ArtInfo {
  /** Reihenfolge der Dringlichkeit: kleiner = weiter oben. Jede Zahl nur einmal (Test). */
  rang: number;
  symbol: IconName;
  ton: ArtTon;
  /** Die Überschrift der Art; die Zahl steht daneben als Kapsel. */
  titel: string;
  /** Die Zeile darunter. */
  hinweis: (g: ArtGruppe) => string;
}

/**
 * **EINE Tabelle je Art** (Paket A3c): Reihenfolge, Symbol, Ton, Überschrift. Als `Record<StartArt, …>` bricht der Compiler
 * ab, sobald `Hinweis['art']` eine Art bekommt, die hier fehlt – vorher hätte `buendeln` sie wortlos weggelassen.
 * Dringlichkeit: erst was fehlt oder abgelaufen ist (Einstellungen, Freigabe, offene Anfragen, Löschdatum), dann zu viele Anmeldungen (G3), Warteliste, dann an der
 * Erweiterung vorbei Angemeldete (E120, ohne Preis), dann Geld.
 */
export const ARTEN: Record<StartArt, ArtInfo> = {
  kaputt: {
    rang: 0,
    symbol: 'warnung',
    ton: 'rot',
    titel: 'Einstellungen nicht lesbar',
    hinweis: () => 'Die Beschreibung der Gruppe in ChurchTools prüfen',
  },
  freigabe: {
    rang: 1,
    symbol: 'schild-haken',
    ton: 'blau',
    titel: 'Freigabe',
    hinweis: () => 'Warten auf deine Freigabe',
  },
  anfragen: {
    rang: 2,
    symbol: 'clock',
    ton: 'blau',
    titel: 'Offene Anfragen',
    hinweis: (g) => {
      const n = g.hinweise.reduce((s, h) => s + (h.art === 'anfragen' ? h.n : 0), 0);
      return `${anzahlText(n, 'Anfrage wartet', 'Anfragen warten')} auf eine Antwort`;
    },
  },
  endgueltig: {
    rang: 3,
    symbol: 'trash',
    ton: 'grau',
    titel: 'Anmeldungen gelöscht',
    hinweis: () => 'Die Antworten stehen noch im Verlauf der Gruppe',
  },
  ueberbucht: {
    rang: 4,
    symbol: 'warnung',
    ton: 'orange',
    titel: 'Zu viele Anmeldungen',
    hinweis: () => 'Es kamen mehr an, als ihr erlaubt',
  },
  nachruecken: {
    rang: 5,
    symbol: 'people',
    ton: 'orange',
    titel: 'Warteliste',
    hinweis: (g) => {
      const personen = g.hinweise.reduce(
        (s, h) => s + (h.art === 'nachruecken' ? h.wartend : 0),
        0,
      );
      return `${anzahlText(personen, 'Person wartet', 'Personen warten')} – wer rückt nach?`;
    },
  },
  ohneFormular: {
    rang: 6,
    symbol: 'dokument',
    ton: 'orange',
    titel: 'Ohne Anmeldeformular',
    hinweis: () => 'Preis, Angaben und Mail ans Team fehlen',
  },
  zahlungen: {
    rang: 7,
    symbol: 'euro',
    ton: 'gruen',
    titel: 'Zahlungen offen',
    hinweis: () => 'Zahlung ist noch nicht eingegangen',
  },
  nachweise: {
    rang: 8,
    symbol: 'abzeichen',
    ton: 'rot',
    titel: 'Nachweise fehlen',
    hinweis: () => 'Personen ohne gültigen Nachweis',
  },
};

/** Die Arten in der Reihenfolge der Tabelle (`rang`). */
export const START_ARTEN: readonly StartArt[] = (Object.keys(ARTEN) as StartArt[]).sort(
  (a, b) => ARTEN[a].rang - ARTEN[b].rang,
);

type NachweisHinweis = Extract<Hinweis, { art: 'nachweise' }>;
type EinrichtenHinweis = Extract<Hinweis, { art: 'einrichten' }>;

export interface ArtGruppe {
  art: StartArt;
  hinweise: Hinweis[];
}

export interface Gebuendelt {
  /** Je Art eine Gruppe, in der Reihenfolge der Dringlichkeit; Arten ohne Eintrag fehlen. */
  start: ArtGruppe[];
  /** Reiter „Nachweise“: Veranstaltungen mit Personen ohne gültigen Nachweis (N3d). */
  nachweiseInVeranstaltungen: NachweisHinweis[];
  /** Reiter „Veranstaltungen“: freigegeben, aber ohne Abläufe (A9-5). */
  einrichten: EinrichtenHinweis[];
}

/**
 * Teilt die Hinweise ein. `nachweiseImReiter`: Es gibt den Reiter „Nachweise“ – nur dann wandern die Nachweis-Hinweise
 * dorthin; ohne ihn (kein Einstieg) blieben sie sonst unerreichbar und stehen weiter auf Start.
 */
export function buendeln(hinweise: readonly Hinweis[], nachweiseImReiter: boolean): Gebuendelt {
  const einrichten = hinweise.filter((h): h is EinrichtenHinweis => h.art === 'einrichten');
  const nachweiseInVeranstaltungen = nachweiseImReiter
    ? hinweise.filter((h): h is NachweisHinweis => h.art === 'nachweise')
    : [];
  const start = START_ARTEN.flatMap((art) => {
    if (art === 'nachweise' && nachweiseImReiter) return [];
    const eintraege = hinweise.filter((h) => h.art === art);
    return eintraege.length > 0 ? [{ art, hinweise: eintraege }] : [];
  });
  return { start, nachweiseInVeranstaltungen, einrichten };
}

/** Die Überschrift einer Art, z. B. „Freigabe“ – die Zahl der Veranstaltungen zeigt die Kapsel daneben. */
export function artTitel(g: ArtGruppe): string {
  return ARTEN[g.art].titel;
}

/** Die Zeile unter der Überschrift: „Warten auf deine Freigabe“, „11 Personen warten – wer rückt nach?“. */
export function artHinweis(g: ArtGruppe): string {
  return ARTEN[g.art].hinweis(g);
}

/** Für Screenreader an der Kapsel: „3 Veranstaltungen“. */
export function artZahlText(g: ArtGruppe): string {
  return anzahlText(g.hinweise.length, 'Veranstaltung', 'Veranstaltungen');
}

/**
 * Höchstens ein Etikett je Art: bei „Freigabe“ der nächste Termin ab `heute` (die Hinweise sind nach Datum sortiert).
 * Ein Entwurf, dessen Termin schon vorbei ist, ist nicht „der nächste“ – liegen alle Termine zurück, gibt es keins.
 */
export function artEtikett(g: ArtGruppe, heute: string): { text: string; ton: 'blau' } | null {
  if (g.art !== 'freigabe') return null;
  const naechste = g.hinweise.find((h) => h.art === 'freigabe' && !!h.v.tag && h.v.tag >= heute);
  if (naechste?.art !== 'freigabe' || !naechste.v.tag) return null;
  return { text: `nächste: ${datumText(naechste.v.tag)}`, ton: 'blau' };
}

// ── Nachweise: Reiter „Nachweise“ und Abzeichen ──────────────────────────────────────────────────────────────────

export interface NachweisArtStand {
  art: NachweisEinstiegDaten['arten'][number];
  staende: NachweisStand[];
  /** N5b: Personen, bei denen die Löschfrist um ist („Angaben löschen?“). */
  vorschlaege: number;
}

/** Je Art, die die Person sehen darf, der Stand für heute (nicht sichtbare Arten fehlen). */
export function nachweisArtenMitStand(
  nachweise: NachweisEinstiegDaten | undefined,
  heute: string,
): NachweisArtStand[] {
  return (nachweise?.arten ?? []).flatMap((a) => {
    const personen = personenMitStand(a, heute);
    return personen
      ? [
          {
            art: a,
            staende: personen.map((p) => p.stand),
            vorschlaege: personen.filter((p) => p.vorschlag !== null).length,
          },
        ]
      : [];
  });
}

export interface NachweisZustand {
  zustand: 'fehlt' | 'laeuftAb' | 'abgelaufen' | 'ruecksprache';
  n: number;
  etikett: string;
  ton: EtikettTonNachweis;
}

/** Je Zustand mit Personen EINE Zeile mit einem Etikett (nur n > 0, feste Reihenfolge). */
export function nachweisZustaende(a: Aufmerksamkeit): NachweisZustand[] {
  const alle: NachweisZustand[] = [
    { zustand: 'fehlt', n: a.fehlt, etikett: 'fehlt seit über 4 Wochen', ton: 'rot' },
    { zustand: 'laeuftAb', n: a.laeuftAb, etikett: 'läuft bald ab', ton: 'blau' },
    { zustand: 'abgelaufen', n: a.abgelaufen, etikett: 'abgelaufen', ton: 'rot' },
    { zustand: 'ruecksprache', n: a.ruecksprache, etikett: 'Rücksprache nötig', ton: 'rot' },
  ];
  return alle.filter((z) => z.n > 0);
}

/**
 * Wie viele „brauchen dich“ im Reiter „Nachweise“: Personen mit offenem Nachweis, Vorschläge „Angaben löschen?“ und
 * Veranstaltungen mit Personen ohne gültigen Nachweis. Dieselbe Zahl steht am Reiter und auf Start.
 */
export function nachweiseBrauchen(
  arten: readonly NachweisArtStand[],
  nachweiseInVeranstaltungen: readonly unknown[],
): number {
  return (
    arten.reduce((s, k) => s + aufmerksamkeitZaehlen(k.staende).summe + k.vorschlaege, 0) +
    nachweiseInVeranstaltungen.length
  );
}

/** Der Satz auf Start: „Nachweise: 4 brauchen dich“. */
export function nachweiseZeilenText(n: number): string {
  return n === 1 ? 'Nachweise: 1 braucht dich' : `Nachweise: ${n} brauchen dich`;
}

/** Die Zahl für das Abzeichen am Reiter „Nachweise“ – aus denselben Quellen wie die Startseite (`App.tsx`). */
export function nachweiseAbzeichen(
  nachweise: NachweisEinstiegDaten | undefined,
  hinweise: readonly Hinweis[],
  heute: string,
): number {
  if (!nachweise) return 0;
  const { nachweiseInVeranstaltungen } = buendeln(hinweise, true);
  return nachweiseBrauchen(nachweisArtenMitStand(nachweise, heute), nachweiseInVeranstaltungen);
}
