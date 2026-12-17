import styles from './ZahlWahl.module.scss';

/**
 * **− Wert +** (EO-2b): eine Zahl mit zwei Knöpfen statt eines Zahlfelds – der Wert steht lesbar mittendrin
 * („3 Monate“, „2-mal“), man tippt nichts ein und kann nichts Ungültiges schreiben. Ein Baustein für die Zeilen
 * „Gezählt je“, „Mindestens“ und „Höchstens“ im Zauberstab und das Fenster einer Person.
 *
 * - `wert` zwischen `min` und `max`; an den Grenzen sperrt der Knopf (kein stilles Festklemmen).
 * - **`ohneGrenze`**: unterhalb von `min` gibt es „keine Grenze“ (`null`) – − von `min` geht dorthin, + von dort auf
 *   `ausKeineGrenze` (Vorgabe `min`). Ohne `ohneGrenze` kann der Wert trotzdem `null` sein (Anzeige „keine Grenze“, etwa
 *   bei einer Person, die den Wert der Gruppe erbt): + setzt dann `ausKeineGrenze`, − ist gesperrt.
 * - `text` macht aus der Zahl den Anzeigetext; die Beschriftung `label` trägt die Gruppe und beide Knöpfe
 *   („{label} weniger“ / „{label} mehr“).
 */
export function ZahlWahl({
  label,
  wert,
  min,
  max,
  onChange,
  text,
  ohneGrenze = false,
  ausKeineGrenze,
  keineGrenzeText = 'keine Grenze',
  disabled = false,
}: {
  label: string;
  wert: number | null;
  min: number;
  max: number;
  onChange: (neu: number | null) => void;
  text: (n: number) => string;
  ohneGrenze?: boolean;
  ausKeineGrenze?: number;
  keineGrenzeText?: string;
  disabled?: boolean;
}) {
  const weniger = () => {
    if (wert === null) return;
    onChange(wert > min ? wert - 1 : ohneGrenze ? null : wert);
  };
  const mehr = () => {
    if (wert === null) onChange(Math.min(max, Math.max(min, ausKeineGrenze ?? min)));
    else if (wert < max) onChange(wert + 1);
  };
  const wenigerGesperrt = disabled || wert === null || (wert <= min && !ohneGrenze);
  const mehrGesperrt = disabled || (wert !== null && wert >= max);
  return (
    <span className={styles.wahl} role="group" aria-label={label}>
      <button
        type="button"
        className={styles.knopf}
        disabled={wenigerGesperrt}
        aria-label={`${label} weniger`}
        onClick={weniger}
      >
        −
      </button>
      <span className={wert === null ? `${styles.wert} ${styles.ohne}` : styles.wert}>
        {wert === null ? keineGrenzeText : text(wert)}
      </span>
      <button
        type="button"
        className={styles.knopf}
        disabled={mehrGesperrt}
        aria-label={`${label} mehr`}
        onClick={mehr}
      >
        +
      </button>
    </span>
  );
}
