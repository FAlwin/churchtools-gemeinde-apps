/**
 * Aussehen-Menü der Chart-Ansicht (#198 – vorher inline in `pages/ChordChart.tsx`).
 *
 * Gilt für das aktive Lied: Schriftgröße und Spaltenzahl. Bewusst ohne Kenntnis der
 * Einstellungs-Struktur – die Komponente meldet nur „so groß" bzw. „so viele Spalten".
 */
import { Segment } from '@ui/bedienung/Segment';
import { stepFontSize } from '../utils/chartSettings';
import { setTeilFuerTeil } from '../utils/devicePrefs';
import { useTeilFuerTeil, WEITERSCHALTEN_OPTIONS } from '../hooks/useTeilFuerTeil';
import { SchalterZeile } from './SchalterZeile';
import styles from '../pages/ChordChart.module.scss';
import { BlattWahl } from './BlattWahl';
import { KlickZeile } from '@ui/bedienung/KlickZeile';

interface ChartAppearanceMenuProps {
  fontSize: number;
  cols: 1 | 2;
  onFontSize: (next: number) => void;
  onCols: (next: 1 | 2) => void;
  onClose: () => void;
  /** „Größen und Farben …“ (OS4): öffnet das eigene Fenster. */
  onGroessenFarben: () => void;
  /**
   * Scroll-Modus: Die Rolle hat keine Spalten – der Schalter entfällt (Alwin, 17.10.2026). Dafür steht hier „Teil für
   * Teil“ (OS2, Entwurf 4): dieselben drei Einstellungen wie in den Einstellungen, je Gerät.
   */
  ohneSpalten?: boolean;
}

export function ChartAppearanceMenu({
  fontSize,
  cols,
  onFontSize,
  onCols,
  onClose,
  onGroessenFarben,
  ohneSpalten = false,
}: ChartAppearanceMenuProps) {
  const teil = useTeilFuerTeil();
  return (
    <>
      <div className={styles.scrim} onClick={onClose} />
      <div className={styles.appMenu}>
        <div className={styles.menuLbl}>Schriftgröße</div>
        <div className={styles.appRow}>
          <button className={styles.stepBtn} onClick={() => onFontSize(stepFontSize(fontSize, -1))}>
            A−
          </button>
          <span className={styles.stepValue}>{fontSize}</span>
          <button className={styles.stepBtn} onClick={() => onFontSize(stepFontSize(fontSize, 1))}>
            A+
          </button>
        </div>

        {/* Dunkles Blatt (OS3, Entwurf 4): je Gerät, dieselbe Einstellung wie unter Einstellungen → Liedansicht. */}
        <div className={styles.menuLbl}>Blatt</div>
        <BlattWahl />

        {!ohneSpalten && <div className={styles.menuLbl}>Spalten</div>}
        {!ohneSpalten && (
          <div className={styles.segGroup}>
            <button
              className={`${styles.segBtn}${cols === 1 ? ' ' + styles.on : ''}`}
              onClick={() => onCols(1)}
            >
              1 Spalte
            </button>
            <button
              className={`${styles.segBtn}${cols === 2 ? ' ' + styles.on : ''}`}
              onClick={() => onCols(2)}
            >
              2 Spalten
            </button>
          </div>
        )}

        {ohneSpalten && (
          <>
            <div className={styles.menuLbl}>Teil für Teil</div>
            <div className={styles.menuSchalter}>
              <SchalterZeile
                label="Nach dem Sprung aufleuchten"
                an={teil.aufleuchten}
                onUmschalten={() => setTeilFuerTeil({ aufleuchten: !teil.aufleuchten })}
              />
              <SchalterZeile
                label="Sprungleiste am Rand"
                an={teil.sprungleiste}
                onUmschalten={() => setTeilFuerTeil({ sprungleiste: !teil.sprungleiste })}
              />
            </div>
            <div className={styles.menuLbl}>Weiterschalten</div>
            <Segment
              value={teil.weiterschalten}
              ariaLabel="Weiterschalten"
              options={WEITERSCHALTEN_OPTIONS}
              onChange={(w) => setTeilFuerTeil({ weiterschalten: w })}
            />
          </>
        )}

        {/* OS4 (Entwurf 4, Kasten Punkt 7): Größen und Farben je Textart im eigenen Fenster. Rahmen und Abstand an der
            Hülle – an der Zeile selbst hinge es an der Reihenfolge im gebauten CSS (KlickZeile setzt Rand und Schrift). */}
        <div className={styles.menuWeiter}>
          <KlickZeile onClick={onGroessenFarben}>
            <span>Größen und Farben …</span>
          </KlickZeile>
        </div>
      </div>
    </>
  );
}
