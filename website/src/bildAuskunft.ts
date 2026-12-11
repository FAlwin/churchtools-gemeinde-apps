import { useEffect } from 'react';
import { istCtBild } from '@shared/website/bilder';
import type { BildRef } from '@shared/website/modell';
import { useBilder } from './bilderKontext';

/**
 * **Was die Ablage über ein gewähltes Bild weiß** – die EINE Stelle für Bildfeld und Logo-Karte: der Eintrag der Liste (Name),
 * ob das Bild dort fehlt (`weg`) und die Maße aus dem Baustein. Fordert die Liste selbst an. Solange sie lädt oder sich nicht
 * lesen ließ, ist `weg` falsch – kein Alarm wegen eines Netz-Schluckaufs.
 */
export function useBildAuskunft(bild: BildRef) {
  const { stand, anfordern } = useBilder();
  useEffect(() => {
    anfordern();
  }, [anfordern]);
  const echt = istCtBild(bild);
  const eintrag =
    echt && stand.art === 'fertig'
      ? stand.daten.bilder.find((b) => b.bild.id === bild.id)
      : undefined;
  const geladen = stand.art === 'fertig' && stand.daten.ablage !== null;
  const weg = echt && geladen && !eintrag;
  const masse = bild.breite && bild.hoehe ? `${bild.breite} × ${bild.hoehe}` : null;
  return { echt, eintrag, weg, masse };
}

/** Der Hinweis, wenn das Bild nicht mehr in der Liste der Ablage steht. */
export const BILD_WEG = 'Bild nicht mehr in der Ablage';
