import { useEffect, useState } from 'react';
import type { Pause } from '@shared/ct/lauf';
import { Spinner } from '../bedienung/Spinner';
import { FensterKnopf } from '../fenster/FensterKnopf';
import type { LaufAnzeige } from './useLauf';
import styles from './Einrichtung.module.scss';

/** „1:45“ – aufgerundet, damit nie „0:00“ dasteht, während noch gewartet wird. */
function restText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Ruhig, kein Fehler: ChurchTools macht Pause, und es geht von selbst weiter. */
export function PauseHinweis({ pause }: { pause: Pause }) {
  const [jetzt, setJetzt] = useState(() => Date.now());
  // Gerechnet wird aus dem Zeitpunkt – im Hintergrund laufen Zeitgeber langsamer, ein Zähler ginge dann falsch.
  useEffect(() => {
    const uhr = setInterval(() => setJetzt(Date.now()), 500);
    return () => clearInterval(uhr);
  }, []);
  return (
    <div className={styles.hinweis}>
      <span role="status">
        {pause.art === 'bremse'
          ? 'ChurchTools macht kurz Pause.'
          : 'ChurchTools antwortet gerade nicht.'}
      </span>{' '}
      {/* Nicht im `status`: Sonst läse ein Screenreader jede Sekunde vor. */}
      <b className={styles.rest}>Weiter in {restText(pause.bis - jetzt)} …</b>
      <br />
      Du musst nichts tun. Lass das hier einfach offen.
    </div>
  );
}

/** Solange geladen oder geprüft wird: Kringel, Fortschritt, bei einer Pause der Hinweis – und „Anhalten“. */
export function LaufStand({
  anzeige: { pause, fortschritt },
  text,
  onAnhalten,
}: {
  anzeige: LaufAnzeige;
  text: string;
  onAnhalten: () => void;
}) {
  return (
    <div className={styles.laeuft}>
      <Spinner />
      <p className={styles.leise}>
        {text}
        {fortschritt && ` ${fortschritt.fertig} von ${fortschritt.von}`}
      </p>
      {pause && <PauseHinweis pause={pause} />}
      {(pause || fortschritt) && (
        <FensterKnopf art="zweit" onClick={onAnhalten}>
          Anhalten
        </FensterKnopf>
      )}
    </div>
  );
}

/** Nach „Anhalten“ beim Prüfen oder Laden. */
export function AngehaltenHinweis({ onWeiter }: { onWeiter: () => void }) {
  return (
    <div className={styles.laeuft}>
      <p>Angehalten. Es wurde nur gelesen, in ChurchTools ist nichts geändert.</p>
      <FensterKnopf art="zweit" onClick={onWeiter}>
        Weiter prüfen
      </FensterKnopf>
    </div>
  );
}
