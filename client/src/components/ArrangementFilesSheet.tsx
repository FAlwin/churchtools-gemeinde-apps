/**
 * „Dateien" – die Dateien eines Arrangements sehen, herunterladen, hinzufügen und löschen (#321).
 *
 * **Die Liste ist flach und zeigt alles** (Entscheidung Alwin, 11.08.2026): das Original-ChordPro,
 * die von der App verwalteten Versionen, PDFs und Bilder – und alles Übrige, das die App bisher
 * nirgends anzeigte (`.docx`, `.mp3`). Die Art bestimmt nur das Symbol und den Zusatz; sie sortiert
 * nichts und schützt nichts.
 *
 * **Eigene Knöpfe je Zeile, und das ist Absicht:** Die Zeile selbst lädt herunter, der Stift benennt um
 * (31.10.2026), der Papierkorb rechts löscht. Ein Löschen als Wischgeste wäre auf einem Notenpult im
 * Gottesdienst zu leicht ausgelöst – dort wischt man zum Umblättern.
 *
 * Die Texte je Art und die Prüfung vor dem Hochladen liegen in `utils/dateiVerwaltung`: Sie sind rein
 * und damit prüfbar, und der Wortlaut der Rückfrage ist bei einer flachen Liste die einzige Bremse.
 */
import { useRef } from 'react';
import type { ArrangementFileEntry } from '@shared/types/index';
import { DATEI_SYMBOL, dateiZeilen } from '../utils/dateiVerwaltung';
import { Sheet } from '@ui/fenster/Sheet';
import { Icon } from '@ui/icons/icons';
import styles from '../pages/ChordChart.module.scss';

interface ArrangementFilesSheetProps {
  /** Name des Arrangements – steht im Titel, damit klar ist, WESSEN Dateien man sieht. */
  arrangementName: string | null;
  files: ArrangementFileEntry[];
  laedt: boolean;
  /**
   * Der Abruf ist **angehalten**, weil der Server nicht erreichbar ist.
   *
   * Beim Durchklicken aufgefallen (11.08.2026, gemessen): Schlägt der Abruf fehl und gilt die App als
   * offline, hält React Query den nächsten Versuch an – der Zustand bleibt „lädt", ohne dass je ein
   * Fehler entsteht. Ohne diesen Fall stand hier **endlos** „Dateien werden geladen …": eine Anzeige,
   * die etwas verspricht, das gerade gar nicht passiert.
   */
  angehalten: boolean;
  /** Fehlermeldung, falls die Liste nicht geladen werden konnte. */
  fehler: string | null;
  /** Läuft gerade ein Upload? Dann ist der Knopf beschäftigt statt anklickbar. */
  laedtHoch: boolean;
  /**
   * Aus CCLI SongSelect holen anbieten? (#322)
   *
   * `null`, wenn nicht: keine SongSelect-Lizenz der Gemeinde, oder das Lied hat keine CCLI-Nummer.
   * Ein Knopf, der ohne beides immer scheitert, ist schlimmer als keiner.
   *
   * `nurLiedtext` (#1262): SongSelect hat für das Lied keine Akkorde, aber den Text – dann heißt der Eintrag „Liedtext aus
   * SongSelect holen …“ statt „Notenblatt …“ (gleiche Bedingungen, anderes Format). Unbekannt oder `false` = Notenblatt.
   *
   * `hatAkkordblatt` (#1285): `false` = SongSelect hat für das Lied kein Akkordblatt (PDF) – dann fehlt dieser Eintrag
   * (er führte nur zu einer Fehlermeldung). Nur ein ausdrückliches `false` blendet aus; unbekannt/ladend = anbieten.
   */
  songSelect: {
    songNumber: number;
    laeuft: boolean;
    nurLiedtext?: boolean;
    hatAkkordblatt?: boolean;
  } | null;
  onDownload: (file: ArrangementFileEntry) => void;
  onUpload: (datei: File) => void;
  onDelete: (file: ArrangementFileEntry) => void;
  /** Umbenennen – öffnet das Fenster „Datei umbenennen“ (31.10.2026). */
  onRename: (file: ArrangementFileEntry) => void;
  onSongSelect: () => void;
  /** „Akkordblatt (PDF) aus SongSelect holen …“ – öffnet das Fenster (#1223). */
  onAkkordblatt: () => void;
  onClose: () => void;
  /** „‹“ – zurück ins Lied-Menü, aus dem „Dateien verwalten“ aufging (02.11.2026). */
  zurueck?: () => void;
}

