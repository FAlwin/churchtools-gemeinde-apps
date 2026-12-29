import { datumText } from '../ct/datum';

/**
 * **Der Text am Datenschutz-Haken** – die EINE Stelle (Alwin, 29.12.2026). „Der Veranstalter“ statt „die Gemeinde“: Auch
 * Vereine und Freizeiten nutzen das Formular. `veranstalter` ist der Name aus ChurchTools (`gemeindeNameAus`); lässt er
 * sich nicht lesen, steht nur „der Veranstalter“. `loeschtag`: `YYYY-MM-DD`, an dem ChurchTools die Anmeldung löscht.
 *
 * ChurchTools bekommt nur das Häkchen, nie diesen Text – eine Änderung hier berührt frühere Anmeldungen nicht.
 */
export function einwilligungText(
  veranstalter: string | null | undefined,
  loeschtag: string | null | undefined,
): string {
  const name = veranstalter?.trim();
  const wer = name ? `der Veranstalter (${name})` : 'der Veranstalter';
  const loeschen = loeschtag
    ? ` Am ${datumText(loeschtag)} werden sie aus der Anmeldung gelöscht. ChurchTools behält zusätzlich einen Änderungsverlauf, den nur Berechtigte einsehen können.`
    : '';
  return `Ich bin einverstanden, dass ${wer} die Angaben für diese Veranstaltung speichert.${loeschen}`;
}
