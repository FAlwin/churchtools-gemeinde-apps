import type { ReactNode } from 'react';
import { Icon } from '../icons/icons';
import styles from './WaehlZeile.module.scss';

/**
 * **Eine Listenzeile zum Ankreuzen:** Antippen wählt, noch einmal hebt auf; mehrere gehen. Gewählt wird das Bild zum
 * blauen Haken (Gruppeneinteilung).
 */
export function WaehlZeile({
  gewaehlt,
  onClick,
  disabled,
  bild,
  children,
  rechts,
  markiert,
}: {
  gewaehlt: boolean;
  onClick: () => void;
  disabled?: boolean;
  /** Kreis vorn (36px), z. B. `PersonBild`. */
  bild: ReactNode;
  children: ReactNode;
  /** Kleiner Text am Ende („9 J.“). */
  rechts?: ReactNode;
  /** Blauer Punkt am Bild; der Text sagt Screenreadern, was er bedeutet. */
  markiert?: string;
}) {
  return (
    <button
      type="button"
      className={gewaehlt ? `${styles.zeile} ${styles.gewaehlt}` : styles.zeile}
      aria-pressed={gewaehlt}
      onClick={onClick}
      disabled={disabled}
    >
      <span className={styles.bild}>
        {gewaehlt ? (
          <span className={styles.haken}>
            <Icon name="check" size={20} stroke={2.6} />
          </span>
        ) : (
          bild
        )}
        {markiert && <span className={styles.punkt} aria-hidden="true" />}
      </span>
      <span className={styles.name}>{children}</span>
      {rechts && <span className={styles.rechts}>{rechts}</span>}
      {markiert && <span className={styles.nurVorlesen}>, {markiert}</span>}
    </button>
  );
}
