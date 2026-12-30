/**
 * **Wie eine Anmeldung in Liste und Fenster heißt** (#845, Scheibe 4c-1: aus `AnmeldungenReiter` herausgelöst, damit
 * Liste und Fenster der Anmeldung dieselben Texte benutzen).
 */
import type { Absage } from '@shared/anmeldung/liste';
import { tagMonat } from '@shared/ct/datum';

/** `TT.MM.` */
export const kurz = (tag: string | null) => (tag ? tagMonat(tag) : '');
export const ganzerName = (p: { vor: string; nach: string }) => `${p.vor} ${p.nach}`.trim();

export const absageText = (b: Absage) =>
  `${b.am ? `am ${kurz(b.am)} ` : ''}${
    b.selbst
      ? b.warVorher === 'angefragt'
        ? 'Anfrage selbst zurückgezogen (Link in der Mail)'
        : 'selbst abgesagt (Link in der Mail)'
      : 'vom Team entfernt'
  }`;

/** Für Mitarbeiter: Anmeldungen bearbeiten ja, die Grenze nein (`darfBearbeiten`, `darfEinrichten`). */
export const NUR_LEITUNG_HEBT_AN =
  'Die Grenze anheben kann nur die Leitung der Veranstaltung. Bitte sie darum.';

/**
 * Solange aus einer Anmeldung jemand nur angefragt hat, gäbe es für Nachrücken, Absagen, „Person dazu“ und Zurückholen keinen
 * verlässlichen Betrag – darum erst die Anfrage entscheiden (H3).
 */
export const ANFRAGE_OFFEN =
  'In dieser Anmeldung ist noch eine Anfrage offen. Bestätigen oder ablehnen geht zurzeit nur in ChurchTools. Danach lassen sich hier wieder Personen nachrücken lassen, absagen, dazunehmen und zurückholen.';

/**
 * **Der Hinweis nach dem Anmelden** – im Fenster der Anmeldung, nicht in der Zeile mit „Rückgängig“ (der lange Satz
 * drückte dort die Knöpfe zusammen, 22.10.2026). F4c/E77: Kam die Adresse (oder die Anrede) nicht ins Profil, steht die Anmeldung trotzdem.
 */
export function fertigHinweis(
  name: string,
  neu: boolean,
  adresseFehlt: boolean,
  anredeFehlt = false,
): { hinweis?: string } {
  const teile = [
    neu
      ? `${name} wurde in ChurchTools neu angelegt. „Rückgängig“ nimmt die Anmeldung zurück – die Person bleibt in ChurchTools.`
      : '',
    adresseFehlt
      ? `Die Adresse ließ sich nicht in ChurchTools speichern – bitte dort bei ${name} von Hand eintragen.`
      : '',
    anredeFehlt
      ? `Die Anrede ließ sich nicht in ChurchTools speichern – bitte dort bei ${name} von Hand eintragen.`
      : '',
  ].filter(Boolean);
  return teile.length ? { hinweis: teile.join(' ') } : {};
}
