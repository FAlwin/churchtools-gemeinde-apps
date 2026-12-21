import { useCallback, useEffect, useRef } from 'react';
import {
  doppeltippErkennen,
  nachklickSchlucken,
  type DoppeltippErkenner,
} from '../utils/doppeltipp';
import { useLatestRef } from './useLatestRef';

/**
 * Der Tipp in die Mitte des Liedblatts (#319 + Doppeltipp, 21.12.2026).
 *
 * `doppeltipp` aus: jeder Tipp ruft `einzel` sofort – wie bisher, ohne Warten. An: `einzel` erst nach dem Zeitfenster,
 * ein zweiter Tipp ruft `doppel`. Wird `doppeltipp` abgeschaltet (Malen beginnt) oder die Ansicht verlassen, verfällt
 * ein wartender Tipp ohne Wirkung.
 */
export function useMitteTipp(doppeltipp: boolean, einzel: () => void, doppel: () => void) {
  const einzelRef = useLatestRef(einzel);
  const doppelRef = useLatestRef(doppel);
  const erkennerRef = useRef<DoppeltippErkenner | null>(null);

  useEffect(() => {
    if (!doppeltipp) return;
    const erkenner = doppeltippErkennen({
      einzel: () => einzelRef.current(),
      doppel: () => {
        // Erst die Sperre, dann schließen: Der Klick, den der Tipp nachreicht, träfe sonst den Ablauf darunter.
        nachklickSchlucken();
        doppelRef.current();
      },
    });
    erkennerRef.current = erkenner;
    return () => {
      erkenner.abbrechen();
      erkennerRef.current = null;
    };
  }, [doppeltipp, einzelRef, doppelRef]);

  const tipp = useCallback(
    (x: number, y: number): boolean => {
      const erkenner = erkennerRef.current;
      if (erkenner) return erkenner.tipp(x, y);
      einzelRef.current();
      return false;
    },
    [einzelRef],
  );
  const abbrechen = useCallback(() => erkennerRef.current?.abbrechen(), []);
  /** Ein Finger setzt auf – das Zeitfenster gilt bis zum Aufsetzen, nicht bis zum Loslassen. */
  const runter = useCallback((x: number, y: number) => erkennerRef.current?.runter(x, y), []);

  return { tipp, abbrechen, runter };
}
