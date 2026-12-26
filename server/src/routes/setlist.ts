import express, { Router } from 'express';
import { MAX_FILE_BYTES } from '../services/ctHttp.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireSession } from '../middleware/session.js';
import {
  getServices,
  getSetlist,
  getSetlistVersion,
  markSetlistSeen,
  putAgendaOrder,
  deleteAgendaItemCtrl,
  postAgendaItemWiederherstellen,
  putAgendaItem,
  putAgendaItemVorBeginn,
  putAgendaItemWeglassen,
  putAblaufAbgeschlossen,
  postAgendaItem,
  getCapabilitiesCtrl,
  getAgendaServicesCtrl,
  getServicesOhneAblaufCtrl,
  getAblaufVorlagenCtrl,
  getVorlagenStandCtrl,
  getVorlageCtrl,
  postVorlageCtrl,
  putVorlageCtrl,
  deleteVorlageCtrl,
  postVorlageAusTerminCtrl,
  putVorlageAusTerminCtrl,
  postAblaufCtrl,
  getAblaufBestandCtrl,
  putAblaufNeuCtrl,
} from '../controllers/setlistController.js';
import {
  postVersion,
  putArrangementTempo,
  putVersion,
  deleteVersionCtrl,
  getArrangementsVerwaltung,
  patchArrangementDefault,
  postArrangement,
  putArrangement,
  deleteArrangementCtrl,
  putNotenblatt,
} from '../controllers/arrangementController.js';
import {
  getFile,
  getArrangementFiles,
  postArrangementFile,
  deleteArrangementFileCtrl,
  patchArrangementFile,
} from '../controllers/dateiController.js';
import {
  getSongArrangementsCtrl,
  getSongLibraryCtrl,
  getSongCategoriesCtrl,
  getSongSourcesCtrl,
  getSongTextSearch,
  postSong,
  putSong,
  getSongStammdaten,
  deleteSongCtrl,
  getSongChartCtrl,
  getSongUsageCtrl,
  getLiedtextVorschau,
} from '../controllers/liederController.js';
import {
  getSongSelectSearch,
  getSongSelectByNumber,
  postSongSelectChordPro,
  postSongSelectChordSheet,
  getSongSelectLyricsCtrl,
} from '../controllers/songSelectController.js';

import {
  getLiveStandCtrl,
  getLiveTerminCtrl,
  postLiveCtrl,
} from '../controllers/liveController.js';

const router = Router();

