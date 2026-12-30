import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { TonartFenster } from '@ui/lied/TonartFenster';
import styles from '@ui/lied/tonartKnoepfe.module.scss';

interface KeyPickerProps {
  currentKey: string;
  /** Ziel-/Originaltonart, auf die zurückgesetzt werden kann. */
  defaultKey: string;
  /** true, wenn aktuell eine abweichende Tonart aktiv ist (Reset anbieten). */
  isCustom: boolean;
  onPick: (key: string) => void;
  onReset: () => void;
  onClose: () => void;
  /** „‹“ – zurück ins Lied-Menü, aus dem das Fenster aufging (02.11.2026). */
  zurueck?: () => void;
  /**
   * „Einzelne Abschnitte“ unter den Tonarten (OS5, Entwurf 4): öffnet „Abschnitte transponieren“. `aktiv` = wie viele
   * Teile verschoben sind. Fehlt es (etwa beim Dokument), bleibt das Fenster, wie es war.
   */
  abschnitte?: { aktiv: number; onOpen: () => void };
}

/**
 * Tonart zum Transponieren wählen – das Raster ist `TonartFenster`, dasselbe wie in jedem Tonart-Feld; seit OS5 der
 * Weg über die Kachel „Tonart“ im Lied-Menü. Unter dem Raster: Zurücksetzen und „Einzelne Abschnitte“.
 */
export function KeyPicker({
  currentKey,
  defaultKey,
  isCustom,
  onPick,
  onReset,
  onClose,
  zurueck,
  abschnitte,
}: KeyPickerProps) {
  return (
    <TonartFenster
      aktuell={currentKey}
      onWaehle={onPick}
      onClose={onClose}
      zurueck={zurueck}
      gaengig
      unten={
        <>
          {isCustom && (
            <button className={styles.reset} onClick={onReset}>
              Zurücksetzen (Original: {defaultKey})
            </button>
          )}
          {abschnitte && (
            <>
              <div className={styles.secLbl} style={{ marginTop: 16 }}>
                Einzelne Abschnitte
              </div>
              <KlickZeile onClick={abschnitte.onOpen} className={styles.abschnitte}>
                <span className={styles.abschnitteName}>Abschnitte transponieren</span>
                <span
                  className={abschnitte.aktiv > 0 ? styles.abschnitteAktiv : styles.abschnitteWert}
                >
                  {abschnitte.aktiv > 0 ? `${abschnitte.aktiv} aktiv` : '–'}
                </span>
              </KlickZeile>
              <p className={styles.hinweis}>
                Für einen Tonartwechsel im Lied, etwa den letzten Chorus einen Ton höher.
              </p>
            </>
          )}
        </>
      }
    />
  );
}
