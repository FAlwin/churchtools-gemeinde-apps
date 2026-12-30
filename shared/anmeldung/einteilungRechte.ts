/**
 * **Wer darf einteilen?** (H4) – an den Rechten, die ChurchTools an der Veranstaltung meldet
 * (`GET /permissions/internal/groups/{id}` → `churchdb`). Gemessen: `messung-er6b.md` (Schlüssel und Stufen) und
 * `messung-h4-2026-12-30.md` (ohne „Gruppenmitgliedsfelder verwalten“ → 403 auf Antworten ändern und Feld anlegen).
 *
 * Zum Einteilen gehört auch das SEHEN (`+see persons`, `+see group member fields`): Ohne liefert ChurchTools 200 mit
 * leerer Liste bzw. leeren Feldern (M11) – jede Person sähe aus wie ohne Gruppe.
 */
import { STUFE_ANTWORTEN } from './felder';
import { verwaltetGruppen } from './rechte';

export interface EinteilungsRechte {
  /** Personen einer Gruppe zuordnen. */
  einteilen: boolean;
  /** Gruppen anlegen, umbenennen, löschen und eine neue Einteilung beginnen. */
  gruppen: boolean;
  /**
   * Bis zu dieser Sicherheitsstufe sieht UND ändert man Felder. Ein übernommenes Feld kann höher liegen als unsere
   * eigenen – seine Werte kämen dann leer an.
   */
  stufe: number;
}

type Rechte = Record<string, unknown> | null | undefined;

export function einteilungsRechteAus(rechte: Rechte, global: Rechte): EinteilungsRechte {
  if (verwaltetGruppen(global)) return { einteilen: true, gruppen: true, stufe: 4 };
  const wert = (schluessel: string) => Number(rechte?.[schluessel] ?? 0);
  const stufe = Math.min(wert('+see group member fields'), wert('+edit group member fields'));
  const einteilen = wert('+see persons') >= 1 && stufe >= STUFE_ANTWORTEN;
  return {
    einteilen,
    gruppen: einteilen && rechte?.['+admin group member fields'] === true,
    stufe,
  };
}
