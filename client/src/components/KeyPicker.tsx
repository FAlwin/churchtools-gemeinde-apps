import { TonartFenster } from '@ui/lied/TonartFenster';
import styles from '@ui/lied/tonartKnoepfe.module.scss';

interface KeyPickerProps {
  currentKey: string;
  /** Ziel-/Originaltonart, auf die zurückgesetzt werden kann. */
  defaultKey: string;
  /** true, wenn aktuell eine abweichende Tonart aktiv ist (Reset anbieten). */
  isCustom: boolean;
  onPick: (key: string) => void;
  onReset: () => void;
  onClose: () => void;
  /** „‹“ – zurück ins Lied-Menü, aus dem das Fenster aufging (02.11.2026). */
  zurueck?: () => void;
}

/** Tonart zum Transponieren wählen – das Raster ist `TonartFenster`, dasselbe wie in jedem Tonart-Feld. */
export function KeyPicker({
  currentKey,
  defaultKey,
  isCustom,
  onPick,
  onReset,
  onClose,
  zurueck,
}: KeyPickerProps) {
  return (
    <TonartFenster
      aktuell={currentKey}
      onWaehle={onPick}
      onClose={onClose}
      zurueck={zurueck}
      unten={
        isCustom && (
          <button className={styles.reset} onClick={onReset}>
            Zurücksetzen (Original: {defaultKey})
          </button>
        )
      }
    />
  );
}
