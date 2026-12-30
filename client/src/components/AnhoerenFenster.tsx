import { useEffect } from 'react';
import { DateiZeile } from '@ui/dateien/DateiZeile';
import type { Aufnahme } from '../utils/anhoeren';
import { WerkzeugFenster } from './WerkzeugFenster';
import blatt from '../pages/ChordChart.module.scss';
import styles from './AnhoerenFenster.module.scss';

/**
 * **„Anhören“: die Links zu den Aufnahmen des Arrangements** (Entwurf `ideen-audio-v2`, Stufe a – von Alwin gewählt: Knopf
 * in der Leiste, Fenster darunter wie „Tempo“). Jeder Link öffnet außerhalb der App.
 *
 * Datenschutz: Es wird nichts eingebettet und nichts vorgeladen (kein Player, kein Vorschaubild) – zu YouTube, Spotify
 * und Co. geht erst dann etwas, wenn jemand den Link antippt.
 */
export function AnhoerenFenster({
  titel,
  aufnahmen,
  onClose,
}: {
  /** Name des Lieds, wie auf dem Blatt. */
  titel: string;
  aufnahmen: Aufnahme[];
  onClose: () => void;
}) {
  // Mit dem Pedal weitergeblättert zu einem Lied ohne Aufnahmen: zu – sonst ginge das Fenster beim Zurückblättern auf.
  const leer = aufnahmen.length === 0;
  useEffect(() => {
    if (leer) onClose();
  }, [leer, onClose]);
  if (leer) return null;

  return (
    <WerkzeugFenster className={blatt.notizenFenster} titel={`Anhören: ${titel}`} onClose={onClose}>
      <p className={styles.hinweis}>Die Aufnahmen öffnen außerhalb der App.</p>
      <ul className={styles.liste}>
        {aufnahmen.map((a, i) => (
          <li key={i}>
            <DateiZeile
              href={a.url}
              symbol="external-link"
              titel={a.name}
              unter={`Bei ${a.ort} öffnen`}
            />
          </li>
        ))}
      </ul>
    </WerkzeugFenster>
  );
}
