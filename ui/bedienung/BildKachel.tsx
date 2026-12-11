import type { ReactNode } from 'react';
import styles from './BildKachel.module.scss';

/**
 * **Eine Bild-Kachel zum Wählen** (Website W4-2a, Fenster „Bild wählen“): quadratisch, das Bild füllt sie, gewählt ist sie blau
 * umrandet und trägt oben rechts eine runde Marke (Haken oder – bei Mehrfachwahl – die Nummer in der Reihenfolge der Wahl).
 * Liegt in `ui/`, damit die Erweiterungen keinen weiteren eigenen `<button>` bekommen (Obergrenze in `bedienKnoepfe.test.ts`).
 * `disabled`: eine Kachel, die nur zeigt, was gerade passiert („Lädt hoch …“).
 */
export function BildKachel({
  name,
  an = false,
  marke,
  disabled,
  onClick,
  onDoubleClick,
  children,
}: {
  /** Der Name für Screenreader (der Dateiname) – das Bild selbst hat keinen Text. */
  name: string;
  /** Gewählt? */
  an?: boolean;
  /** Was in der Marke steht, wenn sie gewählt ist. */
  marke?: ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.kachel}
      aria-pressed={an}
      aria-label={name}
      disabled={disabled}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      {children}
      {an && <span className={styles.marke}>{marke}</span>}
    </button>
  );
}
