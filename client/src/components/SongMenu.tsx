/**
 * Lied-Menü der Chart-Ansicht (#198 – vorher inline in `pages/ChordChart.tsx`, ~190 Zeilen JSX).
 *
 * **Ein Fenster in der Mitte** wie alle ChurchTools-Fenster (29.10.2026). **Seit OS5 (Bühne/OnSong, Alwin 18.12.2026)
 * Variante B3 „Kacheln mit Ablauf-Leiste“** aus Entwurf 4 – vorher bis zu 14 gleich aussehende Zeilen in sechs Gruppen,
 * Spielen und Bearbeiten vermischt:
 *
 * - **Zuletzt gesungen** (wie bisher, nur mit Statistik).
 * - **Drei Kacheln:** Tonart (öffnet „Tonart wählen“ mit „Einzelne Abschnitte“) · Kapo · Arrangement (öffnet
 *   „Arrangement & Version“; nur eine Auskunft, wenn es dort nichts zu wählen gibt). Am Handy steht Arrangement unter
 *   Tonart und Kapo über die volle Breite.
 * - **Ablauf** als Kürzel-Leiste – ein Tipp springt beim Scrollen zum Teil (`ablaufChips`). „Mehr ›“ öffnet die Seite
 *   „Ablauf“: dort „Auf meinem Blatt“ (persönlich, je Lied; sonst die Vorgabe aus Einstellungen) und **„Ablauf ändern …“ – nur hier** (#1216; bis
 *   OS5 unter „Bearbeiten“). Ohne eigenen Ablauf heißt die Leiste „Teile · kein eigener Ablauf“, die Seite bietet
 *   „Ablauf anlegen …“.
 * - **Anzeige** als eine Reihe mit ALLEN Arten des Lieds: Akkorde & Text · Nur Text · je Datei (PDF/Bild). Bis OS5 lagen
 *   mehrere Dateien auf einer eigenen Unterseite.
 * - Unten **„Als PDF teilen“** und **„Bearbeiten ›“** (Notenblatt, eigene Version, Dateien, Lied und Arrangements – nur
 *   mit Bearbeitungsrecht).
 *
 * Eine Unterseite, auf der nur EIN Punkt stünde, entfällt.
 *
 * **Eine Umstellung lässt das Menü offen** (Alwin, 28.12.2026, Muster Pages/Keynote): Anzeige, „Auf meinem Blatt“,
 * Arrangement und Version – man bleibt auf derselben Seite und sieht den neuen Stand. Er war mehrmals stutzig, weil das
 * Menü nach einer Auswahl weg war. **Von selbst schließt** es nur, wenn etwas anderes aufgeht (Tonart, Kapo, Editor,
 * Dateien, Teilen …) oder ein Kürzel zum Teil springt – dort verdeckte es die Stelle. Das erledigt `pick`; die
 * Rückrufe hier müssen sich um das Schließen nicht kümmern. Sonst schließt man es selbst (X, daneben, Escape).
 */
import { useState, type ReactNode } from 'react';
import type { SetlistSong, ChordProSection, SongArrangementOption } from '@shared/types/index';
import type { SongSettings } from '../utils/chartSettings';
import { Icon } from '@ui/icons/icons';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Segment } from '@ui/bedienung/Segment';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { WertKachel } from '@ui/bedienung/WertKachel';
import { Schalter } from '@ui/bedienung/Schalter';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { AuswahlFenster } from '@ui/bedienung/OptionWaehlen';
import type { VersionZiel } from '../hooks/useChartEditor';
import { KuerzelLeiste } from '@ui/lied/KuerzelLeiste';
import { hasStoredNotesForLevel as hasOwnNotes } from '../utils/annotationKeys';
import { fmtPlayDate } from '@ui/lied/songFilter';
import { parseChordPro, parseMetadata } from '@shared/lieder/chordpro';
import { klingendeTonart, versionText } from '../utils/songVersions';
import { ABLAUF_ANZEIGEN, setAblaufJeLied, setEigeneImBlatt } from '../utils/eigenerAblauf';
import { useAblaufJeLied, useEigeneImBlatt, useEigenerAblauf } from '../hooks/useEigenerAblauf';
import { ablaufChips } from '../utils/teilFuerTeil';
import styles from './SongMenu.module.scss';

/** Eine wählbare Fassung des Lieds (Original oder benannte Version). */
interface VersionChoice {
  key: string;
  name: string;
}

