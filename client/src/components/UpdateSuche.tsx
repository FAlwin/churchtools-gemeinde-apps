import { useState } from 'react';
import { useSwUpdate, type PruefErgebnis } from '../hooks/useSwUpdate';
import { useUpdateCheck } from '../hooks/useUpdateCheck';
import styles from '../pages/Settings.module.scss';

const VERSION: string = (import.meta.env.VITE_APP_VERSION as string | undefined) || 'dev';

/**
 * Die Zeile „Nach Updates suchen“ auf der ersten Seite der Einstellungen (mit der laufenden Version). Nur in der eigenen
 * App – in der ChurchTools-Erweiterung gibt es keinen Service Worker.
 */
export function UpdateSuche() {
  const sw = useSwUpdate();
  const check = useUpdateCheck();
  const [stand, setStand] = useState<PruefErgebnis | 'sucht' | null>(null);

  const meldung =
    stand === 'neu'
      ? 'Neue Version gefunden – unten auf „Jetzt laden“ tippen.'
      : stand === 'laedt'
        ? 'Eine neue Version wird noch geladen. Bitte gleich noch einmal versuchen.'
        : stand === 'fehler'
          ? 'Gerade nicht prüfbar. Bitte mit Netz noch einmal versuchen.'
          : stand === 'aktuell'
            ? check.available
              ? `Version ${check.latest} ist erschienen, auf diesem Server aber noch nicht eingespielt.`
              : 'Du hast die neueste Version.'
            : null;

  return (
    <>
      <button
        type="button"
        className={`${styles.setRow} ${styles.tappable}`}
        disabled={stand === 'sucht'}
        onClick={() => {
          setStand('sucht');
          void sw.pruefeJetzt().then(setStand);
        }}
      >
        <span className={styles.setLabel}>
          {stand === 'sucht' ? 'Suche nach Updates …' : 'Nach Updates suchen'}
        </span>
        <span className={styles.setValue}>{VERSION}</span>
      </button>
      {meldung && (
        <p className={styles.installHint} role="status">
          {meldung}
        </p>
      )}
    </>
  );
}
