/**
 * **Was darf ich im eigenen Modul?** – aus `/permissions/global` → `<kürzel>` (IDs der Kategorien je Recht). Bis
 * 24.10.2026 im Dienstplaner (`shared/dienstplan/entwuerfe.ts`, E4-3); seit S4-1 nutzen die Protokolle dieselbe
 * Regel, um zu wissen, ob jemand ein Protokoll schreiben darf.
 */
export interface ModulRechte {
  anlegen: boolean;
  sehen: number[];
  aendern: number[];
}

const ids = (x: unknown): number[] =>
  Array.isArray(x) ? x.filter((v): v is number => typeof v === 'number') : [];

/** Aus dem Rohwert von ChurchTools; fehlt er, darf man nichts. */
export function modulRechteAus(roh: unknown): ModulRechte {
  const r = (roh && typeof roh === 'object' ? roh : {}) as Record<string, unknown>;
  const schreiben = ['create custom data', 'edit custom data', 'delete custom data'].map((k) =>
    ids(r[k]),
  );
  return {
    anlegen: r['create custom category'] === true,
    sehen: ids(r['view custom data']),
    // Ändern heißt hier: anlegen, ändern UND löschen – ein Entwurf (Dienstplaner) und ein Protokoll (Teile neu
    // anlegen, alte löschen) brauchen alle drei.
    aendern: schreiben[0].filter((id) => schreiben[1].includes(id) && schreiben[2].includes(id)),
  };
}

/**
 * Die Kategorien, in denen man Werte **anlegen und ändern** darf – ohne „löschen“ (anders als `aendern` oben). Für Kategorien, in
 * die jemand nur etwas hineinschreiben, aber nichts entfernen soll (der Wunsch an den Bau-Dienst der Website, W5-4b-2).
 */
export function anlegenUndAendernIn(roh: unknown): number[] {
  const r = (roh && typeof roh === 'object' ? roh : {}) as Record<string, unknown>;
  const anlegen = ids(r['create custom data']);
  const aendern = ids(r['edit custom data']);
  return anlegen.filter((id) => aendern.includes(id));
}

/**
 * Die Kategorien, die man **umbenennen** darf: `edit custom category` ist – wie die Datenrechte – eine Liste von
 * Kategorie-IDs (gemessen 14.12.2026, `messung-z0.md` Z0c). Fehlt der Rohwert oder ist er keine Liste (ein Admin-Häkchen
 * `true` für „alle“ gibt es hier nicht – ChurchTools liefert die IDs), darf man nichts. Für `kategorieNamenNachziehen`.
 */
export function kategorienBearbeitenIn(roh: unknown): number[] {
  const r = (roh && typeof roh === 'object' ? roh : {}) as Record<string, unknown>;
  return ids(r['edit custom category']);
}
