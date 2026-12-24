import { useEffect, useState, type ReactNode } from 'react';
import { grundHoehe, tastaturHoehe } from '@ui/fenster/useTastaturOffen';
import styles from '../pages/ChordChart.module.scss';
import eigene from './WerkzeugFenster.module.scss';

/**
 * **Das Fenster unter einem Werkzeug-Knopf des Liedblatts** (K1): Zeiger auf den Knopf, darunter der Inhalt. Lage
 * und Zeiger kommen als Variablen aus `BlattKopf` (er misst den Knopf). Außen der Rahmen samt Zeiger, innen wird
 * gescrollt – ein `overflow` am Rahmen schnitte den Zeiger ab. Bei offener Tastatur bleibt der Inhalt darüber.
 */
export function WerkzeugFenster({
  className,
  onClose,
  children,
}: {
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const [tastatur, setTastatur] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const messen = () => setTastatur(tastaturHoehe(vv, grundHoehe()));
    vv.addEventListener('resize', messen);
    vv.addEventListener('scroll', messen);
    return () => {
      vv.removeEventListener('resize', messen);
      vv.removeEventListener('scroll', messen);
    };
  }, []);

  return (
    <>
      <div className={styles.scrim} onClick={onClose} />
      <div className={`${styles.appMenu} ${eigene.rahmen}${className ? ' ' + className : ''}`}>
        <span className={eigene.zeiger} aria-hidden="true" data-zeiger />
        {/* Nur die Höhe der Tastatur ist ein Laufzeitwert. */}
        <div className={eigene.innen} style={{ '--kb': `${tastatur}px` } as React.CSSProperties}>
          {children}
        </div>
      </div>
    </>
  );
}
