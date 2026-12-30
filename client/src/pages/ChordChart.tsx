import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SetlistSong } from '@shared/types/index';
import { Screen } from '../components/Screen';
import { BlattKopf, type BlattKopfAngaben } from '../components/BlattKopf';
import type { LeistenLied } from '../components/AblaufLeiste';
import { leistenTipp, type KopfAufbau } from '../utils/werkzeuge';
import { ChartFooter, FussText } from '../components/ChartFooter';
import { ChartOverlays } from '../components/ChartOverlays';
import type { LiedMenueSeite } from '../components/SongMenu';
import { useChartOverlay } from '../hooks/useChartOverlay';
import { useTempoSteuerung } from '../hooks/useTempoSteuerung';
import { useLokaleUmzuege } from '../hooks/useLokaleUmzuege';
import { useWerkzeugSteuerung } from '../hooks/useWerkzeugSteuerung';
import { TempoMenu } from '../components/TempoMenu';
import { BlattBlitz, Zaehlbild } from '../components/KlickAnzeigen';
import { ImportPreviewBar, ViewingBanner } from '../components/ChartTeamNotesBars';
import { Icon } from '@ui/icons/icons';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { ChordEditor } from '@ui/lied/editor/ChordEditor';
import { PageDeck } from '../components/PageDeck';
import { ScrollDeck } from '../components/ScrollDeck';
import { SCROLL_START, type ScrollPosition } from '../utils/scrollPosition';
import {
  getAblaufImLiedblatt,
  getDoppeltippSchliesst,
  getLiedansicht,
  getLiveMitschalten,
} from '../utils/devicePrefs';
import { useMitteTipp } from '../hooks/useMitteTipp';
import { zurueckGetippt } from '../utils/zurueckVorschlag';
import type { PedalRichtung } from '../utils/pedalTasten';
import { useSongSettings } from '../hooks/useSongSettings';
import { useLandscape } from '../hooks/useLandscape';
import { useAppVollbild } from '../hooks/useAppVollbild';
import { Coachmarks } from '../components/Coachmarks';
import {
  chartSchritte,
  liveSchritte,
  TOUR_LIVE,
  TEIL_FUER_TEIL_SCHRITTE,
  TOUR_TEIL_FUER_TEIL,
  HINT_VOLLBILD,
  TOUR_CHART,
  isTourDone,
  markTourDone,
} from '../utils/onboarding';
import { SharersSheet } from '../components/SharersSheet';
import type { FensterAnker } from '../components/WerkzeugFenster';
import { AnhoerenFenster } from '../components/AnhoerenFenster';
import { aufnahmenAus } from '../utils/anhoeren';
import { useNachDemMalen } from '../hooks/useNachDemMalen';
import { hatNotizenWahl } from '../utils/werkzeuge';
import { Toast } from '../components/Toast';
import { AnmerkungenAmOriginal } from '../components/AnmerkungenAmOriginal';
import { useToast } from '../hooks/useToast';
import { deriveActiveSongView } from '../utils/activeSongView';
import { chartHead } from '@ui/lied/chordPdf';
import { TeilenFenster } from '../components/TeilenFenster';
import { DEFAULT_SETTINGS } from '../utils/chartSettings';
import { useTeamNotesImport } from '../hooks/useTeamNotesImport';
import { useChartNavigation } from '../hooks/useChartNavigation';
import { useChartEditor } from '../hooks/useChartEditor';
import { useAppLogo } from '../hooks/useAppLogo';
import { useChartStream } from '../hooks/useChartStream';
import { useBlatt } from '../hooks/useBlatt';
import { useChartSync, useResyncAfterEditor } from '../hooks/useChartSync';
import {
  useArrangementUeberschreibung,
  useArrangementVorladen,
} from '../hooks/useArrangementUeberschreibung';
import { setArrangementTempo } from '../services/churchtoolsApi';
import { DateiFenster } from '../components/DateiFenster';
import { useSeitenSchluessel } from '../hooks/useSeitenSchluessel';
import { liedPdfBauen } from '../utils/liedPdf';
import { EditSongSheet } from '../components/EditSongSheet';
import { OriginalNotenblatt } from '../components/OriginalNotenblatt';
import { blattSignatur } from '../utils/blattSignatur';
import { AblaufFenster } from '../components/AblaufFenster';
import { DateiUmbenennenFenster } from '../components/DateiUmbenennenFenster';
// Dieselbe rote Fehlerzeile wie im Fenster „Version umbenennen“ (`DateiUmbenennenFenster`).
import fehlerStil from '@ui/lied/NewSongSheet.module.scss';
import { AnmerkungenUebernehmenFenster } from '../components/AnmerkungenUebernehmenFenster';
import { useAnmerkungenUebernehmen } from '../hooks/useAnmerkungenUebernehmen';
import { anmerkungsZielFuer } from '../utils/chartPageKeys';
import { aendertSich, festmachenVorStil } from '../utils/festmachenVor';
import { anzeigeName } from '../utils/annotationLevelLabel';
import { versionText } from '../utils/songVersions';
import { useArrangementDateien } from '../hooks/useArrangementDateien';
import { useSetlistPages } from '../hooks/useSetlistPages';
import { useLiveBlatt, type LiveAngaben } from '../hooks/useLiveBlatt';
import { LiveAblauf, LiveBandZeile, LiveMarke, LiveMeldungZeile } from '../components/LiveTeile';
import { punktName, stelleFuer } from '../utils/liveBlatt';
import type { BlattAblauf } from '../utils/blattAblauf';
import { AblaufMenue } from '../components/AblaufMenue';
import { TextRad } from '@ui/bedienung/TextRad';
import { useCapabilities, useSongArrangements, useSongUsage } from '../hooks/useServices';
import { useLiedinfoQuelle } from '@ui/lied/useLiedinfoQuelle';
import type { DrawTool } from '../types/index';
import { beschreibeEbene, type NamenQuelle } from '../utils/annotationLevelLabel';
import styles from './ChordChart.module.scss';

/**
 * Vier Anmerkungsfarben (ECG-Palette): Rot, Blau, Grün (Türkis), Orange.
 * Modul-Konstante, damit die Liste nicht bei jedem Render neu entsteht – sie geht als Prop an
 * `PageDeck` weiter und würde dort sonst bei jedem Render als „geändert" gelten.
 */
const DRAW_COLORS = ['#bb2946', '#0062ac', '#1bb0a2', '#fb8f00'];

interface ChordChartProps {
  songs: SetlistSong[];
  startIndex: number;
  /** Titel und Zurück-Ziel der Kopfkarte – aus dem Ablauf der Termin, aus der Liederliste das Lied (Scheibe B1). */
  kopf: BlattKopfAngaben;
  onBack: () => void;
  onReload?: () => void;
  /** Darf der Nutzer den ChordPro-Text bearbeiten? (blendet Editor-Funktionen aus) */
  canEditSong?: boolean;
  /**
   * Darf das Tempo in ChurchTools speichern? Eigenes Recht (`canEditTempo`): In der ChurchTools-
   * Extension geht das schon, während die Liedverwaltung noch fehlt (#335).
   */
  canEditTempo?: boolean;
  /** Darf Team-Notizen nutzen (eigene teilen + geteilte anderer ansehen)? */
  canUseGlobalNotes?: boolean;
  /** Hat die Gemeinde CCLI SongSelect? (#322) Ohne das erscheint der Einstieg gar nicht. */
  canUseCcli?: boolean;
  /** „Live mitschalten“ (LK2): der Termin und seine Punkte. Nur aus einem Ablauf heraus. */
  live?: LiveAngaben;
  /** Die Punkte des Ablaufs für „Ablauf im Liedblatt“ (Schalter in den Einstellungen). Nur aus einem Ablauf heraus. */
  ablauf?: BlattAblauf;
}

/**
 * Lied-Anzeige als durchgehender PDF-Seitenstrom über den ganzen Ablauf.
 * Hochformat: 1 Seite. Querformat: 2 Seiten nebeneinander (auch über Liedgrenzen).
 * Die angetippte Hälfte ist „aktiv" und bestimmt, worauf Kopfzeile/Menüs wirken.
 */
