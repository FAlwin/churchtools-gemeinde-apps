import type { ChordProSection, SetlistSong, SongArrangementOption } from '@shared/types/index';
import type { VersionZiel } from '../hooks/useChartEditor';
import { klingendeTonart, type ResolvedVersion } from '../utils/songVersions';
import type { SongSettings } from '../utils/chartSettings';
import { KapoSeite } from './KapoSeite';
import { ChartAppearanceMenu } from './ChartAppearanceMenu';
import { GroessenFarbenFenster } from './GroessenFarbenFenster';
import { KeyPicker } from './KeyPicker';
import { SectionTransposeSheet } from './SectionTransposeSheet';
import { SongMenu, type LiedMenueSeite } from './SongMenu';

/**
 * Welches Overlay offen ist – höchstens eines, deshalb EIN Feld statt fünf Flaggen (#283).
 * `stil` = „Größen und Farben“ (OS4), öffnet aus dem Menü „Aussehen“.
 */
export type ChartOverlay = 'key' | 'capo' | 'sec' | 'appearance' | 'stil' | 'menu' | null;

/**
 * Die Auswahl-Overlays der Lied-Anzeige (#314 – vorher inline in `pages/ChordChart.tsx`).
 *
 * Fünf Blätter, die sich gegenseitig ausschließen: Aussehen, Lied-Menü, Tonart, Kapo und die
 * Abschnitts-Transposition. Sie hier zu bündeln hält die Regel an EINER Stelle, dass immer nur
 * eines offen ist – vorher standen fünf `{overlay === '…' && …}`-Blöcke verstreut im JSX.
 *
 * Ob nach einer Auswahl geschlossen wird, entscheidet jedes Fenster selbst: Tonart schließt; Lied-Menü, Aussehen, Kapo
 * und Abschnitte bleiben bei einer Umstellung offen (das Lied-Menü schließt nur, wenn etwas anderes aufgeht).
 */
interface ChartOverlaysProps {
  overlay: ChartOverlay;
  onOverlay: (o: ChartOverlay) => void;
  song: SetlistSong;
  set: SongSettings;
  /** Klingende Tonart. */
  curKey: string;
  /** Alle Arrangements des Lieds (#320) – zum Umschalten im Lied-Menü. */
  arrangements: SongArrangementOption[];
  /** Arrangement aus dem Ablauf – die Wahl darauf heißt „keine eigene Wahl". */
  ablaufArrangementId: number;
  /** Gegriffene Tonart (Kapo abgezogen). */
  shapeKey: string;
  sections: ChordProSection[];
  versions: ResolvedVersion[];
  currentVersion: ResolvedVersion;
  isOriginal: boolean;
  hasVersions: boolean;
  canEditSong: boolean;
  /** Wann das Lied zuletzt gesungen wurde (ISO) – `null` noch nie, `undefined` unbekannt (30.10.2026). */
  zuletztGesungen?: string | null;
  /** Eine Einstellung des aktiven Lieds ändern. */
  onSetting: (patch: Partial<SongSettings>) => void;
  onSelectVersion: (versionKey: string) => void;
  onSharePdf: () => void;
  onEditCurrent: () => void;
  onOpenFiles: () => void;
  /** Ablauf des Lieds am Blatt einstellen (#1216). */
  onOpenAblauf: () => void;
  /** Stammdaten des Liedes ändern (#322, Schritt 11). */
  onEditSong: () => void;
  onEditNotenblatt: () => void;
  onNewVersion: () => void;
  onDeleteVersion: (v: VersionZiel) => void;
  onRenameVersion: (v: VersionZiel) => void;
  /** „Anmerkungen übernehmen“ (21.12.2026) – nur, wenn es eine Quelle gibt. */
  onAnmerkungenUebernehmen?: () => void;
  /**
   * „Größen und Farben“ (OS4): Stil oder Vorgabe ändern – das Blatt macht vorher die Notizen des offenen Lieds fest,
   * führt `aendern()` aus und liest danach die Einstellungen neu.
   */
  onStilAendern: (aendern: () => void, fuerAlle?: boolean) => void;
  /** Scroll-Modus: kein Spalten-Schalter im Aussehen-Menü (die Rolle hat keine Spalten). */
  ohneSpalten?: boolean;
  /** Scroll-Modus (OS5): ein Kürzel im Lied-Menü springt zu diesem Teil der Rolle. Beim Blättern nicht gesetzt. */
  onSprungZuTeil?: (teil: number) => void;
  /** Die Seite des Lied-Menüs – das Blatt hält sie, damit „‹“ aus Dateien/Ablauf dorthin zurückführt. */
  menueSeite?: LiedMenueSeite;
  onMenueSeite?: (seite: LiedMenueSeite) => void;
}

