import type { Rgb } from './blattFarben';

/**
 * **Die Flächen des dunklen Liedblatts** (Alwin, 23.12.2026): Das Blatt ist nicht ganz schwarz, die Fläche darum heller
 * – so sieht man, wo das Blatt endet, auch beim Malen. Vorher waren beide `#000`.
 *
 * EINE Quelle für JavaScript (`chordPdf` setzt das Blatt, `blattFarben` rechnet den Kontrast, `dunkelAnzeige` legt
 * hochgeladene Dokumente auf denselben Grund). Das SCSS (`ui/design/_variables.scss`, `[data-blatt='dunkel']`) kann
 * nicht importieren – `papier.test.ts` hält beide gleich.
 */
export const PAPIER_DUNKEL = '#191919';
/** Die Fläche um das dunkle Blatt (`--blatt-umgebung`). */
export const UMGEBUNG_DUNKEL = '#303030';

/** {@link PAPIER_DUNKEL} als Farbwerte. */
export const PAPIER_DUNKEL_RGB: Rgb = [0x19, 0x19, 0x19];
