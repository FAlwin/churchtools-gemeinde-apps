import { useEffect, useRef, useState } from 'react';
import { useEscape } from './useEscape';

/**
 * **Ein Menü an `body` schließt beim Scrollen und Drehen** – es steht fest am Bildschirm, sein Knopf wandert darunter weg.
 * Für das Plus an der Ablauf-Zeile und das „⋯“ der Lasso-Auswahl.
 */
export function useZuBeimScrollen(offen: boolean, setOffen: (offen: boolean) => void) {
  useEffect(() => {
    if (!offen) return;
    const zu = () => setOffen(false);
    window.addEventListener('scroll', zu, true);
    window.addEventListener('resize', zu);
    return () => {
      window.removeEventListener('scroll', zu, true);
      window.removeEventListener('resize', zu);
    };
  }, [offen, setOffen]);
}

/**
 * **Ein Menü unter einem Knopf** – auf, zu, schließen bei Tipp daneben oder Escape. Eine Stelle für
 * Filter- und Zeitraum-Knopf (14.10.2026) und „+ … hinzufügen“ (`OptionWaehlen`, S2 – baute die Mechanik zunächst
 * ein zweites Mal), damit sie nicht mehrfach entsteht. `rahmen` kommt an das
 * Element, das Knopf und Menü umschließt – ein Tipp darin schließt nicht. Steht das Menü woanders (an `body`, damit
 * keine Karte es abschneidet – Plus an der Ablauf-Zeile, 30.10.2026), kommt `menue` an das Menü: Ein Tipp dort
 * schließt ebenfalls nicht, sonst ginge es zu, bevor die Wahl ankommt.
 */
export function useAufklapp() {
  const [offen, setOffen] = useState(false);
  const rahmen = useRef<HTMLDivElement>(null);
  const menue = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!offen) return;
    const weg = (e: PointerEvent) => {
      const ziel = e.target as Node;
      if (menue.current?.contains(ziel)) return;
      if (rahmen.current && !rahmen.current.contains(ziel)) setOffen(false);
    };
    document.addEventListener('pointerdown', weg);
    return () => document.removeEventListener('pointerdown', weg);
  }, [offen]);
  useEscape(offen, () => setOffen(false));

  return { offen, setOffen, rahmen, menue };
}
