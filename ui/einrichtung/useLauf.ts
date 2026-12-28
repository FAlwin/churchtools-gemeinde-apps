import { useCallback, useEffect, useRef, useState } from 'react';
import { laufMitWarten, type Lauf, type Pause } from '@shared/ct/lauf';
import { bremsRestMs } from '../ct/verbindung';
import { hindernisAus } from './meldung';

export interface LaufAnzeige {
  /** ChurchTools macht Pause – bis wann. */
  pause: Pause | null;
  /** Wie viele Punkte schon geprüft sind. */
  fortschritt: { fertig: number; von: number } | null;
}

const NICHTS: LaufAnzeige = { pause: null, fortschritt: null };

/**
 * **Prüfen und Einrichten mit Geduld:** `starten()` liefert einen Lauf, der bei einer Bremse von ChurchTools wartet; `anzeige` sagt
 * der Oberfläche, worauf. Es läuft immer nur einer – ein neuer beendet den vorigen, ebenso `anhalten()` und das Schließen.
 */
export function useLauf(): { anzeige: LaufAnzeige; starten: () => Lauf; anhalten: () => void } {
  const [anzeige, setAnzeige] = useState(NICHTS);
  const aktuell = useRef<AbortController | null>(null);
  const anhalten = useCallback(() => aktuell.current?.abort(), []);
  // Fenster zu: auch das Warten endet.
  useEffect(() => {
    return anhalten;
  }, [anhalten]);

  const starten = useCallback(() => {
    aktuell.current?.abort();
    const dieser = new AbortController();
    aktuell.current = dieser;
    setAnzeige(NICHTS);
    const zeige = (teil: Partial<LaufAnzeige>) => {
      if (aktuell.current === dieser) setAnzeige((alt) => ({ ...alt, ...teil }));
    };
    return laufMitWarten({
      signal: dieser.signal,
      einordnen: hindernisAus,
      bremsRest: bremsRestMs,
      onPause: (pause) => zeige({ pause }),
      onFortschritt: (fertig, von) => zeige({ fortschritt: { fertig, von } }),
    });
  }, []);
  return { anzeige, starten, anhalten };
}
