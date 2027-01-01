import { AuswahlFenster } from '@ui/bedienung/OptionWaehlen';
import { MehrMenue } from '@ui/bedienung/MehrMenue';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon, type IconName } from '@ui/icons/icons';
import type { EinteilungsGruppe } from '@shared/anmeldung/einteilung';
import { aufzaehlung } from '@shared/anmeldung/einteilungSicht';
import { gruppenFarbeAus } from './einteilungFarben';
import styles from './EinteilungReiter.module.scss';

/** So viele Namen nennt die Leiste; bei mehr steht nur die Anzahl. */
const NAMEN_HOECHSTENS = 3;

/**
 * **Die Leiste „n gewählt“.** Am Handy höchstens zwei Zeilen, damit sie nicht die Liste verdeckt: Text gekürzt, Knöpfe
 * darunter. Was neben „Aus der Gruppe nehmen“ keinen Platz hat, liegt im ⋯.
 */
export function EinteilungAuswahl({
  handy,
  anzahl,
  namen,
  block,
  mitGruppen,
  gesperrt,
  heraus,
  onHeraus,
  onBinden,
  onLoesen,
  onRaus,
  onAufheben,
}: {
  handy: boolean;
  anzahl: number;
  /** Kurznamen der Gewählten. */
  namen: string[];
  /** Die Auswahl ist genau ein Block. */
  block: boolean;
  mitGruppen: boolean;
  gesperrt: boolean;
  /** Kurzname dessen, den man einzeln herausnehmen kann. */
  heraus: string | null;
  onHeraus: () => void;
  onBinden: () => void;
  onLoesen: () => void;
  /** Nur in einer geöffneten Gruppe. */
  onRaus?: () => void;
  onAufheben: () => void;
}) {
  const text = block
    ? `${aufzaehlung(namen)} gehören zusammen`
    : `${anzahl} gewählt${mitGruppen ? ' – jetzt eine Gruppe antippen' : ''}`;
  const moeglich: (false | { label: string; symbol: IconName; onClick: () => void })[] = [
    !block && anzahl > 1 && { label: 'Gehören zusammen', symbol: 'kette', onClick: onBinden },
    block &&
      heraus !== null && {
        label: `Nur ${heraus} herausnehmen`,
        symbol: 'minus',
        onClick: onHeraus,
      },
    block && { label: 'Lösen', symbol: 'x', onClick: onLoesen },
  ];
  const weitere = moeglich.filter((k) => k !== false);
  const imMenue = !!onRaus && (handy || weitere.length > 1);
  return (
    <div className={styles.auswahl}>
      <span role="status" className={styles.auswahlText}>
        {block && (handy || anzahl > NAMEN_HOECHSTENS) ? (
          <>
            <span aria-hidden="true">{anzahl} gehören zusammen</span>
            <span className={styles.nurVorlesen}>{text}</span>
          </>
        ) : (
          text
        )}
      </span>
      <div className={styles.knoepfe}>
        {onRaus && (
          <FensterKnopf art="zweit" disabled={gesperrt} onClick={onRaus}>
            Aus der Gruppe nehmen
          </FensterKnopf>
        )}
        {imMenue ? (
          <MehrMenue
            handy={handy}
            titel="Mehr zur Auswahl"
            optionen={weitere.map((k) => ({
              ...k,
              gesperrt,
              symbol: <Icon name={k.symbol} size={18} />,
            }))}
          />
        ) : (
          weitere.map((k) => (
            <FensterKnopf key={k.label} art="zweit" disabled={gesperrt} onClick={k.onClick}>
              <span>{k.label}</span>
            </FensterKnopf>
          ))
        )}
      </div>
      <div className={styles.aufheben}>
        <ZeilenKnopf label="Auswahl aufheben" onClick={onAufheben}>
          <Icon name="x" size={16} />
        </ZeilenKnopf>
      </div>
    </div>
  );
}

/** Zusammengehörige stehen in verschiedenen Gruppen: wohin alle? Schließen ändert nichts. */
export function BindeFenster({
  namen,
  gruppen,
  onWahl,
  onClose,
}: {
  namen: string[];
  gruppen: EinteilungsGruppe[];
  onWahl: (key: string) => void;
  onClose: () => void;
}) {
  return (
    <AuswahlFenster
      titel="In welche Gruppe?"
      text={`${aufzaehlung(namen)} gehören zusammen, stehen aber in verschiedenen Gruppen.`}
      optionen={gruppen.map((g) => ({
        label: g.name,
        symbol: (
          <span
            className={styles.punkt}
            style={{ background: gruppenFarbeAus(g.farbe).wert }}
            aria-hidden="true"
          />
        ),
        onClick: () => onWahl(g.key),
      }))}
      onClose={onClose}
    />
  );
}
