import { punktZeilen, type Punkt } from '@shared/ct/einrichtung';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import styles from './Einrichtung.module.scss';

/** Was ein Punkt bedeutet, Zeile für Zeile, mit dem Link nach ChurchTools, falls er einen hat. */
export function Details({ punkt, ablagen }: { punkt: Punkt; ablagen: readonly KategorieAngabe[] }) {
  const link = punkt.art === 'eigen' ? punkt.link : undefined;
  return (
    <ul className={styles.details}>
      {punktZeilen(punkt, ablagen).map((z) => (
        <li key={z}>{z}</li>
      ))}
      {link && (
        <li>
          <a href={link.adresse} target="_blank" rel="noreferrer">
            {link.text}
          </a>
        </li>
      )}
    </ul>
  );
}
