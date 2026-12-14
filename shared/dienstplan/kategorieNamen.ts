/**
 * **Die Namen der Kategorien des Dienstplaners** in der ChurchTools-Rechteverwaltung (Bauplan Z-K, 14.12.2026).
 *
 * Dort stehen die Kategorien aller Erweiterungen in einer Liste. „Einstellungen“ oder „Entwürfe Technik“ ließ sich keiner
 * Erweiterung zuordnen (Hinweis einer anderen Gemeinde, die unseren Dienstplaner weitergebaut hat) – jetzt steht überall
 * „Dienstplaner: …“ davor.
 *
 * **Nur der Name ändert sich, nie das Kürzel** (`kuerzel`/`shorty`): An ihm hängt, welche Kategorie die App findet.
 * ChurchTools erlaubt höchstens 50 Zeichen im Namen (`modulDaten.ts`).
 */

export const KATEGORIE_PRAEFIX = 'Dienstplaner: ';

/** Gemessen (Plan §2c): Mehr nimmt ChurchTools im Namen einer Kategorie nicht an. */
export const NAME_MAX = 50;

/**
 * „Dienstplaner: <Art>“ oder – mit Dienstgruppe – „Dienstplaner: <Art> <Gruppe>“, höchstens `NAME_MAX` Zeichen. Ist die
 * Gruppe zu lang, wird **sie** gekürzt und mit „…“ beendet (nie mitten im Präfix, nie ein halbes Zeichen): Die Art
 * („Entwürfe“, „Antworten“) bleibt lesbar, und wer die Gruppe kennt, erkennt sie am Anfang des Namens.
 */
export function kategorieName(art: string, gruppe?: string): string {
  const vorn = `${KATEGORIE_PRAEFIX}${art}`;
  if (gruppe === undefined) return vorn.slice(0, NAME_MAX);
  const name = gruppe.trim();
  const platz = NAME_MAX - vorn.length - 1; // 1 für das Leerzeichen vor dem Gruppennamen
  if (platz < 2) return vorn.slice(0, NAME_MAX);
  if (name.length <= platz) return `${vorn} ${name}`;
  let kurz = name.slice(0, platz - 1);
  // Kein halbes Zeichen (Paar aus zwei UTF-16-Einheiten, z. B. ein Emoji) am Ende.
  if (/[\uD800-\uDBFF]$/.test(kurz)) kurz = kurz.slice(0, -1);
  return `${vorn} ${kurz.trimEnd()}…`;
}
