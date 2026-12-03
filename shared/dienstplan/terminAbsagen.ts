/**
 * **Termin absagen** (Dienstplaner T3b) – die Regeln und die Sätze des Fensters, ohne Netz. Gemessen:
 * `dienstplaner-planung/docs/messung-t3.md` § 4 und § 8 (Test-Instanz, 02.12.2026).
 *
 * - `POST /events/{id}/cancel` `{ sendMail }` sagt ab; mit `sendMail: true` bekommt **jede eingeteilte Person genau eine**
 *   Mail „Absage von <Titel> am <Datum>“ – **auch die nur Angefragten**. Freie Plätze und Plätze mit freiem Namen (Gast,
 *   ohne Person) bekommen nichts.
 * - `DELETE /events/{id}` löscht das Event (der Kalendereintrag bleibt); an einem schon abgesagten Event geht dabei **keine**
 *   weitere Mail raus.
 */
import { tagMonat, tagPunkt } from '../ct/datum';
import type { RohPlatz } from './termine';

/** Was das Fenster über das Event wissen will. */
export interface AbsageStand {
  /** Das Event ist schon abgesagt – ein zweites `cancel` darf nicht gesendet werden (evtl. zweite Mail). */
  abgesagt: boolean;
  /** Wie viele **Personen** die Absage-Mail bekämen (zugesagt und angefragt, jede einmal). */
  empfaenger: number;
}

/**
 * Wie viele Personen die Absage-Mail bekämen: Plätze **mit Person** (`personId`), zugesagt **und** angefragt, jede Person
 * einmal (hat jemand zwei Plätze, kommt eine Mail – „an jede eingeteilte Person“). Ungültige Plätze (`isValid: false`,
 * Dienst nicht mehr am Termin) zählen nicht, ebenso wenig freie Plätze und freie Namen.
 */
export function mailEmpfaenger(plaetze: readonly RohPlatz[] | null | undefined): number {
  const personen = new Set<number>();
  for (const p of plaetze ?? []) {
    if (p.isValid === false) continue;
    if (typeof p.personId === 'number') personen.add(p.personId);
  }
  return personen.size;
}

/** Stand aus `GET /events/{id}?include=eventServices`. */
export function absageStand(ev: {
  isCanceled?: unknown;
  eventServices?: readonly RohPlatz[] | null;
}): AbsageStand {
  return { abgesagt: ev.isCanceled === true, empfaenger: mailEmpfaenger(ev.eventServices) };
}

/** Geht beim Absagen eine Mail raus – mit Haken, wenn es Empfänger gibt und der Termin noch nicht abgesagt ist? */
export function mailGeht(stand: AbsageStand, informieren: boolean): boolean {
  return informieren && !stand.abgesagt && stand.empfaenger > 0;
}

/** Titel des Fensters: „Termin am 14.02. absagen“. */
export function absageTitel(tag: string): string {
  return `Termin am ${tagMonat(tag)} absagen`;
}

/** Der Satz unter „Eingeteilte informieren“ – je nach Haken und Zahl. */
export function absageMailSatz(q: {
  stand: AbsageStand;
  informieren: boolean;
  titel: string;
  tag: string;
}): string {
  if (q.stand.abgesagt) return 'Dieser Termin ist schon abgesagt – es geht keine Mail raus.';
  if (q.stand.empfaenger === 0) return 'Niemand ist eingeteilt – es geht keine Mail raus.';
  if (!q.informieren) return 'Es geht keine Mail raus.';
  const n = q.stand.empfaenger;
  return `${n === 1 ? 'Eine eingeteilte Person bekommt' : `${n} eingeteilte Personen bekommen`} die Mail „Absage von ${q.titel} am ${tagPunkt(q.tag)}“.`;
}

/** Der Satz unter „Event endgültig löschen“. */
export const ABSAGE_LOESCHEN_SATZ =
  'Dienste, Ablauf und Dateien dieses Termins sind dann weg. Der Eintrag im Kalender bleibt – löschen nur dort.';

/** Beschriftung des roten Hauptknopfs. */
export function absageKnopf(loeschen: boolean): string {
  return loeschen ? 'Absagen und löschen' : 'Absagen';
}

/** Die kurze Rückmeldung danach: „Termin am 14.02. abgesagt“ (+ „ – 3 Mails verschickt“). */
export function absageMeldung(tag: string, mails: number, geloescht: boolean): string {
  const was = geloescht ? 'abgesagt und gelöscht' : 'abgesagt';
  const mail = mails > 0 ? ` – ${mails === 1 ? '1 Mail' : `${mails} Mails`} verschickt` : '';
  return `Termin am ${tagMonat(tag)} ${was}${mail}`;
}
