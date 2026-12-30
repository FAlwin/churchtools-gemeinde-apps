/**
 * **„Leitung bestätigt jede Anmeldung“** (H3, Plan `plan-h3-angefragt.md`) – die Regeln rund um Personen, die erst
 * angefragt haben. Gemessen 30.12.2026 (`messung-h3-2026-12-30.md`):
 *
 * - ChurchTools hat dafür einen Schalter je Gruppe (`autoAccept: false`). Wer sich anmeldet, ist dann `requested`, bis die
 *   Leitung bestätigt (`active`).
 * - **Hält eine Anfrage einen Platz frei?** Das steht ebenfalls in der Gruppe (`statusesCountedTowardsSeats`), und danach
 *   rechnet ChurchTools „voll“ und Warteliste. Darum zählt die Erweiterung überall genauso (`belegtPlatz`) – auch, wenn der
 *   Schalter schon wieder aus ist und noch Anfragen offen sind.
 */
import type { ListenAnmeldung, ListenPerson } from './liste';
import type { TeilnahmeStatus } from './mitgliederstand';

/** Wie eine Veranstaltung mit Anfragen umgeht – aus den Einstellungen der Gruppe in ChurchTools. */
export interface AnfrageRegel {
  /** Neue Anmeldungen sind zuerst angefragt. */
  an: boolean;
  /** Eine Anfrage hält ihren Platz frei. */
  haelt: boolean;
}

/** Wie bisher: Wer sich anmeldet, ist sofort dabei. */
export const SOFORT_DABEI: AnfrageRegel = { an: false, haelt: false };

/** Aus `settings` von `GET /groups/{id}` bzw. `GET /groups` – fehlen die Angaben, gilt „sofort dabei“. */
export function anfrageRegelAus(
  s: { autoAccept?: boolean; statusesCountedTowardsSeats?: string[] | null } | null | undefined,
): AnfrageRegel {
  return {
    an: s?.autoAccept === false,
    haelt: s?.statusesCountedTowardsSeats?.includes('requested') ?? false,
  };
}

/** **Belegt diese Person einen Platz?** Die EINE Regel für Plätze, Anmeldungen und Plätze je Auswahl. */
export const belegtPlatz = (status: TeilnahmeStatus | 'sonst', haelt: boolean): boolean =>
  status === 'aktiv' || (haelt && status === 'angefragt');

/** Ist in dieser Anmeldung noch eine Anfrage offen? */
export const hatAnfrage = (x: { personen: readonly Pick<ListenPerson, 'status'>[] }): boolean =>
  x.personen.some((p) => p.status === 'angefragt');

/**
 * **Wer zählt im Betrag der Anmeldung?** Die Bestätigten; ist noch niemand bestätigt, die Angefragten – so rechnet das
 * Formular beim Absenden. Wer wartet, zahlt beim Nachrücken.
 */
export function zaehltImBetrag(
  personen: readonly { status: TeilnahmeStatus | 'sonst' }[],
): (p: { status: TeilnahmeStatus | 'sonst' }) => boolean {
  const wer = personen.some((p) => p.status === 'aktiv') ? 'aktiv' : 'angefragt';
  return (p) => p.status === wer;
}

/**
 * **Die Anmeldungen ohne offene Anfragen** – für alles, was die Teilnehmer meint (Drucklisten, Rundmail an alle, eigene
 * Ansichten). Aus einer halb bestätigten Anmeldung bleiben die Bestätigten.
 */
export function ohneAngefragte(liste: ListenAnmeldung[]): ListenAnmeldung[] {
  return liste.flatMap((x) => {
    if (!hatAnfrage(x)) return [x];
    const personen = x.personen.filter((p) => p.status !== 'angefragt');
    return personen.length ? [{ ...x, personen }] : [];
  });
}

/**
 * „davon 5 angefragt“ bzw. „dazu 5 angefragt“ – je nachdem, ob die Anfragen in der Zahl daneben schon stecken. `null`,
 * wenn niemand angefragt hat.
 */
export function angefragtText(z: { angefragt?: number; haelt?: boolean }): string | null {
  return z.angefragt ? `${z.haelt ? 'davon' : 'dazu'} ${z.angefragt} angefragt` : null;
}
