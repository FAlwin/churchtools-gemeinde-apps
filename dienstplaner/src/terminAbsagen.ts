/**
 * **Termin absagen und löschen** (Dienstplaner T3b) – schreibt bei ChurchTools. Die Regeln und Sätze stehen in
 * `@shared/dienstplan/terminAbsagen`; gemessen: `dienstplaner-planung/docs/messung-t3.md` § 4 und § 8.
 *
 * **Absagen nur über `POST /events/{id}/cancel`** (`{ sendMail }`), nie über `PUT/PATCH isCanceled` – nur so geht (oder
 * geht nicht) die Mail raus. **Löschen** ist ein eigener zweiter Schritt (`DELETE /events/{id}`), der Kalendereintrag bleibt.
 *
 * **Frisch lesen:** Vor dem Absagen wird das Event gelesen – ist es schon abgesagt, geht **kein zweites `cancel`** raus
 * (es könnte eine zweite Mail auslösen); ebenso ein zweiter Klick nach einer unklaren Antwort.
 *
 * **Ein Erfolgssignal ist kein Beleg:** Danach wird nachgelesen – `isCanceled: true` bzw. 404 nach dem Löschen –, sonst
 * „ChurchTools hat … nicht übernommen“. Die Zweige einzeln: **ausdrücklich abgelehnt** (`abgelehnt`: 403 von ChurchTools,
 * anderes 4xx) wirft sofort; eine **unklare** Antwort (Netz, Zeitgrenze, 502/504) wird nachgelesen – ist nichts
 * angekommen, geht der ursprüngliche Fehler weiter („gleich noch einmal“), nie als Erfolg und nie als Ablehnung.
 */
import { absageStand, type AbsageStand } from '@shared/dienstplan/terminAbsagen';
import { abgelehnt } from '@ui/ct/abgelehnt';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { ctAnfrage, ctDaten } from '@ui/ct/verbindung';

export const ABSAGE_VERWEIGERT = 'ChurchTools erlaubt dir nicht, diesen Termin abzusagen.';
export const LOESCHEN_VERWEIGERT = 'ChurchTools erlaubt dir nicht, diesen Termin zu löschen.';

type Roh = Parameters<typeof absageStand>[0];

/** Das Event frisch – nie aus einem Zwischenspeicher – samt Einteilungen (für die Zahl der Mails). */
const leseEvent = (eventId: number) => ctDaten<Roh>(`/events/${eventId}?include=eventServices`);

/** Ist das „gibt es nicht (mehr)“? – ChurchTools antwortet nach dem Löschen mit 404 (gemessen). */
const istWeg = (e: unknown): boolean => e instanceof ApiError && e.status === 404;

/** Der Fehler einer unklaren Antwort, falls es einen gab – sonst `sonst`. */
const fehlerOder = (fehler: unknown, sonst: Error): Error =>
  fehler instanceof Error ? fehler : sonst;

/** Was das Fenster beim Öffnen wissen will: schon abgesagt? Wie viele Personen bekämen die Mail? */
export async function ladeAbsageStand(eventId: number): Promise<AbsageStand> {
  return absageStand(await leseEvent(eventId));
}

/**
 * **Absagen.** `informieren` = `sendMail`. Ist das Event schon abgesagt, passiert nichts (`mailGesendet: false`).
 * Wirft, wenn die Absage nicht angekommen ist.
 */
export async function terminAbsagen(
  eventId: number,
  informieren: boolean,
): Promise<{ mailGesendet: boolean }> {
  if (absageStand(await leseEvent(eventId)).abgesagt) return { mailGesendet: false };

  let unklar: unknown = null;
  try {
    await ctAnfrage(`/events/${eventId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ sendMail: informieren }),
      verweigert: ABSAGE_VERWEIGERT,
    });
  } catch (e) {
    if (abgelehnt(e)) throw e;
    unklar = e;
  }

  // Nachlesen: erst das frisch gelesene Event zählt.
  if (!absageStand(await leseEvent(eventId)).abgesagt) {
    throw fehlerOder(unklar, new NichtUebernommen('die Absage'));
  }
  return { mailGesendet: informieren };
}

/**
 * **Event endgültig löschen** (der Kalendereintrag bleibt). Ist es schon weg (404), ist das Ziel erreicht – so findet ein
 * zweiter Klick nach einer unklaren Antwort nichts mehr zu löschen und meldet trotzdem Erfolg.
 */
export async function terminLoeschen(eventId: number): Promise<void> {
  try {
    await leseEvent(eventId);
  } catch (e) {
    if (istWeg(e)) return;
    throw e;
  }

  let unklar: unknown = null;
  try {
    await ctAnfrage(`/events/${eventId}`, { method: 'DELETE', verweigert: LOESCHEN_VERWEIGERT });
  } catch (e) {
    if (abgelehnt(e)) throw e;
    unklar = e;
  }

  // Nachlesen: 404 = weg. Antwortet das Event noch, ist nichts gelöscht.
  try {
    await leseEvent(eventId);
  } catch (e) {
    if (istWeg(e)) return;
    throw e;
  }
  throw fehlerOder(unklar, new NichtUebernommen('das Löschen'));
}
