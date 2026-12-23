import { useRef, useState, type CSSProperties } from 'react';
import { Icon } from '../icons/icons';
import { BodyPortal } from '../fenster/BodyPortal';
import { MenueListe, type Option } from './OptionWaehlen';
import { useAufklapp, useZuBeimScrollen } from './useAufklapp';
import styles from './SchwebeMenue.module.scss';

/** Platz, den das Menü braucht (px): Breite wie `--menue-breite` in `.stelle`, Höhe je Eintrag großzügig gerechnet. */
const MENUE_BREITE = 170;
const EINTRAG_HOEHE = 60;

/**
 * **Rundes „⋯“ an etwas, das auf einer Fläche schwebt** (LM1, 23.12.2026: die Lasso-Auswahl) – mit einem kleinen Menü
 * daneben, auch am Handy.
 *
 * Kein `MehrMenue`: Das ist der Knopf der Werkzeugzeile und öffnet am Handy ein Fenster – es deckte zu, worauf sich das
 * Menü bezieht. Die Einträge sind dieselben (`MenueListe`). Das Menü hängt an `body`, damit die Fläche es weder zoomt
 * noch abschneidet noch umfärbt.
 *
 * Der Knopf ist um seine Mitte gezeichnet und selbst 0 × 0 groß: Wer ihn einsetzt, setzt nur den Punkt. Liegt auf der
 * Fläche ein Farbfilter, hebt `--schwebe-menue-filter` ihn für den Knopf auf.
 */
export function SchwebeMenue({
  label,
  optionen,
  tour,
}: {
  /** Name für Screenreader („Menü der Auswahl“). */
  label: string;
  optionen: Option[];
  /** `data-tour`, wenn die Einführung auf den Knopf zeigt. */
  tour?: string;
}) {
  const { offen, setOffen, rahmen, menue } = useAufklapp();
  useZuBeimScrollen(offen, setOffen);
  const knopf = useRef<HTMLButtonElement>(null);
  const [lage, setLage] = useState<{ style: CSSProperties; links: boolean; nachOben: boolean }>({
    style: {},
    links: false,
    nachOben: false,
  });

  function umschalten() {
    const r = knopf.current?.getBoundingClientRect();
    if (r) {
      const hoehe = optionen.length * EINTRAG_HOEHE;
      const links = r.left + MENUE_BREITE <= window.innerWidth;
      const nachOben = r.bottom + hoehe > window.innerHeight && r.top > hoehe;
      setLage({
        links,
        nachOben,
        style: { left: links ? r.left : r.right, top: nachOben ? r.top : r.bottom },
      });
    }
    setOffen((o) => !o);
  }

  return (
    <div ref={rahmen} className={styles.punkt}>
      <button
        ref={knopf}
        type="button"
        className={styles.knopf}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={offen}
        data-tour={tour}
        onClick={umschalten}
      >
        <Icon name="mehr" size={18} stroke={2.4} />
      </button>
      {offen && (
        <BodyPortal>
          <div ref={menue} className={styles.stelle} style={lage.style}>
            <MenueListe
              titel={label}
              links={lage.links}
              nachOben={lage.nachOben}
              schliessen={() => setOffen(false)}
              optionen={optionen}
            />
          </div>
        </BodyPortal>
      )}
    </div>
  );
}
