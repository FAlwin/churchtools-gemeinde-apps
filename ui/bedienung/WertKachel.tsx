import type { ReactNode } from 'react';
import styles from './WertKachel.module.scss';

/**
 * **Eine Kachel mit Wert** (Lied-Menü B3, OS5, Entwurf 4): oben klein die Art („Tonart“), groß der Wert („G“), darunter
 * eine Zeile, was er heißt („Bund 2 · Griff F“). Mit `onClick` ein Knopf, der eine Seite öffnet; ohne nur eine Auskunft
 * (eine Unterseite mit nur einem Punkt entfällt – Hausregel des Lied-Menüs).
 *
 * - `aktiv`: der Wert weicht vom Normalen ab (Kapo gesetzt, Tonart geändert) → blau.
 * - `klein`: ein Wert aus Wörtern (Name eines Arrangements) – kleiner, darf umbrechen.
 */
export function WertKachel({
  titel,
  wert,
  unter,
  aktiv = false,
  klein = false,
  onClick,
  dataTour,
}: {
  titel: string;
  wert: ReactNode;
  unter?: ReactNode;
  aktiv?: boolean;
  klein?: boolean;
  onClick?: () => void;
  dataTour?: string;
}) {
  const inhalt = (
    <>
      <span className={styles.titel}>{titel}</span>
      <span
        className={`${styles.wert}${klein ? ' ' + styles.klein : ''}${aktiv ? ' ' + styles.aktiv : ''}`}
      >
        {wert}
      </span>
      {unter && <span className={styles.unter}>{unter}</span>}
    </>
  );
  if (!onClick)
    return (
      <div className={`${styles.kachel} ${styles.auskunft}`} data-tour={dataTour}>
        {inhalt}
      </div>
    );
  return (
    <button type="button" className={styles.kachel} onClick={onClick} data-tour={dataTour}>
      {inhalt}
    </button>
  );
}
