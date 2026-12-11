import { useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { LOGO_NAME } from '@shared/website/bildBenutzung';
import type { BildRef, Einstellungen } from '@shared/website/modell';
import { BildAnsicht } from './BildAnsicht';
import { BILD_WEG, useBildAuskunft } from './bildAuskunft';
import { BildWaehlen } from './BildWaehlen';
import styles from './Aussehen.module.scss';

/**
 * **Die Karte „Logo“ im Reiter „Aussehen“** (Bauplan Website W4-3a, Entwurf w4-3-v1 Bild 1 und 2): Ohne Logo steht oben links der
 * Name der Gemeinde (so rendert es `render.ts`); mit Logo zeigt die Karte es auf einem Karomuster (damit man Transparenz sieht),
 * dazu Dateiname und Maße aus der Liste der Ablage. „Logo wählen“ und „Ändern“ öffnen dasselbe Fenster „Bild wählen“ wie jedes
 * Bildfeld (hochladen oder aus der Ablage wählen, Einzelwahl, keine Bildbeschreibung – der Alt-Text ist der Name der Gemeinde).
 * Dort heißt das gewählte Bild in „Wird benutzt auf …“ **„Logo“** (`benutztAls`), nicht „Dieser Baustein“.
 * **„Entfernen“ nimmt nur den Verweis weg** – die Datei bleibt in der Ablage.
 *
 * Die Karte ändert nichts selbst: Sie reicht die neue Einstellung an `onAendern` (der Weg des Reiters: Schema, Schlange, Sperre).
 */
export function LogoKarte({
  einstellungen,
  onAendern,
}: {
  einstellungen: Einstellungen;
  onAendern: (logo: BildRef | undefined) => void;
}) {
  const logo = einstellungen.logo;
  const [offen, setOffen] = useState(false);
  return (
    <section className={styles.karte} aria-label="Logo">
      <h3>Logo</h3>
      <p className={styles.unter}>
        Steht oben links auf jeder Seite. Ohne Logo steht dort der Name der Gemeinde.
      </p>
      {logo ? (
        <LogoMit
          logo={logo}
          onAendern={() => setOffen(true)}
          onEntfernen={() => onAendern(undefined)}
        />
      ) : (
        <div className={styles.logozeile}>
          <div className={styles.logoleer}>Noch kein Logo</div>
          <div className={styles.logoname}>
            <small>Oben steht jetzt:</small>
            <b>{einstellungen.name}</b>
          </div>
          <FensterKnopf art="zweit" onClick={() => setOffen(true)}>
            Logo wählen
          </FensterKnopf>
        </div>
      )}
      <p className={styles.unter}>
        Am besten ein PNG mit durchsichtigem Hintergrund. SVG geht nicht – speichere das Logo vorher
        als PNG.
      </p>
      {offen && (
        <BildWaehlen
          gewaehlt={logo?.id ?? null}
          benutztAls={LOGO_NAME}
          onAbbrechen={() => setOffen(false)}
          onUebernehmen={([erstes]) => {
            setOffen(false);
            onAendern(erstes.bild);
          }}
        />
      )}
    </section>
  );
}

function LogoMit({
  logo,
  onAendern,
  onEntfernen,
}: {
  logo: BildRef;
  onAendern: () => void;
  onEntfernen: () => void;
}) {
  const { eintrag, weg, masse } = useBildAuskunft(logo);
  return (
    <div className={styles.logozeile}>
      <div className={styles.karo}>
        <BildAnsicht bild={logo} breite={320} className={styles.logobild} />
      </div>
      <div className={styles.logoname}>
        {weg ? (
          <b>{BILD_WEG}</b>
        ) : (
          <>
            <b>{eintrag?.name ?? 'Logo'}</b>
            {masse && <small>{masse}</small>}
          </>
        )}
      </div>
      <div className={styles.logoknoepfe}>
        <FensterKnopf art="zweit" onClick={onAendern}>
          Ändern
        </FensterKnopf>
        <FensterKnopf art="loeschen" onClick={onEntfernen}>
          Entfernen
        </FensterKnopf>
      </div>
    </div>
  );
}
