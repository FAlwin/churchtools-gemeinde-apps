import { useState } from 'react';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import styles from './Erklaerung.module.scss';

/** Ein Stück der Erklärung: ein Stichwort und ein, zwei Sätze dazu. */
export interface ErklaerungPunkt {
  wort: string;
  text: string;
}

/**
 * **„Wie funktioniert das?“** – die Erklärungen eines Einstellungs-Bereichs gesammelt an einer Stelle und zugeklappt, statt
 * als Satz unter jedem Feld (EO-2, Alwin 17.12.2026: „zu aufgebauscht und unübersichtlich“).
 *
 * Nur für Erklärungen. **Fehler, Warnungen und der Stand („wird geladen“, „nicht in der Gruppe“) gehören nicht hierher** –
 * sie stehen immer offen an ihrer Stelle.
 */
export function Erklaerung({ punkte }: { punkte: readonly ErklaerungPunkt[] }) {
  const [offen, setOffen] = useState(false);
  return (
    <div className={styles.erklaerung}>
      <TextKnopf ariaExpanded={offen} onClick={() => setOffen(!offen)}>
        {offen ? 'Erklärung verbergen' : 'Wie funktioniert das?'}
      </TextKnopf>
      {offen && (
        <dl className={styles.kasten}>
          {punkte.map((p) => (
            <div key={p.wort}>
              <dt>{p.wort}</dt>
              <dd>{p.text}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
