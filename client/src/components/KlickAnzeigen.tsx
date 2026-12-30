/**
 * **Was beim Klick sichtbar wird** (K3/K4): Punkt im Kopfknopf, Rahmen am Blattrand, große Zahl beim Einzählen. Jede
 * Anzeige hört selbst auf `utils/schlagAnzeige` – das Liedblatt wird nicht bei jedem Schlag neu gezeichnet.
 */
import { useSchlag } from '../hooks/useSchlag';
import styles from './KlickAnzeigen.module.scss';

/** Signal „Puls“: Der Punkt neben dem Tempo im Kopfknopf schlägt mit und färbt den Knopf; die Eins ist größer. */
export function KlickPunkt({ an }: { an: boolean }) {
  const s = useSchlag();
  if (!s || !an) return <span className={styles.schlagDot} aria-hidden="true" />;
  return (
    <span
      // Neues Element je Schlag – so beginnt die Animation von vorn.
      key={s.nr}
      className={`${styles.schlagDot}${s.blitz ? (s.imTakt === 0 ? ' ' + styles.eins : ' ' + styles.an) : ''}`}
      data-leuchtet={s.blitz ? '' : undefined}
      aria-hidden="true"
    />
  );
}

/**
 * Der Puls bei ausgeblendeten Leisten: Mit der Kopfzeile ist auch der Tempo-Knopf weg, darum schlägt derselbe Punkt
 * klein im leeren Rand links oben am Blatt.
 */
export function PulsAmRand() {
  return (
    <div className={styles.amRand} data-puls-am-rand aria-hidden="true">
      <KlickPunkt an />
    </div>
  );
}

/** Signal „Rand“: Rahmen ums Blatt, der auf dem Schlag kurz aufleuchtet. */
export function BlattBlitz() {
  const s = useSchlag();
  if (!s?.blitz) return null;
  return <div key={s.nr} className={styles.blitz} data-blitz aria-hidden="true" />;
}

/** Signal „Zahl“: die große Zahl über dem Blatt, solange eingezählt wird. */
export function Zaehlbild() {
  const s = useSchlag();
  if (!s?.vor) return null;
  return (
    <div className={styles.zaehlbild} data-zaehlbild aria-live="off">
      <div className={styles.zahl}>{s.imTakt + 1}</div>
      <div className={styles.reihe} aria-hidden="true">
        {Array.from({ length: s.schlaege }, (_, i) => (
          <span key={i} className={i === s.imTakt ? styles.aktuell : undefined}>
            {i + 1}
          </span>
        ))}
      </div>
      <div className={styles.unter}>Vorzähler</div>
    </div>
  );
}
