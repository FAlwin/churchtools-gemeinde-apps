/**
 * **„Gewollt“-Haken im Speicher der Erweiterung** (O10-3, #1255): EIN Wert in der Kategorie „Geprüfte Hinweise“, mit Version,
 * Konflikt und Nachlesen wie „Was das Organigramm zeigt“. Das Format und die Regeln stehen in `@shared/organigramm/gewollt`.
 *
 * Lesen müssen alle, die den Reiter Hinweise sehen, ändern dürfen die Leitungen – das schützt ChurchTools über die Rechte der
 * Kategorie (setzt Alwin). Angelegt wird die Kategorie beim ersten Haken – das darf nur, wer in ChurchTools Kategorien anlegen
 * darf (Admins, `modulDaten.kategorieSicherstellen`); jede andere Person bekommt `kein-recht`.
 */
import { kategorieSicherstellen } from '@shared/ct/modulDaten';
import {
  dokumentSpeichern,
  type SpeicherErgebnis,
  type Versioniert,
} from '@shared/ct/versionierterWert';
import {
  aendereGewollt,
  GEWOLLT_ART,
  gewolltAus,
  type Gewolltes,
  type GewolltErgebnis,
} from '@shared/organigramm/gewollt';
import { dokumentGenau, grundAus, modulId, port, type KategorieDokument } from './speicher';

export const NUR_LEITUNG =
  'Abhaken dürfen Leitungen, denen in ChurchTools die Kategorie „Geprüfte Hinweise“ zum Bearbeiten freigegeben ist. Beim ersten Haken muss sie ein Admin anlegen.';
export const GEWOLLT_KATEGORIE = {
  kuerzel: 'gewollt',
  name: 'Geprüfte Hinweise',
  beschreibung:
    'Angelegt von der Erweiterung „Organigramm“ – lesen: alle mit dem Reiter Hinweise; ändern: Leitungen.',
};

/** Frisch lesen – vier Fälle, die nie ineinander übergehen (`dokumentGenau`): da, keine, unlesbar, fehler. */
export const ladeGewollt = (): Promise<KategorieDokument<Gewolltes>> =>
  dokumentGenau(GEWOLLT_KATEGORIE.kuerzel, GEWOLLT_ART, gewolltAus);

/**
 * Ein Mal speichern – `erwartet` ist die gesehene Version (`null` = zum ersten Mal). Fehler am Modul oder an der Kategorie
 * (auch „darf keine Kategorie anlegen“) werden zu einem Grund, nie zu einer Ausnahme: So kennt der Aufrufer nur ein Ergebnis.
 */
export async function speichereGewollt(
  inhalt: Gewolltes,
  von: { personId: number; name: string },
  erwartet: number | null,
): Promise<SpeicherErgebnis<Gewolltes>> {
  let modul: number;
  let kategorie: number;
  try {
    modul = await modulId();
    kategorie = await kategorieSicherstellen(port, modul, GEWOLLT_KATEGORIE, NUR_LEITUNG);
  } catch (e) {
    return { ok: false, grund: grundAus(e) };
  }
  return dokumentSpeichern(port, modul, kategorie, GEWOLLT_ART, inhalt, von, erwartet, NUR_LEITUNG);
}

/** „Ich ändere genau diese Gruppe“ speichern – bei Konflikt auf den frischen Stand gelegt und einmal wiederholt. */
export function aendereGewolltImSpeicher(
  stand: Versioniert<Gewolltes> | null,
  aendern: (g: Gewolltes | null) => Gewolltes,
  von: { personId: number; name: string },
): Promise<GewolltErgebnis> {
  return aendereGewollt(stand, aendern, (inhalt, erwartet) =>
    speichereGewollt(inhalt, von, erwartet),
  );
}
