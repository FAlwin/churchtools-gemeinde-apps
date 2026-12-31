import type { ReactNode } from 'react';
import { PauseHinweis } from '../einrichtung/LaufStand';
import type { LaufAnzeige } from '../einrichtung/useLauf';
import { FensterKnopf } from '../fenster/FensterKnopf';
import { aenderungenText } from './aenderungenText';
import styles from './SpeicherLeiste.module.scss';

interface Props {
  /** So viele Änderungen sind offen. */
  anzahl: number;
  speichert: boolean;
  onVerwerfen: () => void;
  onSpeichern: () => void;
  /** Speichern geht gerade nicht (z. B. ein ungültiges Feld); Verwerfen bleibt möglich. */
  speichernGesperrt?: boolean;
  onRueckgaengig?: () => void;
  /** Meldung über der Zeile (Fehler des letzten Versuchs). */
  meldung?: ReactNode;
  /** Kleiner Warnhinweis unter dem Zähltext. */
  hinweis?: ReactNode;
  /** Langer Lauf: Fortschritt, Pause von ChurchTools und „Anhalten“. */
  lauf?: { anzeige: LaufAnzeige; onAnhalten: () => void };
}

/**
 * **Die Leiste „N Änderungen nicht gespeichert · Verwerfen · Speichern“**, die unten klebt (Dienstplaner-Einstellungen,
 * Gruppeneinteilung).
 */
export function SpeicherLeiste({
  anzahl,
  speichert,
  onVerwerfen,
  onSpeichern,
  speichernGesperrt = false,
  onRueckgaengig,
  meldung,
  hinweis,
  lauf,
}: Props) {
  const stand = speichert ? lauf?.anzeige.fortschritt : null;
  const pause = speichert ? lauf?.anzeige.pause : null;
  return (
    <div className={styles.leiste} role="group" aria-label="Noch nicht gespeichert">
      {meldung}
      {pause && (
        <div className={styles.pause}>
          <PauseHinweis pause={pause} />
        </div>
      )}
      <span role="status">
        {aenderungenText(anzahl)}
        {stand && ` · ${stand.fertig} von ${stand.von}`}
        {hinweis && <small className={styles.hinweis}>{hinweis}</small>}
      </span>
      <span className={styles.knoepfe}>
        {speichert && lauf ? (
          <FensterKnopf art="link" onClick={lauf.onAnhalten}>
            Anhalten
          </FensterKnopf>
        ) : (
          <>
            {onRueckgaengig && (
              <FensterKnopf art="link" disabled={speichert} onClick={onRueckgaengig}>
                Rückgängig
              </FensterKnopf>
            )}
            <FensterKnopf art="loeschen" disabled={speichert} onClick={onVerwerfen}>
              Verwerfen
            </FensterKnopf>
          </>
        )}
        <FensterKnopf disabled={speichert || speichernGesperrt} onClick={onSpeichern}>
          {speichert ? 'Wird gespeichert …' : 'Speichern'}
        </FensterKnopf>
      </span>
    </div>
  );
}
