/**
 * **Das Original-Notenblatt eines Arrangements im Editor** – laden, bearbeiten, speichern (#1231).
 *
 * Zwei Wege führen hierher, und beide nehmen DIESEN Baustein (Lehre „Regel nachgebaut statt benutzt“):
 *  - der Knopf „Notenblatt bearbeiten“ im Stammdaten-Fenster (`EditSongSheet`, seit 04.09.2026),
 *  - der Eintrag „Notenblatt bearbeiten“ im Lied-Menü (Alwin, 02.12.2026, Entwurf A: „Es ist nicht eindeutig, wie man
 *    in die Stammdaten kommt und dort den Text ändert“).
 *
 * Die ChurchTools-Aufrufe liegen in `useNotenblatt` (dieselbe Stelle wie nach dem Anlegen). Bis der Text da ist, steht
 * ein Fenster mit „wird geladen“; scheitert das Laden, sagt es das und bietet „Erneut versuchen“ – vorher blieb ein
 * Fehlschlag still (der Knopf wurde nur wieder klickbar, das Versprechen lief ins Leere).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { ChordEditor } from '@ui/lied/editor/ChordEditor';
import { useNotenblatt } from '@ui/lied/useNotenblatt';
import { useLiedinfoQuelle } from '@ui/lied/useLiedinfoQuelle';
import { parseMetadata } from '@shared/lieder/chordpro';
import { istTonart } from '@shared/lieder/transpose';
import { vorTextFestmachen } from '../utils/festmachenVor';

interface OriginalNotenblattProps {
  songId: number;
  arrangementId: number;
  /** Liedname – im Kopf des Editors und im Gerüst, falls es noch kein Blatt gibt. */
  titel: string;
  /** Tonart und CCLI-Nummer fürs Gerüst. */
  tonart?: string | null;
  ccli?: string | null;
  /** Nach dem Speichern – mit der fertigen Meldung. Danach ruft der Baustein `onClose`. */
  onSaved?: (meldung: string) => void;
  /**
   * Der Text steht nach dem Speichern in einer anderen Tonart als beim Öffnen (im Editor umgeschrieben, #1235). Das
   * Liedblatt übernimmt sie dann als Anzeige – sonst behielte eine frühere persönliche Wahl die alte Tonart.
   */
  onTonart?: (key: string) => void;
  /** Läuft vor dem Speichern eines geänderten Texts – das Liedblatt macht dabei die Notizen fest (OSN). */
  vorSpeichern?: () => void;
  onClose: () => void;
}

export function OriginalNotenblatt({
  songId,
  arrangementId,
  titel,
  tonart,
  ccli,
  onSaved,
  onTonart,
  vorSpeichern,
  onClose,
}: OriginalNotenblattProps) {
  const notenblatt = useNotenblatt({ songId, arrangementId });
  // Liedinfo im Editor (L4): Wer das Original schreiben darf, darf die Stammdaten ändern.
  const liedinfo = useLiedinfoQuelle(songId, arrangementId, true);
  const [text, setText] = useState<string | null>(null);
  const [ladeFehler, setLadeFehler] = useState(false);

  // Geladen wird nur beim Öffnen und auf „Erneut versuchen“ – nicht bei jedem Rendern. Deshalb Vorlage und Abruf über
  // Refs: `laden` bleibt dieselbe Funktion, nimmt aber immer die aktuelle Fassung.
  const vorlage = useRef({ title: titel, key: tonart, ccli });
  const holen = useRef(notenblatt.text);
  holen.current = notenblatt.text;
  const laden = useCallback(() => {
    setLadeFehler(false);
    holen.current(vorlage.current, null).then(setText, () => setLadeFehler(true));
  }, []);
  useEffect(() => {
    laden();
  }, [laden]);

  if (text === null) {
    return (
      <Sheet title={titel} onClose={onClose} knoepfe={null}>
        {ladeFehler ? (
          <CenterMessage
            icon="warnung"
            text="Das Notenblatt konnte nicht geladen werden."
            onRetry={laden}
          />
        ) : (
          <CenterMessage loading text="Notenblatt wird geladen …" />
        )}
      </Sheet>
    );
  }

  return (
    <ChordEditor
      songTitle={titel}
      initialText={text}
      initialName=""
      isNew
      mitVersionsname={false}
      liedinfo={liedinfo}
      saving={notenblatt.laeuft}
      error={notenblatt.fehler}
      onSave={(inhalt) => {
        if (vorTextFestmachen(text, inhalt)) vorSpeichern?.();
        void notenblatt.speichern(inhalt).then((ok) => {
          if (!ok) return;
          const vorher = parseMetadata(text).key?.trim();
          const nachher = parseMetadata(inhalt).key?.trim();
          if (nachher && istTonart(nachher) && nachher !== vorher) onTonart?.(nachher);
          onSaved?.(`Das Notenblatt von „${titel || 'diesem Lied'}" wurde gespeichert.`);
          onClose();
        });
      }}
      onClose={onClose}
    />
  );
}
