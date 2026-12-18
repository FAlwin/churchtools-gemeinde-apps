import styles from './FarbWahl.module.scss';

/**
 * **Eine Farbe aus einer festen Reihe wählen** (OS5, Entwurf 4 `.farbwahl`): runde Farbknöpfe, der gewählte mit Ring.
 * Die Farbe selbst ist ein Laufzeitwert (`css`) und kommt deshalb als Inline-Stil – kein Token. Eigene Farben („+“)
 * kommen mit OS4.
 */
export function FarbWahl<T extends string>({
  label,
  wert,
  farben,
  onChange,
}: {
  label: string;
  wert: T;
  farben: readonly { wert: T; name: string; css: string }[];
  onChange: (neu: T) => void;
}) {
  return (
    <div className={styles.farben} role="radiogroup" aria-label={label}>
      {farben.map((f) => (
        <button
          key={f.wert}
          type="button"
          role="radio"
          aria-checked={f.wert === wert}
          aria-label={f.name}
          title={f.name}
          className={styles.farbe}
          onClick={() => onChange(f.wert)}
        >
          <span className={styles.punkt} style={{ background: f.css }} />
        </button>
      ))}
    </div>
  );
}
