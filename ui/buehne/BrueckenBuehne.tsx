import { BuehnenFlaeche } from './BuehnenFlaeche';
import { BuehnenRahmen } from './BuehnenRahmen';
import { buehnenStand } from './buehnenStand';
import type { BuehnenWahl } from './buehnenWahl';
import { useBrueckenQuelle } from './useBrueckenQuelle';
import { useSekundenTakt } from './useSekundenTakt';

/** **Die Bühne von der Brücke** (A17-6g, `/buehne`): dieselbe Fläche und dieselbe Rechnung wie `#/buehne` im Dienstplaner. */
export function BrueckenBuehne({ wahl }: { wahl: BuehnenWahl }) {
  const quelle = useBrueckenQuelle();
  const jetzt = useSekundenTakt(quelle.roh?.versatz ?? 0);
  return (
    <BuehnenRahmen schwarz={wahl.schwarz}>
      <BuehnenFlaeche
        ansicht={wahl.ansicht}
        aufbau={wahl.aufbau}
        stand={buehnenStand(quelle, jetzt, wahl.ansicht === 'ablauf' ? wahl : undefined)}
      />
    </BuehnenRahmen>
  );
}
