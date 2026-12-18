import { useState } from 'react';
import { Icon } from '@ui/icons/icons';
import feld from './SongFields.module.scss';
import knoepfe from './tonartKnoepfe.module.scss';
import styles from './TonartFeld.module.scss';
import { TonartFenster } from './TonartFenster';

/**
 * **Tonart-Feld zum Wählen statt Eintippen** (Alwin, 18.12.2026). Sieht aus wie ein Eingabefeld, ein Tipp öffnet das
 * Fenster „Tonart wählen“ – dasselbe wie beim Transponieren (`TonartFenster`). Genutzt von „Arrangement bearbeiten“,
 * „Neues Lied“ und der Liedinfo im Editor; wer eine Tonart wählen lässt, nimmt dieses Feld und baut kein eigenes.
 *
 * Eine vorhandene Angabe, die nicht im Raster steht (z. B. „D/F#“ aus ChurchTools), bleibt stehen und wird gezeigt,
 * bis jemand eine andere wählt.
 */
interface TonartFeldProps {
  wert: string;
  onWaehle: (tonart: string) => void;
  /** Für das `<label htmlFor>` des Aufrufers. */
  id?: string;
  /** Nur lesen: Das Feld zeigt die Tonart, öffnet aber nichts. */
  gesperrt?: boolean;
  /** Darf die Tonart leer sein? Dann steht im Fenster „Ohne Tonart“, solange eine gewählt ist. */
  leerErlaubt?: boolean;
  /** Steht ohne Tonart im Feld. */
  platzhalter?: string;
  /** `data-feld` – damit der Editor das Feld von außen ansteuern kann (Einfügen › Liedinfo). */
  datenFeld?: string;
}

export function TonartFeld({
  wert,
  onWaehle,
  id,
  gesperrt = false,
  leerErlaubt = false,
  platzhalter = 'Tonart wählen',
  datenFeld,
}: TonartFeldProps) {
  const [offen, setOffen] = useState(false);
  const waehle = (tonart: string) => {
    setOffen(false);
    onWaehle(tonart);
  };
  return (
    <>
      <button
        type="button"
        id={id}
        className={`${feld.input} ${styles.knopf}`}
        disabled={gesperrt}
        data-feld={datenFeld}
        aria-haspopup="dialog"
        onClick={() => setOffen(true)}
      >
        <span className={wert ? styles.wert : styles.platzhalter}>{wert || platzhalter}</span>
        {!gesperrt && <Icon name="chev-right" size={16} className={styles.pfeil} />}
      </button>
      {offen && (
        <TonartFenster
          aktuell={wert}
          onWaehle={waehle}
          onClose={() => setOffen(false)}
          unten={
            leerErlaubt &&
            wert && (
              <button type="button" className={knoepfe.reset} onClick={() => waehle('')}>
                Ohne Tonart
              </button>
            )
          }
        />
      )}
    </>
  );
}
