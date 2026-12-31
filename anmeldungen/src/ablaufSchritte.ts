/**
 * **Routinen aus ChurchTools lesen** – welche unsere sind und welcher Schritt welcher ist. Aus `ablaeufe.ts` herausgelöst
 * (H3, PR 4); geschrieben wird dort.
 */
import {
  ALLE_ROUTINEN,
  schrittFolge,
  zweiteWannAus,
  type AblaufMail,
  type ZweiteWann,
} from '@shared/anmeldung/ablaeufe';

export interface SchrittRoh {
  id: number;
  actionKey: string;
  isEnabled?: boolean;
  actionData?: {
    subject?: string;
    body?: string;
    addSignOutUrl?: boolean;
    senderId?: number;
    sender?: { title?: string } | null;
    untilDate?: string;
    duration?: { numDays?: number } | null;
    templateId?: number | null;
  } | null;
}

export interface RoutineRoh {
  id: number;
  name?: string;
  description?: string | null;
  isEnabled?: boolean;
  steps?: SchrittRoh[];
}

/** Ein Eintrag aus `GET /groups/{id}/members/routines` (gemessen: `id` = Nummer der Routine). */
export interface ZuordnungRoh {
  id: number;
  groupTypeRoleId: number;
  groupMemberStatus: string;
  routine?: RoutineRoh | null;
}

/** Ist das eine Routine dieser Erweiterung? Eigene Routinen aus ChurchTools fasst sie nicht an. */
export const istUnsere = (r: RoutineRoh | null | undefined) =>
  !!r && ALLE_ROUTINEN.some((x) => x.name === r.name);

/** Ein Schritt nach seiner Nummer. */
export const schritt = (r: RoutineRoh | null | undefined, id: number | undefined) =>
  id === undefined ? undefined : r?.steps?.find((s) => s.id === id);

/**
 * **Welcher Schritt welcher ist** – mit dem „Wann“ der zweiten Mail aus der Beschreibung derselben Routine (F7b: es wird
 * im selben Aufruf geschrieben wie die Schritte). Die EINE Stelle, an der die Erweiterung Schritte aus ChurchTools liest.
 */
export const folgeVon = (r: RoutineRoh | null | undefined) =>
  schrittFolge(r?.steps ?? [], zweiteWannAus(r?.description));

/** Die Bestätigung – der erste Schritt (`schrittFolge`; mit Erinnerungen gibt es mehrere Mails). */
export const mailSchritt = (r: RoutineRoh | null | undefined) =>
  schritt(r, folgeVon(r).bestaetigung);

/** Bis wann der Lösch-Schritt einer Routine wartet – `undefined`: Sie löscht nicht. Nicht der erste Warte-Schritt: Vor
 * ihm können Erinnerungen warten (A9-3b). */
export const wartetBis = (r: RoutineRoh | null | undefined) =>
  schritt(r, folgeVon(r).loeschWarte)?.actionData?.untilDate;

/** Die Erinnerungen einer Routine, wie sie in ChurchTools stehen (A9-3b). */
export function erinnerungenIn(r: RoutineRoh | null | undefined) {
  return folgeVon(r).erinnerungen.map((x) => ({
    datum: schritt(r, x.warte)?.actionData?.untilDate ?? '',
    an: schritt(r, x.mail)?.isEnabled === true,
    mail: schritt(r, x.mail)?.actionData,
  }));
}

/**
 * **Die zweite Mail, wie sie in ChurchTools steht** (F7b) – Mail- und Warte-Schritt nach `folgeVon`. Für den Abgleich und
 * das Nachlesen: Passt sie zu `soll` (Betreff, Text, Absender, an, Zeitpunkt)? Ohne `soll` darf es keine geben.
 */
export function zweitePasst(
  r: RoutineRoh | null | undefined,
  soll: { mail: AblaufMail; wann: ZweiteWann } | null,
  absenderId: number,
): boolean {
  const z = folgeVon(r).zweite;
  if (!soll) return z === undefined;
  if (!z) return false;
  const m = schritt(r, z.mail);
  const w = schritt(r, z.warte)?.actionData;
  const wannPasst =
    soll.wann.art === 'sofort'
      ? z.warte === undefined
      : soll.wann.art === 'tage'
        ? w?.duration?.numDays === soll.wann.tage
        : w?.untilDate === soll.wann.datum;
  return (
    wannPasst &&
    m?.isEnabled === true &&
    m.actionData?.subject === soll.mail.betreff &&
    m.actionData?.body === soll.mail.html &&
    m.actionData?.senderId === absenderId
  );
}

/** Unsere Routine für einen Status – fremde (eigene Routinen aus ChurchTools) zählen nicht. */
export function unsereFuer(
  zuordnungen: ZuordnungRoh[],
  rolle: number,
  status: string,
): RoutineRoh | null {
  const r = zuordnungen.find(
    (z) => z.groupTypeRoleId === rolle && z.groupMemberStatus === status,
  )?.routine;
  return istUnsere(r) ? r! : null;
}

/** Unsere Routine für diesen Status, wenn sie an ist – sonst `null`. */
export function unsereAn(
  zuordnungen: ZuordnungRoh[],
  rolle: number,
  status: string,
): RoutineRoh | null {
  const r = unsereFuer(zuordnungen, rolle, status);
  return r?.isEnabled === true ? r : null;
}

/** H3: Räumt der Ablauf „Absage“ auf? An, und sein einziger Schritt entfernt die Person. */
export const absagePasst = (r: RoutineRoh | null): boolean =>
  r?.isEnabled === true &&
  r.steps?.length === 1 &&
  r.steps[0].actionKey === 'remove-member' &&
  r.steps[0].isEnabled !== false;
