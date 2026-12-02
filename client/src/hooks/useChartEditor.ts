import { useState } from 'react';
import type { SetlistSong, SongVersion } from '@shared/types/index';
import { createVersion, updateVersion, deleteVersion } from '../services/churchtoolsApi';
import { ApiError } from '../services/api';
import {
  getSemitoneOffset,
  istTonart,
  mitTonart,
  transposeChordpro,
} from '@shared/lieder/transpose';
import { parseMetadata } from '@shared/lieder/chordpro';
import { einstellungenMitnehmen } from '../utils/songVersions';
import { umbenannteVersionMitnehmen } from '../services/versionUmbenannt';

interface UseChartEditorArgs {
  /** Aktuell angezeigtes Lied. */
  song: SetlistSong;
  /** Schlüssel der aktuell gewählten Version. */
  versionKey: string;
  /** Ist die Originalversion gewählt? (Bearbeiten legt dann eine neue Version an.) */
  isOriginal: boolean;
  /** Anzeigename der aktuellen Version (für Lösch-Dialog). */
  currentVersionName: string;
  /** Aktuell angezeigter ChordPro-Text (Start-Text des Editors). */
  displayedChordpro: string;
  /** Vorlage für ein leeres Lied (wenn noch kein Text existiert). */
  editorTemplate: string;
  /**
   * Die Tonart, in der `displayedChordpro` notiert ist, und die **klingende** Tonart des Blatts
   * (#398). Der Editor öffnet in der klingenden – so, wie das Blatt gerade gelesen wird – und der
   * Text bekommt eine `{key: …}`-Zeile, damit die gespeicherte Version ihre Tonart selbst nennt.
   */
  notierteTonart: string;
  curKey: string;
  onReload?: () => void;
  /** Wählt nach dem Speichern/Löschen die passende Version aus. */
  selectVersion: (songId: number, versionKey: string) => void;
  /**
   * Übernimmt die Tonart, in der der Text gespeichert wurde, in die Einstellungen der Version (#398, #1235). Ohne das
   * zeigte eine neue Version die ChurchTools-Zieltonart – der Nutzer hätte gerade in D geschrieben und sähe danach G.
   * Seit #1235 auch beim Bearbeiten, wenn der Text im Editor in eine andere Tonart umgeschrieben wurde.
   */
  uebernimmTonart?: (songId: number, key: string) => void;
}

/**
 * Editor-Zustand für ChordPro-Versionen: Anlegen einer neuen Version, Bearbeiten und Löschen einer
 * bestehenden – inklusive Speicher-Status, Fehlertext und Lösch-Bestätigung. Die ChurchTools-Aufrufe
 * laufen hier gebündelt, getrennt von der reinen Anzeige in `ChordChart`.
 */
