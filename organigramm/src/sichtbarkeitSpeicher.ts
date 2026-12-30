/**
 * **„Was das Organigramm zeigt“ im Speicher der Erweiterung** (Bauplan O7b-7): EIN Wert in der gleichnamigen
 * Kategorie, mit Version, Konflikt und Nachlesen wie der Plan. Das Format steht in `@shared/organigramm/sichtbarkeit`.
 *
 * Anders als der Plan muss diese Kategorie **jede** Person lesen dürfen, die das Organigramm öffnet – sonst sieht sie
 * alles. Das Leserecht setzt die geführte Einrichtung (`@shared/organigramm/zugangSoll`), Schreibrechte weiterer
 * Gruppen-Admins vergibt man von Hand. Ändern dürfen nur Gruppen-Admins – ihnen zeigt die Oberfläche das Fenster dazu.
 */
import { kategorieSicherstellen } from '@shared/ct/modulDaten';
import { dokumentSpeichern } from '@shared/ct/versionierterWert';
import { SICHTBAR_KATEGORIE } from '@shared/organigramm/ablagen';
import { SICHT_ART, sichtbarkeitAus, type Sichtbarkeit } from '@shared/organigramm/sichtbarkeit';
import {
  dokumentAusKategorie,
  genauSchreiben,
  modulId,
  port,
  type DokumentErgebnis,
  type SpeicherErgebnisGenau,
} from './speicher';

const NUR_ADMIN = `Was das Organigramm für alle zeigt, dürfen nur Gruppen-Admins ändern, die in ChurchTools auch die Kategorie „${SICHTBAR_KATEGORIE.name}“ bearbeiten dürfen.`;

export type SichtbarkeitStand = DokumentErgebnis<Sichtbarkeit>;

/** Frisch lesen. Keine Kategorie (noch nie gespeichert oder kein Leserecht) = nichts für alle ausgeblendet. */
export function ladeSichtbarkeit(): Promise<SichtbarkeitStand> {
  return dokumentAusKategorie(SICHTBAR_KATEGORIE.kuerzel, SICHT_ART, sichtbarkeitAus);
}

/** Speichern – `erwartet` ist die gesehene Version, auch die eines unlesbaren Werts (`null` = zum ersten Mal). */
export async function speichereSichtbarkeit(
  sichtbarkeit: Sichtbarkeit,
  von: { personId: number; name: string },
  erwartet: number | null,
): Promise<SpeicherErgebnisGenau<Sichtbarkeit>> {
  const modul = await modulId();
  const kategorie = await kategorieSicherstellen(port, modul, SICHTBAR_KATEGORIE, NUR_ADMIN);
  return genauSchreiben(SICHTBAR_KATEGORIE.kuerzel, SICHT_ART, sichtbarkeitAus, erwartet, () =>
    dokumentSpeichern(port, modul, kategorie, SICHT_ART, sichtbarkeit, von, erwartet, NUR_ADMIN),
  );
}
