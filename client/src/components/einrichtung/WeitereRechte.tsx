import { RECHTE_ANLEITUNG } from '../../services/funktionen';
import styles from './Einrichtung.module.scss';

/** Lieder, Abläufe …: Das entscheidet jede Gemeinde selbst in ChurchTools – hier nur der Weg zum Vorschlag. */
export function WeitereRechte() {
  return (
    <p className={styles.leise}>
      Wer welche Lieder und Abläufe sieht, legst du direkt in ChurchTools fest.{' '}
      <a href={RECHTE_ANLEITUNG} target="_blank" rel="noreferrer">
        Vorschlag ansehen
      </a>
    </p>
  );
}
