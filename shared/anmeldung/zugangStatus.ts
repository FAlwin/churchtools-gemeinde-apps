/**
 * **Zugang zu ChurchTools – der Zustand je Person** (Paket L, L5, E103) – ohne Netz: „hat Zugang“ > „eingeladen“ >
 * „möchte Zugang“ > „kein Zugang“. Er wird EINMAL gerechnet (beim Zusammenstellen der Liste, `mitgliederstandAus`) und von
 * Etikett, Spalte und Filter nur noch gelesen. Wen eine Einladung trifft, steht in `zugang.ts` (E118).
 */
import { istAktiveMitgliedschaft } from '../ct/gruppen';
import type { OeffentlicheEinstellungen } from './formular';

// ── Der Zustand je Person ───────────────────────────────────────────────────────────────────────────────────────

/** Was ChurchTools an einer Person als `invitationStatus` führt (gemessen 14.12.2026, `GET /persons?ids[]=…`). */
export type EinladungStatus = 'not_invited' | 'pending' | 'accepted';

/** Der Status – `null` bei allem anderen (fehlt, unbekannter Wert): **nicht raten**. */
export function einladungStatusAus(roh: unknown): EinladungStatus | null {
  return roh === 'not_invited' || roh === 'pending' || roh === 'accepted' ? roh : null;
}

export type ZugangZustand = 'hat' | 'eingeladen' | 'moechte' | 'kein';

/** Die Worte – für Etikett, Spalte und Filter dieselben. */
export const ZUGANG_TEXT: Record<ZugangZustand, string> = {
  hat: 'hat Zugang',
  eingeladen: 'eingeladen',
  moechte: 'möchte Zugang',
  kein: 'kein Zugang',
};

/** Alle Zustände in der Reihenfolge, in der sie zur Wahl stehen und sortiert werden. */
export const ZUGANG_ZUSTAENDE: readonly ZugangZustand[] = ['moechte', 'eingeladen', 'hat', 'kein'];

/**
 * Die Farbe des Etiketts – nur die vier, die es gibt (`EtikettTon`, kein Orange): grün = fertig, blau = es ist etwas
 * unterwegs oder wartet auf das Team, grau = leise Auskunft. „eingeladen“ und „möchte Zugang“ teilen sich Blau und
 * unterscheiden sich im Wort.
 */
export const ZUGANG_TON: Record<ZugangZustand, 'neutral' | 'blau' | 'gruen'> = {
  hat: 'gruen',
  eingeladen: 'blau',
  moechte: 'blau',
  kein: 'neutral',
};

/** Beim Darüberfahren – was der Zustand heißt. */
export const ZUGANG_ERKLAERUNG: Record<ZugangZustand, string> = {
  hat: 'Die Person hat die Einladung zu ChurchTools angenommen.',
  eingeladen: 'ChurchTools hat eine Einladung geschickt, sie ist noch nicht angenommen.',
  moechte:
    'Die Person hat beim Anmelden den Haken „Zugang zu ChurchTools“ gesetzt und wartet auf die Einladung.',
  kein: 'Kein Zugang zu ChurchTools und keine Einladung.',
};

/**
 * **Der Zustand einer Person.** `status`: `invitationStatus` der Person; `imEinladungsGruppe`: aktives Mitglied der
 * Einladungsgruppe (`null` = nicht lesbar).
 *
 * Vorrang: angenommen > eingeladen > Mitglied der Gruppe > sonst. **`null` = lässt sich nicht sagen** (Status unbekannt –
 * die Person war nicht lesbar): dann gar kein Etikett statt eines geratenen. Ist nur die Einladungsgruppe nicht lesbar,
 * heißt `not_invited` trotzdem sicher „kein Zugang und keine Einladung“ – es fehlt nur der Zusatz „möchte“. Gemessen
 * 14.12.2026: Eine Leitung ohne Admin bekommt die Mitglieder der Einladungsgruppe ohnehin als leere Liste (200, nicht 403);
 * ohne diesen Rückfall stünde bei ihr in der Spalte fast nichts.
 */
export function zugangZustand(
  status: EinladungStatus | null,
  imEinladungsGruppe: boolean | null,
): ZugangZustand | null {
  if (status === 'accepted') return 'hat';
  if (status === 'pending') return 'eingeladen';
  if (status !== 'not_invited') return null;
  return imEinladungsGruppe === true ? 'moechte' : 'kein';
}

/**
 * **Wer in der Einladungsgruppe „Zugang möchte“** – die aktiven Mitglieder ohne die Leitung (die Person, die eingerichtet
 * hat, ist dort Leiterin und hat nichts angekreuzt).
 */
export function moechteZugangIds(
  mitglieder: readonly {
    personId?: number;
    groupTypeRoleId?: number;
    groupMemberStatus?: string;
    memberEndDate?: string | null;
  }[],
  leitung: ReadonlySet<number>,
): Set<number> {
  const ids = new Set<number>();
  for (const m of mitglieder)
    if (
      typeof m.personId === 'number' &&
      istAktiveMitgliedschaft(m) &&
      !leitung.has(m.groupTypeRoleId ?? -1)
    )
      ids.add(m.personId);
  return ids;
}

/** Soll das Etikett/die Spalte „Zugang zu ChurchTools“ gezeigt werden? Nur, wo es für diese Gemeinde etwas zu sagen gibt. */
export const zugangRelevant = (e: Pick<OeffentlicheEinstellungen, 'einladungGruppe'>): boolean =>
  e.einladungGruppe !== undefined;
