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
  ablageBilderAus,
  ablageBildHochladen,
  ablageBildLoeschen,
  ablageHochladen,
  ablagePfad,
  ablageSchriftenAus,
  type AblageBild,
  type AblagePort,
  type AblageSchrift,
} from '@shared/website/bilder';
import type { Benutzung } from '@shared/website/bildBenutzung';
import { bilderAusWerten, type WebsiteBilder } from '@shared/website/mailWerte';
import { bildVorbereiten } from './bildVorbereiten';
import { schriftPruefen } from './schriftPruefen';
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

/**
 * Alles, was die Fenster und Felder von der Ablage wissen: wo sie liegt (`null`: nicht eingerichtet) und was darin liegt – die
 * **Bilder** und die **Schriften** (W4-3b), beide aus **demselben** Lesen der Dateiliste.
 */
export interface BilderLage {
  ablage: WebsiteBilder | null;
  bilder: AblageBild[];
  schriften: AblageSchrift[];
}

/** Die Bilder und die Schriften aus einem Lesen der Dateiliste (`ablageBilderAus`, `ablageSchriftenAus`). */
const listenAus = (roh: unknown): Pick<BilderLage, 'bilder' | 'schriften'> => ({
  bilder: ablageBilderAus(roh),
  schriften: ablageSchriftenAus(roh),
});

/** Die Dateiliste der Ablage, einmal gelesen. Ein Lesefehler wird geworfen – nie „leer“. */
const ablageLesen = (ablage: WebsiteBilder): Promise<unknown> => port.lesen(ablagePfad(ablage));

/**
 * Wo die Ablage liegt (Wert `website-bilder`) und – wenn sie da ist – ihre Bilder und Schriften. **Ein Lesefehler wird
 * geworfen**, nie als „nicht eingerichtet“ gemeldet (sonst bekäme jemand bei einem Netz-Schluckauf den Hinweis „Ablage fehlt“).
 */
export async function bilderLageLesen(o: EntwurfsOrt): Promise<BilderLage> {
  const ablage = bilderAusWerten(await werteLesen(modulPort, o.modul, o.kategorie));
  return {
    ablage,
    ...(ablage ? listenAus(await ablageLesen(ablage)) : { bilder: [], schriften: [] }),
  };
}

/** Die Bilder und Schriften der Ablage neu lesen (nach einem Fehler beim Hochladen, „Erneut versuchen“). */
export async function bilderNeuLesen(
  ablage: WebsiteBilder,
): Promise<Pick<BilderLage, 'bilder' | 'schriften'>> {
  return listenAus(await ablageLesen(ablage));
}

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

/**
 * **Eine Schrift hochladen** (W4-3b): erst prüfen (`schriftPruefen` – nur WOFF2, höchstens 1 MB, Kennung `wOF2`; bei einer
 * Ablehnung geht **nichts** an ChurchTools), dann wie ein Bild: vorher lesen, hochladen, nachlesen, die neue Schrift in der
 * Liste finden (`ablageHochladen`). Liefert die Schrift und – aus **demselben** Nachlesen – frische Listen der Bilder UND
 * Schriften.
 */
export async function schriftHochladen(
  ablage: WebsiteBilder,
  datei: File,
  fortschritt?: (anteil: number) => void,
): Promise<{ neu: AblageSchrift } & Pick<BilderLage, 'bilder' | 'schriften'>> {
  await schriftPruefen(datei);
  const { neu, roh } = await ablageHochladen(port, ablage, datei, ablageSchriftenAus, fortschritt);
  return { neu, ...listenAus(roh) };
}
