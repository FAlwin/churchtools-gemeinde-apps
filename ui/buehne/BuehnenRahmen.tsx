import type { HTMLAttributes } from 'react';
import styles from './BuehnenRahmen.module.scss';

/** **Die ganze Fläche der Web-Füllung** – durchsichtig, mit `schwarz` für Bildschirme mit Browser. Weitere Attribute gehen an den äußeren Behälter. */
export function BuehnenRahmen({
  schwarz,
  children,
  ...rest
}: { schwarz: boolean } & Omit<HTMLAttributes<HTMLDivElement>, 'className'>) {
  return (
    <div {...rest} className={`${styles.buehne}${schwarz ? ` ${styles.schwarz}` : ''}`}>
      <div className={styles.innen}>{children}</div>
    </div>
  );
}