// Alle Setlist-Routen erfordern eine Session
router.use(requireSession);
router.get('/services', asyncHandler(getServices));
// Vor `/services/:eventId/…` – sonst läse Express „ohne-ablauf" als Termin-ID.
router.get('/services/ohne-ablauf', asyncHandler(getServicesOhneAblaufCtrl));
router.get('/ablauf-vorlagen', asyncHandler(getAblaufVorlagenCtrl));
// Die Seite „Ablaufvorlagen“ (E10-V3b). `/stand` vor `/:vorlageId` – sonst läse Express „stand“ als Vorlagen-ID.
router.get('/ablauf-vorlagen/stand', asyncHandler(getVorlagenStandCtrl));
router.post('/ablauf-vorlagen', asyncHandler(postVorlageCtrl));
router.get('/ablauf-vorlagen/:vorlageId', asyncHandler(getVorlageCtrl));
router.put('/ablauf-vorlagen/:vorlageId', asyncHandler(putVorlageCtrl));
router.delete('/ablauf-vorlagen/:vorlageId', asyncHandler(deleteVorlageCtrl));
// „Als Vorlage …“ im Ablauf eines Termins (E10-V5).
router.post('/services/:eventId/agenda/als-vorlage', asyncHandler(postVorlageAusTerminCtrl));
router.put(
  '/ablauf-vorlagen/:vorlageId/aus-termin/:eventId',
  asyncHandler(putVorlageAusTerminCtrl),
);
router.post('/services/:eventId/agenda', asyncHandler(postAblaufCtrl));
router.get('/services/:eventId/agenda/bestand', asyncHandler(getAblaufBestandCtrl));
router.put('/services/:eventId/agenda/neu', asyncHandler(putAblaufNeuCtrl));
router.get('/services/:eventId/setlist', asyncHandler(getSetlist));
router.get('/services/:eventId/setlist/version', asyncHandler(getSetlistVersion));
router.post('/services/:eventId/seen', asyncHandler(markSetlistSeen));
// Live weiterklicken aus dem Liedblatt (LK1): Recht und Punkte, Stand im Takt, Schalten (Recht bei jedem Schalten geprüft).
router.get('/services/:eventId/live', asyncHandler(getLiveTerminCtrl));
router.get('/services/:eventId/live/stand', asyncHandler(getLiveStandCtrl));
router.post('/services/:eventId/live', asyncHandler(postLiveCtrl));
router.get('/song-library', asyncHandler(getSongLibraryCtrl));
router.get('/song-categories', asyncHandler(getSongCategoriesCtrl));
// Suche in den Liedtexten (#322). Baut beim ersten Aufruf einen Index (ein Download je Lied) –
// gebündelt, gedrosselt und eine Stunde gecacht, siehe songTextIndex.ts.
router.get('/song-text-search', asyncHandler(getSongTextSearch));
// Der Textanfang EINES Liedes (#379) – auf Verlangen, baut den Suchindex nicht.
router.get('/songs/:songId/liedtext-vorschau', asyncHandler(getLiedtextVorschau));
// Ein neues Lied (#322). Rechte und Doppel-Erkennung prüft der Dienst, nicht die Oberfläche.
router.post('/songs', asyncHandler(postSong));
// Stammdaten ändern und löschen (#322, Schritt 11). Der PUT ist lesen–ändern–schreiben: Ein
// Teil-PUT auf /api/songs/{id} löscht in ChurchTools die nicht gesendeten Felder (gemessen).
// Die Stammdaten eines Liedes lesen (fürs Änderungsformular) …
router.get('/songs/:songId/stammdaten', asyncHandler(getSongStammdaten));
router.put('/songs/:songId', asyncHandler(putSong));
router.delete('/songs/:songId', asyncHandler(deleteSongCtrl));
router.get('/song-usage', asyncHandler(getSongUsageCtrl));
router.get('/capabilities', asyncHandler(getCapabilitiesCtrl));
router.get('/agenda-services', asyncHandler(getAgendaServicesCtrl));
router.get('/songs/:songId/arrangements', asyncHandler(getSongArrangementsCtrl));
router.get('/songs/:songId/chart', asyncHandler(getSongChartCtrl));
// Die Punkt-Routen gibt es für einen Termin UND für eine Ablaufvorlage (E10-V3b): derselbe Handler, der Pfad sagt das
// Ziel (`zielAus`). Das Auge (`weglassen`) und „abgeschlossen“ gibt es nur am Termin.
for (const wurzel of ['/services/:eventId/agenda', '/ablauf-vorlagen/:vorlageId/agenda']) {
  router.patch(`${wurzel}/order`, asyncHandler(putAgendaOrder));
  router.post(`${wurzel}/items`, asyncHandler(postAgendaItem));
  router.post(`${wurzel}/items/wiederherstellen`, asyncHandler(postAgendaItemWiederherstellen));
  router.put(`${wurzel}/items/:itemId`, asyncHandler(putAgendaItem));
  router.put(`${wurzel}/items/:itemId/vor-beginn`, asyncHandler(putAgendaItemVorBeginn));
  router.delete(`${wurzel}/items/:itemId`, asyncHandler(deleteAgendaItemCtrl));
}
router.put(
  '/services/:eventId/agenda/items/:itemId/weglassen',
  asyncHandler(putAgendaItemWeglassen),
);
router.put('/services/:eventId/agenda/abgeschlossen', asyncHandler(putAblaufAbgeschlossen));
router.put('/songs/:songId/arrangements/:arrangementId/tempo', asyncHandler(putArrangementTempo));

