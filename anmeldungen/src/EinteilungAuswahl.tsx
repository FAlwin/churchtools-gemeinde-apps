import { AuswahlFenster } from '@ui/bedienung/OptionWaehlen';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import type { EinteilungsGruppe } from '@shared/anmeldung/einteilung';
import { aufzaehlung } from '@shared/anmeldung/einteilungSicht';
import { gruppenFarbeAus } from './einteilungFarben';
import styles from './EinteilungReiter.module.scss';

/** **Die Leiste „n gewählt“.** Am Handy höchstens zwei Zeilen: Text gekürzt, die Knöpfe darunter. */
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
  return (
    <div className={styles.auswahl}>
      <span role="status" className={styles.auswahlText}>
        {handy && block ? (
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
        {!block && anzahl > 1 && (
          <FensterKnopf art="zweit" disabled={gesperrt} onClick={onBinden}>
            Gehören zusammen
          </FensterKnopf>
        )}
        {block && heraus !== null && (
          <FensterKnopf art="zweit" disabled={gesperrt} onClick={onHeraus}>
            Nur {heraus} herausnehmen
          </FensterKnopf>
        )}
        {block && (
          <FensterKnopf art="zweit" disabled={gesperrt} onClick={onLoesen}>
            Lösen
          </FensterKnopf>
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
