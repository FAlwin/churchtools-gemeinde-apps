/**
 * **Einen Kalendertermin lesen** (`GET /calendars/{kalender}/appointments/{id}`) – den Termin selbst und die berechneten
 * Termine einer Serie. Die eine Stelle dafür: Protokolle (Liste der Sitzungen, Festlegen, Bearbeiten) und „Termin
 * bearbeiten“ im Dienstplaner (T3a). Bis dahin stand sie in `protokolle/src/termin.ts`.
 */
import type { TerminRoh } from '@shared/ct/terminSerie';
import { NichtUebernommen } from './fehler';
import { ctDaten } from './verbindung';

export type TerminRef = { kalender: number; id: number };

/**
 * Ein lesender Abruf (`GET`, `data` ausgepackt) – sonst `ctDaten`. `ladeUebersicht` reicht hier `einmalLesen()` aus
 * `lesen.ts` durch, damit ein Ladevorgang jede Adresse nur einmal fragt.
 */
export type Leser = <T>(pfad: string) => Promise<T>;

export const terminPfad = (t: TerminRef) => `/calendars/${t.kalender}/appointments/${t.id}`;

/** Der Termin samt den berechneten Terminen einer Serie (`calculatedDates`, Beginn je Termin). */
export async function terminDaten(
  termin: TerminRef,
  lies: Leser = ctDaten,
): Promise<{ roh: TerminRoh; termine: string[] }> {
  const d = await lies<{ appointment?: TerminRoh; calculatedDates?: unknown }>(terminPfad(termin));
  if (!d?.appointment) throw new NichtUebernommen('den Termin');
  const c = d.calculatedDates;
  const termine =
    c && typeof c === 'object'
      ? Object.values(c as Record<string, { startDate?: unknown } | null>)
          .map((x) => x?.startDate)
          .filter((x): x is string => typeof x === 'string')
      : [];
  return { roh: d.appointment, termine };
}

/** Der Termin, wie ChurchTools ihn hat (`data.appointment`). */
export async function terminLaden(termin: TerminRef, lies: Leser = ctDaten): Promise<TerminRoh> {
  return (await terminDaten(termin, lies)).roh;
}
