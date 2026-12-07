import type { Person } from '@shared/organigramm/mitglieder';
import { ladeGruppenMitglieder } from './mitglieder';

/**
 * **Die Mitglieder mehrerer Gruppen auf einmal** – für das Fenster „To-Do“ (Reiter „To-Dos“ und „Neu ⌄“ auf dem Start, W18).
 * Fehlt eine Gruppe (Netz, verborgen ohne Liste), fehlt nur sie: Das Fenster zeigt dann nur den externen Namen.
 */
export async function ladeMitgliederJeGruppe(
  gruppen: readonly number[],
): Promise<Map<number, Person[] | 'verborgen'>> {
  const alle = await Promise.allSettled(gruppen.map((g) => ladeGruppenMitglieder(g)));
  return new Map(
    alle.flatMap((r, i) => (r.status === 'fulfilled' ? [[gruppen[i], r.value] as const] : [])),
  );
}
