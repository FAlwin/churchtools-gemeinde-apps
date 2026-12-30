import { useId, type ReactNode } from 'react';
import { Icon } from '../icons/icons';
import { useEscape } from '../bedienung/useEscape';
import { FensterEbene } from './FensterEbene';
import { FensterKnopf } from './FensterKnopf';
import { useHintergrundKlick } from './useHintergrundKlick';
import { useKnopfZeile } from './useKnopfZeile';
import { useOverlayKeyboardInset } from './useOverlayKeyboardInset';
import styles from './Sheet.module.scss';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Beschriftung des Abbrechen-Buttons (Standard: „Abbrechen"); `null`: kein Abbrechen. Nur mit eigenen `knoepfe`. */
  cancelLabel?: string | null;
  /**
   * Die Knöpfe für die Fußzeile (`FensterKnopf`), rechts neben „Abbrechen“. Wer sie reicht, bekommt den Aufbau der
   * ChurchTools-Fenster (E6-O F1, #716): Kopf mit Titel und X, unten rechts die Knöpfe. Ohne bleibt der alte Aufbau –
   * so zogen die Fenster App für App um; seit F5 nutzt ihn keins mehr (`fensterAufbau.test.ts`).
   *
   * **Ein Fenster nur zum Ansehen oder Wählen reicht `null` – dann hat es KEINE Fußzeile**, geschlossen wird mit dem X
   * (Alwin, 02.11.2026: „Schließen und X ist doppelt in dem Fenster“; Entwurf „Fenster mit Zurück“). Bis dahin stand
   * unten ein „Schließen“, „Fertig“ oder „Abbrechen“, das genau dasselbe tat wie das X. Fenster zum Bearbeiten behalten
   * „Abbrechen“ neben ihren Knöpfen – wie in ChurchTools.
   */
  knoepfe?: ReactNode;
  /**
   * Nur mit `knoepfe`: ein Knopf ganz links in der Fußzeile, abgesetzt von „Abbrechen · …“ – „Eintrag löschen“ im
   * Punkt-Fenster (E6-O O3, Entwurf B; `FensterKnopf art="loeschen"`). Steht auch im Dokument zuerst, damit Tastatur und
   * Vorleser dieselbe Reihenfolge haben wie das Auge; stehen die Knöpfe untereinander, steht er unten.
   */
  links?: ReactNode;
  /**
   * Nur mit `knoepfe`: Während etwas läuft (senden, speichern …), sperrt das Fenster X, „Abbrechen“ und den Klick
   * daneben – wie `ConfirmDialog`. Was gerade passiert, zeigt der Hauptknopf oder der Titel (E6-O F2, #720).
   */
  beschaeftigt?: boolean;
  /** Nur mit `knoepfe`: breiter (bis 760 px) – für Fenster, in denen man etwas liest, etwa ein Protokoll (S4-3a). */
  breit?: boolean;
  /** Nur mit `knoepfe`: mittelbreit (bis 560 px) – für eine Feldliste „Beschriftung | Feld“ (Punkt-Fenster, E6-O O3). */
  mittel?: boolean;
  /**
   * Nur mit `knoepfe`: **am Handy bildschirmfüllend** (bis `HANDY_BREITE`), ohne Rand und Rundung – für ein Fenster, in dem
   * man mit dem Finger arbeitet und viel Platz braucht („Punkte ordnen“, W7). Am Rechner bleibt es ein Fenster.
   */
  handyVoll?: boolean;
  /**
   * Nur mit `knoepfe`: das Fenster **schiebt von links herein** und steht am linken Rand über die ganze Höhe – der Ablauf im
   * Liedblatt am iPad (LK2, Entwurf v7), damit das Blatt daneben zu sehen bleibt.
   */
  vonLinks?: boolean;
  /**
   * Was der Tipp neben das Fenster tut – ohne Angabe dasselbe wie X. Ein Fenster mit ungespeicherten Änderungen reicht
   * hier etwas, das dann nicht schließt: Ein versehentlicher Tipp daneben soll nichts verwerfen (Punkt-Fenster).
   */
  onHintergrund?: () => void;
  /**
   * `false`: ohne Einblenden – wenn ein Fenster durch ein gleiches ersetzt wird (‹ › im Punkt-Fenster), soll es nicht
   * flackern.
   */
  einblenden?: boolean;
  /**
   * Nur mit `knoepfe`: „‹“ links neben dem Titel – zurück zur vorigen Seite desselben Fensters (Unterseiten im
   * Lied-Menü, 29.10.2026) oder zu dem Fenster, aus dem dieses aufging (Lied-Menü → Dateien, 02.11.2026: „Wechselt ein
   * Screen im Fenster, soll es einen Zurück-Pfeil geben“). Ohne Angabe kein Pfeil.
   */
  zurueck?: () => void;
  /**
   * Was „Abbrechen“ unten tut – ohne Angabe dasselbe wie das X. Ein Fenster, das über einem anderen aufgeht (Umbenennen
   * über den Dateien), reicht hier den Schritt zurück: Das X schließt alles, „Abbrechen“ nur dieses Fenster
   * (entschieden 02.11.2026).
   */
  onAbbrechen?: () => void;
}

