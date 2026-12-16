import { Etikett } from '@ui/bedienung/Etikett';
import type { VorrangMarke } from './planSicht';
import styles from './VorrangEtiketten.module.scss';

/** „zuerst“ (blau) und „später“ (grau) im Kopf eines Termins (Z1-3) – ein Etikett je Stufe, lange Texte gekürzt (`title` ganz). */
export function VorrangEtiketten({ marken }: { marken: VorrangMarke[] }) {
  if (marken.length === 0) return null;
  return (
    <span className={styles.reihe}>
      {marken.map((m) => (
        <span key={m.stufe} className={styles.eins}>
          <Etikett ton={m.stufe === 'zuerst' ? 'blau' : 'neutral'} title={m.titel}>
            {m.text}
          </Etikett>
        </span>
      ))}
    </span>
  );
}
