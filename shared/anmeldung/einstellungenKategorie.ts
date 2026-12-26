/** Die Ablage „Einstellungen“ der Anmeldungen – Kürzel und Name an einer Stelle (Einrichtung, Schreiben, Lesen). */
import type { KategorieAngabe } from '../ct/modulDaten';

export const EINSTELLUNGEN_KATEGORIE: KategorieAngabe = {
  kuerzel: 'anmeldungen-einstellungen',
  name: 'Einstellungen der Anmeldungen',
  beschreibung:
    'Adresse des Formulars, Vorgaben für neue Personen, Zahlarten. Von der Erweiterung „Anmeldungen“ angelegt – bitte nicht löschen.',
};

/** Der Weg zur Einrichtung – steht so in jeder Meldung, die sagt, dass etwas fehlt. */
export const WEG_ZUR_EINRICHTUNG =
  'Bitte jemanden, der in ChurchTools Berechtigungen verwalten darf, in den Anmeldungen „Einstellungen“ und dort „Einrichtung“ zu öffnen.';
