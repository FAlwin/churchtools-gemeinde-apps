import { useRef, useState } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { Segment } from '@ui/bedienung/Segment';
import { useKopieren } from '@ui/bedienung/useKopieren';
import { ApiError } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import {
  BRUECKE_AKTUELL,
  BRUECKE_ANLEITUNG,
  EINRICHT_ZEILE,
  type BrueckeSystem,
} from '@shared/propresenter/einrichten';
import type { PpAblage } from './ladePropresenter';
import {
  ABLAGE_NICHT_PRUEFBAR,
  anlegenFehlerText,
  EINRICHTEN_ANLEITUNG,
  einrichtenKlappTitel,
  einrichtenSatz,
  SCHRITT_ABLAGE,
  SCHRITT_ANMELDEN,
  SCHRITT_ZEILE,
  zeileHinweis,
} from './propresenterTexte';
import styles from './PpEinrichten.module.scss';

/** Der Link zur Anleitung (`docs/betrieb/PROPRESENTER.md`, Adresse in `BRUECKE_ANLEITUNG`). */
export function AnleitungLink() {
  return (
    <a className={styles.link} href={BRUECKE_ANLEITUNG} target="_blank" rel="noopener noreferrer">
      {EINRICHTEN_ANLEITUNG} ↗
    </a>
  );
}

/** Mac oder Windows – vorgewählt das System dieses Geräts (meist sitzt man ja nicht am ProPresenter-Rechner: umschaltbar). */
const vorwahl = (): BrueckeSystem =>
  // Groß „Windows“: ein kleines „win“ steckt auch in „darwin“.
  typeof navigator !== 'undefined' && /Windows/.test(navigator.userAgent) ? 'windows' : 'mac';

/** **Die Zeile für Mac oder Windows zum Kopieren** (A17-6c) – wörtlich wie in der Anleitung (`EINRICHT_ZEILE`). */
export function ZeileKopieren() {
  const [system, setSystem] = useState<BrueckeSystem>(vorwahl);
  const feld = useRef<HTMLTextAreaElement>(null);
  const zeile = EINRICHT_ZEILE[system];
  const { stand, kopieren } = useKopieren(zeile, feld);
  return (
    <div className={styles.zeile}>
      <Segment<BrueckeSystem>
        value={system}
        options={[
          { value: 'mac', label: 'Mac' },
          { value: 'windows', label: 'Windows' },
        ]}
        onChange={setSystem}
        ariaLabel="System des ProPresenter-Rechners"
        verbunden
      />
      <div className={styles.code}>
        <textarea
          ref={feld}
          className={styles.feld}
          readOnly
          rows={3}
          value={zeile}
          aria-label={`Zeile für ${system === 'mac' ? 'Mac' : 'Windows'}`}
          spellCheck={false}
          onFocus={(e) => e.target.select()}
        />
        <FensterKnopf art="zweit" onClick={() => void kopieren()}>
          {stand === 'kopiert' ? 'Kopiert' : 'Kopieren'}
        </FensterKnopf>
      </div>
      <p className={styles.hinweis} role="status">
        {stand === 'vonHand'
          ? 'Kopieren hat nicht geklappt – die Zeile ist markiert, bitte von Hand kopieren.'
          : zeileHinweis(system, BRUECKE_AKTUELL)}
      </p>
    </div>
  );
}

type Anlegen = { art: 'ruhe' } | { art: 'laeuft' } | { art: 'fehler'; text: string };

/**
 * **„Brücke einrichten“ – die drei Schritte** (A17-6d, Variante A): ① Ablage anlegen (Knopf, nur wer Kategorien anlegen darf –
 * das prüft der Aufrufer), ② Zeile kopieren, ③ an der Seite der Brücke anmelden. Steht da, solange sich keine Brücke meldet.
 * `ablage`: die Ablage ist schon da (Schritt 1 erledigt). Angelegt wird über `anlegen` (`ppAblageAnlegen`); der nachgelesene Stand
 * geht an `angelegt` (die Seite zeigt ihn und lässt den Takt wieder anlaufen).
 */