interface SongMenuProps {
  song: SetlistSong;
  set: SongSettings;
  /** Klingende Tonart, wie sie in der Kachel „Tonart“ steht. */
  curKey: string;
  /** Gegriffene Tonart (Kapo abgezogen) – „Bund 2 · Griff F“ in der Kachel „Kapo“. */
  shapeKey: string;
  /** Abschnitte des angezeigten Textes – ohne sie gibt es nichts zu teilen. */
  sections: ChordProSection[];
  /** Alle Arrangements des Lieds (#320). Bei nur einem gibt es nichts umzuschalten. */
  arrangements: SongArrangementOption[];
  /** Arrangement, das im ABLAUF steht – die Wahl darauf bedeutet „keine eigene Wahl". */
  ablaufArrangementId: number;
  versions: VersionChoice[];
  currentVersion: VersionChoice;
  isOriginal: boolean;
  hasVersions: boolean;
  canEditSong: boolean;
  /**
   * Wann das Lied zuletzt gesungen wurde (ISO, Lied-Statistik aus ChurchTools) – graue Zeile ganz oben (Alwin,
   * 30.10.2026). `null` = noch nie; `undefined` = unbekannt (kein Recht, lädt, Fehler) → keine Zeile.
   */
  zuletztGesungen?: string | null;
  /** Die gezeigte Seite, vom Blatt gehalten (sonst hält das Menü sie selbst). */
  seite?: LiedMenueSeite;
  onSeite?: (seite: LiedMenueSeite) => void;
  /**
   * Ein Tipp auf ein Kürzel der Ablauf-Leiste: zu diesem Teil der Rolle springen (`AblaufChip.teil`). Nur beim
   * Scrollen – beim Blättern fehlt es, die Kürzel sind dann nur eine Anzeige.
   */
  onSprungZuTeil?: (teil: number) => void;
  onClose: () => void;
  onOpenKeyPicker: () => void;
  onOpenCapoPicker: () => void;
  onSharePdf: () => void;
  onEditCurrent: () => void;
  /** Dateien des Arrangements verwalten (#321) – nur für Berechtigte. */
  onOpenFiles: () => void;
  /** Ablauf am Blatt einstellen (#1216) – nur für Berechtigte, steht auf der Seite „Ablauf“. */
  onOpenAblauf: () => void;
  /**
   * Eine Einstellung ändern, die den Satz des Blatts verschiebt: erst Notizen und Striche festmachen, dann ändern
   * (OSN, wie „Größen und Farben“) – hier für „Eigene Einträge auch im Blatt“.
   */
  onStilAendern: (aendern: () => void, fuerAlle?: boolean) => void;
  /** Stammdaten des Liedes ändern (#322, Schritt 11) – nur für Berechtigte. */
  onEditSong: () => void;
  /** Das ORIGINAL-Notenblatt des gezeigten Arrangements bearbeiten (#1231) – nur für Berechtigte. */
  onEditNotenblatt: () => void;
  onNewVersion: () => void;
  /**
   * Eine Version löschen bzw. umbenennen – über das „⋯“ ihrer Zeile in der Versionsliste (Alwin, 21.12.2026: direkt
   * dort, nicht erst nach dem Auswählen; beim Original nicht). Es muss nicht die gezeigte sein.
   */
  onDeleteVersion: (v: VersionZiel) => void;
  onRenameVersion: (v: VersionZiel) => void;
  /**
   * „Anmerkungen übernehmen“ (21.12.2026) – nur gesetzt, wenn es eine andere Version, Darstellung oder Datei dieses
   * Lieds mit eigenen Anmerkungen gibt. Fehlt er, steht der Eintrag nicht da.
   */
  onAnmerkungenUebernehmen?: () => void;
  onChange: (patch: Partial<SongSettings>) => void;
  onSelectVersion: (versionKey: string) => void;
}

/** Die Seiten des Lied-Menüs – `start` ist die Übersicht. */
export type LiedMenueSeite = 'start' | 'ablauf' | 'version' | 'bearbeiten';
type Seite = LiedMenueSeite;

