/**
 * **Der Adresse folgen, aber vor dem Weggehen fragen** (H4, Vorbild `dienstplaner/src/App.tsx`): Jeder Weg aus der
 * Einteilung – Reiter, „Übersicht“, „Zurück“ des Browsers – ändert die Adresse. Ist dort etwas offen, geht sie zurück,
 * und die Ansicht fragt.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Verlassen } from './EinteilungReiter';

export function useAdressWaechter(onWechsel: () => void): Verlassen {
  const offen = useRef(false);
  // `hashchange` kennt die alte Adresse nicht mehr.
  const angenommen = useRef(window.location.hash);
  const [ziel, setZiel] = useState<string | null>(null);
  const wechsel = useRef(onWechsel);
  useEffect(() => {
    wechsel.current = onWechsel;
  });

  useEffect(() => {
    const folgen = () => {
      const neu = window.location.hash;
      if (offen.current && neu !== angenommen.current) {
        // Löst selbst ein `hashchange` aus – das zeigt dann auf `angenommen` und fragt nicht noch einmal.
        window.location.hash = angenommen.current;
        setZiel(neu);
        return;
      }
      angenommen.current = neu;
      wechsel.current();
    };
    window.addEventListener('hashchange', folgen);
    return () => window.removeEventListener('hashchange', folgen);
  }, []);

  const onGeaendert = useCallback((o: boolean) => {
    offen.current = o;
  }, []);
  return useMemo(
    () => ({
      frage: ziel !== null,
      onGeaendert,
      onBleiben: () => setZiel(null),
      onWeiter: () => {
        setZiel(null);
        offen.current = false;
        if (ziel !== null) window.location.hash = ziel;
      },
    }),
    [ziel, onGeaendert],
  );
}
