/**
 * **Die Ablage „ProPresenter“ im Browser** (A17-3): lesen (Abschnitt in den Einstellungen, Band in Live- und Termin-Ansicht)
 * und den Auftrag „In ProPresenter aktualisieren“ geben oder zurücknehmen. Derselbe Anschluss wie die Entwürfe
 * (`ladeEntwuerfe`). Format und Regeln stehen in `shared/propresenter/ablage.ts`, die Anzeige in `shared/propresenter/anzeige.ts`.
 *
 * Hausregeln:
 *  - **Lesen und der Auftrag suchen die Kategorie nur, nie legen sie sie an** – ein Planer, der den Knopf im Band drückt, darf
 *    keine zweite Ablage entstehen lassen. Angelegt wird sie nur über `ppAblageAnlegen` (Einstellungen › ProPresenter, Schritt 1,
 *    nur mit „Kategorien erstellen“, A17-6d; Regeln in `shared/propresenter/einrichten.ts`).
 *  - **Keine Kategorie = nicht eingerichtet** (`kategorie: null`); ChurchTools zeigt eine Kategorie ohne Sichtrecht gar nicht
 *    erst – das lässt sich nicht unterscheiden. Ein **Lesefehler** wird geworfen und ist nie „nicht eingerichtet“.
 *  - Der Auftrag ist **ein** Wert je Termin: vorhanden → ändern, sonst anlegen, jedes Mal mit neuer ID; danach nachlesen. Nie
 *    automatisch wiederholt. „Zurücknehmen“ = den Wert löschen und nachlesen.
 */
import {
  kategorieAusListe,
  kategorienLesen,
  wertAendern,
  wertAnlegen,
  werteLesen,
  wertLoeschen,
  type Wert,
} from '@shared/ct/modulDaten';
import {
  auftragAus,
  auftragText,
  auftragVon,
  PP_KATEGORIE,
  PP_VERWEIGERT,
  type Auftrag,
} from '@shared/propresenter/ablage';
import {
  ppEinstellungLesen,
  ppEinstellungSpeichern,
  type PpEinstellung,
} from '@shared/propresenter/einstellung';
import { ppAblageEinrichten } from '@shared/propresenter/einrichten';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { ctJetzt } from '@ui/ct/verbindung';
import { modulId, port } from './ladeEntwuerfe';

export interface PpAblage {
  /** `null`: keine Kategorie „ProPresenter“ – nicht eingerichtet. */
  kategorie: number | null;
  werte: Wert[];
  /** Jetzt in der Uhr von ChurchTools, gemessen an dieser Antwort – damit rechnet die Anzeige „verbunden“. */
  jetzt: number;
}

/** Die gefundene Kategorie – je Seite gemerkt. „Keine“ wird nicht gemerkt: Sie kann inzwischen angelegt sein. */
let gefunden: { modul: number; kategorie: number } | null = null;

async function finden(): Promise<{ modul: number; kategorie: number } | null> {
  if (gefunden) return gefunden;
  const modul = await modulId();
  const kategorie = kategorieAusListe(await kategorienLesen(port, modul), PP_KATEGORIE.kuerzel);
  if (kategorie !== null) gefunden = { modul, kategorie };
  return kategorie === null ? null : { modul, kategorie };
}

/** Nur für Tests. */
export function _vergissPpKategorie(): void {
  gefunden = null;
}

/** Die Ablage lesen. Wirft bei einem Lesefehler. */
export async function ladePpAblage(): Promise<PpAblage> {
  const o = await finden();
  if (!o) return { kategorie: null, werte: [], jetzt: ctJetzt() };
  const werte = await werteLesen(port, o.modul, o.kategorie);
  return { kategorie: o.kategorie, werte, jetzt: ctJetzt() };
}

async function brauche(): Promise<{ modul: number; kategorie: number }> {
  const o = await finden();
  if (!o)
    // 409 mit Text statt Klartext-`Error` (#1320): sonst hieße es beim Nutzer „ChurchTools antwortet gerade nicht“.
    throw new ApiError(
      409,
      'In ChurchTools gibt es die Ablage „Dienstplaner: ProPresenter“ nicht (oder du siehst sie nicht).',
    );
  return o;
}

/**
 * **„In ProPresenter aktualisieren“** – den Auftrag für diesen Termin geben. Gibt die nachgelesene Ablage zurück (der neue
 * Auftrag steht darin). Wirft, wenn ChurchTools ablehnt oder der Auftrag nachgelesen nicht dasteht.
 */
export async function ppAuftragGeben(
  terminId: number,
  wer: { personId: number; name: string },
  neueId: () => string = () => crypto.randomUUID(),
): Promise<PpAblage> {
  const o = await brauche();
  const vorher = await werteLesen(port, o.modul, o.kategorie);
  const a: Auftrag = { terminId, id: neueId(), wer, zeit: Math.round(ctJetzt()) };
  const text = auftragText(a);
  const alt = auftragVon(vorher, terminId);
  if (alt) await wertAendern(port, o.modul, o.kategorie, alt.wert.id, text, PP_VERWEIGERT);
  else await wertAnlegen(port, o.modul, o.kategorie, text, PP_VERWEIGERT);
  const nach = await werteLesen(port, o.modul, o.kategorie);
  if (auftragVon(nach, terminId)?.auftrag.id !== a.id)
    throw new NichtUebernommen('den Auftrag „In ProPresenter aktualisieren“');
  return { kategorie: o.kategorie, werte: nach, jetzt: ctJetzt() };
}

/** **„Auftrag zurücknehmen“** – jeden Auftrag dieses Termins löschen und nachlesen. */
export async function ppAuftragZuruecknehmen(terminId: number): Promise<PpAblage> {
  const o = await brauche();
  const vorher = await werteLesen(port, o.modul, o.kategorie);
  const dieses = (w: Wert) => auftragAus(w)?.terminId === terminId;
  for (const w of vorher.filter(dieses))
    await wertLoeschen(port, o.modul, o.kategorie, w.id, PP_VERWEIGERT);
  const nach = await werteLesen(port, o.modul, o.kategorie);
  if (nach.some(dieses)) throw new NichtUebernommen('das Zurücknehmen des Auftrags');
  return { kategorie: o.kategorie, werte: nach, jetzt: ctJetzt() };
}

/**
 * **„Ablage anlegen“** (A17-6d, Einstellungen › ProPresenter): die Ablage anlegen oder die vorhandene finden
 * (`ppAblageEinrichten` – liest zuerst, liest nach, setzt keine Rechte) und danach frisch lesen. Wirft bei jedem Fehler; nach
 * einem Fehler beim Senden kann sie trotzdem entstanden sein – der nächste Versuch findet sie dann.
 */
export async function ppAblageAnlegen(): Promise<PpAblage> {
  const modul = await modulId();
  await ppAblageEinrichten(port, modul);
  gefunden = null;
  return ladePpAblage();
}

/** Der Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“ (Regeln in `shared/propresenter/einstellung.ts`). */
export const ladePpEinstellung = () => ppEinstellungLesen(port, modulId);

export const speicherePpEinstellung = (
  neu: PpEinstellung,
  von: { personId: number; name: string },
  erwartet: number | null,
) => ppEinstellungSpeichern(port, modulId, neu, von, erwartet);
