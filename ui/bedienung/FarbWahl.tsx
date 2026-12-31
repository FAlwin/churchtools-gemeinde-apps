import { useState } from 'react';
import { Icon } from '../icons/icons';
import styles from './FarbWahl.module.scss';

/**
 * **Eine von wenigen festen Farben wählen:** Der Punkt-Knopf klappt die Reihe auf, jede Farbe hat einen Namen für
 * Screenreader. Steht in einer umbrechenden Zeile; die Reihe nimmt die nächste Zeile ein.
 */
export function FarbWahl({
  farben,
  wert,
  onWahl,
  name,
}: {
  farben: readonly { name: string; wert: string }[];
  wert: number;
  onWahl: (nr: number) => void;
  /** Wofür die Farbe ist („Rot“). */
  name: string;
}) {
  const [offen, setOffen] = useState(false);
  const jetzt = farben[wert % farben.length];
  return (
    <>
      <button
        type="button"
        className={styles.knopf}
        aria-label={`Farbe von ${name}: ${jetzt.name}`}
        aria-expanded={offen}
        onClick={() => setOffen(!offen)}
      >
        <span className={styles.punkt} style={{ background: jetzt.wert }} />
      </button>
      {offen && (
        <span className={styles.reihe} role="group" aria-label={`Farben für ${name}`}>
          {farben.map((f, i) => (
            <button
              key={f.name}
              type="button"
              className={styles.knopf}
              aria-label={f.name}
              aria-pressed={i === wert}
              title={f.name}
              onClick={() => {
                setOffen(false);
                onWahl(i);
              }}
            >
              <span className={styles.punkt} style={{ background: f.wert }}>
                {i === wert && <Icon name="check" size={14} stroke={3} />}
              </span>
            </button>
          ))}
        </span>
      )}
    </>
  );
}
