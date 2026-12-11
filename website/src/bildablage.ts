/**
 * **Der Anschluss an die Bildablage** (W4-2a): die Wiki-Seite mit den Bildern der Website. Die Regeln (Liste lesen, Hochladen
 * und im Ergebnis wiederfinden) stehen in `@shared/website/bilder`; hier nur die Wege zu ChurchTools: `ctDaten` zum Lesen,
 * `ctHochladen` (mit Fortschritt) zum Hochladen und der Wert `website-bilder` in „Entwürfe“ für den Ort der Ablage.
 */
import { ctAnfrage, ctDaten, ctHochladen } from '@ui/ct/verbindung';
import { ApiError, Unklar } from '@ui/ct/fehler';
import { modulPort } from '@ui/ct/modulPort';
import { werteLesen } from '@shared/ct/modulDaten';
import {
  ablageBilderLesen,
  ablageBildHochladen,
  ablageBildLoeschen,
  type AblageBild,
  type AblagePort,
} from '@shared/website/bilder';
import type { Benutzung } from '@shared/website/bildBenutzung';
import { bilderAusWerten, type WebsiteBilder } from '@shared/website/mailWerte';
import { bildVorbereiten } from './bildVorbereiten';
import type { EntwurfsOrt } from './daten';

export const LOESCHEN_VERWEIGERT =
  'Bilder löschen darf nur, wer in ChurchTools Dateien im Wiki löschen darf (die Leitung der Website).';

export const HOCHLADEN_VERWEIGERT =
  'Hochladen darf nur, wer bei der Website Redakteur oder Leitung ist. Frag die Leitung der Website.';

const port: AblagePort = {
  lesen: (pfad) => ctDaten<unknown>(pfad),
  hochladen: (pfad, datei, fortschritt) => {
    const form = new FormData();
    form.append('files[]', datei, datei.name);
    return ctHochladen(pfad, form, { verweigert: HOCHLADEN_VERWEIGERT, fortschritt });
  },
  loeschen: (pfad) => ctAnfrage(pfad, { method: 'DELETE', verweigert: LOESCHEN_VERWEIGERT }),
  // Ein 502 aus der Regel („nicht in der Liste“, „lässt sich nicht prüfen“) sagt selbst, was Sache ist – ohne `Unklar` machte
  // `fehlerMeldung` daraus „ChurchTools antwortet gerade nicht“ und die Meldung ginge verloren.
  fehler: (status, meldung) =>
    status === 502 ? new Unklar(meldung) : new ApiError(status, meldung),
};

/** Alles, was das Fenster und die Bildfelder von der Ablage wissen: wo sie liegt (`null`: nicht eingerichtet) und was darin liegt. */
export interface BilderLage {
  ablage: WebsiteBilder | null;
  bilder: AblageBild[];
}

/**
 * Wo die Ablage liegt (Wert `website-bilder`) und – wenn sie da ist – ihre Bilder. **Ein Lesefehler wird geworfen**, nie als
 * „nicht eingerichtet“ gemeldet (sonst bekäme jemand bei einem Netz-Schluckauf den Hinweis „Ablage fehlt“).
 */
export async function bilderLageLesen(o: EntwurfsOrt): Promise<BilderLage> {
  const ablage = bilderAusWerten(await werteLesen(modulPort, o.modul, o.kategorie));
  return { ablage, bilder: ablage ? await ablageBilderLesen(port, ablage) : [] };
}

/** Die Bilder der Ablage neu lesen (nach einem Fehler beim Hochladen, „Erneut versuchen“). */
export const bilderNeuLesen = (ablage: WebsiteBilder): Promise<AblageBild[]> =>
  ablageBilderLesen(port, ablage);

/** Ein Bild verkleinern und hochladen; liefert das Bild und die frische Liste (`ablageBildHochladen`). */
export async function bildHochladen(
  ablage: WebsiteBilder,
  datei: File,
  fortschritt?: (anteil: number) => void,
): Promise<{ neu: AblageBild; liste: AblageBild[] }> {
  const klein = await bildVorbereiten(datei);
  return ablageBildHochladen(port, ablage, klein, fortschritt);
}

/**
 * Ein Bild löschen (W4-2b): `pruefen` liest die Benutzung **frisch** (`bildBenutzungLesen`), danach `DELETE`, danach wird die Liste
 * neu gelesen und das Verschwinden belegt (`ablageBildLoeschen`). Liefert die frische Liste.
 */
export const bildLoeschen = (
  ablage: WebsiteBilder,
  bild: AblageBild,
  pruefen: () => Promise<Benutzung>,
): Promise<AblageBild[]> => ablageBildLoeschen(port, ablage, bild, pruefen);
