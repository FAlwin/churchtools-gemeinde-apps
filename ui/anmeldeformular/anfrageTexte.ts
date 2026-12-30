/** Regeln und Texte des Formulars, wenn die Leitung jede Anmeldung bestätigt (H3) – die Bausteine dazu stehen in `Anfrage`. */
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import type { AnfrageStand } from '@shared/anmeldung/oeffentlich';

/** Die Plätze insgesamt, wenn „noch 36 frei“ irreführend wäre: Hält eine Anfrage keinen Platz, können sich schon viele bewerben. */
export const nurGrenze = (anfrage: AnfrageStand | undefined): number | null =>
  anfrage && !anfrage.haelt ? anfrage.grenze : null;

/**
 * **Zeigt das Formular etwas zu den Plätzen?** Nach der Einstellung der Veranstaltung. „Nur wenn es knapp wird“ lässt sich
 * ohne aussagekräftige Zahl freier Plätze nicht beurteilen – dann stehen die Plätze insgesamt immer da.
 */
export function plaetzeZeigen(
  p: OeffentlicheEinstellungen['plaetze'],
  frei: number | null,
  anfrage: AnfrageStand | undefined,
): frei is number {
  if (frei === null || p.zeigen === 'nie') return false;
  return p.zeigen === 'immer' || nurGrenze(anfrage) !== null || frei < p.knappUnter;
}

/** Der Knopf am Ende. */
export function absendenText(a: {
  sendet: boolean;
  alleWarten: boolean;
  anfrage: boolean;
}): string {
  if (a.sendet) return 'Wird gesendet …';
  if (a.alleWarten) return 'Auf die Warteliste';
  return a.anfrage ? 'Anfrage abschicken' : 'Verbindlich anmelden';
}

/** Unter der Zahl der Personen, neben dem Betrag. */
export function bezahlHinweis(kostet: boolean, anfrage: boolean): string {
  if (!kostet) return 'Die Teilnahme ist kostenlos.';
  return anfrage
    ? 'Bitte noch nicht überweisen. Die Bankverbindung kommt mit der Bestätigung per E-Mail.'
    : 'Die Bankverbindung kommt mit der Bestätigung per E-Mail.';
}