export function PpEinrichtenSchritte({
  ablage,
  pruefbar,
  anlegen,
  angelegt,
}: {
  ablage: boolean;
  /**
   * Lässt sich „keine Ablage zu sehen“ als „fehlt“ lesen? Nur mit „Berechtigungen verwalten“ (Einrichtungs-Bauplan, Regel 3) –
   * ohne Sichtrecht liefert ChurchTools eine leere Liste, ein Anlegen machte dann eine zweite Ablage. Sonst: kein Knopf.
   */
  pruefbar: boolean;
  anlegen: () => Promise<PpAblage>;
  angelegt: (a: PpAblage) => void;
}) {
  const [z, setZ] = useState<Anlegen>({ art: 'ruhe' });
  const los = async () => {
    setZ({ art: 'laeuft' });
    try {
      angelegt(await anlegen());
      setZ({ art: 'ruhe' });
    } catch (e) {
      // Abgelehnt (fehlendes Recht) = nichts geändert. Alles andere kann nach dem Senden passiert sein – dann ist es unklar.
      const abgelehnt = e instanceof ApiError && (e.status === 401 || e.status === 403);
      setZ({ art: 'fehler', text: anlegenFehlerText(abgelehnt, fehlerMeldung(e).text) });
    }
  };
  return (
    <>
      <p className={styles.leise}>{einrichtenSatz(ablage, pruefbar)}</p>
      <ol className={styles.schritte}>
        <li className={styles.schritt}>
          <span className={`${styles.nr}${ablage ? ` ${styles.ok}` : ''}`} aria-hidden="true">
            {ablage ? '✓' : '1'}
          </span>
          <div className={styles.text}>
            <b>{SCHRITT_ABLAGE.titel}</b>
            <small>{SCHRITT_ABLAGE.text}</small>
            {ablage ? (
              <Etikett ton="gruen">{SCHRITT_ABLAGE.erledigt}</Etikett>
            ) : !pruefbar ? (
              <p className={styles.leise}>{ABLAGE_NICHT_PRUEFBAR}</p>
            ) : (
              <>
                {z.art === 'fehler' && (
                  <p className={styles.fehler} role="alert">
                    {z.text}
                  </p>
                )}
                <FensterKnopf disabled={z.art === 'laeuft'} onClick={() => void los()}>
                  {z.art === 'laeuft'
                    ? SCHRITT_ABLAGE.laeuft
                    : z.art === 'fehler'
                      ? SCHRITT_ABLAGE.nochmal
                      : SCHRITT_ABLAGE.knopf}
                </FensterKnopf>
              </>
            )}
          </div>
        </li>
        <li className={styles.schritt}>
          <span className={styles.nr} aria-hidden="true">
            2
          </span>
          <div className={styles.text}>
            <b>{SCHRITT_ZEILE.titel}</b>
            <small>{SCHRITT_ZEILE.text}</small>
            <ZeileKopieren />
          </div>
        </li>
        <li className={styles.schritt}>
          <span className={styles.nr} aria-hidden="true">
            3
          </span>
          <div className={styles.text}>
            <b>{SCHRITT_ANMELDEN.titel}</b>
            <small>{SCHRITT_ANMELDEN.text}</small>
            <AnleitungLink />
          </div>
        </li>
      </ol>
    </>
  );
}

/**
 * **Unter den Rechnern: „Brücke einrichten oder aktualisieren“** (Variante A) – zugeklappt, bei einer älteren Brücke offen
 * („Brücke aktualisieren“). Nur für wen einrichten darf (das prüft der Aufrufer).
 */
export function PpEinrichtenKlapp({ veraltet }: { veraltet: boolean }) {
  const [auf, setAuf] = useState(veraltet);
  return (
    <div className={styles.klapp}>
      <KlickZeile
        className={styles.klappKopf}
        onClick={() => setAuf(!auf)}
        pfeil={auf ? 'auf' : 'zu'}
        ariaExpanded={auf}
      >
        <span className={styles.text}>
          <b>{einrichtenKlappTitel(veraltet)}</b>
          <small>Zeile für Mac oder Windows</small>
        </span>
      </KlickZeile>
      {auf && (
        <div className={styles.klappInhalt}>
          <ZeileKopieren />
          <AnleitungLink />
        </div>
      )}
    </div>
  );
}
