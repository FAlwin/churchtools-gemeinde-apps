import {
  anlegenUngewissAus,
  liedRechteAus,
  notenblattTextAus,
  type LiedZugriff,
} from '@ui/lied/liedZugriff';
import * as api from '../services/churchtoolsApi';
import { schluessel } from './abfrageSchluessel';
import { funktionen } from '../services/funktionen';
import { useCapabilities } from './useServices';
import { useAppLogo } from './useAppLogo';
import { getLiedansicht } from '../utils/devicePrefs';

/**
 * **Der Liedzugriff der Musik-App** (LW1a, 06.11.2026): Die Liedwahl in `ui/lied` holt ihre Daten über diese Wege –
 * dieselben Aufrufe wie vor dem Umzug (`churchtoolsApi`, mit der Weiche Server/Erweiterung). Die Liedtext-Suche gibt es
 * nur, wo `funktionen` sie kennt (nicht in der Erweiterung, #300); die Rechte kommen aus der vorhandenen Abfrage.
 */
export const musikLiedZugriff: LiedZugriff = {
  liederliste: api.getSongLibrary,
  nutzung: api.getSongUsage,
  liedtextVorschau: api.holeLiedtextVorschau,
  songSelectSuche: api.sucheSongSelect,
  songSelectLied: api.getSongSelectSong,
  songSelectLiedtext: api.holeSongSelectLiedtext,
  liedtextSuche: funktionen.liedtextSuche ? api.sucheImLiedtext : undefined,
  useRechte() {
    const c = useCapabilities(true).data;
    return c ? liedRechteAus(c) : undefined;
  },
  // Notenblatt-Editor (LW1b-1): dieselbe Einstellung und dasselbe Logo wie das Liedblatt.
  liedansicht: getLiedansicht,
  useBlattLogo: useAppLogo,
  // „Neues Lied", Stammdaten, Arrangements (LW1b-2): dieselben Aufrufe wie vorher in `useServices`/`useNotenblatt`.
  kategorien: api.getSongCategories,
  liedAnlegen: api.legeLiedAn,
  anlegenUngewiss: anlegenUngewissAus,
  notenblattAusSongSelect: async (songId, arrangementId, songNumber, art) => {
    await api.holeChordProAusSongSelect(songId, arrangementId, songNumber, art);
  },
  notenblattLesen: async (songId, arrangementId) =>
    notenblattTextAus(await api.getSongChart(songId, arrangementId)),
  notenblattSpeichern: async (songId, arrangementId, text) => {
    await api.speichereNotenblatt(songId, arrangementId, text);
  },
  stammdaten: api.getSongStammdaten,
  liedAendern: api.aendereLied,
  arrangements: api.getArrangements,
  arrangementAendern: api.aendereArrangement,
  /**
   * Was nur die Musik-App neu lädt: nach JEDER Änderung das Blatt des Liedes und die Abläufe, nach einem Arrangement
   * zusätzlich die Arrangement-Auswahl.
   *
   * **Die Abläufe nach jeder Art, nicht nur nach dem Lied** (#1231, Alwin 02.12.2026: „Standardtonart ändern wirkt erst
   * nach Minuten“): Das Liedblatt aus einem Ablauf bekommt Name, Tonart (`agendaSong.key` → `targetKey`) UND Text aus
   * der Ablauf-Abfrage (`setlistKern`), nicht aus `liedblaetter`. Bis dahin erneuerte nur `'lied'` sie – eine neue
   * Tonart oder ein neues Notenblatt erschien im offenen Ablauf erst beim nächsten Abgleich.
   */
  nachAenderung(qc, { art, songId }) {
    void qc.invalidateQueries({ queryKey: schluessel.liedblaetter(songId) });
    void qc.invalidateQueries({ queryKey: schluessel.agendaAlle() });
    if (art === 'arrangement')
      void qc.invalidateQueries({ queryKey: schluessel.liedArrangements(songId) });
  },
};
