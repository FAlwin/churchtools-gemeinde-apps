/**
 * **Eigene Ansichten im Speicher der Erweiterung** (E129) – die Erweiterungs-Seite der Ablage (Regeln, Format und Rechte in
 * `@shared/anmeldung/ansichtenAblage`): mit dem echten Anschluss an den Speicher (`versionPort`). Genutzt von `einstellungenVon` / `einstellungenSchreiben` (`einrichten.ts`) – die Oberfläche merkt davon nichts.
 */
import { modulId, versionPort } from '@ui/ct/modulPort';
import {
  ANSICHTEN_NICHT_EINGERICHTET,
  ansichtenEntfernen,
  ansichtenLesen,
  ansichtenSpeichern,
  ansichtenUmziehen,
} from '@shared/anmeldung/ansichtenAblage';
import type { EigeneAnsicht } from '@shared/anmeldung/formular';
import { meineNummer } from './vorlagenAblage';

const WER = 'Die Erweiterung „Anmeldungen“';
/** Der Anschluss – erst beim Aufruf geholt (Tests ersetzen `@ui/ct/modulPort` teils ohne ihn). */
const port = () => versionPort;

/** Das eigene Modul – `null`, wenn es (für diese Person) nicht zu finden ist. Vorübergehendes wirft. */
async function modul(): Promise<number | null> {
  try {
    return await modulId(WER);
  } catch (e) {
    if (port().istNichtGefunden(e) || port().istKeinRecht(e)) return null;
    throw e;
  }
}

/**
 * **Die gespeicherten Ansichten einer Veranstaltung** – `null`, wenn es keine gibt (oder die Ablage nicht zu sehen ist);
 * dann gilt, was noch in der Beschreibung steht. Wirft bei allem Vorübergehenden.
 */
export async function gespeicherteAnsichten(gruppe: number): Promise<EigeneAnsicht[] | null> {
  const m = await modul();
  if (m === null) return null;
  const r = await ansichtenLesen(port(), m, gruppe);
  return r.art === 'gespeichert' ? r.ansichten : null;
}

/**
 * **Geänderte Ansichten speichern.** Wirft bei jedem Fehlschlag – die Ansichten landen nie ersatzweise in der Beschreibung.
 * Fehlt die Ablage oder das Recht daran, sagt die Meldung den Weg zur Einrichtung; angelegt wird hier nichts (ER-6a).
 */
export async function ansichtenMerken(gruppe: number, ansichten: EigeneAnsicht[]): Promise<void> {
  const m = await modul();
  if (m === null) throw port().fehler(403, ANSICHTEN_NICHT_EINGERICHTET);
  await ansichtenSpeichern(port(), m, gruppe, ansichten, await meineNummer());
}

/** **Alte Ansichten aus der Beschreibung umziehen** – `true`, wenn sie danach nachweislich in der Ablage stehen. Wirft nie. */
export async function ansichtenUmziehenFuer(
  gruppe: number,
  alt: EigeneAnsicht[],
): Promise<boolean> {
  try {
    const m = await modul();
    if (m === null) return false;
    return await ansichtenUmziehen(port(), m, gruppe, alt, await meineNummer());
  } catch {
    return false;
  }
}

/** **Nach dem endgültigen Löschen einer Veranstaltung** ihre Ansichten entfernen. Wirft nie (Hinweis in der Konsole). */
export async function ansichtenWeg(gruppe: number): Promise<void> {
  try {
    const m = await modul();
    if (m !== null) await ansichtenEntfernen(port(), m, gruppe);
  } catch (e) {
    console.warn('Ansichten der gelöschten Veranstaltung nicht entfernt.', e);
  }
}
