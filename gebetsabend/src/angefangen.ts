import type { Start } from './start';

/** Ist die Einrichtung angefangen, aber nicht zu Ende gebracht? */
export const angefangen = (start: Start) =>
  start.auswahl?.ok === true && start.auswahl.wert.auswahl?.fertig === false;
