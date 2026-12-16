/**
 * **Wie lange ein Eintrag für einen vergangenen Termin stehen bleibt** – die eine Zahl für alles, was im Speicher je Termin
 * etwas merkt (Vorrang-Wahlen in `vorrang.ts`, gesperrte Plätze in `sperren.ts`). Eigene kleine Datei, damit `sperren.ts`
 * (wird von `entwuerfe.ts` gelesen) sie nehmen kann, ohne über `vorrang.ts` → `zauberRegeln.ts` → `entwuerfe.ts` einen
 * Importkreis zu bauen.
 */

/** So lange bleibt ein Eintrag für einen vergangenen Termin stehen (Termine werden verschoben, darum nicht schon nach einem Tag). */
export const VORRANG_AUFBEWAHREN_TAGE = 60;
