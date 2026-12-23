/**
 * **Eigene Ansichten im Speicher der Erweiterung** (E129) – die Erweiterungs-Seite der Ablage (Regeln, Format und Rechte in
 * `@shared/anmeldung/ansichtenAblage`): mit den echten Anschlüssen (`versionPortFuer` für den Speicher, `ctPortMit` für die
 * Rechte). Genutzt von `einstellungenVon` / `einstellungenSchreiben` (`einrichten.ts`) – die Oberfläche merkt davon nichts.
 */
import { ctPortMit } from '@ui/ct/ctPort';
import { ApiError } from '@ui/ct/fehler';
import { modulId, versionPort } from '@ui/ct/modulPort';
import {
  ANSICHTEN_NICHT_EINGERICHTET,
  ansichtenAblageSichern,
  ansichtenEntfernen,
  ansichtenLesen,
  ansichtenSpeichern,
  ansichtenUmziehen,
} from '@shared/anmeldung/ansichtenAblage';
import type { EigeneAnsicht } from '@shared/anmeldung/formular';
import { uebersetzt } from '@ui/einrichtung/meldung';
import { darfBerechtigungenVerwalten } from './nachweise';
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

/** Kategorie anlegen und Rechte ergänzen (nur mit „Berechtigungen verwalten“). Wirft bei jedem Fehler. */
export async function ansichtenEinrichten(): Promise<void> {
  try {
    await ansichtenAblageSichern(
      ctPortMit('Dir fehlt in ChurchTools das Recht dafür (Berechtigungen verwalten).'),
      port(),
      ANSICHTEN_NICHT_EINGERICHTET,
    );
  } catch (e) {
    throw uebersetzt(e);
  }
}

/** Wie `ansichtenEinrichten`, aber nur für Admins und ohne je zu werfen (Fehler nur in der Konsole). */
export async function ansichtenEinrichtenWennAdmin(): Promise<void> {
  try {
    if (await darfBerechtigungenVerwalten()) await ansichtenEinrichten();
  } catch (e) {
    console.warn('Ansichten: Einrichten im Hintergrund hat nicht geklappt.', e);
  }
}

let beimOeffnen: Promise<void> | null = null;

/** **Beim Öffnen der Erweiterung** (einmal je Seite): ein Admin richtet die Ablage still ein. Wirft nie. */
export function ansichtenBeimOeffnen(): Promise<void> {
  beimOeffnen ??= ansichtenEinrichtenWennAdmin();
  return beimOeffnen;
}

/**
 * **Geänderte Ansichten speichern.** Fehlt die Ablage noch und speichert ein Admin, richtet er sie vorher ein (so klappt es
 * beim ersten Mal ohne Umweg). Wirft bei jedem Fehlschlag – die Ansichten landen nie ersatzweise in der Beschreibung.
 */
export async function ansichtenMerken(gruppe: number, ansichten: EigeneAnsicht[]): Promise<void> {
  let m = await modul();
  if (m === null) throw port().fehler(403, ANSICHTEN_NICHT_EINGERICHTET);
  const von = await meineNummer();
  try {
    await ansichtenSpeichern(port(), m, gruppe, ansichten, von);
  } catch (e) {
    // 403 – keine Ablage oder kein Recht daran (auch `ANSICHTEN_NICHT_EINGERICHTET` aus der Ablage selbst).
    const keinRecht = e instanceof ApiError && e.status === 403;
    if (!keinRecht || !(await darfBerechtigungenVerwalten().catch(() => false))) throw e;
    await ansichtenEinrichten();
    m = await modulId(WER);
    await ansichtenSpeichern(port(), m, gruppe, ansichten, von);
  }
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

/** Nur für Tests. */
export function _vergissOeffnen(): void {
  beimOeffnen = null;
}
