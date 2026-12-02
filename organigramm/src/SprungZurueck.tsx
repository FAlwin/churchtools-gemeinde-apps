import { Icon } from '@ui/icons/icons';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { useEscape } from '@ui/bedienung/useEscape';
import styles from './SprungZurueck.module.scss';

/**
 * **„zurück“ nach einem Sprung** (O10-2): ein leiser Knopf, der unten über dem Organigramm schwebt und zur Stelle
 * führt, von der aus man gesprungen ist. Er ist kein Hauptknopf (R2) – weiß mit Rand, mit einem ✕ zum Wegnehmen; Esc
 * nimmt ihn ebenfalls weg.
 */
export function SprungZurueck({ onZurueck, onWeg }: { onZurueck: () => void; onWeg: () => void }) {
  useEscape(true, onWeg);
  return (
    <div className={styles.schwebt} role="group" aria-label="Sprung">
      <KopfKnopf
        label="zurück"
        symbol={<Icon name="pfeil-links" size={16} />}
        wortAmHandy
        onClick={onZurueck}
      />
      <ZeilenKnopf label="Zurück-Knopf ausblenden" onClick={onWeg}>
        <Icon name="x" size={16} />
      </ZeilenKnopf>
    </div>
  );
}