export function ArrangementFilesSheet({
  arrangementName,
  files,
  laedt,
  angehalten,
  fehler,
  laedtHoch,
  songSelect,
  onDownload,
  onUpload,
  onDelete,
  onRename,
  onSongSelect,
  onAkkordblatt,
  onClose,
  zurueck,
}: ArrangementFilesSheetProps) {
  const dateiFeld = useRef<HTMLInputElement>(null);
  /** Die Liste ist erst dann echt, wenn nichts dazwischenkommt – sonst hätte „hinzufügen" kein Ziel. */
  const listeDa = !laedt && !angehalten && !fehler;

  /**
   * Aus SongSelect holen wird **nur angeboten, wenn noch kein Notenblatt da ist** (Entscheidung
   * Alwin, 11.08.2026).
   *
   * Warum: Liegt schon ein ChordPro im Arrangement, ersetzt der Knopf es durch dasselbe – er tut
   * also nichts und lädt trotzdem zum Drücken ein. Genau das ist passiert: Alwin hat ihn bei einem
   * Lied gedrückt, das längst ein Blatt hatte, und danach zu Recht gefragt, wofür das gut sei.
   *
   * Ein Knopf, der im Normalfall nichts bewirkt, macht die Liste nicht reicher, sondern unklarer.
   * Zum Auffrischen bleibt der Weg über ChurchTools – dort gehört er hin, denn er ist selten.
   */
  const hatNotenblatt = files.some((f) => f.kind === 'chordpro-original');

  /**
   * Die beiden Wege zu SongSelect – **ein Knopf-Element für beide** (kein zweiter roher Knopf, die Obergrenze in
   * `ui/design/bedienKnoepfe.test.ts` darf nicht steigen).
   *  - **Notenblatt** (#322): nur, wenn noch keines da ist (s. o.).
   *  - **Akkordblatt (PDF)** (#1223): kommt DAZU und ersetzt nichts – deshalb auch dann, wenn schon ein Notenblatt da ist
   *    (das Notenblatt-Holen würde dann dasselbe nur noch einmal holen, das PDF ist etwas Neues).
   * Beide nur mit Lizenz UND CCLI-Nummer (`songSelect`); das Akkordblatt zusätzlich nur, wenn SongSelect eines hat (#1285).
   */
  const songSelectKnoepfe = songSelect
    ? [
        ...(hatNotenblatt
          ? []
          : [
              {
                text: songSelect.laeuft
                  ? 'Wird geholt …'
                  : songSelect.nurLiedtext
                    ? 'Liedtext aus SongSelect holen …'
                    : 'Notenblatt aus SongSelect holen …',
                onClick: onSongSelect,
              },
            ]),
        ...(songSelect.hatAkkordblatt === false
          ? []
          : [{ text: 'Akkordblatt (PDF) aus SongSelect holen …', onClick: onAkkordblatt }]),
      ]
    : [];

  return (
    <Sheet
      title={arrangementName ? `Dateien – ${arrangementName}` : 'Dateien'}
      onClose={onClose}
      knoepfe={null}
      zurueck={zurueck}
    >
      {laedt && !angehalten && <p className={styles.pickHint}>Dateien werden geladen …</p>}

      {/* „Angehalten" zuerst: Es ist der genauere Satz. „Wird geladen" wäre nicht falsch, aber es
          verspricht etwas, das gerade nicht läuft – und hörte nie auf. */}
      {angehalten && (
        <p className={styles.pickHint}>
          Keine Verbindung zum Server. Die Dateien erscheinen, sobald er wieder erreichbar ist.
        </p>
      )}

      {/* Ein Fehlschlag wird benannt, statt als leere Liste zu erscheinen: „keine Dateien" und
          „konnte nicht laden" sind für den Nutzer zwei völlig verschiedene Aussagen (#270). */}
      {!laedt && !angehalten && fehler && <p className={styles.pickHint}>{fehler}</p>}

      {listeDa && files.length === 0 && (
        <p className={styles.pickHint}>In diesem Arrangement liegen keine Dateien.</p>
      )}

      {listeDa &&
        files.map((f) => (
          <div key={f.fileId} className={styles.fileRow}>
            <button
              className={styles.pickRow}
              onClick={() => onDownload(f)}
              title="Auf das Gerät laden"
            >
              <span aria-hidden="true">
                <Icon name={DATEI_SYMBOL[f.kind]} size={18} />
              </span>
              <span className={styles.pickLevel}>
                <span className={styles.pickName}>{dateiZeilen(f).titel}</span>
                <span className={styles.pickSub}>{dateiZeilen(f).unter}</span>
              </span>
              <Icon name="download" size={16} stroke={2} className={styles.pickChev} />
            </button>
            <button
              className={styles.fileDel}
              onClick={() => onRename(f)}
              title={`„${f.name}" umbenennen`}
              aria-label={`„${f.name}" umbenennen`}
            >
              <Icon name="pencil" size={16} stroke={2} />
            </button>
            <button
              className={styles.fileDel}
              onClick={() => onDelete(f)}
              title={`„${f.name}" löschen`}
              aria-label={`„${f.name}" löschen`}
            >
              <Icon name="trash" size={16} stroke={2} />
            </button>
          </div>
        ))}

      {/* Hinzufügen nur, wenn die Liste wirklich vorliegt: Ohne sie wüsste die Prüfung nicht, ob es
          den Namen schon gibt – und würde stillschweigend ein Doppel anlegen. */}
      {listeDa && (
        <>
          <input
            ref={dateiFeld}
            type="file"
            hidden
            onChange={(e) => {
              const datei = e.target.files?.[0];
              // Das Feld wird geleert, damit dieselbe Datei ein zweites Mal ausgewählt werden kann –
              // ohne das feuert `change` beim gleichen Namen nicht erneut.
              e.target.value = '';
              if (datei) onUpload(datei);
            }}
          />
          <button
            className={styles.importBtn}
            onClick={() => dateiFeld.current?.click()}
            disabled={laedtHoch}
          >
            {laedtHoch ? 'Wird hochgeladen …' : 'Datei hinzufügen …'}
          </button>
          {/* Aus SongSelect holen – nur mit Lizenz UND CCLI-Nummer (#322). Steht unter dem Hochladen, weil es der
              seltenere Weg ist: Man holt einmal und lädt danach eigene Dateien dazu. */}
          {songSelectKnoepfe.map((k) => (
            <button
              key={k.text}
              className={styles.importBtn}
              onClick={k.onClick}
              disabled={songSelect?.laeuft}
            >
              {k.text}
            </button>
          ))}
        </>
      )}
    </Sheet>
  );
}
