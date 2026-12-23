import type { ReactNode } from 'react';
import styles from './Einrichtung.module.scss';

/** Eine Zeile mit Häkchen – die ganze Zeile ist die Fläche. */
export function WahlZeile({
  an,
  gesperrt = false,
  onWechsel,
  children,
}: {
  an: boolean;
  gesperrt?: boolean;
  onWechsel: (an: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className={styles.wahl}>
      <input
        type="checkbox"
        checked={an}
        disabled={gesperrt}
        onChange={(e) => onWechsel(e.target.checked)}
      />
      <span className={styles.wahlText}>{children}</span>
    </label>
  );
}
