/**
 * **Die Version der Brücke** (A17-6b). Im gebündelten Programm setzt sie `buendeln.mjs` fest ein (esbuild `define`
 * `__BRUECKE_VERSION__`, aus dem Tag `bruecke-v…`). Nur ohne sie – beim Start aus dem Repo mit `tsx` – kommt sie aus
 * `bruecke/package.json`.
 *
 * Das Lesen der Datei steht bewusst in einer Funktion: Im gebündelten CommonJS ist `import.meta` leer, auf oberster Ebene
 * ausgewertet würde es das Programm beim Laden abbrechen.
 */
import { readFileSync } from 'node:fs';

declare const __BRUECKE_VERSION__: string | undefined;

/** Die fest eingesetzte Version gewinnt; ohne sie gilt, was `lesen` liefert. */
export function versionAus(fest: string | undefined, lesen: () => string): string {
  return typeof fest === 'string' && fest !== '' ? fest : lesen();
}

function ausPaket(): string {
  const roh = readFileSync(new URL('../package.json', import.meta.url), 'utf8');
  return (JSON.parse(roh) as { version: string }).version;
}

export const VERSION = versionAus(
  typeof __BRUECKE_VERSION__ === 'string' ? __BRUECKE_VERSION__ : undefined,
  ausPaket,
);
