import { useEffect, useState } from 'react';
import { msBisTakt } from '@shared/ct/liveAgenda';

/**
 * **Die Uhr der Live-Anzeigen** (Uhr des Geräts, ms): springt jede Sekunde, und zwar NUR im Sekundentakt (`msBisTakt`) – mittig
 * zwischen den Sprüngen der Anzeige, nach jedem Takt neu ausgerichtet (kein Weglaufen), nie nach einer Abfrage: sonst stünde eine
 * Sekunde mal 0,5 s, mal 1,5 s (Fund 20.12.2026). `versatz` = um wie viel das Gerät ChurchTools vorausgeht.
 */
export function useSekundenTakt(versatz: number): number {
  const [jetzt, setJetzt] = useState(() => Date.now());
  useEffect(() => {
    let timer: number | undefined;
    const naechster = () => {
      timer = window.setTimeout(
        () => {
          setJetzt(Date.now());
          naechster();
        },
        msBisTakt(Date.now(), versatz),
      );
    };
    naechster();
    return () => window.clearTimeout(timer);
  }, [versatz]);
  return jetzt;
}
