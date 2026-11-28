/**
 * **Der Browser-Anschluss von „In Events übertragen“** – hier steht keine Regel, nur die Verdrahtung auf die gemeinsamen
 * Bausteine: Event und Infos (`ui/ct/terminInfosPort`), Ablauf lesen (`browserSchreiber.agenda`), Ablauf anlegen
 * (`ablaufAnlegen` – wie Musik-App und Dienstplaner: liest vorher und nachher, überschreibt nie einen vorhandenen), Serie
 * setzen (`serieSetzen` über `browserSerieSetzen`, nur `{ series }`) und die Vorlagenliste (`browserVorlagen`).
 */
import { browserSerieSetzen, browserVorlagen } from '@ui/ablauf/browserAblaufZugriff';
import { browserSchreiber } from '@ui/ct/schreiber';
import { leseEvent, speichereInfos } from '@ui/ct/terminInfosPort';
import { ablaufAnlegen } from '@shared/ct/ablaufAnlegen';
import type { UebertragenPort } from './reiheUebertragen';

export const BROWSER_PORT: UebertragenPort = {
  event: leseEvent,
  speichern: speichereInfos,
  agenda: (eventId) => browserSchreiber.agenda(eventId),
  // Der gemeinsame Baustein (Musik-App, Dienstplaner): liest vorher und nachher nach, überschreibt nie einen vorhandenen.
  ablaufAnlegen: (eventId, kalenderId, vorlageId) =>
    ablaufAnlegen(browserSchreiber, eventId, kalenderId, { art: 'vorlage', vorlageId }),
  serieSetzen: (eventId, text) => browserSerieSetzen(eventId, text),
  vorlagen: browserVorlagen,
};
