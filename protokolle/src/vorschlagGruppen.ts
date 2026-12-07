import { heuteImKalender, tagAusIso } from '@shared/ct/zeit';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import type { GruppenUebersicht } from './lesen';

/** Eine Gruppe, für die man im Fenster vorschlagen kann – nur Gruppen mit „Mitarbeit“ (dort liegen die Vorschläge). */
export interface FensterGruppe {
  id: number;
  name: string;
  /** Kategorie „Mitarbeit“ – dort liegen die Vorschläge. */
  mitarbeit: number;
  /** Die kommenden Sitzungen **ab heute**, nach Beginn sortiert. */
  sitzungen: readonly Sitzung[];
  /** Gruppe „Direkt eintragen“: der Punkt kommt ohne Entscheidung der Leitung ins Protokoll. */
  direkt: boolean;
}

/**
 * Die Gruppen fürs Fenster aus der Übersicht („Alle Gruppen“, To-Dos): nur mit „Mitarbeit“, Sitzungen wie in der Gruppe
 * ab heute (`kommend` ist nach Beginn sortiert).
 */
export function fensterGruppen(
  uebersicht: readonly GruppenUebersicht[],
  zeitzone: string,
  heute = heuteImKalender(new Date(), zeitzone),
): FensterGruppe[] {
  return uebersicht.flatMap(({ gruppe, sitzungen }) =>
    gruppe.mitarbeit === null
      ? []
      : [
          {
            id: gruppe.id,
            name: gruppe.name,
            mitarbeit: gruppe.mitarbeit,
            sitzungen: sitzungen.kommend.filter((s) => tagAusIso(s.beginn, zeitzone) >= heute),
            direkt: sitzungen.punkte === 'direkt',
          },
        ],
  );
}
