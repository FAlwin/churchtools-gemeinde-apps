import { Etikett, type EtikettTon } from './Etikett';
import { KlickZeile } from './KlickZeile';
import { Icon, type IconName } from '../icons/icons';
import styles from './EinstellungsListe.module.scss';

/** Eine Zeile der Einstellungs-Übersicht: Symbol, Name, darunter was gerade eingestellt ist. */
export interface EinstellungsEintrag<T extends string> {
  id: T;
  icon: IconName;
  titel: string;
  /** Was in dem Bereich gerade gewählt ist. */
  stand: string;
  etikett?: { text: string; ton: EtikettTon };
  /** Ein blauer Punkt: der Bereich hat Ungespeichertes. */
  ungespeichert?: boolean;
}

/**
 * **Die Liste einer Einstellungs-Übersicht** (EO-1 im Dienstplaner, seit 28.12.2026 auch in der Musik-App): je Bereich
 * eine Zeile, die selbst der Knopf ist. `aktiv` hebt den Bereich hervor, der daneben offen ist (Musik-App am iPad).
 */
export function EinstellungsListe<T extends string>({
  eintraege,
  aktiv,
  strich,
  onOeffnen,
}: {
  eintraege: readonly EinstellungsEintrag<T>[];
  aktiv?: T;
  /** Strichstärke der Symbole; ohne Angabe die Vorgabe von `Icon`. */
  strich?: number;
  onOeffnen: (id: T) => void;
}) {
  return (
    <ul className={styles.liste}>
      {eintraege.map((e) => (
        <li key={e.id} className={e.id === aktiv ? styles.aktiv : undefined}>
          <KlickZeile
            className={styles.zeile}
            ariaCurrent={e.id === aktiv}
            onClick={() => onOeffnen(e.id)}
          >
            <Icon name={e.icon} size={22} stroke={strich} className={styles.symbol} />
            <span className={styles.text}>
              <b>
                {e.titel}
                {e.ungespeichert && (
                  <span
                    className={styles.ungespeichert}
                    role="img"
                    aria-label="nicht gespeichert"
                  />
                )}
              </b>
              <small>{e.stand}</small>
            </span>
            {e.etikett && (
              <span className={styles.etikett}>
                <Etikett ton={e.etikett.ton}>{e.etikett.text}</Etikett>
              </span>
            )}
          </KlickZeile>
        </li>
      ))}
    </ul>
  );
}
