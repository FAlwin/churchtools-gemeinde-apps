/**
 * „Akkordblatt aus SongSelect“ (#1223, Entwurf freigegeben von Alwin am 02.12.2026): das **PDF** mit Akkorden über dem
 * Text, in einer Tonart und ein- oder zweispaltig – **zusätzlich** zu den vorhandenen Dateien, nichts wird ersetzt.
 *
 * Die Tonart ist mit der des Arrangements vorbelegt, sonst mit dem Vorschlag von CCLI. Angeboten werden die gängigen
 * Tonarten in derselben Dur/Moll-Art (`ccliTonartenAuswahl`); was SongSelect nicht kennt, kann man nicht wählen. Fehler
 * von ChurchTools stehen im Fenster, das offen bleibt – so lässt sich gleich eine andere Tonart wählen.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ccliTonartenAuswahl, istCcliTonart } from '@shared/ct/songselect';
import { Segment } from '@ui/bedienung/Segment';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { getArrangements, getSongSelectSong } from '../services/churchtoolsApi';
import { schluessel } from '../hooks/abfrageSchluessel';
import feld from '@ui/lied/SongFields.module.scss';
import styles from '@ui/lied/NewSongSheet.module.scss';
import eigen from './DateiUmbenennenFenster.module.scss';

interface Props {
  songId: number;
  arrangementId: number;
  /** Titel des Liedes – steht in der Kopfzeile des Fensters. */
  titel: string;
  songNumber: number;
  arrangementName: string | null;
  /** Läuft das Holen gerade? Dann ist das Fenster gesperrt. */
  holt: boolean;
  /** Was ChurchTools abgelehnt hat – steht im Fenster. */
  fehler: string | null;
  onHolen: (key: string, columns: 1 | 2) => void;
  /** „‹“ und „Abbrechen“: zurück zu den Dateien. */
  onZurueck: () => void;
  /** X: schließt alles – auch die Dateien darunter. */
  onClose: () => void;
}

export function AkkordblattFenster({
  songId,
  arrangementId,
  titel,
  songNumber,
  arrangementName,
  holt,
  fehler,
  onHolen,
  onZurueck,
  onClose,
}: Props) {
  // Vorgabe 1: die Tonart des Arrangements. Nur eine, die SongSelect kennt – sonst zählt sie nicht.
  const arrangements = useQuery({
    queryKey: schluessel.arrangements(songId),
    queryFn: () => getArrangements(songId),
    staleTime: 30_000,
  });
  const ausArrangement = arrangements.data?.find((a) => a.id === arrangementId)?.key ?? null;
  const arrangementKey = istCcliTonart(ausArrangement) ? ausArrangement : null;

  // Vorgabe 2: der Vorschlag von CCLI – nur gefragt, wenn das Arrangement keine brauchbare Tonart hat.
  const braucheCcli = arrangements.isSuccess && arrangementKey === null;
  const ccli = useQuery({
    queryKey: ['songselect-lied', songNumber],
    queryFn: () => getSongSelectSong(songNumber),
    enabled: braucheCcli,
    staleTime: 5 * 60_000,
  });
  const ccliKey = istCcliTonart(ccli.data?.defaultKey) ? ccli.data.defaultKey : null;

  const vorgabe = arrangementKey ?? ccliKey;
  const sucheVorgabe = arrangements.isPending || (braucheCcli && ccli.isPending);

  const [gewaehlt, setGewaehlt] = useState<string | null>(null);
  const [spalten, setSpalten] = useState<'1' | '2'>('1');
  const tonart = gewaehlt ?? vorgabe ?? '';
  const auswahl = ccliTonartenAuswahl(vorgabe);
  const bereit = !holt && !sucheVorgabe && tonart !== '';

  return (
    <Sheet
      title="Akkordblatt aus SongSelect"
      onClose={onClose}
      zurueck={onZurueck}
      onAbbrechen={onZurueck}
      beschaeftigt={holt}
      knoepfe={
        <FensterKnopf disabled={!bereit} onClick={() => onHolen(tonart, spalten === '2' ? 2 : 1)}>
          {holt ? 'Wird geholt …' : 'Holen'}
        </FensterKnopf>
      }
    >
      {fehler && (
        <div className={styles.err} role="alert">
          {fehler}
        </div>
      )}
      <p className={eigen.dateiname}>
        <span>„{titel}“</span> · CCLI {songNumber}
      </p>
      <div className={feld.field}>
        <label className={feld.label} htmlFor="akkordblatt-tonart">
          Tonart
        </label>
        <select
          id="akkordblatt-tonart"
          className={feld.input}
          value={tonart}
          disabled={holt || sucheVorgabe}
          onChange={(e) => setGewaehlt(e.target.value)}
        >
          {tonart === '' && (
            <option value="">{sucheVorgabe ? 'Tonart wird gesucht …' : 'Tonart wählen …'}</option>
          )}
          {auswahl.map((k) => (
            <option key={k} value={k}>
              {k === vorgabe
                ? `${k} (${arrangementKey === null ? 'Vorschlag von CCLI' : 'Tonart des Arrangements'})`
                : k}
            </option>
          ))}
        </select>
      </div>
      <div className={feld.field}>
        <span className={feld.label}>Spalten</span>
        <Segment
          verbunden
          ariaLabel="Spalten"
          value={spalten}
          onChange={setSpalten}
          options={[
            { value: '1', label: 'Einspaltig' },
            { value: '2', label: 'Zweispaltig' },
          ]}
        />
      </div>
      <p className={eigen.erklaerung}>
        Das PDF kommt zusätzlich in „{arrangementName ?? 'diesem Arrangement'}“. Vorhandene Dateien
        bleiben.
      </p>
    </Sheet>
  );
}
