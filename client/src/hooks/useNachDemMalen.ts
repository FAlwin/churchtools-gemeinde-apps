import { useCallback, useEffect, useRef } from 'react';

/**
 * **Erst fertig speichern, dann weiter** (28.12.2026): Wer beim Malen die Notizen einer anderen Person wählt, beendet das
 * Malen – und erst wenn dessen Speichern durch ist, wird umgeschaltet. Würde beides in einem Zug passieren, schriebe die
 * Mal-Ebene der Rolle ihre gesammelten Striche, während die eigene Ebene schon ausgeblendet ist, und sie gingen verloren.
 *
 * Beim Blättern ist mit dem Ausschalten alles gespeichert. Beim Scrollen meldet die Ansicht selbst, wann sie fertig ist
 * (`meldetSelbst`, `ScrollDeck` → `onMalenBeendet` → `fertig`). Wird weitergemalt, ist der Auftrag hinfällig.
 */
export function useNachDemMalen(malt: boolean, meldetSelbst: boolean) {
  const offen = useRef<(() => void) | null>(null);
  const fertig = useCallback(() => {
    const tun = offen.current;
    offen.current = null;
    tun?.();
  }, []);
  const danach = useCallback((tun: () => void) => {
    offen.current = tun;
  }, []);
  useEffect(() => {
    if (malt) offen.current = null;
    else if (!meldetSelbst) fertig();
  }, [malt, meldetSelbst, fertig]);
  return { danach, fertig };
}
