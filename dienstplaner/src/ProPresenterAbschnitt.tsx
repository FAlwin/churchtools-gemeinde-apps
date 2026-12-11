import type { ReactNode } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { ctJetzt } from '@ui/ct/verbindung';
import { rechnerAnzeige } from '@shared/propresenter/anzeige';
import { ladePpAblage } from './ladePropresenter';
import {
  abgleichZeile,
  abschnittEtikett,
  rechnerTitel,
  rechnerUnterzeile,
  ZUSTAND_ETIKETT,
} from './propresenterTexte';
import { usePpAblage } from './usePpAblage';
import type { PpSchalter } from './usePpSchalter';
import { einstellungenFehlerText } from './einstellungenTexte';
import styles from './ProPresenterAbschnitt.module.scss';

/** So oft liest der Abschnitt die Ablage nach – die Brücke meldet sich höchstens alle 2 Minuten. */
export const ABSCHNITT_TAKT_MS = 30_000;

/**
 * **Abschnitt „ProPresenter“ in den Einstellungen** (A17-3, Entwurf Teil 2): je ProPresenter-Rechner, ob seine Brücke sich
 * meldet (Etikett verbunden/pausiert/meldet sich nicht) und was sie mit der Playlist macht. Alle sehen ihn; was nur Planer
 * ändern, steht im Teil darunter (`kinder`, der Schalter „schaltet mit“).
 *
 * **Nicht eingerichtet = kein Abschnitt** (Entscheidung Alwin 11.12.2026): Gibt es die Ablage nicht oder hat sich noch keine
 * Brücke gemeldet, fehlt er ganz. Ein **Lesefehler** dagegen steht da – er ist kein „nicht eingerichtet“.
 */
export function ProPresenterAbschnitt({
  zeitzone,
  kinder,
  lesen = ladePpAblage,
}: {
  zeitzone: string;
  /** Was unter den Rechnern steht (nur, wenn der Abschnitt zu sehen ist). */
  kinder?: ReactNode;
  /** Nur für Tests. */
  lesen?: typeof ladePpAblage;
}) {
  const { ablage, fehler } = usePpAblage(true, ABSCHNITT_TAKT_MS, lesen);
  if (!ablage) {
    if (!fehler) return null;
    return (
      <section aria-labelledby="pp-titel" className={styles.abschnitt}>
        <h3 id="pp-titel" className={styles.titel}>
          ProPresenter
        </h3>
        <p className={styles.fehler} role="alert">
          {fehler}
        </p>
      </section>
    );
  }
  const jetzt = Math.max(ablage.jetzt, ctJetzt());
  const rechner = rechnerAnzeige(ablage.werte, jetzt);
  if (rechner.length === 0) return null;
  const etikett = abschnittEtikett(rechner.map((x) => x.zustand));
  return (
    <section aria-labelledby="pp-titel" className={styles.abschnitt}>
      <h3 id="pp-titel" className={styles.titel}>
        ProPresenter <Etikett ton={etikett.ton}>{etikett.text}</Etikett>
      </h3>
      <p className={styles.leise}>
        Die Brücke auf dem ProPresenter-Rechner hält die Playlist des nächsten Termins aktuell.
      </p>
      {fehler && (
        <p className={styles.fehler} role="status">
          {fehler}
        </p>
      )}
      {rechner.map(({ rechner: r, zustand }) => {
        const z = ZUSTAND_ETIKETT[zustand];
        const a = abgleichZeile(r, zustand, zeitzone, jetzt);
        return (
          <ul
            key={r.kennung}
            className={styles.karte}
            aria-label={`ProPresenter-Rechner ${r.name}`}
          >
            <li className={styles.zeile}>
              <span className={styles.text}>
                <b>{rechnerTitel(r)}</b>
                <small>{rechnerUnterzeile(r, zustand, jetzt, zeitzone)}</small>
              </span>
              <Etikett ton={z.ton}>{z.text}</Etikett>
            </li>
            <li className={`${styles.zeile}${a.fehler ? ` ${styles.rot}` : ''}`}>
              <span className={styles.text}>
                {a.titel}
                <small>{a.unter}</small>
              </span>
            </li>
          </ul>
        );
      })}
      {kinder}
    </section>
  );
}

/**
 * **Der Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“** (A17-3, Wortlaut aus dem Entwurf). Steht unter den
 * Rechnern (`kinder` von `ProPresenterAbschnitt`); alle sehen ihn, ändern dürfen nur Planer. Gespeichert wird über die Leiste
 * der Seite. Die Brücke liest ihn alle 10 Minuten (`bruecke/src/planerSchalter.ts`).
 */
export function PpSchalterTeil({
  z,
  darfAendern,
  arbeitet,
}: {
  z: PpSchalter;
  darfAendern: boolean;
  arbeitet: boolean;
}) {
  return (
    <>
      <div className={styles.schalter}>
        <SchalterKnopf
          an={z.wahl}
          disabled={z.gesperrt || arbeitet}
          onClick={() => z.setWahl(!z.wahl)}
        >
          ProPresenter schaltet die Live-Ansicht mit
        </SchalterKnopf>
        <p className={styles.leise}>
          Geht ein Eintrag mit Inhalt (Lied, Folien) live, springt „Jetzt“ auf seinen Punkt. Leere
          Platzhalter schalten nicht.{darfAendern ? '' : ' Ändern dürfen nur Planer.'}
        </p>
      </div>
      {z.stand?.fehler && (
        <>
          <p className={styles.fehler} role="alert">
            {einstellungenFehlerText(z.stand.fehler, true)}
          </p>
          <FensterKnopf art="zweit" onClick={z.laden}>
            Nochmal versuchen
          </FensterKnopf>
        </>
      )}
    </>
  );
}
