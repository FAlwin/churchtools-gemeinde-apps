import { Icon } from '@ui/icons/icons';
import styles from './Sprungleiste.module.scss';

/** Ein Knopf der Sprungleiste – die Rechnung dazu steht bei der App (Musik-App: `utils/teilFuerTeil.ts`). */
export interface SprungleistenKnopf {
  /** Kürzel des Teils; beim Liedanfang leer (dort steht ein Pfeil nach oben). */
  text: string;
  /** Der volle Name – für Screenreader und als Hinweis beim Darüberfahren. */
  name: string;
  titel: boolean;
  aktiv: boolean;
}

interface SprungleisteProps {
  knoepfe: readonly SprungleistenKnopf[];
  onSprung: (index: number) => void;
}

/**
 * **Sprungleiste am rechten Rand** (OS2, Bühne/OnSong, Entwurf 4; wie OnSongs Widget „Flow“): je Teil des Lieds, das
 * gerade oben steht, ein Knopf mit seinem Kürzel – ein Tipp springt hin. Eckig wie die übrigen Auswahl-Knöpfe
 * (`auswahlKnopf`), der aktuelle Teil wie gewählt (`auswahlKnopfAn`). Senkrecht in der Mitte des Rands; passen nicht
 * alle Knöpfe, scrollt die Leiste selbst.
 */
export function Sprungleiste({ knoepfe, onSprung }: SprungleisteProps) {
  if (knoepfe.length === 0) return null;
  return (
    <nav className={styles.leiste} aria-label="Teile des Lieds" data-tour="sprungleiste">
      {knoepfe.map((k, i) => (
        <button
          key={i}
          type="button"
          className={`${styles.knopf}${k.aktiv ? ' ' + styles.an : ''}`}
          aria-current={k.aktiv ? 'true' : undefined}
          aria-label={k.name}
          title={k.name}
          onClick={(e) => {
            // Kein Tipp aufs Blatt (das schaltet die Leisten).
            e.stopPropagation();
            onSprung(i);
          }}
        >
          {k.titel ? <Icon name="chev-up" size={16} /> : k.text}
        </button>
      ))}
    </nav>
  );
}
