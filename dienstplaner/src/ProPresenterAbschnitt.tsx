import type { ReactNode } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { brueckeVeraltet, BRUECKE_AKTUELL } from '@shared/propresenter/einrichten';
import type { PpAblage } from './ladePropresenter';
import type { PpLage } from './ppLage';
import { AnleitungLink, PpEinrichtenKlapp, PpEinrichtenSchritte } from './PpEinrichten';
import {
  abgleichZeile,
  AKTUALISIEREN_OHNE_RECHT,
  EINRICHTEN_OHNE_RECHT,
  neueVersionSatz,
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
 * hängen am selben Stand und fragen nicht doppelt.
 *
 * **Einrichten (A17-6d, Variante A):** Meldet sich keine Brücke, sieht wer im Dienstplaner Kategorien anlegen darf
 * (`einrichten`) die drei Schritte (Ablage anlegen, Zeile kopieren, anmelden); alle anderen den Satz, wer helfen kann. Melden
 * sich Rechner, steht darunter zugeklappt „Brücke einrichten oder aktualisieren“ – nur für wen einrichten darf. Eine ältere
 * Brücke (`version.bruecke` < `BRUECKE_AKTUELL`) trägt „Neue Version“; die Zeile dazu sieht nur, wer einrichten darf.
 *
 * **Nur wo die Brücke arbeitet** (`brueckeOffen`, 23.12.2026): Sonst gibt es nichts davon – keine Schritte, keinen Satz, wer
 * hilft, keine „Neue Version“. Rechner und Schalter stehen trotzdem da, wenn sich welche melden.
 */
export function ProPresenterAbschnitt({
  lage,
  zeitzone,
  kinder,
  einrichten,
  brueckeOffen,
}: {
  /** Arbeitet die Brücke mit dieser Instanz (`brueckeOffenFuer`)? Sonst steht hier nirgends etwas zum Einrichten. */
  brueckeOffen: boolean;
  lage: PpLage;
  zeitzone: string;
  /** Was unter den Rechnern steht (nur, wenn es Rechner gibt). */
  kinder?: ReactNode;
  /** Nur wer im Dienstplaner Kategorien anlegen darf: wie angelegt wird und wohin der nachgelesene Stand geht. */
  einrichten?: {
    anlegen: () => Promise<PpAblage>;
    angelegt: (a: PpAblage) => void;
    /** „Berechtigungen verwalten“ – nur dann heißt „keine Ablage zu sehen“ wirklich „fehlt“ (Regel 3). */
    pruefbar: boolean;
  };
}) {
  if (lage.art === 'laedt')
    return (
      <p className={styles.leise} role="status">
        Wird geladen …
      </p>
    );
  if (lage.art === 'fehlt' && !brueckeOffen)
    return <p className={styles.leise}>ProPresenter ist hier nicht eingerichtet.</p>;
  if (lage.art === 'fehlt')
    return einrichten ? (
      <PpEinrichtenSchritte
        ablage={lage.ablage}
        pruefbar={einrichten.pruefbar}
        anlegen={einrichten.anlegen}
        angelegt={einrichten.angelegt}
      />
    ) : (
      <>
        <p className={styles.leise}>{EINRICHTEN_OHNE_RECHT}</p>
        <AnleitungLink />
      </>
    );
  // Lesefehler ohne je einen Stand: „nicht prüfbar“ – kein Knopf zum Anlegen (sie kann ja da sein).
  if (lage.art === 'fehler')
    return (
      <p className={styles.fehler} role="alert">
        {lage.fehler}
      </p>
    );
  const { rechner, jetzt, fehler } = lage;
  const istAlt = (version: string) => brueckeOffen && brueckeVeraltet(version);
  const veraltet = rechner.some(({ rechner: r }) => istAlt(r.version.bruecke));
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
        const alt = istAlt(r.version.bruecke);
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
              {alt && <Etikett ton="blau">Neue Version</Etikett>}
              <Etikett ton={z.ton}>{z.text}</Etikett>
            </li>
            {alt && (
              <li className={styles.zeile}>
                <span className={styles.text}>
                  {einrichten ? neueVersionSatz(BRUECKE_AKTUELL) : AKTUALISIEREN_OHNE_RECHT}
                </span>
              </li>
            )}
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
      {brueckeOffen && einrichten && <PpEinrichtenKlapp veraltet={veraltet} />}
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
