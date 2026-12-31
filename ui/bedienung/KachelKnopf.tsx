import type { ReactNode } from 'react';
import styles from './KachelKnopf.module.scss';

/** **Eine ganze Karte als Knopf** (Gruppe in der Einteilung). Der Inhalt darf nur aus `span` bestehen. */
export function KachelKnopf({
  onClick,
  offen = false,
  disabled,
  children,
}: {
  onClick: () => void;
  /** Gerade geöffnet: blauer Rahmen. */
  offen?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={offen ? `${styles.kachel} ${styles.offen}` : styles.kachel}
      aria-current={offen || undefined}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