/**
 * Zentriertes Dialog-Fenster (Modal) mit Titel und Abbrechen-Button. **Das Fenster scrollt selbst** (bis
 * 88 % Höhe) – Inhalten darin **keine eigene Scrollfläche** geben (`max-height` + `overflow`): zwei
 * Scrollbereiche ineinander sind am Handy unbedienbar (Alwin, 14.10.2026, „Wer kann?“).
 */
export function Sheet({
  title,
  onClose,
  children,
  cancelLabel = 'Abbrechen',
  knoepfe,
  links,
  beschaeftigt = false,
  breit = false,
  mittel = false,
  handyVoll = false,
  vonLinks = false,
  onHintergrund = onClose,
  einblenden = true,
  zurueck,
  onAbbrechen = onClose,
}: SheetProps) {
  // Hält den Dialog über der iOS-Tastatur frei und verhindert, dass die Seite verrutscht (#207).
  const overlayRef = useOverlayKeyboardInset();
  const titelId = useId();
  const knopfZeile = useKnopfZeile<HTMLDivElement>();
  // Der Tipp daneben. Ohne `knoepfe` (alter Aufbau) gilt wie bisher immer `onClose`.
  const daneben = useHintergrundKlick(
    knoepfe === undefined ? onClose : beschaeftigt ? undefined : onHintergrund,
  );
  // Escape = der Klick daneben (18.11.2026; vorher schloss die Taste kein Fenster): Wer ungespeicherte Änderungen hat,
  // reicht dort etwas, das nicht schließt – so verwirft auch Escape nichts. Gesperrt, solange etwas läuft – aber offen
  // bleibt es dabei, damit die Taste nicht das Fenster darunter schließt.
  useEscape(true, () => {
    if (!beschaeftigt) (knoepfe !== undefined ? onHintergrund : onClose)();
  });

  if (knoepfe !== undefined) {
    // Kopf und Fußzeile bleiben stehen, dazwischen scrollt der Inhalt – das ist die eine Scrollfläche des Fensters.
    return (
      <FensterEbene>
        <div
          ref={overlayRef}
          className={`${styles.overlay}${einblenden ? '' : ` ${styles.still}`}${handyVoll ? ` ${styles.overlayVoll}` : ''}${vonLinks ? ` ${styles.overlayLinks}` : ''}`}
          {...daneben}
        >
          <div
            className={`${styles.sheet} ${styles.ct}${breit ? ` ${styles.breit}` : ''}${mittel ? ` ${styles.mittel}` : ''}${handyVoll ? ` ${styles.handyVoll}` : ''}${vonLinks ? ` ${styles.vonLinks}` : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titelId}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.kopf}>
              {zurueck && (
                <button
                  className={styles.zurueck}
                  aria-label="Zurück"
                  onClick={zurueck}
                  disabled={beschaeftigt}
                >
                  <Icon name="chev-left" size={20} />
                </button>
              )}
              <div id={titelId} className={styles.kopfTitel}>
                {title}
              </div>
              <button
                className={styles.x}
                aria-label="Fenster schließen"
                onClick={onClose}
                disabled={beschaeftigt}
              >
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className={styles.inhalt}>{children}</div>
            {knoepfe !== null && (
              <div
                ref={knopfZeile.ref}
                className={styles.fuss}
                data-stapel={knopfZeile.stapel || undefined}
              >
                {links}
                {cancelLabel !== null && (
                  <FensterKnopf art="zweit" onClick={onAbbrechen} disabled={beschaeftigt}>
                    {cancelLabel}
                  </FensterKnopf>
                )}
                {knoepfe}
              </div>
            )}
          </div>
        </div>
      </FensterEbene>
    );
  }

  return (
    <FensterEbene>
      <div ref={overlayRef} className={styles.overlay} {...daneben}>
        <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
          <div className={styles.title}>{title}</div>
          {children}
          <button className={styles.cancel} onClick={onClose}>
            {cancelLabel ?? 'Abbrechen'}
          </button>
        </div>
      </div>
    </FensterEbene>
  );
}
