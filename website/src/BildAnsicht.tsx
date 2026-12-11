import { useState } from 'react';
import { ctBasis } from '@ui/ct/basis';
import type { BildRef } from '@shared/website/modell';
import { PLATZHALTER_ADRESSE, bildAdresseFuer } from './vorschauHtml';

/**
 * **Ein Bild im Editor** (Kachel, Vorschau im Bildfeld): die Adresse über `bildAdresseFuer`, die EINE Stelle. Lädt ChurchTools das
 * Bild nicht (gelöscht, Netz), steht das Platzhalter-Bild da – nie ein kaputtes Symbol.
 */
export function BildAnsicht({
  bild,
  breite,
  className,
}: {
  bild: BildRef;
  breite: number;
  className?: string;
}) {
  const adresse = bildAdresseFuer(ctBasis(), bild, breite);
  const [kaputt, setKaputt] = useState<string | null>(null);
  return (
    <img
      className={className}
      src={kaputt === adresse ? PLATZHALTER_ADRESSE : adresse}
      alt=""
      loading="lazy"
      onError={() => setKaputt(adresse)}
    />
  );
}
