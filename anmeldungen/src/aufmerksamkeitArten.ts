import type { Hinweis } from '@shared/anmeldung/uebersicht';
import {
  aufmerksamkeitZaehlen,
  type Aufmerksamkeit,
  type EtikettTonNachweis,
  type NachweisStand,
} from '@shared/anmeldung/nachweisStand';
import { anzahlText, datumText } from './anzeige';
import type { NachweisEinstiegDaten } from './nachweisArten';
import { personenMitStand } from './nachweisPersonen';

/**
 * **„Braucht deine Aufmerksamkeit“ nach Art gebündelt** (Paket A3b, Fund 25; Entwurf `a3-aufmerksamkeit-v1`, Fassung A).
 * Die EINE Stelle, die entscheidet, was auf Start steht, was in den Reiter „Nachweise“ und was in den Reiter
 * „Veranstaltungen“ gehört – rein, ohne Oberfläche. Die Art-Kennung ist die der Hinweise (`Hinweis.art`).
 */

export type StartArt = Exclude<Hinweis['art'], 'einrichten'>;

/** Dringlichkeit: erst was fehlt oder abgelaufen ist (Einstellungen, Freigabe, Löschdatum), dann Warteliste, dann Geld. */
export const START_ARTEN: readonly StartArt[] = [
  'kaputt',
  'freigabe',
  'endgueltig',
  'nachruecken',
  'zahlungen',
  'nachweise',
];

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

/** Der Name eines Eintrags (Veranstaltung bzw. Gruppe bei „kaputt“). */
export function hinweisName(h: Hinweis): string {
  return h.art === 'kaputt' ? h.name : h.v.name;
}

const VERANSTALTUNGEN = (n: number) => anzahlText(n, 'Veranstaltung', 'Veranstaltungen');

/** Die Zeile einer Art: „Freigabe · 3 Veranstaltungen“, „Warteliste · 6 Veranstaltungen, 11 Personen“. */
export function artTitel(g: ArtGruppe): string {
  const n = g.hinweise.length;
  switch (g.art) {
    case 'kaputt':
      return `Einstellungen nicht lesbar · ${VERANSTALTUNGEN(n)}`;
    case 'freigabe':
      return `Freigabe · ${VERANSTALTUNGEN(n)}`;
    case 'endgueltig':
      return `Anmeldungen gelöscht · ${VERANSTALTUNGEN(n)}`;
    case 'nachruecken': {
      const personen = g.hinweise.reduce(
        (s, h) => s + (h.art === 'nachruecken' ? h.wartend : 0),
        0,
      );
      return `Warteliste · ${VERANSTALTUNGEN(n)}, ${anzahlText(personen, 'Person', 'Personen')}`;
    }
    case 'zahlungen':
      return `Zahlungen offen · ${VERANSTALTUNGEN(n)}`;
    case 'nachweise':
      return `Nachweise fehlen · ${VERANSTALTUNGEN(n)}`;
  }
}

/** Die Namen unter der Zeile, solange zugeklappt: höchstens drei, danach „ …“. */
export function artNamen(g: ArtGruppe, hoechstens = 3): string {
  const namen = g.hinweise.slice(0, hoechstens).map(hinweisName);
  return namen.join(', ') + (g.hinweise.length > hoechstens ? ' …' : '');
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
