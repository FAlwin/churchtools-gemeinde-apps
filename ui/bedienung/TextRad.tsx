import { useEffect, useRef, useState } from 'react';
import styles from './TextRad.module.scss';

export interface RadEintrag {
  id: number;
  text: string;
  /** Roter Punkt davor: Das läuft gerade. */
  laeuft?: boolean;
}

/** So lange darf man durchschauen, dann dreht es von selbst zurück. */
export const RAD_ZURUECK_MS = 4000;

/**
 * **Eine Zeile Text zum Durchwischen** (Musik-App LK2, Entwurf v7 „1 · Fett“): kein Kasten, keine Knopfoptik. Hervorgehoben ist,
 * was in der Mitte steht; wer wischt, sieht, was kommt, ohne etwas zu ändern. Dreht niemand mehr, geht es nach vier Sekunden
 * zurück zu `aktuell`. Ein Tipp auf einen Eintrag ruft `onTipp`.
 */
export function TextRad({
  eintraege,
  aktuell,
  onTipp,
  label,
  dataTour,
}: {
  eintraege: readonly RadEintrag[];
  aktuell: number | null;
  onTipp: (id: number) => void;
  label: string;
  dataTour?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mitte, setMitte] = useState(aktuell);
  const uhr = useRef<ReturnType<typeof setTimeout>>();
  const erstesMal = useRef(true);

  const drehen = (weich: boolean) => {
    const rad = ref.current;
    const knopf = rad?.querySelector<HTMLElement>(`[data-id="${aktuell}"]`);
    if (!rad || !knopf || typeof rad.scrollTo !== 'function') return;
    rad.scrollTo({
      left: knopf.offsetLeft - (rad.clientWidth - knopf.offsetWidth) / 2,
      behavior: weich ? 'smooth' : 'instant',
    });
  };
  // Immer die Fassung des letzten Zeichnens – Effekte und Uhr rufen sie später auf.
  const drehenRef = useRef(drehen);
  drehenRef.current = drehen;

  const texte = eintraege.map((e) => `${e.id}:${e.text}`).join('|');
  useEffect(() => {
    setMitte(aktuell);
    drehenRef.current(!erstesMal.current);
    erstesMal.current = false;
  }, [aktuell, texte, drehenRef]);

  // Drehen des Geräts: Die Mitte liegt woanders.
  useEffect(() => {
    const neu = () => drehenRef.current(false);
    window.addEventListener('resize', neu);
    return () => {
      window.removeEventListener('resize', neu);
      clearTimeout(uhr.current);
    };
  }, [drehenRef]);

  const gescrollt = () => {
    const rad = ref.current;
    if (!rad) return;
    const x = rad.scrollLeft + rad.clientWidth / 2;
    let naechster: number | null = null;
    let abstand = Infinity;
    for (const k of rad.querySelectorAll<HTMLElement>('[data-id]')) {
      const a = Math.abs(k.offsetLeft + k.offsetWidth / 2 - x);
      if (a < abstand) [abstand, naechster] = [a, Number(k.dataset.id)];
    }
    setMitte(naechster);
    clearTimeout(uhr.current);
    uhr.current = setTimeout(() => drehenRef.current(true), RAD_ZURUECK_MS);
  };

  return (
    <div
      ref={ref}
      className={styles.rad}
      role="group"
      aria-label={label}
      onScroll={gescrollt}
      data-tour={dataTour}
    >
      {eintraege.map((e) => (
        <button
          key={e.id}
          type="button"
          data-id={e.id}
          className={`${styles.eintrag}${e.id === mitte ? ' ' + styles.mitte : ''}`}
          aria-current={e.id === aktuell ? 'true' : undefined}
          onClick={() => onTipp(e.id)}
        >
          {e.laeuft && <span className={styles.punkt} aria-label="läuft gerade" role="img" />}
          {/* Der Text steht zweimal da: unsichtbar fett – so ändert sich die Breite beim Hervorheben nicht. */}
          <span className={styles.text} data-text={e.text}>
            {e.text}
          </span>
        </button>
      ))}
    </div>
  );
}
