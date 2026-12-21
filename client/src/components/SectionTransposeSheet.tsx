import type { ChordProSection } from '@shared/types/index';
import { Sheet } from '@ui/fenster/Sheet';
import styles from './SectionTransposeSheet.module.scss';

interface SectionTransposeSheetProps {
  sections: ChordProSection[];
  /** Halbton-Versatz je Abschnitts-Index (relativ zur Lied-Tonart). */
  value: Record<number, number>;
  onChange: (index: number, semitones: number) => void;
  onReset: () => void;
  onClose: () => void;
  /** „‹“ – zurück ins Lied-Menü, aus dem das Fenster aufging (02.11.2026). */
  zurueck?: () => void;
}

const MIN = -11;
const MAX = 11;

/**
 * Einzelne Abschnitte (Vers/Chorus/…) zusätzlich transponieren (Issue #16).
 * Der Versatz gilt relativ zur aktuellen Lied-Tonart und wird pro Lied gespeichert.
 *
 * **Je Teil, nicht je Stelle im Ablauf** (Alwin, 18.12.2026, OS5): Ein Chorus, der dreimal gesungen wird, wird überall
 * verschoben – die Liste zeigt deshalb die Teile, wie sie im Text stehen (`sections` aus `parseChordPro`, Index = Stelle im
 * Original, dieselbe wie `sectionSemitones[sec.index]` in `chordPdf`). Soll nur eine Stelle anders klingen, bekommt das
 * Lied dafür einen eigenen Teil („Chorus 2“) im Notenblatt-Editor; darauf weist der Hinweis unten hin.
 */
export function SectionTransposeSheet({
  sections,
  value,
  onChange,
  onReset,
  onClose,
  zurueck,
}: SectionTransposeSheetProps) {
  const anyShift = Object.values(value).some((v) => v !== 0);

  function fmt(v: number): string {
    return v > 0 ? `+${v}` : v < 0 ? `${v}` : '±0';
  }

  return (
    <Sheet title="Abschnitte transponieren" onClose={onClose} knoepfe={null} zurueck={zurueck}>
      <div className={styles.hint}>
        Verschiebt einzelne Teile zusätzlich zur Lied-Tonart – überall, wo der Teil gesungen wird.
      </div>
      <div className={styles.list}>
        {sections.length === 0 ? (
          <div className={styles.empty}>Keine Abschnitte vorhanden.</div>
        ) : (
          sections.map((sec, i) => {
            const v = value[i] ?? 0;
            return (
              <div key={i} className={styles.row}>
                <span className={styles.label}>{sec.label || `Abschnitt ${i + 1}`}</span>
                <div className={styles.stepper}>
                  <button
                    className={styles.step}
                    onClick={() => onChange(i, Math.max(MIN, v - 1))}
                    disabled={v <= MIN}
                    aria-label="Tiefer"
                  >
                    −
                  </button>
                  <span className={`${styles.value}${v !== 0 ? ' ' + styles.valueActive : ''}`}>
                    {fmt(v)}
                  </span>
                  <button
                    className={styles.step}
                    onClick={() => onChange(i, Math.min(MAX, v + 1))}
                    disabled={v >= MAX}
                    aria-label="Höher"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
      {anyShift && (
        <button className={styles.reset} onClick={onReset}>
          Alle zurücksetzen
        </button>
      )}
      <div className={`${styles.hint} ${styles.hintUnten}`}>
        Soll nur eine Stelle anders klingen, etwa der letzte Chorus: im Notenblatt einen eigenen
        Teil anlegen („Chorus 2“) und den hier verschieben.
      </div>
    </Sheet>
  );
}
