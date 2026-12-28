import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useEscape } from '@ui/bedienung/useEscape';
import { grundHoehe, tastaturHoehe } from '@ui/fenster/useTastaturOffen';
import styles from '../pages/ChordChart.module.scss';
import eigene from './WerkzeugFenster.module.scss';

/**
 * Ein Knopf außerhalb der Kopfleiste, an dem das Fenster hängen soll: `links` daneben (Mal-Leiste), `oben` darüber
 * (Leiste beim Ansehen fremder Notizen). Ohne Anker hängt es unter seinem Kopfknopf (`BlattKopf` misst ihn).
 */
export interface FensterAnker {
  element: HTMLElement;
  richtung: 'links' | 'oben';
}

const RAND = 8;
const ABSTAND = 12;
const BREITE = 300;

/** Lage neben bzw. über dem Anker, im Bild begrenzt – im Maß des Elternkastens (ChurchTools verschiebt `#root`). */
function lageAm(anker: FensterAnker, fenster: HTMLElement): React.CSSProperties | null {
  const eltern = fenster.offsetParent as HTMLElement | null;
  if (!eltern || !anker.element.isConnected) return null;
  const e = eltern.getBoundingClientRect();
  const a = anker.element.getBoundingClientRect();
  // Neben der Leiste: an ihrer linken Kante, nicht an der des Knopfs – mehrspaltig läge es sonst über ihr.
  const leiste = anker.element.closest('[data-malleiste]')?.getBoundingClientRect() ?? a;
  // Daneben gibt es nur den Platz links der Leiste (zweispaltig am Handy gut 220px) – schmaler statt darüber.
  const platz =
    anker.richtung === 'links' ? leiste.left - e.left - ABSTAND - RAND : e.width - 2 * RAND;
  const breite = Math.min(BREITE, platz);
  const hoechstens =
    anker.richtung === 'oben' ? a.top - e.top - ABSTAND - RAND : e.height - 2 * RAND;
  const hoehe = Math.min(fenster.offsetHeight, hoechstens);
  const mitteX = a.left + a.width / 2 - e.left;
  const mitteY = a.top + a.height / 2 - e.top;
  const links =
    anker.richtung === 'links' ? leiste.left - e.left - ABSTAND - breite : mitteX - breite / 2;
  const oben =
    anker.richtung === 'links' ? a.bottom - e.top + RAND - hoehe : a.top - e.top - ABSTAND - hoehe;
  const left = Math.max(RAND, Math.min(links, e.width - breite - RAND));
  const top = Math.max(RAND, Math.min(oben, e.height - hoehe - RAND));
  return {
    left,
    top,
    width: breite,
    minWidth: 0,
    right: 'auto',
    translate: '0',
    '--anker-hoehe': `${hoechstens}px`,
    '--werkzeug-zeiger': `${mitteX - left}px`,
    '--zeiger-oben': `${mitteY - top}px`,
  } as React.CSSProperties;
}

/**
 * **Das Fenster unter einem Werkzeug-Knopf des Liedblatts** (K1): Zeiger auf den Knopf, darunter der Inhalt. Lage
 * und Zeiger kommen als Variablen aus `BlattKopf` (er misst den Knopf). Außen der Rahmen samt Zeiger, innen wird
 * gescrollt – ein `overflow` am Rahmen schnitte den Zeiger ab. Bei offener Tastatur bleibt der Inhalt darüber.
 */
export function WerkzeugFenster({
  className,
  onClose,
  children,
  titel,
  anker = null,
}: {
  className?: string;
  onClose: () => void;
  children: ReactNode;
  /** Überschrift – dann ist das Fenster ein benannter Dialog und schließt mit Escape. */
  titel?: string;
  anker?: FensterAnker | null;
}) {
  const rahmen = useRef<HTMLDivElement>(null);
  const [lage, setLage] = useState<React.CSSProperties | null>(null);
  useEscape(titel !== undefined, onClose);
  useLayoutEffect(() => {
    const el = rahmen.current;
    if (!anker || !el) {
      setLage(null);
      return;
    }
    const messen = () => setLage(lageAm(anker, el));
    messen();
    window.addEventListener('resize', messen);
    // Der Inhalt wechselt die Höhe (Personen → ihre Ebenen).
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(messen);
    ro?.observe(el);
    return () => {
      window.removeEventListener('resize', messen);
      ro?.disconnect();
    };
  }, [anker]);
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
      <div
        ref={rahmen}
        className={`${styles.appMenu} ${eigene.rahmen}${anker ? ' ' + eigene[anker.richtung] : ''}${
          className ? ' ' + className : ''
        }`}
        style={lage ?? undefined}
        role={titel === undefined ? undefined : 'dialog'}
        aria-label={titel}
      >
        <span className={eigene.zeiger} aria-hidden="true" data-zeiger />
        {/* Nur die Höhe der Tastatur ist ein Laufzeitwert. */}
        <div className={eigene.innen} style={{ '--kb': `${tastatur}px` } as React.CSSProperties}>
          {titel !== undefined && <h3 className={eigene.titel}>{titel}</h3>}
          {children}
        </div>
      </div>
    </>
  );
}