export function ChartOverlays({
  overlay,
  onOverlay,
  song,
  set,
  curKey,
  shapeKey,
  sections,
  arrangements,
  ablaufArrangementId,
  versions,
  currentVersion,
  isOriginal,
  hasVersions,
  canEditSong,
  zuletztGesungen,
  onSetting,
  onSelectVersion,
  onSharePdf,
  onEditCurrent,
  onOpenFiles,
  onOpenAblauf,
  onEditSong,
  onEditNotenblatt,
  onNewVersion,
  onDeleteVersion,
  onRenameVersion,
  onAnmerkungenUebernehmen,
  onStilAendern,
  ohneSpalten = false,
  onSprungZuTeil,
  menueSeite,
  onMenueSeite,
}: ChartOverlaysProps) {
  const schliessen = () => onOverlay(null);
  /**
   * „‹“ der Fenster, die aus dem Lied-Menü aufgehen (Alwin, 02.11.2026). Tonart und Kapo öffnen NUR dort – der Pfeil
   * führt deshalb immer dorthin zurück, ohne dass sich jemand merken müsste, woher man kam. „Abschnitte transponieren“
   * öffnet seit OS5 nur aus „Tonart wählen“ – sein Pfeil führt dorthin.
   */
  const zumMenue = () => onOverlay('menu');
  const zurTonart = () => onOverlay('key');
  /** „Einzelne Abschnitte“ gibt es nur bei Akkorden mit Teilen – beim Dokument gibt es nichts zu verschieben. */
  const mitAbschnitten = set.viewSource === 'chords' && sections.length > 0;

  if (overlay === 'appearance') {
    return (
      <ChartAppearanceMenu
        fontSize={set.fontSize}
        cols={set.cols}
        onFontSize={(fontSize) => onSetting({ fontSize })}
        onCols={(cols) => onSetting({ cols })}
        onClose={schliessen}
        onGroessenFarben={() => onOverlay('stil')}
        ohneSpalten={ohneSpalten}
      />
    );
  }

  if (overlay === 'stil') {
    return (
      <GroessenFarbenFenster
        song={song}
        set={set}
        sections={sections}
        onSetting={onSetting}
        onStilAendern={onStilAendern}
        onClose={schliessen}
        zurueck={() => onOverlay('appearance')}
      />
    );
  }

  if (overlay === 'menu') {
    return (
      <SongMenu
        song={song}
        set={set}
        curKey={curKey}
        shapeKey={shapeKey}
        sections={sections}
        arrangements={arrangements}
        ablaufArrangementId={ablaufArrangementId}
        versions={versions}
        currentVersion={currentVersion}
        isOriginal={isOriginal}
        hasVersions={hasVersions}
        canEditSong={canEditSong}
        zuletztGesungen={zuletztGesungen}
        onClose={schliessen}
        onOpenKeyPicker={() => onOverlay('key')}
        onOpenCapoPicker={() => onOverlay('capo')}
        onSprungZuTeil={onSprungZuTeil}
        seite={menueSeite}
        onSeite={onMenueSeite}
        onSharePdf={onSharePdf}
        onEditCurrent={onEditCurrent}
        onOpenFiles={onOpenFiles}
        onOpenAblauf={onOpenAblauf}
        onStilAendern={onStilAendern}
        onEditSong={onEditSong}
        onEditNotenblatt={onEditNotenblatt}
        onNewVersion={onNewVersion}
        onDeleteVersion={onDeleteVersion}
        onRenameVersion={onRenameVersion}
        onAnmerkungenUebernehmen={onAnmerkungenUebernehmen}
        onChange={onSetting}
        onSelectVersion={onSelectVersion}
      />
    );
  }

  if (overlay === 'key') {
    return (
      <KeyPicker
        currentKey={curKey}
        defaultKey={klingendeTonart(song, set.versionKey)}
        isCustom={set.key !== null}
        onPick={(k) => {
          onSetting({ key: k });
          schliessen();
        }}
        onReset={() => {
          onSetting({ key: null });
          schliessen();
        }}
        onClose={schliessen}
        zurueck={zumMenue}
        abschnitte={
          mitAbschnitten
            ? { aktiv: Object.keys(set.secShift).length, onOpen: () => onOverlay('sec') }
            : undefined
        }
      />
    );
  }

  if (overlay === 'capo') {
    return (
      <KapoSeite
        capo={set.capo}
        shapeKey={shapeKey}
        soundingKey={curKey}
        // Seit OS5 −/+: Der Bund wirkt sofort, das Fenster bleibt offen.
        onPick={(c) => onSetting({ capo: c })}
        onAlleAendern={(aendern) => onStilAendern(aendern, true)}
        onClose={schliessen}
        zurueck={zumMenue}
      />
    );
  }

  if (overlay === 'sec') {
    return (
      <SectionTransposeSheet
        sections={sections}
        value={set.secShift}
        onChange={(index, semitones) => {
          // Eine Verschiebung von 0 wird ENTFERNT, nicht als 0 gespeichert: Sonst wüchse die
          // Einstellung mit jedem Hin-und-Her, und die gespeicherte Form unterschiede sich von der
          // eines Lieds, an dem nie etwas verstellt wurde.
          const nextShift = { ...set.secShift };
          if (semitones === 0) delete nextShift[index];
          else nextShift[index] = semitones;
          onSetting({ secShift: nextShift });
        }}
        onReset={() => onSetting({ secShift: {} })}
        onClose={schliessen}
        zurueck={zurTonart}
      />
    );
  }

  return null;
}
