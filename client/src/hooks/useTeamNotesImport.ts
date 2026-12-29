import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { SetlistSong, SharedPage } from '@shared/types/index';
import { levelPrefix, songPageKey } from '@shared/keys/index';
import {
  VIEW_NS,
  getSharers,
  getSettingsOf,
  getAnnotationsOf,
  schreibeViewMirror,
  clearViewMirror,
  type Sharer,
} from '../services/teamNotes';
import { anmerkungenKopieren } from '../services/annotations';
import { availableVersions, setLsVersion, setLsSong, readVersioned } from '../utils/songVersions';
import {
  type SongSettings,
  settingsForLevel,
  loadSettings,
  DEFAULT_SETTINGS,
} from '../utils/chartSettings';
import { eigenesLayoutMoeglich } from '../utils/fremdesLayout';
import { insBlattRoh, insBlattUmsetzen } from '../utils/insBlatt';
import type { AnmerkungsZiel } from '../utils/anmerkungenUebernehmen';
import { ANNO_DRAW_NS } from '@shared/keys/index';
import {
  levelsUnderNamespace,
  ebenenAus,
  levelKeyOf,
  OWN_DRAW_PREFIX,
} from '../utils/annotationKeys';
import { beschreibeEbene } from '../utils/annotationLevelLabel';

interface UseTeamNotesImportParams {
  songs: SetlistSong[];
  settings: Record<number, SongSettings>;
  /** Einstellungen aller Lieder aus dem lokalen Speicher neu übernehmen (useSongSettings). */
  reloadSettings: () => void;
  setSyncTick: Dispatch<SetStateAction<number>>;
  setDrawMode: Dispatch<SetStateAction<boolean>>;
  showToast: (msg: string) => void;
}

/**
 * „Notizen von …" (#124, PCO-Modell): fremde geteilte Anmerkungen ansehen und optional in die
 * EIGENEN übernehmen. Kapselt den kompletten Ansehen-/Import-Zustand samt abgeleiteter
 * `effSettings` (beim Ansehen gelten für das angesehene Lied die Einstellungen der Person – nur so
 * stimmen die Positionen ihrer Anmerkungen; seit OSN N7d-2 die eigenen, wenn sich alles an den Teil hängen lässt,
 * `viewing.eigenesLayout`). Ansehen gilt PRO LIED.
 */
