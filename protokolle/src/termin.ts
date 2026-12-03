/**
 * **Einen Kalendertermin lesen** – den Termin selbst und seine Besprechungsanfragen. Die eine Stelle dafür: Liste der
 * Sitzungen (`lesen.ts`), Festlegen (`planen.ts`) und Bearbeiten (`bearbeiten.ts`). Bis 29.10.2026 las jede der drei
 * die Anfragen selbst, mit eigener Umrechnung von Person und Antwort.
 */
import { antwortAus, type Antwort } from '@shared/protokolle/sitzungen';
import {
  terminDaten,
  terminLaden,
  terminPfad,
  type Leser,
  type TerminRef,
} from '@ui/ct/kalenderTermin';
import { ctDaten } from '@ui/ct/verbindung';

// Den Kalendertermin lesen die Protokolle und der Dienstplaner (T3a) über denselben Baustein (`@ui/ct/kalenderTermin`).
export { terminDaten, terminLaden, terminPfad, type Leser, type TerminRef };

/** Eine Besprechungsanfrage, wie ChurchTools sie liefert (gemessen S3-3: `person.domainIdentifier`, `state`). */
interface AnfrageRoh {
  id?: number;
  person?: { domainIdentifier?: string };
  inviteeId?: number;
  state?: string;
}

/** **Die Besprechungsanfragen eines Termins** – bei einer Serie gelten sie für alle ihre Termine. */
export async function anfragenLesen(
  termin: TerminRef,
  lies: Leser = ctDaten,
): Promise<{ id?: number; person: number; antwort: Antwort }[]> {
  const liste = (await lies<AnfrageRoh[]>(`${terminPfad(termin)}/meetingrequests`)) ?? [];
  return (Array.isArray(liste) ? liste : []).map((a) => ({
    ...(a.id !== undefined ? { id: a.id } : {}),
    person: Number(a.person?.domainIdentifier ?? a.inviteeId),
    antwort: antwortAus(a.state),
  }));
}