export function useChartEditor({
  song,
  versionKey,
  isOriginal,
  currentVersionName,
  displayedChordpro,
  editorTemplate,
  notierteTonart,
  curKey,
  onReload,
  selectVersion,
  uebernimmTonart,
}: UseChartEditorArgs) {
  const [showEditor, setShowEditor] = useState(false);
  const [editorSaving, setEditorSaving] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  // Editor-Modus: neue Version anlegen oder vorhandene bearbeiten (mit Start-Text/-Name).
  const [editor, setEditor] = useState<{ mode: 'new' | 'edit'; text: string; name: string }>({
    mode: 'new',
    text: '',
    name: '',
  });
  const [confirmDelEdited, setConfirmDelEdited] = useState(false);

  /**
   * Der Start-Text des Editors: **in der klingenden Tonart des Blatts** (#398).
   *
   * Der Text wird von seiner notierten Tonart zur gewählten verschoben und bekommt eine
   * `{key: …}`-Zeile. Bei 0 Halbtönen bleibt er buchstäblich unverändert – kein Umschreiben von
   * Schreibweisen bei jemandem, der nur eine Zeile ändern will.
   *
   * Der Kapo fließt NICHT ein: Er ist eine Griff-Hilfe der Anzeige, der Text steht in der Tonart,
   * die im Kopf des Blatts steht (Entscheidung Alwin, 20.09.2026).
   */
  function startText(): string {
    const quelle = displayedChordpro || editorTemplate;
    const semitones = getSemitoneOffset(notierteTonart, curKey);
    return mitTonart(transposeChordpro(quelle, semitones), curKey);
  }

  /** Öffnet den Editor für die aktuelle Version (Original → neue Version anlegen). */
  function openEditCurrent() {
    setEditorError(null);
    if (isOriginal) {
      setEditor({ mode: 'new', text: startText(), name: '' });
    } else {
      setEditor({ mode: 'edit', text: startText(), name: currentVersionName });
    }
    setShowEditor(true);
  }

  /** Öffnet den Editor zum Anlegen einer NEUEN Version (Start-Text = aktuelle Anzeige). */
  function openNewVersion() {
    setEditorError(null);
    setEditor({ mode: 'new', text: startText(), name: '' });
    setShowEditor(true);
  }

  /**
   * **Eine Version schreiben** – geändert (`neu: false`, die gewählte) oder neu angelegt – samt allem, was danach
   * passiert. EINE Stelle für den Editor und das Ablauf-Fenster am Blatt (#1216); wirft bei einem Fehler, die
   * Anzeige (Fehlertext, Knopf) gehört dem Aufrufer.
   *  - `nachAuswahl` läuft nach dem Umschalten auf die Version und vor dem Neuladen – dort übernimmt der Editor die
   *    Tonart (die Reihenfolge war vor dem Herauslösen dieselbe).
   *  - `gleicherText`: Eine neue Version mit demselben, untransponierten Text (Ablauf am Blatt, #1216) bekommt auch
   *    Tonart und Abschnitts-Transponierung mit (`einstellungenMitnehmen` „gleicherText“).
   */
  async function versionSchreiben(
    text: string,
    name: string,
    neu: boolean,
    {
      nachAuswahl,
      gleicherText = false,
    }: { nachAuswahl?: () => void; gleicherText?: boolean } = {},
  ): Promise<SongVersion> {
    const v = neu
      ? await createVersion(song.id, song.arrangementId, name, text)
      : await updateVersion(song.id, song.arrangementId, versionKey, { text, name });
    // Das Aussehen geht mit (30.10.2026) – bei einer neuen Version und beim Umbenennen, das einen neuen Schlüssel
    // ergibt. Vor `selectVersion`, denn die liest die Einstellungen der Version sofort. Umbenannt = dieselbe Version
    // unter neuem Schlüssel: auch die eigenen Anmerkungen gehören zu ihr (`versionUmbenannt`). Eine NEUE Version
    // bekommt keine – ihr Text ist ein anderer, die Striche säßen an falschen Stellen.
    if (neu)
      einstellungenMitnehmen(song.id, versionKey, v.key, gleicherText ? 'gleicherText' : 'neu');
    else umbenannteVersionMitnehmen(song.id, versionKey, v.key);
    selectVersion(song.id, v.key);
    nachAuswahl?.();
    onReload?.();
    return v;
  }

  async function handleEditorSave(text: string, name: string) {
    setEditorSaving(true);
    setEditorError(null);
    try {
      await versionSchreiben(text, name, !(editor.mode === 'edit' && !isOriginal), {
        nachAuswahl: () => {
          setShowEditor(false);
          // Die Tonart, in der der Text jetzt steht: seine `{key}`-Zeile (im Editor umgeschrieben, #1235), sonst die
          // des Blatts. Eine NEUE Version nimmt sie mit, wenn sie von der Zieltonart abweicht – sonst zeigte die frische
          // Version die Zieltonart aus ChurchTools und nicht das, was eben getippt wurde. Eine bearbeitete nimmt sie
          // mit, wenn sie sich geändert hat (Alwin: „erst mal soll die Tonart übernommen werden, die ich einstelle“).
          const textKey = parseMetadata(text).key;
          const gespeichert = textKey && istTonart(textKey) ? textKey.trim() : curKey;
          if (editor.mode === 'new' ? gespeichert !== song.targetKey : gespeichert !== curKey)
            uebernimmTonart?.(song.id, gespeichert);
        },
      });
    } catch (e) {
      setEditorError(e instanceof ApiError ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setEditorSaving(false);
    }
  }

  async function handleDeleteVersion() {
    setEditorSaving(true);
    setEditorError(null);
    try {
      await deleteVersion(song.id, song.arrangementId, versionKey);
      setShowEditor(false);
      setConfirmDelEdited(false);
      selectVersion(song.id, 'original');
      onReload?.();
    } catch (e) {
      setEditorError(e instanceof ApiError ? e.message : 'Löschen fehlgeschlagen.');
    } finally {
      setEditorSaving(false);
    }
  }

  return {
    showEditor,
    setShowEditor,
    editorSaving,
    editorError,
    editor,
    confirmDelEdited,
    setConfirmDelEdited,
    openEditCurrent,
    openNewVersion,
    handleEditorSave,
    handleDeleteVersion,
    versionSchreiben,
  };
}
