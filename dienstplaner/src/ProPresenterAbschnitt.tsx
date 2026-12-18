import type { ReactNode } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import type { PpLage } from './ppLage';
import {
  abgleichZeile,
  PP_ERKLAERUNG,
  rechnerTitel,
  rechnerUnterzeile,
  ZUSTAND_ETIKETT,
} from './propresenterTexte';
import type { PpSchalter } from './usePpSchalter';
import { einstellungenFehlerText } from './einstellungenTexte';
import { Erklaerung } from './Erklaerung';
import karten from './EinstellungenKarten.module.scss';
import styles from './ProPresenterAbschnitt.module.scss';

/** So oft liest die Seite die Ablage nach – die Brücke meldet sich höchstens alle 2 Minuten. */
export const ABSCHNITT_TAKT_MS = 30_000;

/**
 * **Bereich „ProPresenter“ in den Einstellungen** (A17-3, Entwurf Teil 2; seit EO-1 eine Unterseite): je ProPresenter-Rechner, ob
 * seine Brücke sich meldet (Etikett verbunden/pausiert/meldet sich nicht) und was sie mit der Playlist macht. Alle sehen ihn; was
 * nur Planer ändern, steht im Teil darunter (`kinder`, der Schalter „schaltet mit“).
 *
 * Die Ablage liest die Seite **einmal** (`usePpAblage`, Takt wie bisher) – nicht dieser Bereich: Übersicht und Unterseite
 * hängen am selben Stand und fragen nicht doppelt. Wer die Adresse ohne Brücke öffnet, bekommt den Satz „nicht eingerichtet“.
 */
export function ProPresenterAbschnitt({
  lage,
  zeitzone,
  kinder,
}: {
  lage: PpLage;
  zeitzone: string;
  /** Was unter den Rechnern steht (nur, wenn es Rechner gibt). */
  kinder?: ReactNode;
}) {
  if (lage.art === 'laedt')
    return (
      <p className={styles.leise} role="status">
        Wird geladen …
      </p>
    );
  if (lage.art === 'fehlt')
    return <p className={styles.leise}>ProPresenter ist hier nicht eingerichtet.</p>;
  if (lage.art === 'fehler')
    return (
      <p className={styles.fehler} role="alert">
        {lage.fehler}
      </p>
    );
  const { rechner, jetzt, fehler } = lage;
  return (
    <>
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
      <Erklaerung punkte={PP_ERKLAERUNG} />
    </>
  );
}

/**
 * **Der Planer-Schalter „ProPresenter schaltet die Live-Ansicht mit“** (A17-3, Wortlaut aus dem Entwurf). Steht unter den
 * Rechnern (`kinder` von `ProPresenterAbschnitt`); alle sehen ihn, ändern dürfen nur Planer (das steht offen da). Was er
 * bewirkt, steht unter „Wie funktioniert das?“ am Ende der Seite (EO-3). Gespeichert wird über die Leiste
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
      {/* In einer Karte wie jeder andere Schalter der Einstellungen (EO-3, Abnahme). */}
      <div className={karten.karte}>
        <div className={karten.kopf}>
          <SchalterKnopf
            an={z.wahl}
            disabled={z.gesperrt || arbeitet}
            onClick={() => z.setWahl(!z.wahl)}
          >
            ProPresenter schaltet die Live-Ansicht mit
          </SchalterKnopf>
        </div>
      </div>
      {!darfAendern && <p className={styles.leise}>Ändern dürfen nur Planer.</p>}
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
