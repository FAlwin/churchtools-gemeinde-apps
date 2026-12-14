/**
 * **Zugang zu ChurchTools – wen eine Einladung trifft** (Paket L, L5, E117, E118) – ohne Netz. Kinder bekommen nie selbst
 * eine: ChurchTools trägt bei ihnen die Adresse der Eltern, ein Konto für das Kind ginge an die Eltern-Adresse. Der Zustand
 * je Person (`ListenPerson.zugang`) kommt aus `zugangStatus.ts`.
 */
import { alterAm } from '../ct/datum';
import type { OeffentlicheEinstellungen } from './formular';
import { einmalFelder, type ListenAnmeldung, type ListenPerson } from './liste';

/** Unter diesem Alter gilt jemand als Kind – das Einwilligungsalter in Deutschland, wie „Kinder < 16“ in ChurchTools. */
export const KIND_UNTER = 16;

/**
 * **Die Person, die in dieser Anmeldung der Kontakt ist** (bei „Weitere Personen“ die erste) – `null`, wenn sie nicht
 * mehr dabei ist: Hat sie abgesagt, trägt entweder jemand anderes das Einmalige (Übergabe, `uebergabeAn`) oder es steht nur
 * noch im Verlauf. In beiden Fällen ist `personen[0]` nicht mehr der Kontakt – es kann ein Kind sein.
 */
export function kontaktPerson(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
): ListenPerson | null {
  if (x.einmalAusVerlauf) return null;
  const einmal = einmalFelder(e);
  if (x.abgesagt.some((b) => einmal.some((id) => b.werte[id] !== undefined))) return null;
  return x.personen[0] ?? null;
}

/**
 * **Gilt die Person als Kind?** (E118) Bei „Kinder anmelden“ immer; sonst, wenn sie am Stichtag ODER heute unter 16 ist
 * (heute zusätzlich, weil das Alter der Liste das am ersten Tag der Veranstaltung ist – wer heute 15 ist, ist es auch
 * bei einer späteren Veranstaltung noch nicht für ChurchTools); bei „Weitere Personen“ außerdem jede weitere Person ohne
 * bekanntes Alter (der Kontakt selbst ohne Alter gilt als Erwachsene).
 */
export function istKind(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  p: ListenPerson,
  heute: string,
): boolean {
  if (e.wer === 'kinder') return true;
  const geburt = p.geburtstag?.slice(0, 10) ?? null;
  const jetzt = geburt ? alterAm(geburt, heute) : null;
  if ((p.alter !== null && p.alter < KIND_UNTER) || (jetzt !== null && jetzt < KIND_UNTER))
    return true;
  if (e.wer !== 'familie') return false;
  const kontakt = kontaktPerson(e, x);
  const istKontakt = kontakt !== null && kontakt.personId === p.personId;
  return !istKontakt && p.alter === null && jetzt === null;
}

/** Kennt die Liste das Alter der Person – als Zahl oder über den Geburtstag? (Dieselbe Rechnung wie `istKind`.) */
function alterBekannt(p: ListenPerson, heute: string): boolean {
  const geburt = p.geburtstag?.slice(0, 10) ?? null;
  return p.alter !== null || (geburt !== null && alterAm(geburt, heute) !== null);
}

/** Was „zu ChurchTools einladen“ an einer Person bewirkt. */
export type EinladenZiel =
  /** Die Person selbst wird eingeladen. */
  | { art: 'selbst'; ziel: ListenPerson; nochmal: boolean; alterUnbekannt?: true }
  /** Ein Kind – eingeladen wird der Kontakt der Anmeldung. */
  | { art: 'kontakt'; ziel: ListenPerson; nochmal: boolean; alterUnbekannt?: true }
  /** Hat schon einen Zugang – nichts anzubieten. */
  | { art: 'hatZugang' }
  /** Ein Kind, und der Kontakt ist keine Person dieser Veranstaltung – nur der Hinweis. */
  | { art: 'kontaktFehlt' };

/**
 * **Wen trifft die Einladung?** (E118)
 *
 * - kein Kind → die Person selbst;
 * - Kind bei „Weitere Personen“ → der Kontakt, wenn er selbst kein Kind und noch dabei ist (aktiv oder wartend);
 * - sonst (Kinder anmelden, Kontakt abgesagt oder selbst ein Kind) → nur der Hinweis.
 *
 * Hat das Ziel schon einen Zugang, gibt es nichts anzubieten; ist es schon eingeladen, ist es „noch einmal“.
 *
 * **Alter unbekannt** (L6, F3): Wer ohne bekanntes Alter als Erwachsene gilt (der Kontakt bei „Weitere Personen“, jede Person
 * bei „Einzeln“), wird weiter eingeladen – aber `alterUnbekannt: true` lässt die Rückfrage warnen: Die Leitung entscheidet.
 */
export function einladenZiel(
  e: OeffentlicheEinstellungen,
  x: ListenAnmeldung,
  personId: number,
  heute: string,
): EinladenZiel {
  const p = x.personen.find((y) => y.personId === personId);
  if (!p) return { art: 'kontaktFehlt' };
  const endgueltig = (art: 'selbst' | 'kontakt', ziel: ListenPerson): EinladenZiel =>
    ziel.zugang === 'hat'
      ? { art: 'hatZugang' }
      : {
          art,
          ziel,
          nochmal: ziel.zugang === 'eingeladen',
          ...(alterBekannt(ziel, heute) ? {} : { alterUnbekannt: true as const }),
        };
  if (!istKind(e, x, p, heute)) return endgueltig('selbst', p);
  const kontakt = e.wer === 'familie' ? kontaktPerson(e, x) : null;
  if (!kontakt || istKind(e, x, kontakt, heute)) return { art: 'kontaktFehlt' };
  return endgueltig('kontakt', kontakt);
}

// ── Die Worte ───────────────────────────────────────────────────────────────────────────────────────────────────

/** 403 beim Einladen: Der Leitung fehlt das Recht – ein Admin zieht es nach. */
export const EINLADEN_KEIN_RECHT =
  'In dieser Veranstaltung fehlt dir das Recht, Personen zu ChurchTools einzuladen. Ein Admin richtet es unter Einstellungen der Gemeinde → Einladung zu ChurchTools → Einrichten ein.';

/** Hinweis in der Rückfrage, wenn vom Ziel weder Alter noch Geburtstag bekannt ist (L6, F3) – `vor`: Vorname. */
export const einladenAlterUnbekannt = (vor: string): string =>
  `Das Alter von ${vor} ist nicht bekannt. Lade nur ein, wer mindestens ${KIND_UNTER} Jahre alt ist.`;

/** Netz-, Server- oder Zeitfehler beim Einladen: Die Mail kann schon unterwegs sein – nie „eingeladen“ behaupten. */
export const EINLADEN_UNKLAR =
  'ChurchTools antwortet gerade nicht – ob die Einladung verschickt wurde, ist unklar. Das Etikett zeigt nach dem Neuladen den Stand.';

/** Der Hinweis, wenn niemand eingeladen werden kann: Kind, und kein erwachsener Kontakt ist Mitglied dieser Veranstaltung (gemessen L5-1: ein Nicht-Mitglied → 403). */
export const EINLADEN_KONTAKT_FEHLT =
  'In dieser Veranstaltung ist kein erwachsener Kontakt angemeldet, den die Leitung stattdessen einladen könnte. Eine Einladung kommt über den Haken „Zugang zu ChurchTools“ beim nächsten Anmelden – oder ein Admin lädt in ChurchTools ein.';
