import { useEffect, useRef } from 'react';

/** So oft wird bei „höchstens … Anmeldungen“ gezählt, solange die Veranstaltung offen ist (G3). */
export const ZAEHL_TAKT_MS = 2 * 60 * 1000;

/**
 * **Zählen im Takt** (G3) – `was: null` heißt aus. Läuft auch weiter, wenn der Tab im Hintergrund liegt: Der Tipp für den
 * Anmeldestart lautet „lasst die Veranstaltung offen“. Browser dürfen Zeitgeber dort strecken, aber nicht anhalten.
 */
export function useZaehlTakt<T>(was: T | null, zaehlen: (was: T) => void): void {
  const jetzt = useRef({ was, zaehlen });
  jetzt.current = { was, zaehlen };
  const an = was !== null;
  useEffect(() => {
    if (!an) return;
    const takt = setInterval(() => {
      const { was: w, zaehlen: z } = jetzt.current;
      if (w !== null) z(w);
    }, ZAEHL_TAKT_MS);
    return () => clearInterval(takt);
  }, [an]);
}
