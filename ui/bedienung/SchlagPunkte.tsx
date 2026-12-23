import styles from './SchlagPunkte.module.scss';

/** 2 betont, 1 normal, 0 stumm. */
type Stufe = 0 | 1 | 2;
const NAME: Record<Stufe, string> = { 2: 'betont', 1: 'normal', 0: 'stumm' };

/** **Die Schläge eines Takts als Punkte** (K3): Antippen wechselt die Betonung, `jetzt` markiert den klingenden. */
export function SchlagPunkte({
  muster,
  jetzt,
  onTipp,
}: {
  muster: readonly Stufe[];
  jetzt: number | null;
  onTipp: (stelle: number) => void;
}) {
  return (
    <div className={styles.punkte} role="group" aria-label="Schläge im Takt">
      {muster.map((b, i) => (
        <button
          key={i}
          type="button"
          className={`${styles.punkt}${b === 2 ? ' ' + styles.betont : b === 0 ? ' ' + styles.stumm : ''}${jetzt === i ? ' ' + styles.jetzt : ''}`}
          onClick={() => onTipp(i)}
          aria-label={`Schlag ${i + 1}: ${NAME[b]}`}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
}
