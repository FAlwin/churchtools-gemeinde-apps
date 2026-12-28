import type { ReactNode } from 'react';
import styles from './Kacheln.module.scss';

/** Das Raster der Kacheln – am Handy zwei nebeneinander, am Rechner so viele, wie passen. */
export function KachelRaster({ children }: { children: ReactNode }) {
  return <div className={styles.raster}>{children}</div>;
}

/**
 * **Eine Kachel der Einrichtung**: Zeichen (oder Häkchen), Titel und eine leise Zeile. Mit `onClick` öffnet sie ihre Einzelheiten
 * (`inhalt`, in voller Breite gleich darunter).
 */
export function EinrichtungsKachel({
  zeichen,
  titel,
  unter,
  leise = false,
  offen,
  onClick,
  inhalt,
}: {
  zeichen: ReactNode;
  titel: string;
  unter?: ReactNode;
  /** Noch nicht dran. */
  leise?: boolean;
  offen?: boolean;
  onClick?: () => void;
  inhalt?: ReactNode;
}) {
  const klasse = `${styles.kachel}${leise ? ` ${styles.leise}` : ''}`;
  const text = (
    <>
      {zeichen}
      <span className={styles.text}>
        <b>{titel}</b>
        {unter && <small>{unter}</small>}
      </span>
    </>
  );
  return (
    <>
      {onClick ? (
        <button type="button" className={klasse} aria-expanded={offen} onClick={onClick}>
          {text}
        </button>
      ) : (
        <div className={klasse}>{text}</div>
      )}
      {offen && inhalt && <div className={styles.inhalt}>{inhalt}</div>}
    </>
  );
}

/** Eine Kachel zum An- und Abwählen. `an: 'teils'`: nur ein Teil ihrer Punkte ist gewählt. */
export function WahlKachel({
  titel,
  unter,
  an,
  gesperrt = false,
  onWechsel,
}: {
  titel: string;
  unter: string;
  an: boolean | 'teils';
  gesperrt?: boolean;
  onWechsel: (an: boolean) => void;
}) {
  return (
    <label className={`${styles.kachel} ${styles.wahl}`}>
      <input
        type="checkbox"
        ref={(e) => {
          if (e) e.indeterminate = an === 'teils';
        }}
        checked={an === true}
        disabled={gesperrt}
        onChange={() => onWechsel(an !== true)}
      />
      <span className={styles.text}>
        <b>{titel}</b>
        <small>{unter}</small>
      </span>
    </label>
  );
}
