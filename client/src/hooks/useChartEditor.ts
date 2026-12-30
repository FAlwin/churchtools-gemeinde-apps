import { useState } from 'react';
import type { SetlistSong, SongVersion } from '@shared/types/index';
import { createVersion, deleteVersion } from '../services/churchtoolsApi';
import { ApiError } from '../services/api';
import {
  getSemitoneOffset,
  gleicheTonart,
  istTonart,
  mitB,
  mitTonart,
  tonartFuersBlatt,
  transposeChordpro,
} from '@shared/lieder/transpose';
import { parseMetadata } from '@shared/lieder/chordpro';
import { vorTextFestmachen } from '../utils/festmachenVor';
import { einstellungenMitnehmen, versionText } from '../utils/songVersions';
import { versionAendernUndMitnehmen } from '../services/versionUmbenannt';

/** Eine Version, mit der etwas geschehen soll (löschen, umbenennen) – nicht unbedingt die gezeigte (21.12.2026). */
export interface VersionZiel {
  key: string;
  name: string;
}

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
  /**
   * Läuft, bevor der Text der gewählten Version überschrieben wird (Editor, „Ablauf ändern“) – dort macht das Blatt die
   * Notizen fest (OSN): Sie gehören zu diesem Versionsschlüssel und hingen sonst an der alten Stelle.
   */
  vorUeberschreiben?: () => void;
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
  vorUeberschreiben,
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
  /** Die Version, deren Löschen gerade gefragt wird – die gezeigte (Editor) oder eine aus der Versionsliste („⋯“). */
  const [loeschVersion, setLoeschVersionRoh] = useState<VersionZiel | null>(null);
  /** Rückfrage öffnen oder schließen – ein Fehler vom letzten Versuch gehört nicht in die nächste Rückfrage. */
  const setLoeschVersion = (v: VersionZiel | null): void => {
    setEditorError(null);
    setLoeschVersionRoh(v);
  };
  /** Die Version im Fenster „Version umbenennen“ („⋯“ der Versionsliste) – `null` = Fenster zu. */
  const [umbenennVersion, setUmbenennVersionRoh] = useState<VersionZiel | null>(null);
  const [umbenennt, setUmbenennt] = useState(false);
  /** Warum es nicht ging – steht IM Fenster, das offen bleibt (wie in „Dateien verwalten“). */
  const [umbenennFehler, setUmbenennFehler] = useState<string | null>(null);
  const setUmbenennVersion = (v: VersionZiel | null): void => {
    setUmbenennFehler(null);
    setUmbenennVersionRoh(v);
  };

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
    // Dieselbe Tonart, nur anders geschrieben (Text in A#, Blatt sagt Bb): Auch die `{key}`-Zeile bleibt, wie sie ist –
    // sonst stünde über unveränderten A#-Akkorden „Bb“.
    if (gleicheTonart(notierteTonart, curKey) && parseMetadata(quelle).key) return quelle;
    return mitTonart(transposeChordpro(quelle, semitones, mitB(curKey)), curKey);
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
    // Das Aussehen geht mit (30.10.2026) – bei einer neuen Version und beim Umbenennen, das einen neuen Schlüssel
    // ergibt. Vor `selectVersion`, denn die liest die Einstellungen der Version sofort. Umbenannt = dieselbe Version
    // unter neuem Schlüssel: auch die eigenen Anmerkungen gehören zu ihr (`versionAendernUndMitnehmen`, dieselbe Folge
    // wie „Dateien verwalten“ und das „⋯“ der Versionsliste). Eine NEUE Version bekommt keine – ihr Text ist ein
    // anderer, die Striche säßen an falschen Stellen.
    let v: SongVersion;
    if (neu) {
      v = await createVersion(song.id, song.arrangementId, name, text);
      einstellungenMitnehmen(song.id, versionKey, v.key, gleicherText ? 'gleicherText' : 'neu');
      selectVersion(song.id, v.key);
    } else {
      if (vorTextFestmachen(versionText(song, versionKey), text)) vorUeberschreiben?.();
      // Geändert wird die gezeigte – der Kern schaltet deshalb auf ihren (womöglich neuen) Schlüssel.
      v = await versionAendernUndMitnehmen(
        song.id,
        song.arrangementId,
        versionKey,
        { text, name },
        { versionKey, selectVersion },
      );
    }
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
          // Verglichen wird, wie das Blatt sie nennt: „Eb“ gegen „D#“ ist keine neue Wahl, „Db“ gegen „C#“ schon – dort
          // bliebe sonst „Tonart C#“ über b-Akkorden stehen.
          if (
            gespeichert &&
            tonartFuersBlatt(gespeichert) !==
              tonartFuersBlatt(editor.mode === 'new' ? song.targetKey : curKey)
          )
            uebernimmTonart?.(song.id, gespeichert);
        },
      });
    } catch (e) {
      setEditorError(e instanceof ApiError ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setEditorSaving(false);
    }
  }

  /**
   * Löscht die gefragte Version (`loeschVersion`). War es die gezeigte, geht der Editor zu und das Blatt aufs Original;
   * eine andere (aus der Versionsliste, 21.12.2026) lässt die gezeigte stehen.
   */
  async function handleDeleteVersion() {
    const ziel = loeschVersion;
    if (!ziel) return;
    setEditorSaving(true);
    setEditorError(null);
    try {
      await deleteVersion(song.id, song.arrangementId, ziel.key);
      setLoeschVersionRoh(null);
      if (ziel.key === versionKey) {
        setShowEditor(false);
        selectVersion(song.id, 'original');
      }
      onReload?.();
    } catch (e) {
      setEditorError(e instanceof ApiError ? e.message : 'Löschen fehlgeschlagen.');
    } finally {
      setEditorSaving(false);
    }
  }

  /**
   * Benennt die Version im Fenster um (`umbenennVersion`, „⋯“ der Versionsliste) – über dieselbe Folge wie der Editor
   * und „Dateien verwalten“. Liefert die Version unter ihrem neuen Namen, bei einem Fehler `null` (der steht dann im
   * Fenster, das offen bleibt).
   */
  async function versionUmbenennen(eingabe: string): Promise<SongVersion | null> {
    const ziel = umbenennVersion;
    if (!ziel) return null;
    setUmbenennt(true);
    setUmbenennFehler(null);
    try {
      const v = await versionAendernUndMitnehmen(
        song.id,
        song.arrangementId,
        ziel.key,
        { name: eingabe.trim() },
        { versionKey, selectVersion },
      );
      setUmbenennVersionRoh(null);
      onReload?.();
      return v;
    } catch (e) {
      setUmbenennFehler(e instanceof Error ? e.message : 'Das Umbenennen ist fehlgeschlagen.');
      return null;
    } finally {
      setUmbenennt(false);
    }
  }

  return {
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
  };
}