/**
 * Arrangements verwalten (#396) – anlegen, ändern, Standard, löschen.
 *
 * **Die Liste liegt unter `…/arrangements/verwaltung`, nicht unter `…/arrangements`.** Dort steht
 * schon die schmale Auswahl für „Zu Ablauf hinzufügen" (nur ID, Name, Tonart), und die wird von
 * mehreren Bildschirmen benutzt. Sie um acht Felder zu erweitern hieße, sie überall mitzuladen –
 * derselbe Grund, aus dem die Stammdaten eines Liedes einen eigenen Weg haben.
 *
 * Der PATCH-Pfad ist derselbe wie bei ChurchTools: Der Dienst reicht ihn eins zu eins weiter, und
 * `PUT { isDefault }` wirkt dort nicht (gemessen 20.09.2026).
 */
router.get('/song-sources', asyncHandler(getSongSourcesCtrl));
router.get('/songs/:songId/arrangements/verwaltung', asyncHandler(getArrangementsVerwaltung));
router.post('/songs/:songId/arrangements', asyncHandler(postArrangement));
router.put('/songs/:songId/arrangements/:arrangementId', asyncHandler(putArrangement));
router.patch(
  '/songs/:songId/arrangements/:arrangementId/default',
  asyncHandler(patchArrangementDefault),
);
router.delete('/songs/:songId/arrangements/:arrangementId', asyncHandler(deleteArrangementCtrl));
router.post('/songs/:songId/versions', asyncHandler(postVersion));
router.put('/songs/:songId/versions/:versionKey', asyncHandler(putVersion));
router.delete('/songs/:songId/versions/:versionKey', asyncHandler(deleteVersionCtrl));
router.get('/songs/:songId/files/:fileId', asyncHandler(getFile));

/**
 * Dateiverwaltung eines Arrangements (#321).
 *
 * `express.raw` nur HIER: Die Datei kommt als roher Rumpf, nicht als Multipart (Begründung am
 * Controller). Die Grenze ist dieselbe wie beim LESEN von ChurchTools-Dateien – eine zweite Zahl
 * daneben würde irgendwann von der ersten abweichen und Dateien annehmen, die wir nicht wieder
 * ausliefern können.
 */
router.get('/songs/:songId/arrangements/:arrangementId/files', asyncHandler(getArrangementFiles));
router.post(
  '/songs/:songId/arrangements/:arrangementId/files',
  express.raw({ type: '*/*', limit: MAX_FILE_BYTES }),
  asyncHandler(postArrangementFile),
);
router.delete('/songs/:songId/files/:fileId', asyncHandler(deleteArrangementFileCtrl));
router.patch(
  '/songs/:songId/arrangements/:arrangementId/files/:fileId',
  asyncHandler(patchArrangementFile),
);

/**
 * CCLI SongSelect (#322) – nur lesend. Beide Aufrufe gehen über ChurchTools weiter zu CCLI und
 * dauern spürbar (~800 ms gemessen); sie ändern aber nichts.
 */
router.get('/songselect/search', asyncHandler(getSongSelectSearch));
router.get('/songselect/songs/:songNumber', asyncHandler(getSongSelectByNumber));
// Der Liedtext eines SongSelect-Liedes (#379) – Grundlage der Vorschau vor dem Anlegen.
router.get('/songselect/songs/:songNumber/liedtext', asyncHandler(getSongSelectLyricsCtrl));
// SCHREIBENDER SongSelect-Weg 1: holt das Notenblatt ins Arrangement und ersetzt dabei ein
// vorhandenes Original-ChordPro (pro Arrangement genau eines, Begruendung am Dienst).
router.post(
  '/songs/:songId/arrangements/:arrangementId/songselect/chordpro',
  asyncHandler(postSongSelectChordPro),
);
// Das Akkordblatt (PDF) aus SongSelect – legt eine Datei DAZU, ersetzt nichts (#1223).
router.post(
  '/songs/:songId/arrangements/:arrangementId/songselect/chordsheet',
  asyncHandler(postSongSelectChordSheet),
);
// Das Original-Notenblatt aus eigenem Text schreiben (Editor nach dem Anlegen, 04.09.2026) – dieselbe
// Ersetzen-Regel wie beim SongSelect-Import, an EINER Stelle im Dienst.
router.put('/songs/:songId/arrangements/:arrangementId/chordpro', asyncHandler(putNotenblatt));

export default router;
