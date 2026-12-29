/**
 * **CSV für Excel** – Trennzeichen, Zeilenende und BOM an einer Stelle, damit ein späterer Import dieselben benutzt wie der
 * Export (`verfuegbarkeitCsv.ts`).
 */
export const CSV_TRENNZEICHEN = ';';
export const CSV_ZEILENENDE = '\r\n';
/** Ohne BOM liest Excel die Datei nicht als UTF-8 (Umlaute). */
export const CSV_BOM = '\uFEFF';

/**
 * Ein Feld. Erst die Formel-Entschärfung (`=`, `+`, `-`, `@`, auch hinter Tab oder Zeilenumbruch: Excel rechnete den Text
 * sonst aus), dann die Anführungszeichen.
 */
export function csvFeld(text: string): string {
  const sicher = /^[\t\r\n]*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return new RegExp(`["\r\n${CSV_TRENNZEICHEN}]`).test(sicher)
    ? `"${sicher.replace(/"/g, '""')}"`
    : sicher;
}

/** Die ganze Datei aus Zeilen mit Feldern. */
export const csvText = (zeilen: readonly (readonly string[])[]): string =>
  CSV_BOM + zeilen.map((z) => z.map(csvFeld).join(CSV_TRENNZEICHEN) + CSV_ZEILENENDE).join('');
