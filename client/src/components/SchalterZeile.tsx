import styles from '../pages/Settings.module.scss';
import { Schalter } from '@ui/bedienung/Schalter';
import { Etikett } from '@ui/bedienung/Etikett';

interface SchalterZeileProps {
  /** Beschriftung links – zugleich der Name des Schalters für Screenreader. */
  label: string;
  an: boolean;
  onUmschalten: () => void;
  /** Erklärung unter der Beschriftung (optional, z. B. im Teilen-Fenster). */
  hinweis?: string;
  /** Kleines Etikett „neu“ neben der Beschriftung – für eine Einstellung, die gerade dazukam (OS2). */
  neu?: boolean;
}

/**
 * Eine Einstellungszeile mit Schalter rechts (#407). Die ganze Zeile ist EIN Knopf mit
 * `aria-pressed`; der Schalter darin ist reine Anzeige.
 *
 * Stand bis zum 23.09.2026 dreimal fast wortgleich in `pages/Settings.tsx` – und zwar als klickbare
 * Zeile mit einem ZWEITEN Knopf darin, der per `stopPropagation` verhindern musste, dass ein Tipp
 * doppelt schaltet (dann springt der Wert zweimal, also gar nicht). Verschachtelte Bedienelemente
 * sind außerdem für Screenreader ein Ärgernis. Ein einziger Knopf braucht beides nicht. Der Schalter selbst ist
 * `Schalter` (#413) – derselbe wie in `LinksManager` und im Punkt-Fenster (`ui/ablauf/PunktFenster`).
 */
export function SchalterZeile({ label, an, onUmschalten, hinweis, neu }: SchalterZeileProps) {
  const beschriftung = (
    <span className={styles.setLabel}>
      {label}
      {neu && (
        <>
          {' '}
          <Etikett ton="blau">neu</Etikett>
        </>
      )}
    </span>
  );
  return (
    <button
      type="button"
      className={`${styles.setRow} ${styles.tappable}`}
      aria-pressed={an}
      onClick={onUmschalten}
    >
      {hinweis ? (
        <span className={styles.textMitHinweis}>
          {beschriftung}
          <span className={styles.zeilenHinweis}>{hinweis}</span>
        </span>
      ) : (
        beschriftung
      )}
      <Schalter an={an} />
    </button>
  );
}
