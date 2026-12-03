import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { Icon } from '@ui/icons/icons';
import styles from './BlattKopf.module.scss';
import { leistenZiel, type LeistenSpanne } from '../utils/leistenZiel';

/** Ein Lied in der Leiste: seine Stelle im Ablauf und sein Titel (derselbe Weg wie auf dem Blatt, `chartHead`). */
export interface LeistenLied {
  idx: number;
  titel: string;
}

interface AblaufLeisteProps {
  lieder: LeistenLied[];
  /** Nummern vor den Titeln – nur im Ablauf, nicht beim einzelnen Lied aus der Liederliste. */
  mitNummer: boolean;
  /** Die gerade sichtbaren Lieder (Querformat zwei) – grau hinterlegt. */
  sichtbar: ReadonlySet<number>;
  /** Das gewählte Lied – darauf wirken Knöpfe und Lied-Menü. Blau unterstrichen, mit Pfeil. */
  gewaehlt: number;
  /** Was neben dem gewählten Titel steht: Tonart · Fassung · Tempo samt Puls (`BlattKopf`). */
  info: ReactNode;
  /** Lied-Menü offen (für `aria-expanded`). */
  menuOffen: boolean;
  /** Lied-Menü oder eines seiner Fenster offen – das gewählte Lied ist dann hellblau hinterlegt. */
  liedFensterOffen: boolean;
  onTipp: (idx: number) => void;
}

/**
 * **Die Ablauf-Leiste** über dem Blatt (Scheibe B2, Entwurf Variante B mit Alwin, 26.10.2026): alle Lieder des
 * Ablaufs nebeneinander, mit Trennstrichen – wie die Reiter der Ablaufpläne in ChurchTools. Ersetzt die
 * Titel-Kapseln im Kopf und das Springen über die Punkte.
 *
 * **Waagerecht scrollbar**, der Rand blendet aus. Ändert sich das gewählte oder ein sichtbares Lied (Blättern, Pedal,
 * Tipp), scrollt die Leiste so weit mit, dass alle zu sehen sind (`leistenZiel`) – von Hand wischen zeigt, was kommt, ohne umzublättern: Die Leiste liegt
 * im Kopf, außerhalb der Wisch-Fläche des Blatts.
 */
export function AblaufLeiste({
  lieder,
  mitNummer,
  sichtbar,
  gewaehlt,
  info,
  menuOffen,
  liedFensterOffen,
  onTipp,
}: AblaufLeisteProps) {
  const leisteRef = useRef<HTMLElement>(null);

  // Mitscrollen. Effekt-Rumpf in `{ }` – `scrollTo` liefert in neueren Browsern ein Promise, das React sonst als
  // Aufräum-Funktion aufriefe (Chrome 152, weiße Seite beim Verlassen). Abhängig vom Schlüssel der sichtbaren Lieder,
  // nicht von der Menge selbst – die entsteht bei jedem Zeichnen neu und würde jedes Wischen von Hand zurückholen.
  const sichtbarSchluessel = [...sichtbar].sort((a, b) => a - b).join(',');
  useEffect(() => {
    const leiste = leisteRef.current;
    if (!leiste || typeof leiste.scrollTo !== 'function') return;
    const spanne = (idx: number): LeistenSpanne | null => {
      const knopf = leiste.querySelector<HTMLElement>(`[data-lied="${idx}"]`);
      return knopf
        ? { links: knopf.offsetLeft, rechts: knopf.offsetLeft + knopf.offsetWidth }
        : null;
    };
    const gewaehltSpanne = spanne(gewaehlt);
    if (!gewaehltSpanne) return;
    const sichtbarSpannen = sichtbarSchluessel
      .split(',')
      .filter(Boolean)
      .map((s) => spanne(Number(s)))
      .filter((s): s is LeistenSpanne => s !== null);
    const ziel = leistenZiel(
      gewaehltSpanne,
      sichtbarSpannen,
      leiste.scrollLeft,
      leiste.clientWidth,
    );
    if (ziel !== null) leiste.scrollTo({ left: ziel, behavior: 'smooth' });
  }, [gewaehlt, sichtbarSchluessel]);

  return (
    <nav
      ref={leisteRef}
      className={`${styles.leiste}${lieder.length > 1 ? ' ' + styles.leisteRand : ''}`}
      aria-label="Lieder im Ablauf"
      data-tour="chart-lied"
    >
      {lieder.map((l, k) => {
        const istGewaehlt = l.idx === gewaehlt;
        return (
          <Fragment key={l.idx}>
            {k > 0 && <span className={styles.trenner} aria-hidden="true" />}
            <button
              type="button"
              data-lied={l.idx}
              className={`${styles.lied}${sichtbar.has(l.idx) ? ' ' + styles.liedSichtbar : ''}${
                istGewaehlt ? ' ' + styles.liedGewaehlt : ''
              }${istGewaehlt && liedFensterOffen ? ' ' + styles.liedOffen : ''}`}
              aria-current={istGewaehlt ? 'true' : undefined}
              aria-haspopup={istGewaehlt ? 'menu' : undefined}
              aria-expanded={istGewaehlt ? menuOffen : undefined}
              onClick={() => onTipp(l.idx)}
            >
              {/* Nummer, Titel und Info stehen auf EINER Grundlinie (#1231, Alwin 02.12.2026: „E · Alwin Test“ saß
                  höher als „Treu“) – mittig ausgerichtet lagen die kleineren Schriften verschoben. Der Pfeil bleibt
                  außerhalb und mittig: Ein Symbol hat keine Grundlinie. */}
              <span className={styles.liedZeile}>
                {mitNummer && <span className={styles.nummer}>{l.idx + 1}</span>}
                <span className={styles.liedTitel}>{l.titel}</span>
                {istGewaehlt && info}
              </span>
              {istGewaehlt && (
                <Icon name="chev-down" size={14} stroke={2.4} className={styles.pfeil} />
              )}
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}
