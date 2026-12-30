/**
 * **Die Listen der Kalender** (`GET /calendars` nennt nur die, die man sehen darf), nach Namen sortiert.
 *
 * - `ladeKalender`: alle, mit Namen – für die Einrichtung (Anmeldungen, Dienstplaner).
 * - `ladeSchreibKalender` (W14): nur die mit dem Recht „Termine anlegen“ (`churchcal` „edit category“ – `schreibbareKalender`,
 *   dieselbe Regel wie in den Anmeldungen). Die eine Stelle für Protokolle (W14) und „Termin bearbeiten“ im Dienstplaner (T3a);
 *   `protokolle/src/kalenderListe.ts` reicht sie nur weiter (die Tests dort mocken diesen Pfad). Wirft bei jedem Fehler –
 *   „keine Kalender“ ist nicht „ChurchTools antwortet nicht“.
 */
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';
import { ApiError } from './fehler';
import { ctDaten } from './verbindung';

/** Alle Kalender mit Namen – `null`, wenn man sie nicht sehen darf. Aussetzer werfen. */
export async function ladeKalender(): Promise<Eintrag[] | null> {
  try {
    const roh = await ctDaten<{ id?: unknown; name?: unknown }[]>('/calendars');
    return roh
      .flatMap((k) =>
        typeof k.id === 'number' && typeof k.name === 'string' ? [{ id: k.id, name: k.name }] : [],
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return null;
    throw e;
  }
}

export interface KalenderEintrag {
  id: number;
  name: string;
  /** Ein Gruppenkalender (`type: 'group'`) – nur dort gibt es im Fenster den Reiter „Besprechungsanfragen“ (W15-4). */
  gruppe?: boolean;
}

export async function ladeSchreibKalender(
  schreibbar: readonly number[],
): Promise<KalenderEintrag[]> {
  const erlaubt = new Set(schreibbar);
  const liste =
    (await ctDaten<{ id?: number; name?: string; type?: string }[]>('/calendars')) ?? [];
  return (Array.isArray(liste) ? liste : [])
    .flatMap((k) =>
      typeof k.id === 'number' && erlaubt.has(k.id)
        ? [{ id: k.id, name: k.name ?? `Kalender ${k.id}`, gruppe: k.type === 'group' }]
        : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
