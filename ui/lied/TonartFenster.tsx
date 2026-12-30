import type { ReactNode } from 'react';
import { Sheet } from '../fenster/Sheet';
import {
  ALL_KEYS_MAJOR,
  ALL_KEYS_MINOR,
  GAENGIG_DUR,
  GAENGIG_MOLL,
  gleicheTonart,
} from '@shared/lieder/transpose';
import styles from './tonartKnoepfe.module.scss';

/**
 * **Das Fenster „Tonart wählen“** – Dur und Moll als Raster. EINE Stelle für alle, die eine Tonart wählen lassen:
 * Transponieren am Liedblatt (`KeyPicker`) und jedes Tonart-Feld (`TonartFeld`: Arrangement, Neues Lied, Liedinfo im
 * Editor). Alwin, 18.12.2026: „die Tonart genauso auswählen wie beim Transponieren, nicht eingeben“.
 */
interface TonartFensterProps {
  /** Die gewählte Tonart – auch in b-Schreibweise („Bb“), sie wird wie „A#“ markiert. */
  aktuell: string;
  onWaehle: (tonart: string) => void;
  onClose: () => void;
  /** „‹“ – zurück dorthin, wo das Fenster aufging. */
  zurueck?: () => void;
  /** Ein Knopf unter dem Raster (Zurücksetzen, Tonart entfernen). */
  unten?: ReactNode;
  /**
   * Die gängigen Namen (Eb, Ab, Bb …) statt nur Kreuze – beim Transponieren am Blatt. Die Tonart-Felder lassen es weg:
   * Ihr Wert geht nach ChurchTools und soll dort heißen wie bisher.
   */
  gaengig?: boolean;
}

export function TonartFenster({
  aktuell,
  onWaehle,
  onClose,
  zurueck,
  unten,
  gaengig = false,
}: TonartFensterProps) {
  const raster = (tonarten: readonly string[]) => (
    <div className={styles.grid}>
      {tonarten.map((k) => {
        const an = gleicheTonart(aktuell, k);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={an}
            className={`${styles.btn}${an ? ' ' + styles.active : ''}`}
            onClick={() => onWaehle(k)}
          >
            {k}
          </button>
        );
      })}
    </div>
  );
  return (
    <Sheet title="Tonart wählen" onClose={onClose} knoepfe={null} zurueck={zurueck}>
      <div className={styles.secLbl}>Dur</div>
      {raster(gaengig ? GAENGIG_DUR : ALL_KEYS_MAJOR)}
      <div className={`${styles.secLbl} ${styles.secLblAbstand}`}>Moll</div>
      {raster(gaengig ? GAENGIG_MOLL : ALL_KEYS_MINOR)}
      {unten}
    </Sheet>
  );
}