/** Eine Zeile im Fenster: links der Name, rechts Wert, Haken, Symbol oder „›“ zur Unterseite. */
function Zeile({
  children,
  rechts,
  an = false,
  weiter = false,
  schalter,
  gesperrt = false,
  onClick,
}: {
  children: ReactNode;
  rechts?: ReactNode;
  /** Gewählt: blau mit Haken. */
  an?: boolean;
  /** Führt in eine Unterseite („›“). */
  weiter?: boolean;
  /** Ein- und Ausschalten: Stand des Schalters rechts – die ganze Zeile ist der Knopf. */
  schalter?: boolean;
  gesperrt?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${styles.zeile}${an ? ` ${styles.an}` : ''}`}
      aria-pressed={schalter}
      disabled={gesperrt}
      onClick={onClick}
    >
      <span className={styles.name}>{children}</span>
      {rechts}
      {an && <Icon name="check" size={16} className={styles.haken} />}
      {weiter && <Icon name="chev-right" size={16} className={styles.weiter} />}
      {schalter !== undefined && <Schalter an={schalter} />}
    </button>
  );
}

/** Ein Wert rechts in der Zeile. */
function Wert({ children }: { children: ReactNode }) {
  return <span className={styles.wert}>{children}</span>;
}

function Gruppe({
  titel,
  neben,
  rechts,
  children,
}: {
  titel: string;
  /** Kleiner Zusatz hinter dem Titel („· Wie im Text“). */
  neben?: string;
  /** Rechts in der Titelzeile („Mehr ›“). */
  rechts?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={styles.gruppe} aria-label={titel}>
      <div className={styles.gruppenTitel}>
        <span>
          {titel}
          {neben && <span className={styles.neben}> · {neben}</span>}
        </span>
        {rechts}
      </div>
      {children}
    </section>
  );
}

/** Was „Anzeige“ zeigt: Akkorde & Text, Nur Text oder eine Datei (`datei-<ID>`, der Segment-Wert ist Text). */
type Anzeige = 'akkorde' | 'text' | `datei-${number}`;

export function SongMenu({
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
  onSprungZuTeil,
  seite: gehalteneSeite,
  onSeite,
  onClose,
  onOpenKeyPicker,
  onOpenCapoPicker,
  onSharePdf,
  onEditCurrent,
  onOpenFiles,
  onOpenAblauf,
  onStilAendern,
  onEditSong,
  onEditNotenblatt,
  onNewVersion,
  onDeleteVersion,
  onRenameVersion,
  onAnmerkungenUebernehmen,
  onChange,
  onSelectVersion,
}: SongMenuProps) {
  /** Die Version, deren „⋯“ offen ist – `null` = zu. */
  const [versionMenue, setVersionMenue] = useState<VersionZiel | null>(null);
  // Hält das Blatt die Seite (`seite`/`onSeite`), führt „‹“ aus einem Fenster, das von einer Unterseite aufging
  // (Dateien, Ablauf ändern …), dorthin zurück – sonst ginge die Seite verloren, weil das Menü dazwischen zu ist.
  const [eigeneSeite, setEigeneSeite] = useState<Seite>('start');
  const seite = gehalteneSeite ?? eigeneSeite;
  const setSeite = onSeite ?? setEigeneSeite;
  // Was DIESES Blatt zeigt (eigene Wahl, sonst Vorgabe), die eigene Wahl allein und die Vorgabe aus Einstellungen.
  const ablaufAnzeige = useEigenerAblauf(song.id);
  const ablaufEigene = useAblaufJeLied(song.id);
  const ablaufVorgabe = useEigenerAblauf();
  const eigeneImBlatt = useEigeneImBlatt();
  /**
   * Für alles, was **etwas anderes öffnet** (oder zu einer Stelle springt): schließen, dann handeln. Eine bloße
   * Umstellung ruft ihren Rückruf direkt auf, das Menü bleibt offen – siehe Kopfkommentar.
   *
   * ⚠️ **Erst schließen, DANN handeln.** Die umgekehrte Reihenfolge war lange harmlos, weil jedes
   * Overlay seine eigene Boolean-Flagge hatte. Seit alle Overlays EIN Zustandsfeld teilen (#283)
   * würde ein `onClose()` nach der Aktion deren `setOverlay(...)` sofort wieder auf `null` setzen –
   * „Transponieren" schloss dann das Menü, ohne die Tonart-Auswahl zu öffnen. Aufgefallen ist das
   * erst beim Durchklicken im Browser: Build, Lint und alle 672 Tests waren grün.
   */
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };
  const showsChords = set.viewSource === 'chords';

  // ── Was es gibt ──
  /** Auch beim Dokument (07.10.2026): Geteilt wird, was das Lied zeigt. */
  const mitTeilen = !showsChords || sections.length > 0;
  const mitBearbeiten = canEditSong && showsChords;
  const mitArrangements = arrangements.length > 1;
  /**
   * Die Wahl selbst, nicht `song.arrangementId`: Das Lied wird erst ersetzt, wenn das andere Arrangement geladen ist –
   * Haken und Kachel müssen aber sofort stimmen, das Menü bleibt ja offen. Gibt es das gemerkte Arrangement nicht mehr,
   * gilt das gezeigte.
   */
  const gewaehltesArrangement =
    arrangements.find((a) => a.arrangementId === (set.arrangementId ?? ablaufArrangementId))
      ?.arrangementId ?? song.arrangementId;
  const mitVersionen = showsChords && (hasVersions || canEditSong);
  const dokumente = song.documents;
  const abschnitteAktiv = Object.keys(set.secShift).length;
  /**
   * Ablauf und Teile der gezeigten Fassung – dieselbe Regel wie das Blatt (`teileImFlow` in `ablaufChips`): Ein
   * vertippter Flow ohne passenden Teil zählt nicht als eigener Ablauf.
   */
  const ablaufText = showsChords ? versionText(song, set.versionKey) : '';
  const ablauf = showsChords
    ? ablaufChips(parseChordPro(ablaufText), parseMetadata(ablaufText).flow, ablaufAnzeige)
    : { eigener: false, chips: [] };
  const eigenerAblauf = ablauf.eigener;
  const ablaufWahl = ABLAUF_ANZEIGEN.find((a) => a.value === ablaufAnzeige) ?? ABLAUF_ANZEIGEN[0];
  /** Ein Tipp aufs Kürzel springt – nur beim Scrollen, und erst nach dem Schließen (#283). */
  const sprung = onSprungZuTeil
    ? (i: number) => {
        const { teil } = ablauf.chips[i];
        if (teil !== null) pick(() => onSprungZuTeil(teil))();
      }
    : undefined;
  const kuerzel = ablauf.chips.map((c) => ({ ...c, eigen: c.teil === null }));
  const leiste = (
    <>
      <KuerzelLeiste
        kuerzel={kuerzel}
        onTipp={sprung}
        ariaLabel={eigenerAblauf ? 'Ablauf' : 'Teile'}
      />
      <p className={styles.hinweis}>
        {sprung ? 'Tippen springt zum Teil.' : 'Springen geht bei der Liedansicht „Scrollen“.'}
      </p>
    </>
  );

  if (seite === 'ablauf') {
    return (
      <Fenster titel="Ablauf" zurueck={() => setSeite('start')} onClose={onClose}>
        {eigenerAblauf ? (
          <>
            <Gruppe titel="Dieses Lied">{leiste}</Gruppe>
            <Gruppe titel="Auf meinem Blatt">
              {/* Je Lied (Alwin, 18.12.2026, #1406): „Vorgabe“ folgt Einstellungen „Eigener Ablauf“, die drei Stufen
                  gelten nur für dieses Lied. */}
              <Zeile
                an={ablaufEigene === null}
                onClick={() => {
                  if (ablaufEigene !== null) onStilAendern(() => setAblaufJeLied(song.id, null));
                }}
              >
                Vorgabe
                <span className={styles.unterzeile}>
                  {ABLAUF_ANZEIGEN.find((a) => a.value === ablaufVorgabe)?.label} – aus
                  Einstellungen
                </span>
              </Zeile>
              {ABLAUF_ANZEIGEN.map((a) => (
                <Zeile
                  key={a.value}
                  an={a.value === ablaufEigene}
                  onClick={() => {
                    if (a.value !== ablaufEigene)
                      onStilAendern(() => setAblaufJeLied(song.id, a.value));
                  }}
                >
                  {a.label}
                </Zeile>
              ))}
              <p className={styles.hinweis}>
                Gilt nur für dieses Lied – nur für dich, auf allen deinen Geräten. Für alle anderen
                Lieder gilt die Vorgabe aus Einstellungen „Eigener Ablauf“.
              </p>
            </Gruppe>
            {/* Nur, wenn dieses Lied eigene Einträge hat. Bleibt offen: Ein Schalter ist keine Auswahl. */}
            {kuerzel.some((k) => k.eigen) && (
              <Gruppe titel="Eigene Einträge">
                <Zeile
                  schalter={eigeneImBlatt}
                  gesperrt={ablaufAnzeige !== 'gesungen'}
                  onClick={() => onStilAendern(() => setEigeneImBlatt(!eigeneImBlatt), true)}
                >
                  Eigene Einträge auch im Blatt
                  <span className={styles.unterzeile}>
                    {ablaufAnzeige === 'gesungen'
                      ? 'Als schmale Zeile – gilt für alle deine Lieder'
                      : 'Geht nur mit „Wie gesungen“'}
                  </span>
                </Zeile>
              </Gruppe>
            )}
            {mitBearbeiten && (
              <Gruppe titel="Für alle">
                <Zeile onClick={pick(onOpenAblauf)}>
                  Ablauf ändern …
                  <span className={styles.unterzeile}>
                    Reihenfolge der Teile – gilt für alle, die das Lied sehen
                  </span>
                </Zeile>
              </Gruppe>
            )}
          </>
        ) : (
          <>
            <Gruppe titel="Teile dieses Lieds">
              <KuerzelLeiste kuerzel={kuerzel} onTipp={sprung} ariaLabel="Teile" />
              <p className={styles.hinweis}>
                Das Lied hat noch keinen eigenen Ablauf. Die Teile stehen so, wie sie im Text
                vorkommen.
              </p>
            </Gruppe>
            {mitBearbeiten && (
              <Gruppe titel="Für alle">
                <Zeile onClick={pick(onOpenAblauf)}>
                  Ablauf anlegen …
                  <span className={styles.unterzeile}>
                    Reihenfolge festlegen, z. B. Chorus nach jedem Vers
                  </span>
                </Zeile>
              </Gruppe>
            )}
          </>
        )}
      </Fenster>
    );
  }

  if (seite === 'bearbeiten') {
    return (
      <Fenster titel="Bearbeiten" zurueck={() => setSeite('start')} onClose={onClose}>
        {/* Der Text des Liedes – das Original des gezeigten Arrangements (#1231). Derselbe Baustein wie im
            Stammdaten-Fenster (`OriginalNotenblatt`). Beim Dokument gibt es keinen Editor. */}
        {mitBearbeiten && (
          <Zeile
            onClick={pick(onEditNotenblatt)}
            rechts={<Icon name="pencil" size={16} className={styles.symbol} />}
          >
            Notenblatt bearbeiten
            <span className={styles.unterzeile}>Text des Liedes</span>
          </Zeile>
        )}
        {/* Die eigene Fassung: am Original eine neue anlegen, an einer Version diese bearbeiten. */}
        {mitBearbeiten &&
          (isOriginal ? (
            <Zeile
              onClick={pick(onEditCurrent)}
              rechts={<Icon name="plus" size={16} className={styles.symbol} />}
            >
              Eigene Version anlegen
            </Zeile>
          ) : (
            <Zeile onClick={pick(onEditCurrent)} rechts={<Wert>{currentVersion.name}</Wert>}>
              Version bearbeiten
            </Zeile>
          ))}
        {/* Dateien des Arrangements (#321) – auch bei einem Dokument: Wer ein PDF ansieht, will genau dort ein neues
            hochladen können. */}
        <Zeile
          onClick={pick(onOpenFiles)}
          rechts={<Icon name="anhang" size={16} className={styles.symbol} />}
        >
          Dateien verwalten
        </Zeile>
        {/* Stammdaten (#322, Schritt 11) – seit #1231 „Lied und Arrangements …“ mit Untertitel. */}
        <Zeile
          onClick={pick(onEditSong)}
          rechts={<Icon name="info" size={16} className={styles.symbol} />}
        >
          Lied und Arrangements …
          <span className={styles.unterzeile}>Name, Tonart, Autor, CCLI</span>
        </Zeile>
      </Fenster>
    );
  }

  if (seite === 'version') {
    return (
      <Fenster
        titel={
          mitArrangements && mitVersionen
            ? 'Arrangement & Version'
            : mitArrangements
              ? 'Arrangement'
              : 'Version'
        }
        zurueck={() => setSeite('start')}
        onClose={onClose}
      >
        {/* Arrangement (#320) – NUR bei mehr als einem. Steht VOR der Version, weil es die größere
            Klammer ist: Die Versionen sind ChordPro-Dateien innerhalb eines Arrangements.
            Der Wechsel gilt **nur für mich**; in ChurchTools wird nichts geändert. Deshalb steht
            hier auch kein Hinweis auf ein Speichern – es gibt keines. */}
        {mitArrangements && (
          <Gruppe titel="Arrangement">
            {arrangements.map((a) => (
              <Zeile
                key={a.arrangementId}
                an={a.arrangementId === gewaehltesArrangement}
                // Das Arrangement aus dem Ablauf wird als „keine Wahl" gespeichert, nicht als seine Nummer:
                // Ändert das Team den Ablauf später, folgt die App wieder – statt an einer Nummer
                // festzuhalten, die einmal die richtige war.
                onClick={() =>
                  onChange({
                    arrangementId: a.arrangementId === ablaufArrangementId ? null : a.arrangementId,
                  })
                }
              >
                {a.arrangementName}
              </Zeile>
            ))}
          </Gruppe>
        )}
        {mitVersionen && (
          <Gruppe titel="Version">
            {versions.map((v) => {
              const zeile = (
                <Zeile
                  key={v.key}
                  // Die GEZEIGTE Version: Kennt ein anderes Arrangement die gemerkte nicht, gilt das Original.
                  an={currentVersion.key === v.key}
                  onClick={() => onSelectVersion(v.key)}
                >
                  {v.name}
                  {(hasOwnNotes(song.id, v.key, false, song.arrangementId) ||
                    hasOwnNotes(song.id, v.key, true, song.arrangementId)) && (
                    <Icon name="pencil" size={12} className={styles.notiz} />
                  )}
                </Zeile>
              );
              // Das Original lässt sich weder umbenennen noch löschen – nur eigene Versionen bekommen ein „⋯“.
              if (!canEditSong || v.key === 'original') return zeile;
              return (
                <div key={v.key} className={styles.zeileMitKnopf}>
                  {zeile}
                  <ZeilenKnopf
                    label={`„${v.name}“: mehr`}
                    title="Umbenennen oder löschen"
                    onClick={() => setVersionMenue({ key: v.key, name: v.name })}
                  >
                    <Icon name="mehr" size={16} />
                  </ZeilenKnopf>
                </div>
              );
            })}
            {canEditSong && (
              <Zeile
                onClick={pick(onNewVersion)}
                rechts={<Icon name="plus" size={16} className={styles.symbol} />}
              >
                Neue Version…
              </Zeile>
            )}
          </Gruppe>
        )}
        {versionMenue && (
          <AuswahlFenster
            titel={`„${versionMenue.name}“`}
            optionen={[
              {
                label: 'Umbenennen …',
                symbol: <Icon name="pencil" size={18} />,
                onClick: () => {
                  setVersionMenue(null);
                  pick(() => onRenameVersion(versionMenue))();
                },
              },
              {
                label: 'Löschen …',
                symbol: <Icon name="trash" size={18} />,
                onClick: () => {
                  setVersionMenue(null);
                  pick(() => onDeleteVersion(versionMenue))();
                },
              },
            ]}
            onClose={() => setVersionMenue(null)}
          />
        )}
      </Fenster>
    );
  }

  // ── Übersicht ──
  const arrangementName =
    arrangements.find((a) => a.arrangementId === gewaehltesArrangement)?.arrangementName ||
    song.arrangementName;
  const anzeige: Anzeige =
    set.viewSource === 'chords' ? (set.lyricsOnly ? 'text' : 'akkorde') : `datei-${set.viewSource}`;
  /** Eigene Notizen in einer Anzeige – ein kleiner Stift neben dem Namen (wie bisher in den Zeilen). */
  const notizStift = (lyr: boolean) =>
    hasOwnNotes(song.id, set.versionKey, lyr, song.arrangementId) ? (
      <Icon name="pencil" size={12} className={styles.notiz} />
    ) : null;
  const anzeigen: { value: Anzeige; label: ReactNode; name: string }[] = [
    {
      value: 'akkorde',
      label: <>Akkorde &amp; Text{notizStift(false)}</>,
      name: 'Akkorde & Text',
    },
    {
      value: 'text',
      label: <>Nur Text{notizStift(true)}</>,
      name: 'Nur Text',
    },
    ...dokumente.map((d) => ({
      value: `datei-${d.fileId}` as const,
      label: (
        <>
          <Icon name={d.type === 'pdf' ? 'dokument' : 'bild'} size={14} />
          <span className={styles.dateiName}>{d.name}</span>
        </>
      ),
      name: d.name,
    })),
  ];
  const anzeigeWaehlen = (wert: Anzeige) =>
    onChange(
      wert === 'akkorde'
        ? { viewSource: 'chords', lyricsOnly: false }
        : wert === 'text'
          ? { viewSource: 'chords', lyricsOnly: true }
          : { viewSource: Number(wert.slice('datei-'.length)) },
    );

  return (
    <Fenster titel={song.title} onClose={onClose}>
      {zuletztGesungen !== undefined && (
        <div className={styles.zuletzt}>
          <span>Zuletzt gesungen</span>
          <span>{zuletztGesungen ? fmtPlayDate(zuletztGesungen) : 'noch nie'}</span>
        </div>
      )}
      <div className={styles.kacheln}>
        <WertKachel
          titel="Tonart"
          wert={curKey}
          aktiv
          unter={
            abschnitteAktiv > 0
              ? `${abschnitteAktiv} Abschn. verschoben`
              : set.key === null
                ? 'Original'
                : `Original ${klingendeTonart(song, set.versionKey)}`
          }
          // Ein PDF/Bild lässt sich nicht transponieren – dort ist die Tonart nur eine Auskunft (wie bisher ohne
          // „Transponieren“).
          onClick={showsChords ? pick(onOpenKeyPicker) : undefined}
        />
        <WertKachel
          titel="Kapo"
          wert={set.capo > 0 ? set.capo : '–'}
          aktiv={set.capo > 0}
          unter={set.capo > 0 ? `Bund ${set.capo} · Griff ${shapeKey}` : 'ohne Kapo'}
          onClick={pick(onOpenCapoPicker)}
        />
        <WertKachel
          titel="Arrangement"
          wert={arrangementName}
          klein
          unter={mitVersionen ? `Version: ${currentVersion.name}` : undefined}
          onClick={mitArrangements || mitVersionen ? () => setSeite('version') : undefined}
        />
      </div>

      {ablauf.chips.length > 0 && (
        <Gruppe
          titel={eigenerAblauf ? 'Ablauf' : 'Teile'}
          neben={eigenerAblauf ? ablaufWahl.label : 'kein eigener Ablauf'}
          rechts={
            eigenerAblauf || mitBearbeiten ? (
              <TextKnopf kompakt onClick={() => setSeite('ablauf')}>
                Mehr ›
              </TextKnopf>
            ) : undefined
          }
        >
          {leiste}
        </Gruppe>
      )}

      {/* „Anmerkungen übernehmen ›“ rechts neben „Anzeige“ (Platz A1, Alwin 21.12.2026) – nur wenn es eine andere
          Version oder Datei mit eigenen Anmerkungen gibt und Akkorde gezeigt werden. Nicht unter „Bearbeiten“: es sind
          die eigenen Anmerkungen, dafür braucht es kein Bearbeiten-Recht. */}
      <Gruppe
        titel="Anzeige"
        rechts={
          onAnmerkungenUebernehmen && showsChords ? (
            <TextKnopf kompakt onClick={pick(onAnmerkungenUebernehmen)}>
              Anmerkungen übernehmen ›
            </TextKnopf>
          ) : undefined
        }
      >
        <Segment
          value={anzeige}
          options={anzeigen}
          onChange={anzeigeWaehlen}
          ariaLabel="Anzeige"
          className={styles.anzeige}
        />
      </Gruppe>

      {(mitTeilen || canEditSong) && (
        <div className={styles.knoepfe}>
          {mitTeilen && (
            <FensterKnopf art="zweit" onClick={pick(onSharePdf)}>
              <Icon name="share" size={16} />
              Als PDF teilen
            </FensterKnopf>
          )}
          {canEditSong && (
            <FensterKnopf art="zweit" onClick={() => setSeite('bearbeiten')}>
              Bearbeiten
              <Icon name="chev-right" size={16} />
            </FensterKnopf>
          )}
        </div>
      )}
    </Fenster>
  );
}

/** Das Fenster um jede Seite – in der Mitte, Kopf mit Titel (und „‹“ auf Unterseiten), unten „Schließen“. */
function Fenster({
  titel,
  zurueck,
  onClose,
  children,
}: {
  titel: string;
  zurueck?: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Sheet title={titel} onClose={onClose} knoepfe={null} zurueck={zurueck}>
      <div className={styles.liste}>{children}</div>
    </Sheet>
  );
}