export function useTeamNotesImport({
  songs,
  settings,
  reloadSettings,
  setSyncTick,
  setDrawMode,
  showToast,
}: UseTeamNotesImportParams) {
  // Ansehen gilt PRO LIED (nicht für den ganzen Ablauf) – songId merkt sich, für welches.
  const [viewing, setViewing] = useState<{
    id: number;
    name: string;
    songId: number;
    versionKey: string;
    lyr: boolean;
    /**
     * Arrangement der angesehenen Ebene (#320, 3c) – `null` bei Bestandsnotizen ohne Segment.
     *
     * Es MUSS das des Kollegen sein, nicht das eigene: Gesucht wird unter SEINEM Schlüssel. Setzte
     * man hier das eigene ein, suchte man unter einem Schlüssel, den es bei ihm nicht gibt, und sähe
     * seine Striche nie.
     */
    arrangementId: number | null;
    /**
     * Im EIGENEN Layout (OSN N7d-2, Entscheidung 4): eigene Spalten, Schrift, Größen – nur Version und Darstellung
     * der angesehenen Ebene. Nur wenn sich alles an den Teil hängen lässt (`eigenesLayoutMoeglich`); sonst, und
     * sobald das Umrechnen scheitert, ihr Layout wie bisher.
     */
    eigenesLayout: boolean;
  } | null>(null);
  // Wähler-Zwischenschritt: Person angetippt → ihre Ebenen (Version + Darstellung) zur Auswahl. Was dabei geladen
  // wurde, bleibt hier (`daten`), bis eine Ebene gewählt ist – vorher ändert sich an der laufenden Ansicht nichts.
  // Ohne `daten` (Ebene der angesehenen Person wechseln) gelten Spiegel und `viewRaw`.
  const [pickerPerson, setPickerPerson] = useState<{
    id: number;
    name: string;
    daten?: { seiten: Record<string, SharedPage>; einstellungen: Record<string, string> };
  } | null>(null);
  const [viewSettings, setViewSettings] = useState<Record<number, SongSettings> | null>(null);
  // Roh-Einstellungen der angesehenen Person (alle worship_*-Schlüssel des Lieds) – für die
  // Ansichts-Übernahme auch dann, wenn eine ANDERE als ihre aktuelle Version importiert wird.
  const [viewRaw, setViewRaw] = useState<Record<string, string> | null>(null);
  const [sharers, setSharers] = useState<Sharer[]>([]);
  const [showSharers, setSharersOffen] = useState(false);
  // Laden und Fehler der Personen-Liste: Eine schon geladene Liste bleibt beim Auffrischen und bei Fehlern stehen.
  const [listeGeladen, setListeGeladen] = useState(false);
  const [listeFehler, setListeFehler] = useState(false);
  const listeAnfrage = useRef(0);
  // Dasselbe für die angetippte Person. Die laufende Nummer macht überholte Antworten wirkungslos.
  const [laedtPerson, setLaedtPerson] = useState<number | null>(null);
  const [personFehler, setPersonFehler] = useState<{ id: number; name: string } | null>(null);
  const personAnfrage = useRef(0);
  const personUnterwegs = useRef<number | null>(null);
  // Modus beim Ansehen einer geteilten Ebene: nur ansehen, oder Vorschau auf Zusammenführen/Ersetzen.
  const [viewMode, setViewMode] = useState<'view' | 'merge' | 'replace'>('view');

  // Beim Verlassen der Ansicht/Chart-Wechsel den flüchtigen Ansichts-Spiegel räumen – eine noch laufende
  // Anfrage darf ihn danach nicht wieder füllen.
  useEffect(
    () => () => {
      personAnfrage.current++;
      clearViewMirror();
    },
    [],
  );

  /** Eine laufende Anfrage zu einer Person ist überholt – samt Ladeanzeige und Fehlersatz. */
  function personAbbrechen() {
    personAnfrage.current++;
    personUnterwegs.current = null;
    setLaedtPerson(null);
    setPersonFehler(null);
  }

  function setShowSharers(offen: boolean) {
    if (!offen) personAbbrechen();
    setSharersOffen(offen);
  }

  // Während des Ansehens gelten NUR für das angesehene Lied die Einstellungen der angesehenen Person.
  //
  // Die Prüfung auf `viewing.songId` ist heute ein Gürtel zum Hosenträger: `viewLevel` legt
  // `viewSettings` immer mit GENAU EINEM Lied an, der Rückfall auf `settings` täte es also auch.
  // Sie bleibt trotzdem stehen und ist bewusst hier erwähnt (#314): Würde `viewSettings` je mehrere
  // Lieder enthalten – etwa weil `loadViewMirror` für den ganzen Ablauf lädt –, griffe das Ansehen
  // ohne diese Zeile still auf alle Lieder durch. Ein Test kann das nicht festhalten, solange der
  // Fall nicht herstellbar ist; deshalb der Hinweis.
  const effSettings: Record<number, SongSettings> =
    viewing && viewSettings
      ? Object.fromEntries(
          songs.map((s) => [
            s.id,
            s.id === viewing.songId ? (viewSettings[s.id] ?? settings[s.id]) : settings[s.id],
          ]),
        )
      : settings;

  /** Person antippen: ihre geteilten Daten fürs Lied laden, dann ihre Ebenen zur Auswahl zeigen. */
  async function openPersonLevels(p: { id: number; name: string }, songId: number) {
    if (personUnterwegs.current === p.id) return; // Doppelt angetippt
    personAbbrechen();
    const nummer = personAnfrage.current;
    const aktuell = () => nummer === personAnfrage.current;
    personUnterwegs.current = p.id;
    setLaedtPerson(p.id);
    try {
      const [einstellungen, seiten] = await Promise.all([
        getSettingsOf(p.id, [songId]),
        getAnnotationsOf(p.id, [songId]),
      ]);
      if (!aktuell()) return;
      setPickerPerson({ ...p, daten: { einstellungen, seiten } });
    } catch {
      // Gescheitert (offline/Rechte): Die Auswahl bleibt bei den Personen und sagt es. 401 behandelt `apiFetch`.
      if (aktuell()) setPersonFehler(p);
    } finally {
      if (aktuell()) {
        personUnterwegs.current = null;
        setLaedtPerson(null);
      }
    }
  }

  /** Eine konkrete Ebene (Version + Darstellungsart) der Person ansehen. */
  function viewLevel(
    songId: number,
    versionKey: string,
    lyr: boolean,
    arrangementId: number | null,
  ) {
    if (!pickerPerson) return;
    const target = songs.find((x) => x.id === songId);
    if (!target) return;
    const meinArrangement = settings[songId]?.arrangementId ?? target.arrangementId;
    // Jetzt erst ist gewählt: Ihre Notizen in den Spiegel, ihre Einstellungen übernehmen.
    const { id, name, daten } = pickerPerson;
    const raw = daten ? daten.einstellungen : viewRaw;
    if (daten) {
      schreibeViewMirror(daten.seiten);
      setViewRaw(daten.einstellungen);
      setPickerPerson({ id, name });
    }
    const eigenesLayout = eigenesLayoutMoeglich(
      VIEW_NS + levelPrefix(songId, versionKey, lyr, arrangementId),
      arrangementId === meinArrangement,
    );
    setViewSettings({
      [songId]: eigenesLayout
        ? // Eigene Ansicht über denselben Weg wie das Blatt (auch „Alle Lieder“), nur Version und Darstellung ihre.
          { ...loadSettings(target, versionKey), lyricsOnly: lyr, viewSource: 'chords' }
        : settingsForLevel(target, raw ?? {}, versionKey, lyr),
    });
    setViewing({ id, name, songId, versionKey, lyr, arrangementId, eigenesLayout });
    setViewMode('view');
    setDrawMode(false);
    setShowSharers(false);
    setSyncTick((t) => t + 1);
  }

  /**
   * **Zurück in ihr Layout** (OSN N7d-2): wenn das eigene nicht trägt – das Umrechnen scheiterte, oder auf dem Blatt
   * steht doch ein anderes Arrangement. Lieber ihr Layout wie bisher als Striche an der falschen Stelle.
   */
  function inIhrLayout() {
    if (!viewing?.eigenesLayout) return;
    const target = songs.find((x) => x.id === viewing.songId);
    if (!target) return;
    setViewSettings({
      [viewing.songId]: settingsForLevel(target, viewRaw ?? {}, viewing.versionKey, viewing.lyr),
    });
    setViewing({ ...viewing, eigenesLayout: false });
    setSyncTick((t) => t + 1);
  }

  function stopViewing() {
    personAbbrechen();
    clearViewMirror();
    setViewMode('view');
    setViewing(null);
    setViewSettings(null);
    setViewRaw(null);
    setPickerPerson(null);
    setSyncTick((t) => t + 1);
  }

  /** Ebenen (Version + Darstellungsart) mit Anmerkungen im Ansichts-Spiegel, samt Seiten. */
  const mirrorGroups = () => levelsUnderNamespace(VIEW_NS);
  /** Die Ebenen im Wähler: die der angetippten Person, sonst die der angesehenen. */
  const pickerGroups = () =>
    pickerPerson?.daten
      ? ebenenAus(
          Object.entries(pickerPerson.daten.seiten)
            .filter(([, s]) => s.strokes || s.texts?.length)
            .map(([key]) => key),
        )
      : mirrorGroups();
  const groupKeyOf = levelKeyOf;

  /**
   * Import: Anmerkungen der angesehenen Person in die EIGENEN übernehmen (PCO-Stil).
   * „Ersetzen" überschreibt die eigenen Seiten, „Zusammenführen" kombiniert (Striche-PNGs
   * übereinander, Texte angehängt). Die Ansicht (Version/Spalten/Schrift/Nur-Text) der Person
   * wird für die betroffenen Lieder mit übernommen – nur so stimmen die Positionen. Tonart/Kapo
   * bleiben bewusst persönlich. Im eigenen Layout (OSN N7d-2) geht es zuerst über `importImEigenenLayout`: dort bleibt
   * die eigene Ansicht, die Striche kommen am Teil ins Blatt.
   */
  async function importFrom(
    mode: 'merge' | 'replace',
    /** Das gezeigte Blatt (Ziel und Breite seiner Seite) – im eigenen Layout wird dorthinein umgesetzt (N7d-2). */
    blatt?: { ziel: AnmerkungsZiel | null; breite: number | null },
  ) {
    if (!viewing || !viewSettings) return;
    setViewMode('view');
    const songId = viewing.songId;
    if (viewing.eigenesLayout && (await importImEigenenLayout(mode, blatt))) return;
    // Übernommen wird die GERADE ANGESEHENE Ebene (= das, was die Vorschau zeigt).
    const level = mirrorGroups().find(
      (g) =>
        g.versionKey === viewing.versionKey &&
        g.lyr === viewing.lyr &&
        g.arrangementId === viewing.arrangementId,
    );
    if (!level) return;
    /**
     * Schlüssel über `songPageKey` – NICHT von Hand zusammengesetzt (#320, 3c).
     *
     * Hier stand `song${songId}_v${versionKey}${seg}_${page}`: eine VIERTE Umsetzung derselben
     * Grammatik, und die einzige ohne Arrangement. Folge, von Alwin gemeldet: Man konnte die
     * Notizen eines Kollegen auswählen, sah aber nichts – und „Zusammenführen"/„Ersetzen" tat
     * ebenfalls nichts. Gelesen wurde unter einem Schlüssel, den es bei ihm nicht gab, und
     * geschrieben unter einen, der nicht angezeigt wird.
     *
     * Das Arrangement kommt aus der ANGESEHENEN Ebene – es ist seines, nicht das eigene.
     *
     * Kopiert wird über `anmerkungenKopieren` – dieselbe Stelle wie „Anmerkungen übernehmen“ (21.12.2026); bis dahin
     * stand die Schleife hier von Hand. Ohne Blattmaß: Die Ansicht der Person wird mit übernommen, die Seiten sind
     * also dieselben, nichts ist umzurechnen.
     *
     * Passt das gezeigte Blatt (OSN N7d-2), geht es über `insBlattRoh`: Ihre Striche bleiben, wie sie sind, die eigenen
     * kommen so, wie das Blatt sie zeigt, und alles wird mit der Lage des Blatts gespeichert – sonst sprängen eigene
     * Striche aus einem anderen Satz beim Zusammenführen an die gemalte Stelle und verlören ihre Lage.
     */
    const passend = passendesBlatt(blatt);
    const roh = passend
      ? await insBlattRoh(
          VIEW_NS + levelPrefix(songId, level.versionKey, level.lyr, level.arrangementId),
          passend.ziel,
          passend.breite,
        )
      : null;
    const ergebnis = await anmerkungenKopieren(
      level.pages.map((page) => {
        const base = songPageKey(songId, level.versionKey, level.lyr, page, level.arrangementId);
        return { von: VIEW_NS + base, nach: OWN_DRAW_PREFIX + base };
      }),
      mode === 'merge' ? 'dazu' : 'ersetzen',
      undefined,
      undefined,
      roh?.umgesetzt,
    );
    if (ergebnis.fehler) {
      setSyncTick((t) => t + 1);
      showToast('Speichern hat nicht geklappt – nichts übernommen.');
      return;
    }
    // Ziel-Ebene = die angesehene Ebene; DIESE Ansicht wird danach angezeigt.
    const vs = viewSettings[songId];
    const pVersion = viewing.versionKey;
    const pLyr = viewing.lyr ? '1' : '0';
    // Ansicht der Person für die Ziel-Ebene übernehmen (Spalten/Schrift/Abschnitte aus ihren
    // Roh-Einstellungen der ZIEL-Version; Tonart/Kapo bleiben bewusst eigene).
    const raw = viewRaw ?? {};
    // Über `readVersioned` gelesen, damit die Schlüssel-Rückfälle (_dlarge/_dphone, alte
    // song-only-Schlüssel) auch hier gelten – und die Standardwerte aus DEFAULT_SETTINGS kommen,
    // statt ein drittes Mal hartkodiert zu werden (#247).
    const rawGet = (b: string): string | null =>
      readVersioned((key) => raw[key] ?? null, b, songId, pVersion);
    setLsSong('ver', songId, pVersion);
    setLsVersion('lyrics', songId, pVersion, pLyr === '1' ? '1' : '0');
    setLsVersion(
      'cols',
      songId,
      pVersion,
      rawGet('cols') ?? String(vs?.cols ?? DEFAULT_SETTINGS.cols),
    );
    setLsVersion(
      'fs',
      songId,
      pVersion,
      rawGet('fs') ?? String(vs?.fontSize ?? DEFAULT_SETTINGS.fontSize),
    );
    const rawShift = rawGet('secshift');
    if (rawShift) setLsVersion('secshift', songId, pVersion, rawShift);
    // Größen und Farben (OS4) des Lieds gehören zur Ansicht – Größen verschieben den Satz wie Spalten und Schrift. Immer
    // schreiben (auch „keine“), sonst lägen ihre Striche auf den eigenen Größen. Grenze: „Alle Lieder“ der Person ist
    // nicht geteilt – das eigene „Alle Lieder“ wirkt danach weiter.
    setLsVersion('stil', songId, pVersion, rawGet('stil'));
    reloadSettings();
    const target = songs.find((x) => x.id === songId);
    const vName =
      (target && availableVersions(target).find((v) => v.key === pVersion)?.name) ?? pVersion;
    stopViewing();
    /**
     * Auch diese Meldung benennt eine Ebene – also über `beschreibeEbene`, nicht von Hand.
     *
     * Beim Aufräumen gefunden: Hier stand die DRITTE eigene Formulierung derselben Angabe
     * („Version „X" · Nur Text"), nachdem Auswahl und Streifen gerade erst zusammengelegt worden
     * waren. Genau so wird ein geteilter Baustein zur nächsten Kopie – die Suche nach den übrigen
     * Stellen gehört in denselben Durchgang.
     *
     * **Ohne Arrangement, und das mit Absicht:** Übernommen wird die ANSICHT (Version, Spalten,
     * Schrift). Das Arrangement bleibt die eigene Wahl, es würde hier also etwas behaupten, was
     * nicht passiert ist.
     */
    const b = beschreibeEbene(
      { versionKey: pVersion, lyr: pLyr === '1', arrangementId: null },
      { versionName: () => vName, arrangementName: () => null },
    );
    showToast(`Übernommen – ${b.einzeilig}. Eigene Notizen: siehe Stift-Markierung im Lied-Menü.`);
  }

  /**
   * Das gezeigte Blatt, wenn es zur angesehenen Ebene gehört: dieses Lied, diese Version und Darstellung, dieses
   * Arrangement, mit Satz und Breite. Sonst `null` – dann stimmt beim Umsetzen nichts.
   */
  function passendesBlatt(
    blatt: { ziel: AnmerkungsZiel | null; breite: number | null } | undefined,
  ): { ziel: AnmerkungsZiel & { praefix: string }; breite: number } | null {
    const ziel = blatt?.ziel;
    if (!viewing || !ziel || !blatt.breite) return null;
    const passt =
      ziel.versionKey === viewing.versionKey &&
      ziel.lyr === viewing.lyr &&
      ziel.arrangementId === viewing.arrangementId &&
      !!ziel.praefix?.startsWith(`${ANNO_DRAW_NS}song${viewing.songId}_`);
    return passt
      ? { ziel: ziel as AnmerkungsZiel & { praefix: string }, breite: blatt.breite }
      : null;
  }

  /**
   * **Übernehmen im eigenen Layout** (OSN N7d-2): Ihre Striche kommen über Teil, Zeile und Wort ins gezeigte Blatt
   * (`insBlattUmsetzen`, derselbe Baustein wie „Anmerkungen übernehmen“), ihre Text-Notizen mit Anker. Die eigene Ansicht
   * bleibt – übernommen werden nur Version und Darstellung, die man gerade sieht. Gibt `false` zurück, wenn das Blatt
   * nicht passt oder sich nicht umsetzen lässt: dann der Weg wie bisher, mit ihrer Ansicht. Scheitert das Speichern,
   * bleibt alles, wie es war: keine Einstellung geändert, das Ansehen läuft weiter.
   */
  async function importImEigenenLayout(
    mode: 'merge' | 'replace',
    blatt: { ziel: AnmerkungsZiel | null; breite: number | null } | undefined,
  ): Promise<boolean> {
    if (!viewing) return false;
    const { songId, versionKey, lyr, arrangementId } = viewing;
    const passend = passendesBlatt(blatt);
    if (!passend) return false;
    const { ziel } = passend;
    const am = await insBlattUmsetzen(
      VIEW_NS + levelPrefix(songId, versionKey, lyr, arrangementId),
      ziel,
      passend.breite,
      true,
    );
    if (!am) return false;
    const seiten =
      levelsUnderNamespace(VIEW_NS).find(
        (g) => g.versionKey === versionKey && g.lyr === lyr && g.arrangementId === arrangementId,
      )?.pages ?? [];
    const ergebnis = await anmerkungenKopieren(
      seiten.map((page) => ({
        von: VIEW_NS + songPageKey(songId, versionKey, lyr, page, arrangementId),
        nach: ziel.praefix + page,
      })),
      mode === 'merge' ? 'dazu' : 'ersetzen',
      undefined,
      undefined,
      am.umgesetzt,
    );
    setSyncTick((t) => t + 1);
    if (ergebnis.fehler) {
      showToast('Speichern hat nicht geklappt – nichts übernommen.');
      return true;
    }
    // Nur Version und Darstellung – Spalten, Schrift, Größen bleiben die eigenen.
    setLsSong('ver', songId, versionKey);
    setLsVersion('lyrics', songId, versionKey, lyr ? '1' : '0');
    reloadSettings();
    stopViewing();
    showToast(
      am.uebrig.length
        ? 'Übernommen – an ihren Stellen im Text. Was nicht mehr aufs Blatt passte, blieb weg.'
        : 'Übernommen – an ihren Stellen im Text.',
    );
    return true;
  }

  /** Liste der Teilenden auffrischen – auch still beim initialen Laden des Charts. Nur die jüngste Antwort gilt. */
  function refreshSharers() {
    const nummer = ++listeAnfrage.current;
    setListeFehler(false);
    getSharers(songs.map((x) => x.id))
      .then((list) => {
        if (nummer !== listeAnfrage.current) return;
        setSharers(list);
        setListeGeladen(true);
      })
      .catch(() => {
        if (nummer === listeAnfrage.current) setListeFehler(true);
      });
  }

  /** „Notizen von …" öffnen (Liste beim Öffnen auffrischen). */
  function openSharers() {
    personAbbrechen();
    setPickerPerson(null);
    setShowSharers(true);
    refreshSharers();
  }

  /**
   * Nur die EBENE wechseln – ein anderes Arrangement oder eine andere Version DERSELBEN Person.
   *
   * Von Alwin gewünscht (11.08.2026): Bisher führte der einzige Weg über „Andere Person", also
   * zurück auf Stufe 1 und die Person noch einmal auswählen – obwohl man sie gar nicht wechseln
   * wollte. Bei einem Lied mit mehreren Arrangements ist der Vergleich zweier Ebenen aber genau
   * das, was man im Gottesdienst tut.
   *
   * Es wird **nichts nachgeladen**: Spiegel und Roh-Einstellungen der Person liegen seit
   * `openPersonLevels` bereit und werden erst beim Beenden geräumt. Ein erneuter Abruf wäre eine
   * Anfrage gegen ChurchTools, für die es keinen Anlass gibt (#300).
   */
  function openLevels() {
    if (!viewing) return;
    personAbbrechen();
    setPickerPerson({ id: viewing.id, name: viewing.name });
    setShowSharers(true);
  }

  // Einträge ohne lesbare Ablage sind keine Personen zum Antippen, nur der Anlass für den Hinweis.
  const unlesbareLieder = new Set(sharers.flatMap((p) => p.unlesbar ?? []));
  const sharersStand: 'laedt' | 'da' | 'fehler' = listeFehler
    ? 'fehler'
    : listeGeladen
      ? 'da'
      : 'laedt';

  return {
    viewing,
    pickerPerson,
    setPickerPerson,
    sharers: sharers.filter((p) => !p.unlesbar),
    unlesbareLieder,
    sharersStand,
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
    openSharers,
    openLevels,
    inIhrLayout,
  };
}
