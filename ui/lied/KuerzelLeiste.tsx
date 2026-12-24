import styles from './KuerzelLeiste.module.scss';

/** Ein Kürzel der Leiste – das Kürzel selbst und der volle Name (Screenreader, Hinweis beim Darüberfahren). */
export interface Kuerzel {
  text: string;
  name: string;
  /** Eigener Eintrag des Ablaufs (kein Teil im Liedtext): schräg, nie ein Knopf. */
  eigen?: boolean;
}

/**
 * **Der Ablauf eines Lieds als Kürzel-Leiste** (Lied-Menü B3, OS5, Entwurf 4 `.chips`): V1 V2 C V3 C B C, umbrechend.
 * Mit `onTipp` ist jedes Kürzel ein Knopf (Musik-App: springt beim Scrollen zum Teil), ohne nur eine Anzeige – beim
 * Blättern gibt es nichts anzuspringen, und ein eigener Eintrag (`eigen`) hat kein Ziel. Eckig wie die Sprungleiste und alle Auswahl-Knöpfe (`auswahlKnopf`).
 */
export function KuerzelLeiste({
  kuerzel,
  onTipp,
  ariaLabel,
}: {
  kuerzel: readonly Kuerzel[];
  onTipp?: (index: number) => void;
  ariaLabel: string;
}) {
  if (kuerzel.length === 0) return null;
  return (
    <div className={styles.leiste} role="group" aria-label={ariaLabel}>
      {kuerzel.map((k, i) =>
        onTipp && !k.eigen ? (
          <button
            key={i}
            type="button"
            className={styles.kuerzel}
            title={k.name}
            aria-label={k.name}
            onClick={() => onTipp(i)}
          >
            {k.text}
          </button>
        ) : (
          <span
            key={i}
            className={`${styles.kuerzel} ${styles.still}${k.eigen ? ' ' + styles.eigen : ''}`}
            title={k.eigen ? `${k.name} – eigener Eintrag, kein Teil im Text` : k.name}
          >
            {k.text}
          </span>
        ),
      )}
    </div>
  );
}
