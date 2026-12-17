import type { ReactNode } from 'react';
import styles from './SaeulenReihe.module.scss';

/** Ein Teil einer Säule: besetzt (blau), frei bzw. leer geblieben (rot gestrichelt) oder „0×“ (grau). */
export type SaeulenTeil = { art: 'besetzt' | 'frei' | 'null'; wert: number };

export interface Saeule {
  schluessel: string;
  /** Die Zahl über der Säule. */
  zahl: number;
  /** Was über der Säule steht, wenn nicht die Zahl allein („18 leer“, „voll“). */
  zahlText?: string;
  /** Die Zahl über der Säule rot färben (im Anteil-Modus: mehr leer als besetzt). */
  warnung?: boolean;
  /** Von unten nach oben. */
  teile: SaeulenTeil[];
  /** Was unter der Säule steht („Dez“) – nur Beiwerk, der Name für Vorleser ist `ansage`. */
  beschriftung: ReactNode;
  /** Was die Säule bedeutet, als ganzer Satz – Name des Knopfes für Vorleser. */
  ansage: string;
}

/**
 * **Eine Reihe antippbarer Säulen** (Z6-2b, Statistik der „Auswertung“): Monate und Verteilung teilen sich sie. Reines CSS –
 * die Höhe ist der Anteil an der höchsten Säule (oder, mit `anteil`, der Anteil an der eigenen Säule), die Zahl steht darüber, darunter die Beschriftung. Jede Säule ist ein Knopf
 * (Tastatur, Vorleser, `aria-pressed`); wer sie antippt, zeigt den Satz dazu selbst unter der Reihe (`aria-live`) – hier steht
 * nur die Auswahl.
 */
export function SaeulenReihe({
  titel,
  spalten,
  gewaehlt,
  onWahl,
  eng = false,
  anteil = false,
}: {
  titel: string;
  spalten: Saeule[];
  gewaehlt: string | null;
  /** Noch einmal antippen nimmt die Wahl zurück (`null`). */
  onWahl: (schluessel: string | null) => void;
  /** Viele Säulen (über ein halbes Jahr): engere Abstände und kleinere Schrift, damit am Handy nichts überläuft. */
  eng?: boolean;
  /**
   * Alle Säulen gleich hoch, das Blau zeigt den Anteil „besetzt“ – der Rest bleibt als zarte rote Fläche stehen (Monate: wie voll
   * sind sie?). Ohne: die Höhe ist die Menge im Vergleich zur höchsten Säule (Verteilung).
   */
  anteil?: boolean;
}) {
  const hoechste = Math.max(1, ...spalten.map((s) => s.teile.reduce((n, t) => n + t.wert, 0)));
  return (
    <div
      className={`${styles.saeulen}${eng ? ` ${styles.eng}` : ''}${anteil ? ` ${styles.anteil}` : ''}`}
      role="group"
      aria-label={titel}
    >
      {spalten.map((s) => (
        <button
          key={s.schluessel}
          type="button"
          className={`${styles.saeule}${gewaehlt === s.schluessel ? ` ${styles.an}` : ''}${s.teile.every((t) => t.wert === 0) ? ` ${styles.leer}` : ''}`}
          aria-pressed={gewaehlt === s.schluessel}
          aria-label={s.ansage}
          onClick={() => onWahl(gewaehlt === s.schluessel ? null : s.schluessel)}
        >
          <span
            className={`${styles.zahl}${s.zahl > 0 ? '' : ` ${styles.leise}`}${s.warnung ? ` ${styles.warnung}` : ''}`}
          >
            {s.zahlText ?? s.zahl}
          </span>
          <span className={styles.flaeche} aria-hidden="true">
            {[...s.teile]
              // Im Anteil-Modus bleibt „frei“ die Fläche der Säule selbst; nur das Besetzte wird gemalt.
              .filter((t) => t.wert > 0 && !(anteil && t.art === 'frei'))
              .reverse()
              .map((t) => (
                <i
                  key={t.art}
                  className={styles[t.art]}
                  style={{
                    height: `${
                      (t.wert /
                        (anteil
                          ? Math.max(
                              1,
                              s.teile.reduce((n, x) => n + x.wert, 0),
                            )
                          : hoechste)) *
                      100
                    }%`,
                  }}
                />
              ))}
          </span>
          <span className={styles.beschriftung} aria-hidden="true">
            {s.beschriftung}
          </span>
        </button>
      ))}
    </div>
  );
}