export function ChordChart({
  songs: songsAusAblauf,
  startIndex,
  kopf,
  onBack,
  onReload,
  canEditSong = false,
  canEditTempo = false,
  canUseGlobalNotes = false,
  canUseCcli = false,
  live: liveAngaben,
  ablauf,
}: ChordChartProps) {
  // Anzeige-Einstellungen aller Lieder – Halten und Speichern liegt in useSongSettings (#198).
  const {
    settings,
    updateSetting: einstellungAendern,
    selectVersion,
    reloadSettings,
  } = useSongSettings(songsAusAblauf);
  /**
   * Notizen am Teil (OSN N3): Vor jeder Änderung an den Einstellungen eines Lieds (A−/A+, Spalten, Tonart …) werden
   * seine Notizen ohne Anker festgemacht – an der Stelle, an der sie gerade stehen. Danach folgen sie ihrem Teil.
   * PageDeck legt die Funktion ab (`festmachenRef`); beim Scrollen legt sie `ScrollDeck` ab (je A4-Seite der Rolle, N4b).
   */
  const festmachenRef = useRef<((songId: number) => void) | null>(null);
  const updateSetting = useCallback<typeof einstellungAendern>(
    (id, patch) => {
      // Derselbe Wert noch einmal angetippt: Am Satz ändert sich nichts, also auch nichts festmachen.
      if (aendertSich(settings[id], patch)) festmachenRef.current?.(id);
      einstellungAendern(id, patch);
    },
    [einstellungAendern, settings],
  );

  /**
   * Ein selbst gewähltes Arrangement einsetzen (#320).
   *
   * Ab hier heißt die Liste wieder `songs` – alles darunter arbeitet unverändert mit dem, was
   * WIRKLICH gilt, und muss nichts von der Überschreibung wissen. Während des Ladens (und bei einem
   * Fehlschlag) bleibt es beim Eintrag aus dem Ablauf, damit die Seiten nicht verschwinden.
   */
  const { songs, laedt: arrangementLaedt } = useArrangementUeberschreibung(
    songsAusAblauf,
    settings,
  );

  // Versions- und Arrangement-Umzug der lokalen Schlüssel – vor dem Zeichnen (`useLokaleUmzuege`).
  useLokaleUmzuege(songsAusAblauf, songs, reloadSettings);
  // Signatur über alles, was aufs Blatt kommt (Text, Tonarten, Kopfangaben, Versionen) → der Strom wird neu erzeugt,
  // sobald sich davon etwas ändert. Bis #1240 nur die Textlängen – eine neue Tonart zeichnete das Blatt nicht neu.
  const songsSig = blattSignatur(songs);

  const [drawMode, setDrawMode] = useState(false);
  /**
   * Auffrischen im Hintergrund (Erst-Sync, 30-s-/60-s-Takt, Rückkehr zur App) – in `useChartSync`.
   *
   * Die Liste der Teilenden gehört zum Erst-Sync, `refreshSharers` entsteht aber erst weiter unten
   * in `useTeamNotesImport`, das seinerseits `setSyncTick` von hier braucht. Der Rückruf zeigt
   * deshalb über eine Ref auf die dann vorhandene Funktion; gelesen wird sie erst im Effekt, also
   * lange nach dem Render.
   */
  const teamNotizenNachlauf = useRef<(() => void) | null>(null);
  const { syncTick, setSyncTick, bumpSync } = useChartSync({
    songs,
    songsSig,
    drawMode,
    onReload,
    reloadSettings,
    onAfterInitialPull: () => teamNotizenNachlauf.current?.(),
  });

  // Alle Fenster als EIN Zustand (#283) samt der abgeleiteten Werte – in `useChartOverlay`.
  const { overlay, setOverlay, toggleOverlay, chartOverlay, offenesWerkzeug, liedFensterOffen } =
    useChartOverlay();

  const { toast, aktion: toastAktion, showToast } = useToast();
  // Hinweis nach „Ablauf ändern“ am Original – bleibt stehen, bis er beantwortet ist (`AnmerkungenAmOriginal`). Er steht
  // nur bei dem Lied, an dem gespeichert wurde – „Übernehmen …“ gilt dem gezeigten Blatt.
  const [amOriginal, setAmOriginal] = useState<{
    songId: number;
    meldung: string;
    quelle: string;
  } | null>(null);
  // ── Team-Notizen (#124, PCO-Modell): „Notizen von …" ansehen + übernehmen ──
  // Ganzer Ansehen-/Import-Zustand samt abgeleiteter effSettings gekapselt in useTeamNotesImport.
  // Import-Vorschau: das Chart zeigt LIVE das Ergebnis (merge = eigene + fremde Ebene übereinander,
  // replace = nur die fremde); unten schwebt die Vorschau-Leiste mit Umschalter + Übernehmen.
  const {
    viewing,
    pickerPerson,
    setPickerPerson,
    sharers,
    sharersStand,
    unlesbareLieder,
    laedtPerson,
    personFehler,
    showSharers,
    setShowSharers,
    viewMode,
    setViewMode,
    effSettings,
    refreshSharers,
    openPersonLevels,
    viewLevel,
    stopViewing,
    pickerGroups,
    groupKeyOf,
    importFrom,
    inIhrLayout,
    openSharers,
    openLevels,
  } = useTeamNotesImport({
    songs,
    settings,
    reloadSettings,
    setSyncTick,
    setDrawMode,
    showToast,
  });
  // Erst jetzt steht `refreshSharers` – der Erst-Sync greift über die Ref darauf zu (siehe oben).
  teamNotizenNachlauf.current = canUseGlobalNotes ? refreshSharers : null;

  // Geführte Einführung Chart-Ansicht (#Onboarding, Gruppe 2): startet beim ersten Öffnen, sobald
  // die Seiten gerendert sind (dann existieren die hervorzuhebenden Elemente).
  // Welche Einführung läuft: die ganze – oder nur das Neue von „Teil für Teil“ (OS2, `TOUR_TEIL_FUER_TEIL`).
  const [chartTour, setChartTour] = useState<'ganz' | 'teil' | null>(null);
  // Anmerkungs-Farben: feste ECG-Palette (unten `DRAW_COLORS`), plus der freie Farbwähler in der
  // Leiste. Kein Weiß und kein Dunkelmodus-Wechsel – gezeichnet wird immer auf weißen PDF-Seiten.
  const [drawColor, setDrawColor] = useState('#0062ac'); // Standard-Anmerkungsfarbe: Blau
  const [drawTool, setDrawTool] = useState<DrawTool>('pen');
  const [streamZoomed, setStreamZoomed] = useState(false); // eine sichtbare Seite (Strom oder Dokument) ist reingezoomt
  /**
   * Vollbild: Kopf- und Fußzeile ausgeblendet (#319). Ein Tipp in die Mitte schaltet um.
   *
   * Bewusst NICHT gemerkt – wie der Tempo-Puls ein Werkzeug für den Moment. Wer das Liederheft neu
   * öffnet, findet die Leisten wieder vor; sonst stünde man beim nächsten Mal vor einem Blatt ohne
   * jede Bedienung und wüsste nicht, warum.
   */
  const [leistenAus, setLeistenAus] = useState(false);
  // Schließt ein Doppeltipp in die Mitte das Blatt? (21.12.2026, je Gerät, Vorgabe aus) Gelesen beim Öffnen – umgestellt
  // wird in den Einstellungen oder im Vorschlag nach „← Ablauf“, beides außerhalb des Liedblatts.
  const [doppeltippAn] = useState(getDoppeltippSchliesst);
  // Vollbild der ganzen App (nur Erweiterung) – ein Werkzeug im Kopf, getrennt vom Tipp in die Mitte.
  const [vollbildAn, vollbildUmschalten] = useAppVollbild();
  // Erhöhen → die verfügbare Fläche hat sich geändert (Leisten umgeschaltet, #319). PageDeck baut
  // daraufhin die Zoom-Ebene neu auf, damit sie die neue Höhe vermisst, und passt eine vergrößerte
  // Seite ein – ohne den gespeicherten Zoom zu vergessen.

  // ── Durchgehender Seitenstrom: alle Lieder zu EINER PDF (mit Seiten-Besitzer) ──
  // Aufbau in `useChartStream` – bewusst NACH dem Zeichnen, mit stehenbleibendem
  // altem Ergebnis (#197).
  const logo = useAppLogo();
  // Scroll-Modus (#551) – Erklärung unten bei der Navigation. Hier schon gebraucht: Im Scroll-Modus ist
  // jedes Lied EINE lange Seite (#607).
  const [scrollModus] = useState(() => getLiedansicht() === 'scrollen');
  // Dunkles Blatt (OS3) – je Gerät; „Wie die App“ zieht mit, wenn die App umschaltet.
  const { dunkel: blattDunkel } = useBlatt();
  const stream = useChartStream({
    songs,
    songsSig,
    settings: effSettings,
    logo,
    rolle: scrollModus,
    dunkel: blattDunkel,
  });

  // Durchgehender Strom: Akkord- UND Dokument-Seiten in Setlist-Reihenfolge zu EINER Seiten-Liste
  // (jedes Lied steuert je nach viewSource seine Akkorde ODER sein hochgeladenes Dokument bei).
  const {
    pages,
    owners,
    publishedSettings,
    dunkel: seitenDunkel,
    loading: pagesLoading,
    error: pagesError,
  } = useSetlistPages({
    chordPdfData: stream?.data ?? null,
    chordOwners: stream?.owners ?? [],
    chordDunkel: stream?.dunkel ?? false,
    songs,
    settings: effSettings,
    // Ein gewähltes Dokument, das nicht geladen werden konnte, fällt auf die Akkorde zurück – das
    // soll der Nutzer erfahren, statt sich zu fragen, warum sein PDF nicht kommt (#251).
    onDocError: (titel) =>
      showToast(
        titel.length === 1
          ? `Das Dokument zu „${titel[0]}" konnte nicht geladen werden – es werden die Akkorde gezeigt.`
          : `${titel.length} Dokumente konnten nicht geladen werden – es werden die Akkorde gezeigt.`,
      ),
  });

  // Akkord-Datei nicht ladbar (#274): Vorher blieb das Blatt einfach leer. Der Server sagt jetzt, ob
  // der Fehlschlag vorübergehend war (ein echtes 404 zählt nicht) – dann bekommt der Nutzer eine
  // Meldung statt einer leeren Seite. Je Lied nur EINMAL, sonst poppt es bei jedem Blättern wieder.
  const gemeldeteLadefehler = useRef(new Set<number>());
  useEffect(() => {
    const offen = songs.filter((s) => s.chordproFailed && !gemeldeteLadefehler.current.has(s.id));
    if (offen.length === 0) return;
    for (const s of offen) gemeldeteLadefehler.current.add(s.id);
    showToast(
      offen.length === 1
        ? `Die Akkorde zu „${offen[0].title}" konnten nicht geladen werden. Bitte später erneut versuchen.`
        : `${offen.length} Lieder konnten nicht geladen werden. Bitte später erneut versuchen.`,
    );
  }, [songs, showToast]);

  // Einführung Chart-Ansicht beim ersten Mal starten – erst wenn die Seiten fertig gerendert sind.
  useEffect(() => {
    if (pagesLoading || pages.length === 0) return;
    if (!isTourDone(TOUR_CHART)) setChartTour('ganz');
    else if (scrollModus && !isTourDone(TOUR_TEIL_FUER_TEIL)) setChartTour('teil');
  }, [pagesLoading, pages.length, scrollModus]);

  // Blättern/Ausrichtung/Tastatur. Tastatur-Navigation pausiert, solange Editor oder Zeichenmodus
  // offen sind (per Ref übergeben, weil `showEditor` erst unten aus dem Editor-Hook kommt).
  const navBlockedRef = useRef(false);
  /**
   * Scroll-Modus (#551): Seiten untereinander statt blättern – eine Vorliebe dieses Geräts (Mehr →
   * Liedansicht). Beim Öffnen gelesen; geändert wird sie nur unter „Mehr", also nie bei offenem Lied.
   * Das Pedal scrollt dann einen Schritt (`schrittRef`, von `ScrollDeck` abgelegt), statt zu blättern.
   * Seit #607 ist jedes Lied eine lange Seite; die Anmerkungen sind die der A4-Seiten (#614), gemalt
   * wird direkt darauf (#608, `ScrollDeck` → `RollenMalen`). `scrollPos` hält die Stelle über einen
   * Neuaufbau der Seiten hinweg.
   */
  const schrittRef = useRef<((richtung: PedalRichtung) => void) | null>(null);
  /** Sprung zu einem Teil (OS5) – von `ScrollDeck` abgelegt, ein Kürzel im Lied-Menü ruft ihn. */
  const teilSprungRef = useRef<((seite: number, teil: number) => void) | null>(null);
  const [menueSeite, setMenueSeite] = useState<LiedMenueSeite>('start');
  const scrollPos = useRef<ScrollPosition>(SCROLL_START);
  const vorDemBlaettern = useRef<((richtung: PedalRichtung) => boolean) | null>(null);
  const {
    pageIdx,
    activeIdx,
    maxLeft,
    zug,
    weiterRechts,
    atStart,
    atEnd,
    next,
    prev,
    goToSong,
    setPage,
    setActivePage,
    zeigeStelle,
  } = useChartNavigation({
    owners,
    startIndex,
    blockedRef: navBlockedRef,
    pedal: scrollModus ? (r) => schrittRef.current?.(r) : undefined,
    vorDemBlaettern,
  });

  const activeSongIdx = owners[activeIdx]?.songIdx ?? 0;
  const song = songs[activeSongIdx] ?? songs[songs.length - 1];
  const aufnahmen = aufnahmenAus(song);

  /**
   * Die Arrangements des AKTIVEN Lieds – nur geladen, wenn es überhaupt mehrere hat (#320).
   *
   * Nicht für alle Lieder des Ablaufs auf einmal: Das wären bei einem Gottesdienst mit acht Liedern
   * acht Abrufe für ein Menü, das man vielleicht nie öffnet. Die Zahl steht schon im Lied
   * (`arrangementCount`), die Namen holt erst der Bedarf.
   */
  const arrangements = useSongArrangements(song.arrangementCount > 1 ? song.id : null);
  // „Zuletzt gesungen“ oben im Lied-Menü (Alwin, 30.10.2026) – dieselbe Statistik und dasselbe Recht wie in den
  // Liederlisten. `undefined` = nicht verfügbar (kein Recht, lädt, Fehler) → keine Zeile; `null` = noch nie gesungen.
  const rechte = useCapabilities(true);
  const nutzung = useSongUsage(rechte.data?.canViewSongStatistics ?? false);
  const zuletztGesungen = nutzung.data ? (nutzung.data[song.id]?.dates[0] ?? null) : undefined;

  /**
   * Welches Arrangement steht im ABLAUF? Die Wahl darauf wird als „keine eigene Wahl" gespeichert –
   * ändert das Team den Ablauf später, folgt die App wieder, statt an einer Nummer festzuhalten,
   * die einmal die richtige war.
   */
  const ablaufArrangement = songsAusAblauf[activeSongIdx]?.arrangementId ?? song.arrangementId;

  /**
   * Dateiverwaltung des aktiven Arrangements (#321) – Abruf und Aktionen in `useArrangementDateien`.
   *
   * `aktiv` erst beim Öffnen des Blattes: Es ist ein zusätzlicher Abruf gegen ChurchTools, und im
   * Gottesdienst braucht ihn niemand. Genau an vermeidbaren Abrufen ist die App einmal in ein
   * Rate-Limit gelaufen (#300).
   */
  const datei = useArrangementDateien({
    songId: song.id,
    arrangementId: song.arrangementId,
    aktiv: overlay === 'files',
    showToast,
    onReload,
    // Die EIGENE Wahl (nicht `effSettings`): Beim Ansehen fremder Notizen zeigt das Blatt deren Version, umgestellt
    // wird aber die eigene.
    versionKey: settings[song.id]?.versionKey,
    selectVersion,
  });

  /**
   * Die anderen Arrangements vorladen, sobald das Lied-Menü offen ist (#320).
   *
   * Gemeldet als „dauert super lange, bis das neue ChordPro-Dokument erscheint". Gemessen liegt die
   * Zeit NICHT im Neuaufbau der Seiten (357 ms gegen den Test-Server, davon 6 ms Abruf), sondern im
   * Abruf gegen echtes ChurchTools: Der Server holt dort das Lied UND lädt die Datei herunter. Steht
   * das Blatt schon im Zwischenspeicher, ist der Wechsel sofort da.
   */
  useArrangementVorladen(
    song.id,
    (arrangements.data ?? []).map((a) => a.arrangementId).filter((id) => id !== song.arrangementId),
    overlay === 'menu',
  );
  const set = effSettings[song.id] ?? DEFAULT_SETTINGS;
  // Ansehen gilt pro Lied: Blättert man zu einem anderen Lied, endet es automatisch.
  useEffect(() => {
    if (viewing && song.id !== viewing.songId) stopViewing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song.id]);
  // Darstellung/Version/Quelle DESSELBEN Lieds gewechselt → Anmerkungsmodus beenden: Die Notiz-
  // Ebene wechselt mit, ein noch aktiver Stift würde sonst im Umbau-Moment in die falsche Ebene
  // schreiben. (Liedwechsel beim Blättern lässt den Modus bewusst an.)
  const lastViewSig = useRef<{ songId: number; sig: string } | null>(null);
  useEffect(() => {
    const sig = `${set.versionKey}|${set.lyricsOnly ? 1 : 0}|${set.viewSource}`;
    const prev = lastViewSig.current;
    if (prev && prev.songId === song.id && prev.sig !== sig) setDrawMode(false);
    lastViewSig.current = { songId: song.id, sig };
  }, [song.id, set.versionKey, set.lyricsOnly, set.viewSource]);
  // Personen, die Anmerkungen ZUM AKTIVEN Lied teilen (für den Wähler).
  const songSharers = sharers.filter((p) => p.songs.includes(song.id));

  // Aktuell SICHTBARE Lieder (fürs Fußzeilen-Punkte-Highlight): im Querformat 2 Seiten → bis zu
  // 2 Lieder nebeneinander, beide markieren. matchMedia('orientation') ist beim Wechsel stabil.
  const landscape = useLandscape();
  // Zwei Seiten nebeneinander gibt es nur beim Blättern im Querformat – im Scroll-Modus steht eine
  // Seite in voller Breite (#551), und die sichtbare ist die aktive (`pageIdx` ist dort im Querformat
  // auf die vorletzte Seite begrenzt und taugt nicht).
  const nebeneinander = landscape && !scrollModus;
  const sichtSeite = scrollModus ? activeIdx : pageIdx;
  const visibleSongIdx = new Set<number>();
  if (owners[sichtSeite]) visibleSongIdx.add(owners[sichtSeite].songIdx);
  if (nebeneinander && owners[pageIdx + 1]) visibleSongIdx.add(owners[pageIdx + 1].songIdx);
  if (visibleSongIdx.size === 0) visibleSongIdx.add(activeSongIdx);

  // ── abgeleitete Werte des AKTIVEN Lieds ──
  // Rein und getestet in `utils/activeSongView` (#314): Tonart, Kapo-Griffe, Versionen, gewähltes
  // Dokument, Editor-Vorlage und die Info-Zeile im Kopf.
  const {
    curKey,
    shapeKey,
    versions,
    currentVersion,
    isOriginal,
    hasVersions,
    displayedChordpro,
    notierteTonart,
    sections,
    editorTemplate,
    activeDoc,
    headInfo,
  } = deriveActiveSongView(song, set);
  // „Bei jedem Chorus“ (OSN N3b): Namen der Teile kennt nur das aktive Lied – die ausgewählte Notiz steht auf ihm
  // (beim Anmerken ist nur die aktive Seite beschreibbar). Sonst ohne Namen.
  const teilNameFor = (songId: number, teil: number) =>
    songId === song?.id ? (sections[teil]?.label ?? null) : null;

  // ── „Notizen von …“: EINE Liste, an dem Knopf, der sie öffnet (Pfeil oben, Mal-Leiste, Leiste beim Ansehen) ──
  /** `null`: unter dem Pfeil in der Kopfleiste; sonst an diesem Knopf. */
  const [notizenAnker, setNotizenAnker] = useState<FensterAnker | null>(null);
  const notizenMoeglich = hatNotizenWahl({
    zeigtDokument: activeDoc !== null,
    teamNotizen: canUseGlobalNotes,
  });
  const notizenOeffnen = (anker: FensterAnker | null) => {
    setOverlay(null);
    setNotizenAnker(anker);
    openSharers();
  };
  /** Der Knopf unten in der Mal-Leiste (Blättern und Scrollen). */
  const malNotizen = notizenMoeglich
    ? {
        offen: showSharers,
        onOeffnen: (element: HTMLElement) => notizenOeffnen({ element, richtung: 'links' }),
      }
    : undefined;
  const nachMalen = useNachDemMalen(drawMode, scrollModus);

  // Was die Werkzeug-Knöpfe tun – in `useWerkzeugSteuerung`.
  const werkzeug = useWerkzeugSteuerung({
    setOverlay,
    setDrawMode,
    viewing: viewing !== null,
    openSharers: () => {
      setNotizenAnker(null);
      openSharers();
    },
    stopViewing,
    vollbildUmschalten,
  });

  /**
   * **Die Lieder der Ablauf-Leiste** (Scheibe B2) – jedes mit DEMSELBEN Titel wie auf seinem Blatt: über `chartHead`
   * aus dem angezeigten Text (auch einer Version), nicht über `song.title`. Bis zum 13.08.2026 gab es zwei Wege zur
   * Überschrift, und bei einem Lied mit App-Version standen zwei verschiedene übereinander (Alwin, überzählige
   * Klammer aus dem CCLI-Original). Die Leiste ist der dritte Ort – gleiche Regel.
   */
  const leistenLieder: LeistenLied[] = useMemo(
    () =>
      songs.map((s, idx) => ({
        idx,
        titel: chartHead({
          title: s.title,
          author: s.author,
          chordpro: deriveActiveSongView(s, effSettings[s.id] ?? DEFAULT_SETTINGS)
            .displayedChordpro,
        }).title,
      })),
    [songs, effSettings],
  );

  /** Ein Tipp in der Leiste: gewähltes → Lied-Menü, anderes sichtbares → wählen, sonst → hinspringen (B2). */
  const liedTipp = (idx: number) => {
    const was = leistenTipp(idx, {
      gewaehlt: activeSongIdx,
      sichtbar: visibleSongIdx,
      ansehen: viewing !== null,
    });
    if (was === 'nichts') return;
    if (was === 'menue') {
      // Frisch geöffnet beginnt das Menü auf der Übersicht; „‹“ aus einem Fenster behält die Unterseite.
      setMenueSeite('start');
      toggleOverlay('menu');
      return;
    }
    setOverlay(null);
    if (was === 'waehlen') {
      const slot = owners[pageIdx]?.songIdx === idx ? 0 : 1;
      setActivePage(pageIdx + slot);
    } else {
      goToSong(idx);
    }
  };

  /**
   * Wie eine Anmerkungs-Ebene benannt wird – EINE Quelle für den Streifen oben UND die Auswahl
   * „Notizen von …". Vorher formulierte jede Stelle es selbst, mit anderen Worten und ohne das
   * Arrangement; von Alwin gemeldet als „ich weiß nicht, was was ist".
   */
  const ebenenNamen: NamenQuelle = {
    versionName: (key) => versions.find((v) => v.key === key)?.name ?? key,
    // Das Arrangement nur bei mehreren – bei einem unterscheidet der Name nichts.
    arrangementName: (id) => {
      if (song.arrangementCount <= 1) return null;
      /**
       * Das Arrangement des angezeigten Lieds trägt seinen Namen selbst mit – dafür braucht es die
       * Arrangement-Liste nicht. Beim Durchklicken aufgefallen (11.08.2026): Solange die Liste noch
       * lädt (oder wie in der Vorführung gar nicht kommt), stand hier „Nr. 999001". Der häufigste
       * Fall ist genau dieser, und für ihn ist die Antwort schon da.
       */
      if (id === song.arrangementId) return song.arrangementName;
      /**
       * Notizen ohne Arrangement-Segment heißen **„Standard"** – so von Alwin gewünscht
       * (11.08.2026). Es sind Anmerkungen aus der Zeit vor #320, als es je Lied nur ein Arrangement
       * gab; „Standard" trifft, wo sie herkommen, und ist für Musiker verständlicher als der
       * technisch genauere Hinweis, dass ihnen die Angabe fehlt.
       */
      if (id === null) return 'Standard';
      return (
        (arrangements.data ?? []).find((a) => a.arrangementId === id)?.arrangementName ??
        `Nr. ${id}`
      );
    },
  };

  /**
   * „Anmerkungen übernehmen“ (21.12.2026): eigene Anmerkungen einer anderen Version, Darstellung oder Datei ins gezeigte
   * Blatt kopieren. Ziel sind die A4-Seiten des aktiven Lieds (auch im Scroll-Modus), gemessen an der Breite seiner Seite.
   */
  const anmerkungsZiel = useMemo(
    () => anmerkungsZielFuer(activeSongIdx, owners, publishedSettings, effSettings),
    [activeSongIdx, owners, publishedSettings, effSettings],
  );
  const ersteSeiteDesLieds = owners.findIndex((o) => o.songIdx === activeSongIdx);
  /**
   * Das Blatt des ANGESEHENEN Lieds (Team-Notizen, OSN N7d-2) – nicht des aktiven: Im Querformat oder nach dem
   * Weiterblättern kann ein anderes Lied aktiv sein, übernommen wird aber in das angesehene.
   */
  const blattDesAngesehenen = () => {
    const erste = owners.findIndex((o) => o.songId === viewing?.songId && o.kind === 'chord');
    if (erste < 0) return { ziel: null, breite: null };
    return {
      ziel: anmerkungsZielFuer(owners[erste].songIdx, owners, publishedSettings, effSettings),
      breite: pages[erste]?.width ?? null,
    };
  };
  // Zählt die fertig aufgebauten Seiten-Stände – nur für die E2E-Tests (`data-seiten-stand`): Ein Test, der wissen muss,
  // ob das Blatt nach einer Änderung neu steht, wartet darauf statt auf eine geratene Zeit.
  const seitenStandZaehler = useRef(0);
  const seitenStand = useMemo(() => (pages ? ++seitenStandZaehler.current : 0), [pages]);
  const anmerkungen = useAnmerkungenUebernehmen({
    song,
    ziel: anmerkungsZiel,
    gewaehlteVersion: set.versionKey,
    blattBreite: pages[ersteSeiteDesLieds]?.width ?? null,
    versionName: ebenenNamen.versionName,
    arrangementName: ebenenNamen.arrangementName,
    neuLesen: `${syncTick}|${overlay}`,
    setSyncTick,
    showToast,
  });

  // Tempo und Klick samt „Beim Weiterblättern starten“ – in `useTempoSteuerung`.
  const klick = useTempoSteuerung(song, set, songs, {
    stelle: owners.length > 0 ? activeSongIdx : null,
    zug,
    gesperrtRef: navBlockedRef,
  });

  // Anmerkungs-/Zoom-Schlüssel je Strom-Seite – in `useSeitenSchluessel`.
  const {
    drawKeyFor,
    zoomKeyBaseFor,
    pageLabel,
    viewKeyFor,
    anmerkungFuer,
    notizLageFor,
    notizLageRolleFor,
  } = useSeitenSchluessel({
    owners,
    publishedSettings,
    effSettings,
    viewing,
    viewMode,
  });

  const [teilenOffen, setTeilenOffen] = useState(false);
  /** „Als PDF teilen“ – das aktive Lied als einzelne PDF (`liedPdfBauen`, dort die Begründung zu #239). */
  const liedPdf = (mitAnmerkungen: boolean) =>
    liedPdfBauen({ song, set, logo, displayedChordpro }, mitAnmerkungen);

  // ChordPro-Versionen anlegen/bearbeiten/löschen (Zustand + ChurchTools-Aufrufe im Hook gebündelt).
  const {
    showEditor,
    setShowEditor,
    editorSaving,
    editorError,
    editor,
    loeschVersion,
    setLoeschVersion,
    umbenennVersion,
    setUmbenennVersion,
    umbenennt,
    umbenennFehler,
    versionUmbenennen,
    openEditCurrent,
    openNewVersion,
    handleEditorSave,
    handleDeleteVersion,
    versionSchreiben,
  } = useChartEditor({
    song,
    versionKey: set.versionKey,
    isOriginal,
    currentVersionName: currentVersion.name,
    displayedChordpro,
    editorTemplate,
    notierteTonart,
    curKey,
    onReload,
    selectVersion,
    uebernimmTonart: (id, key) => updateSetting(id, { key }),
    vorUeberschreiben: () => festmachenRef.current?.(song.id),
  });
  /**
   * Das Original wurde im Editor in eine andere Tonart umgeschrieben (#1235): Das Blatt zeigt sie – sonst hielte eine
   * frühere persönliche Tonartwahl (`set.key`) die alte fest. **Die Wahl wird zurückgesetzt, nicht auf die neue
   * Tonart gestellt** (#1240): Text und Arrangement stehen jetzt beide in ihr, und ohne persönliche Wahl folgt das Blatt
   * auch einer späteren Änderung der Arrangement-Tonart von selbst. Nur, wenn gerade das Original zu sehen ist; eine
   * eigene Version hat ihre eigene Tonart.
   */
  const originalTonart = () => {
    if (isOriginal) updateSetting(song.id, { key: null });
  };
  /** Vor dem Speichern des Original-Notenblatts festmachen – nur, wenn das Blatt das Original zeigt. */
  const vorOriginalSpeichern = () => {
    if (isOriginal) festmachenRef.current?.(song.id);
  };
  // Tastatur-Navigation aussetzen, solange Editor oder Zeichenmodus offen sind.
  navBlockedRef.current = showEditor || drawMode;
  // Liedinfo für den Editor (L4) – erst laden, wenn er offen ist.
  const liedinfo = useLiedinfoQuelle(
    showEditor && song ? song.id : null,
    song?.arrangementId ?? null,
    canEditSong,
  );

  // Beim SCHLIESSEN des Editors die Anzeige neu ausrichten (Begründung im Hook).
  useResyncAfterEditor(showEditor, bumpSync);

  /**
   * Tipp in die Mitte: Leisten aus-/einblenden (#319).
   *
   * Beim ERSTEN Ausblenden ein einmaliger Hinweis – mit ausgeblendeten Leisten ist auch der
   * Zurück-Knopf weg, und dass ein weiterer Tipp sie zurückholt, sieht man dem Blatt nicht an.
   *
   * **Der Zoom bleibt dabei, wie er ist.** Ursprünglich passte ein Umschalten die Seite auch gleich
   * neu ein – das war meine Auslegung von „Text wird verdeckt" und ging an der Absicht vorbei:
   * „Was ich eigentlich erwarte ist, dass der Vollbildmodus den Zoom einfach beibehält und nur die
   * Leisten aus- und die Seite bildschirmfüllend anzeigt."
   *
   * Dass die Seite ihren Rahmen nicht mehr überragt – der eigentliche gemeldete Fehler – erledigt
   * der Pixel-Deckel in `PageDeck`, nicht das Einpassen. Das war die zweite, unnötige Hälfte.
   */
  const leistenUmschalten = () => {
    const wirdAusgeblendet = !leistenAus;
    setLeistenAus(wirdAusgeblendet);
    // Der Hinweis steht BEWUSST außerhalb der `setLeistenAus`-Aktualisierung. Solche Funktionen
    // müssen frei von Nebenwirkungen sein – React ruft sie unter Umständen mehrfach auf und darf
    // Ergebnisse verwerfen. Als Merker und Toast noch darin standen, **erschien der Hinweis nie**
    // (empirisch beim Durchklicken festgestellt; welcher der beiden Mechanismen genau griff, wurde
    // nicht weiter untersucht – die Regel gilt so oder so).
    if (wirdAusgeblendet && !isTourDone(HINT_VOLLBILD)) {
      markTourDone(HINT_VOLLBILD);
      showToast(
        doppeltippAn
          ? 'Leisten ausgeblendet – einmal in die Mitte tippen holt sie zurück, zweimal schnell schließt das Lied.'
          : scrollModus
            ? 'Leisten ausgeblendet – nochmal aufs Blatt tippen holt sie zurück.'
            : 'Leisten ausgeblendet – nochmal in die Mitte tippen holt sie zurück.',
      );
    }
  };

  /*
   * Doppeltipp in die Mitte schließt das Liedblatt (21.12.2026). Beim Anmerken gehört der Finger dem Stift: dann kein
   * Warten, kein Schließen (ein wartender Tipp verfällt beim Einschalten).
   */
  const mitte = useMitteTipp(doppeltippAn && !drawMode, leistenUmschalten, onBack);
  // Der Knopf „← Ablauf“ zählt für den Vorschlag, den Doppeltipp einzuschalten – das Schließen per Doppeltipp nicht.
  const zurueckMitKnopf = () => {
    zurueckGetippt();
    onBack();
  };

  // ── „Live mitschalten“ (LK2) – nur mit dem Schalter in den Einstellungen; sonst ist hier alles wie ohne ──
  const [liveErlaubt] = useState(getLiveMitschalten);
  const liveGesperrt = drawMode || showEditor;
  const live = useLiveBlatt({
    live: liveErlaubt ? liveAngaben : undefined,
    owners,
    pageIdx,
    activeIdx,
    maxLeft,
    zug,
    zeigeStelle,
    sichtbar: visibleSongIdx,
    gewaehlt: activeSongIdx,
    scrollen: scrollModus,
    gesperrt: liveGesperrt,
    vorDemBlaettern,
  });
  const [aufbau, setAufbau] = useState<KopfAufbau>('breit');
  const [ablaufOffen, setAblaufOffen] = useState(false);
  // „Ablauf im Liedblatt“ (ohne „Live“): derselbe Ablauf, nur zum Öffnen der Lieder. Ist „Live“ an, gilt dessen Fassung.
  const [ablaufErlaubt] = useState(getAblaufImLiedblatt);
  const einfacherAblauf = ablaufErlaubt && !live.an ? ablauf : undefined;
  // Das Menü von links: bei „Live“ nur beim Blättern (LK2), sonst auch beim Scrollen.
  const mitAblaufMenue = live.an ? !scrollModus : !!einfacherAblauf;
  const gewaehlterAblaufPunkt = einfacherAblauf?.lieder[activeSongIdx] ?? null;
  /** Ein Tipp im Ablauf: nur das Blatt dieses Punkts – Gebet, Predigt … haben keins, dann passiert nichts. */
  const zeigeAblaufPunkt = (id: number) => {
    if (!einfacherAblauf) return;
    const punktJeSeite = owners.map((o) => einfacherAblauf.lieder[o.songIdx] ?? -1);
    const s = stelleFuer(
      { links: pageIdx, aktiv: activeIdx, maxLinks: maxLeft, punktJeSeite },
      id,
      scrollModus,
    );
    if (s && (s.links !== pageIdx || s.aktiv !== activeIdx)) zeigeStelle(s.links, s.aktiv);
  };
  const [liveTour, setLiveTour] = useState(false);
  const liveUmschalten = () => {
    if (!live.an && !isTourDone(TOUR_LIVE)) setLiveTour(true);
    live.umschalten();
  };
  const { sicht: liveSicht } = live;
  const liveWeiter =
    scrollModus && !liveGesperrt && liveSicht?.art === 'laeuft' && live.laeuftLied
      ? liveSicht.weiter
      : null;
  /**
   * Mitte der Fußleiste: am Handy der Ablauf zum Durchwischen (mit „Ablauf im Liedblatt“ oder „Live“), am iPad bei „Live“,
   * was „Weiter“ tut. Sonst „Nächstes Lied: …“.
   */
  const fussMitte = einfacherAblauf ? (
    aufbau === 'breit' ? undefined : (
      <TextRad
        label="Ablauf"
        eintraege={einfacherAblauf.punkte.map((p) => ({ id: p.id, text: p.name }))}
        aktuell={gewaehlterAblaufPunkt}
        onTipp={zeigeAblaufPunkt}
      />
    )
  ) : !live.an || scrollModus ? undefined : aufbau !== 'breit' ? (
    <TextRad
      label="Ablauf"
      dataTour="live-ablauf"
      eintraege={live.punkte.map((p) => ({
        id: p.id,
        text: punktName(p),
        laeuft: p.id === liveSicht?.jetzt?.id,
      }))}
      aktuell={
        live.band === null || live.band.art === 'jetzt'
          ? (liveSicht?.jetzt?.id ?? live.gewaehlterPunkt)
          : live.gewaehlterPunkt
      }
      onTipp={(id) => {
        if (liveAngaben?.punkte.includes(id)) return live.zeige(id);
        // Gebet, Predigt …: schaltet, mit „Rückgängig“ – aber nur, wenn Live schon läuft. Gestartet wird nur mit „Starten“.
        const p = live.punkte.find((x) => x.id === id);
        if (p && liveSicht?.art === 'laeuft' && id !== liveSicht.jetzt?.id)
          live.schalte(p, 'passend');
      }}
    />
  ) : live.danach ? (
    <FussText wort="Danach: " text={punktName(live.danach)} />
  ) : liveSicht?.art === 'laeuft' && !liveSicht.weiter ? (
    <FussText wort="Letzter Punkt" />
  ) : undefined;

  const nextSong = activeSongIdx < songs.length - 1 ? songs[activeSongIdx + 1] : null;

  return (
    <Screen className={styles.chartScreen}>
      <>
        {!leistenAus && (
          <BlattKopf
            kopf={kopf}
            lieder={leistenLieder}
            // Nummern nur im Ablauf – ein einzelnes Lied aus der Liederliste steht ohne.
            mitNummer={songs.length > 1}
            sichtbar={visibleSongIdx}
            gewaehlt={activeSongIdx}
            onLiedTipp={liedTipp}
            offenesWerkzeug={showSharers && !notizenAnker ? 'team' : offenesWerkzeug}
            headInfo={headInfo}
            menuOpen={overlay === 'menu'}
            liedFensterOffen={liedFensterOffen}
            viewing={viewing !== null}
            showsDocument={activeDoc !== null}
            canUseGlobalNotes={canUseGlobalNotes}
            drawMode={drawMode}
            // Im Scroll-Modus gibt es keinen Zoom; ein Stand aus der Mal-Ansicht darf nicht stehen bleiben.
            zoomed={streamZoomed && !scrollModus}
            puls={klick.soLaeuft.puls}
            tempo={klick.wirksamesTempo}
            tempoAktiv={klick.laeuft}
            onBack={zurueckMitKnopf}
            /*
             * JEDER Knopf setzt das Zustandsfeld genau einmal – auf das nächste Fenster oder auf `null`. Ein
             * zusätzliches Schließen danach würde das gerade geöffnete Fenster sofort wieder zumachen (ein Feld für
             * alle Overlays, Lehre vom 05.08.2026: Zusammengelegter Zustand macht die Reihenfolge der Setter bedeutsam).
             */
            onAppearance={werkzeug.onAppearance}
            onTempo={werkzeug.onTempo}
            onAnhoeren={aufnahmen.length > 0 ? werkzeug.onAnhoeren : undefined}
            onResetZoom={werkzeug.onResetZoom}
            onToggleTeamNotes={werkzeug.onToggleTeamNotes}
            onToggleDraw={werkzeug.onToggleDraw}
            vollbildAn={vollbildAn}
            onVollbild={werkzeug.onVollbild}
            onAufbau={setAufbau}
            onAblauf={mitAblaufMenue ? () => setAblaufOffen(true) : undefined}
            live={
              live.zeigen
                ? {
                    an: live.an,
                    verbunden: live.verbunden,
                    onUmschalten: liveUmschalten,
                    weiter: liveWeiter && {
                      name: punktName(liveWeiter),
                      onClick: () => live.schalte(liveWeiter, false),
                    },
                  }
                : undefined
            }
          />
        )}

        <LiveBandZeile live={live} gesperrt={liveGesperrt} leistenAus={leistenAus} />

        {/* Sichtbare Rückmeldung beim Arrangement-Wechsel (#320).
            Das alte Blatt bleibt ABSICHTLICH stehen, bis das neue da ist – im Gottesdienst ist ein
            leeres Blatt das Letzte, was man braucht. Ohne Hinweis sieht genau das aber wie ein
            Aussetzer aus: Man tippt, und scheinbar passiert nichts. Gemeldet als „dauert super
            lange"; die Zeit steckt im Abruf gegen ChurchTools, nicht im Zeichnen. */}
        {arrangementLaedt && (
          <div className={styles.viewBar} role="status">
            <Icon name="cloud-download" size={15} stroke={2} />
            <span className={styles.viewBarText}>Arrangement wird geladen …</span>
          </div>
        )}

        {viewing && (
          <ViewingBanner
            personName={viewing.name}
            levelText={beschreibeEbene(viewing, ebenenNamen).einzeilig}
            otherVersion={(settings[song.id]?.versionKey ?? 'original') !== viewing.versionKey}
          />
        )}

        {overlay === 'anhoeren' && (
          <AnhoerenFenster
            titel={leistenLieder[activeSongIdx]?.titel ?? song.title}
            aufnahmen={aufnahmen}
            onClose={() => setOverlay(null)}
          />
        )}

        {overlay === 'tempo' && (
          <TempoMenu
            steuerung={klick}
            liedTempo={song.bpm}
            timeSig={song.timeSig}
            zaehlweise={set.zaehlweise}
            onZaehlweise={(z) => updateSetting(song.id, { zaehlweise: z })}
            onUnterteilung={(u) => updateSetting(song.id, { unterteilung: u })}
            onBetonungen={(muster) => updateSetting(song.id, { betonung: muster })}
            darfSpeichern={canEditTempo}
            onSpeichern={async (tempo) => {
              await setArrangementTempo(song.id, song.arrangementId, tempo);
              // Der Ablauf wird neu geladen, damit das neue Tempo überall steht. Danach ist das
              // eingestellte Tempo KEINE Abweichung mehr – der Merker gehört zurück auf „wie im
              // Lied", sonst bliebe der Speichern-Knopf aktiv und böte dasselbe nochmal an.
              onReload?.();
              klick.setTempoWert(null);
              showToast(`Tempo ${tempo} in ChurchTools gespeichert.`);
            }}
            onClose={() => setOverlay(null)}
          />
        )}

        <ChartOverlays
          arrangements={arrangements.data ?? []}
          ablaufArrangementId={ablaufArrangement}
          // Tempo-Menü, Dateiverwaltung und Werkzeuge-Menü sind bewusst KEINE `ChartOverlay`: Sie
          // teilen sich zwar die Regel „höchstens eines offen", haben aber eine ganz andere
          // Bedienung. `useChartOverlay` filtert sie heraus, statt den Typ dort aufzuweichen.
          overlay={chartOverlay}
          menueSeite={menueSeite}
          onMenueSeite={setMenueSeite}
          /* Eigener Pfeil statt `setOverlay`: Der Zustand kennt mehr Werte als `ChartOverlay`. */
          onOverlay={(o) => setOverlay(o)}
          song={song}
          set={set}
          curKey={curKey}
          shapeKey={shapeKey}
          sections={sections}
          versions={versions}
          currentVersion={currentVersion}
          isOriginal={isOriginal}
          hasVersions={hasVersions}
          canEditSong={canEditSong}
          zuletztGesungen={zuletztGesungen}
          onSetting={(patch) => updateSetting(song.id, patch)}
          onSelectVersion={(versionKey) => selectVersion(song.id, versionKey)}
          onSharePdf={() => setTeilenOffen(true)}
          onOpenFiles={() => setOverlay('files')}
          onOpenAblauf={() => setOverlay('ablauf')}
          onEditSong={() => setOverlay('stammdaten')}
          onEditNotenblatt={() => setOverlay('notenblatt')}
          onEditCurrent={openEditCurrent}
          onNewVersion={openNewVersion}
          onDeleteVersion={setLoeschVersion}
          onRenameVersion={setUmbenennVersion}
          onAnmerkungenUebernehmen={
            anmerkungen.quellen.length > 0
              ? () => {
                  anmerkungen.setStart(null);
                  setOverlay('anmerkungen');
                }
              : undefined
          }
          onStilAendern={(aendern, fuerAlle = false) => {
            // Alles, was den Satz außerhalb der Lied-Einstellungen verschiebt (Größen und Farben, Akkord ohne Kapo,
            // eigener Ablauf): erst die Notizen festmachen (OSN) – bei Werten für ALLE Lieder in jedem Lied des
            // offenen Hefts –, dann ändern und die Einstellungen neu lesen.
            festmachenVorStil(festmachenRef.current, songs, song.id, fuerAlle);
            aendern();
            reloadSettings();
          }}
          ohneSpalten={scrollModus}
          onSprungZuTeil={
            scrollModus
              ? (teil) =>
                  teilSprungRef.current?.(
                    owners.findIndex((o) => o.songIdx === activeSongIdx),
                    teil,
                  )
              : undefined
          }
        />

        {/* Anzeige-Bereich: EIN durchgehender Strom (Akkorde + Dokumente gemischt) */}
        <div
          className={`${styles.chartArea}${leistenAus ? ' ' + styles.chartAreaVollbild : ''}`}
          data-tour="chart-blaettern"
          // Fläche, Papier und Anmerkungs-Filter fürs dunkle Blatt (`ui/design/_variables.scss`) – mit den Seiten
          // umgeschaltet; solange noch keine da sind (erstes Laden), gleich nach der Einstellung, ohne grauen Blitz.
          data-blatt={(pages.length > 0 ? seitenDunkel : blattDunkel) ? 'dunkel' : undefined}
          data-seiten-stand={seitenStand}
        >
          {live.an && leistenAus && !live.band && live.verbunden && (
            <LiveMarke onTipp={leistenUmschalten} scrollen={scrollModus} />
          )}
          {klick.soLaeuft.rand && <BlattBlitz />}
          {klick.soLaeuft.zahl && <Zaehlbild />}
          {songs.length > 0 && scrollModus ? (
            <ScrollDeck
              onFremdUnlesbar={inIhrLayout}
              fremdUmrechnen={!!viewing?.eigenesLayout}
              pages={pages}
              loading={pagesLoading}
              error={pagesError}
              loadingLabel="Lieder werden vorbereitet…"
              anmerkungFuer={anmerkungFuer}
              notizLageFor={notizLageRolleFor}
              teilNameFor={teilNameFor}
              festmachenRef={festmachenRef}
              seite={activeIdx}
              onSeite={setPage}
              positionRef={scrollPos}
              onTipp={(x, y, zone) => (zone === 'mitte' ? mitte.tipp(x, y) : leistenUmschalten())}
              onTippAbbrechen={mitte.abbrechen}
              onTippRunter={mitte.runter}
              syncTick={syncTick}
              schrittRef={schrittRef}
              teilSprungRef={teilSprungRef}
              dunkel={seitenDunkel}
              malen={
                drawMode
                  ? {
                      drawTool,
                      setDrawTool,
                      drawColor,
                      setDrawColor,
                      drawColors: DRAW_COLORS,
                      notizen: malNotizen,
                    }
                  : undefined
              }
              onMalenBeendet={nachMalen.fertig}
            />
          ) : songs.length > 0 ? (
            <PageDeck
              pages={pages}
              loading={pagesLoading}
              error={pagesError}
              loadingLabel="Lieder werden vorbereitet…"
              drawKeyFor={drawKeyFor}
              notizLageFor={notizLageFor}
              festmachenRef={festmachenRef}
              teilNameFor={teilNameFor}
              viewKeyFor={viewKeyFor}
              onFremdUnlesbar={inIhrLayout}
              fremdUmrechnen={!!viewing?.eigenesLayout}
              previewOwn={viewMode === 'merge'}
              zoomKeyBaseFor={zoomKeyBaseFor}
              pageLabel={pageLabel}
              pageIndex={pageIdx}
              onPageIndex={setPage}
              activePage={activeIdx}
              onActivePage={setActivePage}
              // Sonst hört das Wischen beim letzten Blatt still auf – dort wählt „Weiter“ noch das rechte Lied.
              onBlaettern={live.an || weiterRechts ? (d) => (d === 1 ? next() : prev()) : undefined}
              drawMode={drawMode}
              drawColor={drawColor}
              setDrawColor={setDrawColor}
              drawTool={drawTool}
              setDrawTool={setDrawTool}
              drawColors={DRAW_COLORS}
              syncTick={syncTick}
              onMiddleTap={mitte.tipp}
              onTippAbbrechen={mitte.abbrechen}
              onTippRunter={mitte.runter}
              onZoomedChange={setStreamZoomed}
              resetZoomSignal={werkzeug.resetZoomSignal}
              notizen={malNotizen}
              dunkel={seitenDunkel}
            />
          ) : (
            <div className={styles.empty}>
              <div className={styles.emptyIcon}>
                <Icon name="music" size={36} stroke={1.6} />
              </div>
              <div>Für dieses Lied ist keine Akkord-Datei in ChurchTools hinterlegt.</div>
              {canEditSong && (
                <button className={styles.createBtn} onClick={openNewVersion}>
                  Akkord-Datei erstellen
                </button>
              )}
            </div>
          )}
        </div>

        {showEditor && (
          <ChordEditor
            songTitle={song.title}
            initialText={editor.text}
            initialName={editor.name}
            isNew={editor.mode === 'new'}
            saving={editorSaving}
            error={editorError}
            onSave={handleEditorSave}
            onDelete={
              editor.mode === 'edit'
                ? () => setLoeschVersion({ key: set.versionKey, name: currentVersion.name })
                : undefined
            }
            onClose={() => setShowEditor(false)}
            tonart={curKey}
            kapo={set.capo}
            liedinfo={liedinfo}
          />
        )}

        {loeschVersion && (
          <ConfirmDialog
            title="Version löschen?"
            message={`Die Version „${loeschVersion.name}" von „${song.title}" wird aus ChurchTools entfernt. Das Original bleibt erhalten.`}
            confirmLabel={editorSaving ? 'Löschen…' : 'Löschen'}
            beschaeftigt={editorSaving}
            onConfirm={() => void handleDeleteVersion()}
            onCancel={() => setLoeschVersion(null)}
          >
            {/* Aus der Versionsliste ist kein Editor offen, der den Fehler zeigt – er steht hier (21.12.2026). */}
            {editorError && !showEditor && (
              <div className={fehlerStil.err} role="alert">
                {editorError}
              </div>
            )}
          </ConfirmDialog>
        )}

        {/* „Umbenennen …“ im Mehr-Menü der Versionsliste (21.12.2026) – dasselbe Fenster wie in „Dateien verwalten“. */}
        {umbenennVersion && (
          <DateiUmbenennenFenster
            version={{ name: umbenennVersion.name }}
            benennt={umbenennt}
            fehler={umbenennFehler}
            onUmbenennen={(eingabe) =>
              void versionUmbenennen(eingabe).then((v) => {
                if (v) showToast(`Version heißt jetzt „${v.name}".`);
              })
            }
            onClose={() => setUmbenennVersion(null)}
            // „‹“/„Abbrechen“: zurück auf die Versionsliste des Lied-Menüs (die Seite hält `menueSeite`).
            onZurueck={() => {
              setUmbenennVersion(null);
              setOverlay('menu');
            }}
          />
        )}

        {!leistenAus && (
          <ChartFooter
            songCount={songs.length}
            nextSongTitle={nextSong?.title ?? null}
            // Im Scroll-Modus tun die Pfeile dasselbe wie das Pedal (ein Schritt). Ob oben/unten
            // Schluss ist, weiß nur die Scroll-Fläche – am Rand tut ein Schritt einfach nichts.
            atStart={scrollModus ? false : atStart && !live.zurueckNimmtMit}
            atEnd={scrollModus ? false : atEnd && !live.weiterAmEnde && !(weiterRechts && !live.an)}
            mitte={fussMitte}
            onPrev={scrollModus ? () => schrittRef.current?.(-1) : prev}
            onNext={scrollModus ? () => schrittRef.current?.(1) : next}
          />
        )}

        {viewing && (
          <ImportPreviewBar
            mode={viewMode}
            onMode={setViewMode}
            onImport={(m) => void importFrom(m, blattDesAngesehenen())}
            onPickOther={(element) => notizenOeffnen({ element, richtung: 'oben' })}
            onPickLevel={(element) => {
              setNotizenAnker({ element, richtung: 'oben' });
              openLevels();
            }}
            onStop={stopViewing}
          />
        )}

        {/* „Notizen von …": Stufe 1 = Person wählen, Stufe 2 = ihre Ebene (Version + Darstellung). */}
        {showSharers && (
          <SharersSheet
            songTitle={song.title}
            sharers={songSharers}
            stand={sharersStand}
            unvollstaendig={unlesbareLieder.has(song.id)}
            onErneut={refreshSharers}
            laedtPerson={laedtPerson}
            personFehler={personFehler}
            pickerPerson={pickerPerson}
            levels={pickerGroups()}
            versionName={ebenenNamen.versionName}
            arrangementName={ebenenNamen.arrangementName}
            levelKey={groupKeyOf}
            onPickPerson={(p) => void openPersonLevels(p, song.id)}
            onPickLevel={(g) => {
              const ansehen = () => viewLevel(song.id, g.versionKey, g.lyr, g.arrangementId);
              if (!drawMode) return ansehen();
              // Beim Malen: erst sauber beenden (speichern wie bei „Anmerken beenden“), dann ihre Notizen.
              nachMalen.danach(ansehen);
              setShowSharers(false);
              setDrawMode(false);
            }}
            onBackToPersons={() => setPickerPerson(null)}
            onClose={() => setShowSharers(false)}
            anker={notizenAnker}
          />
        )}

        {/**
         * Stammdaten ändern (#322, Schritt 11).
         *
         * **Nach dem Löschen wird die Chart-Ansicht verlassen** (`onBack`): Ein Blatt zu einem Lied,
         * das es nicht mehr gibt, wäre eine Sackgasse – der nächste Abruf endete im Fehler.
         */}
        {overlay === 'stammdaten' && (
          <EditSongSheet
            songId={song.id}
            arrangementId={song.arrangementId}
            tonart={song.targetKey || song.originalKey}
            songName={song.title}
            onSaved={showToast}
            onTonart={originalTonart}
            vorNotenblattSpeichern={vorOriginalSpeichern}
            onDeleted={(meldung) => {
              showToast(meldung);
              onBack();
            }}
            onClose={() => setOverlay(null)}
            zurueck={() => setOverlay('menu')}
          />
        )}

        {/* Das Original-Notenblatt direkt aus dem Lied-Menü (#1231) – derselbe Baustein wie im Stammdaten-Fenster.
            Tonart fürs Gerüst wie dort: die des Arrangements, nicht die transponierte. */}
        {overlay === 'notenblatt' && (
          <OriginalNotenblatt
            songId={song.id}
            arrangementId={song.arrangementId}
            titel={song.title}
            tonart={song.targetKey || song.originalKey}
            ccli={song.ccli}
            onSaved={showToast}
            onTonart={originalTonart}
            vorSpeichern={vorOriginalSpeichern}
            onClose={() => setOverlay(null)}
          />
        )}

        {/* Anmerkungen aus einer anderen Version oder Datei übernehmen (21.12.2026). */}
        {overlay === 'anmerkungen' && anmerkungsZiel && (
          <AnmerkungenUebernehmenFenster
            zielName={`${currentVersion.name} · ${anzeigeName(anmerkungsZiel.lyr)}`}
            zielSeiten={anmerkungsZiel.seiten.length}
            quellen={anmerkungen.quellen}
            start={anmerkungen.start}
            bereit={anmerkungen.bereit}
            uebernehmen={anmerkungen.uebernehmen}
            onClose={() => setOverlay(null)}
            zurueck={anmerkungen.start ? undefined : () => setOverlay('menu')}
          />
        )}

        {/* Ablauf am Blatt einstellen (#1216) – Text der GESPEICHERTEN Version, geschrieben wie im Editor. */}
        {overlay === 'ablauf' && (
          <AblaufFenster
            text={versionText(song, set.versionKey)}
            isOriginal={isOriginal}
            versionName={currentVersion.name}
            // Derselbe Text, nur die Flow-Zeile anders: Tonart und Abschnitte gehen mit (#1216).
            schreiben={(text, name, neu) =>
              versionSchreiben(text, name, neu, { gleicherText: true })
            }
            onGespeichert={(meldung) => {
              // Am Original legt „Ablauf ändern“ eine neue Version an – die Anmerkungen bleiben am Original (Fund 1,
              // 21.12.2026). Entschieden: nichts geht von selbst mit; die Meldung bietet das Übernehmen an.
              const original = isOriginal ? anmerkungen.originalAlsQuelle() : null;
              if (!original) {
                showToast(meldung);
                return;
              }
              setAmOriginal({ songId: song.id, meldung, quelle: original });
            }}
            onClose={() => setOverlay(null)}
            zurueck={() => setOverlay('menu')}
          />
        )}

        <DateiFenster
          song={song}
          datei={datei}
          overlay={overlay}
          setOverlay={setOverlay}
          ebenenNamen={ebenenNamen}
          canUseCcli={canUseCcli}
        />

        <Toast message={toast} aktion={toastAktion} />
        <LiveMeldungZeile live={live} platzMachen={!!toast} />
        {ablaufOffen &&
          mitAblaufMenue &&
          (einfacherAblauf ? (
            <AblaufMenue
              punkte={einfacherAblauf.punkte}
              songs={songs}
              lieder={einfacherAblauf.lieder}
              offen={gewaehlterAblaufPunkt}
              onLied={zeigeAblaufPunkt}
              onClose={() => setAblaufOffen(false)}
            />
          ) : (
            <LiveAblauf
              live={live}
              songs={songs}
              lieder={liveAngaben?.punkte ?? []}
              onClose={() => setAblaufOffen(false)}
            />
          ))}
        {amOriginal?.songId === song.id && (
          <AnmerkungenAmOriginal
            meldung={amOriginal.meldung}
            onSchliessen={() => setAmOriginal(null)}
            onUebernehmen={() => {
              anmerkungen.setStart(amOriginal.quelle);
              setAmOriginal(null);
              setOverlay('anmerkungen');
            }}
          />
        )}

        {teilenOffen && (
          <TeilenFenster
            titel="Lied teilen"
            dateiname={song.title}
            bauen={liedPdf}
            onClose={() => setTeilenOffen(false)}
          />
        )}

        {liveTour && !chartTour && live.verbunden && (
          <Coachmarks
            steps={liveSchritte(scrollModus)}
            onClose={() => {
              markTourDone(TOUR_LIVE);
              setLiveTour(false);
            }}
          />
        )}

        {chartTour && (
          <Coachmarks
            steps={chartTour === 'ganz' ? chartSchritte(scrollModus) : TEIL_FUER_TEIL_SCHRITTE}
            onClose={() => {
              if (chartTour === 'ganz') markTourDone(TOUR_CHART);
              // Wer die ganze Einführung im Scroll-Modus gesehen hat, kennt „Teil für Teil“ schon.
              if (chartTour === 'teil' || scrollModus) markTourDone(TOUR_TEIL_FUER_TEIL);
              setChartTour(null);
            }}
          />
        )}
      </>
    </Screen>
  );
}
