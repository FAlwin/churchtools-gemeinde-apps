/**
 * **Leserecht auf die Einstellungen der Gemeinde** (Alwin, 11.12.2026). Formular-Adresse, Zahlarten und Vorgaben für neue
 * Personen liegen in der Kategorie `anmeldungen-einstellungen` im Datenspeicher der Erweiterung. Wer „Anmeldungen sehen“
 * hat, aber kein Leserecht an dieser Kategorie, bekommt von ChurchTools eine LEERE Liste (gemessen, Test-Instanz: Rolle
 * „Leiter“ der Gruppenart „Nachweis“) – die Erweiterung hält die Gemeinde dann für „nicht eingerichtet“.
 *
 * Darum bekommen alle Träger von „Anmeldungen sehen“ NUR LESEN: „Kategorie sehen“ + „Daten sehen“. Kein Anlegen, Ändern,
 * Löschen – das Speichern bleibt bei den Gruppen-Admins. Nur ergänzen, nie entziehen, jedes Ziel nachgelesen
 * (`traegerRechteErgaenzen`, derselbe Baustein wie bei Vorlagen und Nachweis-Stand).
 *
 * Die Kategorie wird hier nur GESUCHT, nie angelegt: Fehlt sie, gibt es noch keine Einstellungen, und es gibt nichts zu
 * lesen – das Speichern legt sie an und ruft danach diese Funktion noch einmal auf.
 */
import type { CtPort, SollRecht } from '../ct/gruppenart';
import { kategorieSuchen, modulSuchen, type ModulPort } from '../ct/modulDaten';
import { datenRechteLesen, traegerRechteErgaenzen } from './nachweisStandAblage';

/**
 * Den Trägern von „Anmeldungen sehen“ das Leserecht an der Kategorie `kuerzel` ergänzen. Liefert die Nummer der Kategorie
 * – `null`, wenn es sie (für den Aufrufer sichtbar) nicht gibt; dann wird nichts geschrieben. Wirft bei Fehlern (nicht
 * lesbar, nicht übernommen) – der Aufrufer entscheidet, ob das stört.
 */
export async function einstellungenLeserechtSichern(
  ct: CtPort,
  modul: ModulPort,
  kuerzel: string,
): Promise<number | null> {
  const modulId = await modulSuchen(modul, 'Die Erweiterung „Anmeldungen“');
  const kategorie = await kategorieSuchen(modul, modulId, kuerzel);
  if (kategorie === null) return null;
  const n = await datenRechteLesen(ct);
  const soll: SollRecht[] = [
    { authId: n.kategorieSehen, name: 'Kategorie „Einstellungen“ sehen', dataId: kategorie },
    { authId: n.datenSehen, name: 'Daten „Einstellungen“ sehen', dataId: kategorie },
  ];
  await traegerRechteErgaenzen(ct, n, soll);
  return kategorie;
}
