/**
 * **Was am Platz gilt – mit Entwürfen** (Wunsch 5, Scheibe P2a-2, Alwin 16.11.2026: „Entwürfe zählen mit“).
 *
 * Zwei Regeln, je **eine** Stelle:
 *
 * 1. **Gilt der Platz als frei?** (`platzGiltFrei`, `zaehleFrei`) – Aus ihr rechnen alle Zahlen „N frei“ der Matrix:
 *    Termin-Kopf, Füllbalken, Datumsleiste und Handy-Zettel (`terminStand`), die Gruppenzeile (`gruppenFrei`) und in
 *    „Personen“ die Fußzeile „Noch offen“. Ein **gültiger** Entwurf zählt schon wie das, was er bewirken wird:
 *    Person oder Gast auf einem freien Platz → besetzt; „Zurückziehen“ auf einem belegten Platz → frei; eine Person
 *    durch eine andere ersetzt → bleibt besetzt. Ein **veralteter** Entwurf zählt nicht (am Platz gilt ChurchTools).
 * 2. **Wer steht am Platz?** – das beantwortet `platzPerson` (`fokus.ts`) mit derselben Gültigkeitsregel; daraus rechnen
 *    „Einsätze“ in „Personen“ und der Fokus. Beide Funktionen müssen zusammen passen (Test `platzNachEntwurf.test.ts`).
 *
 * **Bewusst ohne Entwürfe** zählt, was an ChurchTools geht oder im Teilen/PDF steht (Plan als PDF): ein Entwurf ist
 * dort noch nicht verbindlich. Diese Stellen rufen `zaehleFrei` ohne Entwurfs-Suche – das steht dann sichtbar im Code.
 *
 * Nur Typ-Importe aus `plan.ts` (`plan.ts` selbst ruft diese Datei auf).
 */
import type { Entwurf, EntwurfZiel } from './entwuerfe';
import type { PlanPlatz, PlanZeile } from './plan';

/**
 * Der Entwurf an einem Platz – wie `Sicht.entwurf` ihn liefert (mit „veraltet“); nur, was die Regeln brauchen. `modus`
 * brauchen sie nicht – „Personen“ zeigt ihn in der Zelle (P2m); ohne Angabe gilt die Anfrage.
 */
export type PlatzEntwurfMin = {
  entwurf: { ziel: EntwurfZiel; modus?: Entwurf['modus'] };
  veraltet: boolean;
} | null;

/** Wie die Matrix einen Entwurf für Spalte, Zeile und Platz kennt (`Sicht.entwurf`, `entwurfAmPlatz`). */
export type EntwurfSuche = (spalte: number, zeile: PlanZeile, platz: PlanPlatz) => PlatzEntwurfMin;

/**
 * Zählt ein Entwurf an diesem Tag noch als Einsatz? An einem vergangenen Termin wurde er nie gesendet und kann es nicht mehr
 * werden („alte Entwürfe“, `entwurfsLage`) – dort gilt nur ChurchTools. Für Zählungen über die Zeit (Ziel je Person,
 * „Auswertung“); beide Abnahmen am 16.12.2026 fanden alte Entwürfe, die mitzählten.
 */
export const entwurfZaehltNoch = (tag: string, heute: string): boolean => tag >= heute;

/**
 * **Die Entwurfs-Suche für Zählungen über die Zeit** – `suche`, aber an Terminen vor `heute` ohne Treffer
 * (`entwurfZaehltNoch`). Die eine Stelle dafür: „Auswertung“ (Einsätze je Person) und die Plätze der Statistik rufen sie,
 * statt die Regel je nachzubauen. Ohne `suche` (Entwürfe aus) bleibt es ohne – nie eine Suche aus dem Nichts.
 * `spalten` sind die Termine des Plans in derselben Reihenfolge wie die Spaltennummer der Suche.
 */
export function entwurfSucheAbHeute(
  suche: EntwurfSuche | undefined,
  spalten: readonly { tag: string }[],
  heute: string,
): EntwurfSuche | undefined {
  return (
    suche &&
    ((spalte, zeile, platz) =>
      entwurfZaehltNoch(spalten[spalte].tag, heute) ? suche(spalte, zeile, platz) : null)
  );
}

/** Gilt dieser Platz als frei – nach ChurchTools, bei einem gültigen Entwurf nach dem Entwurf? */
export function platzGiltFrei(p: PlanPlatz, entwurf: PlatzEntwurfMin): boolean {
  if (entwurf && !entwurf.veraltet) return entwurf.entwurf.ziel.art === 'frei';
  return p.art === 'frei';
}

/**
 * Wie viele Plätze einer Zelle als frei gelten. Ohne `entwurf` zählt nur ChurchTools (Teilen/PDF, Senden); mit der Suche
 * für diese Zelle (`(p) => sicht.entwurf(spalte, zeile, p)`) zählen gültige Entwürfe mit.
 */
export function zaehleFrei(
  zelle: readonly PlanPlatz[],
  entwurf?: (p: PlanPlatz) => PlatzEntwurfMin,
): number {
  return zelle.filter((p) => platzGiltFrei(p, entwurf?.(p) ?? null)).length;
}

/**
 * **Plätze eines Dienstes an einem Termin – mit Entwürfen gezählt** (P2c, Zeile „Plätze“ in „Personen“): `anzahl` = alle
 * Plätze, `frei` = die, die nach `platzGiltFrei` als frei gelten (also dieselbe Zahl wie in „Noch offen“ – KEINE zweite
 * Rechnung), `belegt` = der Rest. Eine Zelle, die es nicht gibt (`null`: Dienst an diesem Termin nicht vorgesehen), hat 0
 * Plätze.
 */
export function plaetzeStand(
  zelle: readonly PlanPlatz[] | null,
  entwurf?: (p: PlanPlatz) => PlatzEntwurfMin,
): { anzahl: number; belegt: number; frei: number } {
  const plaetze = zelle ?? [];
  const frei = zaehleFrei(plaetze, entwurf);
  return { anzahl: plaetze.length, belegt: plaetze.length - frei, frei };
}
