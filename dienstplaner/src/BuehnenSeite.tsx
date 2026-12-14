import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { BuehnenFlaeche } from '@ui/buehne/BuehnenFlaeche';
import { buehnenStand, type BuehnenVerbindung } from '@ui/buehne/buehnenStand';
import { STANDARD_BETRIEBSART } from '@shared/ct/liveAgenda';
import { gemeindeZeitzone } from '@shared/ct/zeit';
import { BEREICH_ATTRIBUT } from '@ui/erweiterung/cssBereich';
import { useNeuLaden } from './buehnenAnmeldung';
import type { BuehnenAdresse } from './reiter';
import { useBetriebsart } from './useBetriebsart';
import {
  useBuehnenAnmeldung,
  useBuehnenBasis,
  useBuehnenDienstgruppen,
  useBuehnenLive,
  type BuehnenAnmeldung,
  type BuehnenBasis,
} from './useBuehnenQuelle';
import styles from './BuehnenSeite.module.scss';

/**
 * Das Attribut am `<html>`, das den ChurchTools-Rahmen ausblendet (`main.scss`, nur mit `.ct-extension`). Gesetzt NUR, solange
 * die Bühne steht – verlässt jemand `#/buehne`, ist ChurchTools wieder da.
 */
export const BUEHNE_ATTRIBUT = 'data-buehne';
/** Das Kind von `body`, das als einziges sichtbar bleibt. */
export const FLAECHE_ATTRIBUT = 'data-buehne-flaeche';

/**
 * **Die Bühne in ProPresenter** (A17-4, `#/buehne`): nur die Bühnenfläche – kein ChurchTools-Kopf, keine Reiter, durchsichtig über
 * dem Bühnen-Layout. Der Behälter hängt direkt an `body` (wie der gemessene Prototyp, Messung §7 Fassung 2); alle anderen Kinder
 * von `body` blendet `main.scss` aus, solange `data-buehne` am `<html>` steht.
 */
export function BuehnenSeite({ adresse }: { adresse: BuehnenAdresse }) {
  useEffect(() => {
    document.documentElement.setAttribute(BUEHNE_ATTRIBUT, '');
    return () => document.documentElement.removeAttribute(BUEHNE_ATTRIBUT);
  }, []);
  useNeuLaden(adresse.schluessel);
  const anmeldung = useBuehnenAnmeldung(adresse.schluessel);
  const { basis, geladen, weg } = useBuehnenBasis(anmeldung);
  const betriebsart = useBetriebsart();

  const verbindung: BuehnenVerbindung = anmeldung.abgelaufen ? 'abgelaufen' : weg ? 'weg' : 'ok';
  const inhalt =
    basis && basis.ablauf.id !== undefined ? (
      <MitTermin
        basis={basis}
        weg={weg}
        anmeldung={anmeldung}
        betriebsart={betriebsart}
        adresse={adresse}
      />
    ) : (
      <BuehnenFlaeche
        ansicht={adresse.ansicht}
        aufbau={adresse.aufbau}
        stand={buehnenStand(
          {
            roh: geladen
              ? {
                  termin: null,
                  items: [],
                  stand: null,
                  verlauf: [],
                  betriebsart: STANDARD_BETRIEBSART,
                  versatz: 0,
                  zeitzone: gemeindeZeitzone(),
                  gelesenUm: null,
                }
              : null,
            verbindung,
          },
          Date.now(),
        )}
      />
    );

  return createPortal(
    <div
      className={`${styles.buehne}${adresse.schwarz ? ` ${styles.schwarz}` : ''}`}
      {...{ [BEREICH_ATTRIBUT]: '', [FLAECHE_ATTRIBUT]: '' }}
    >
      <div className={styles.innen}>{inhalt}</div>
    </div>,
    document.body,
  );
}

function MitTermin({
  basis,
  weg,
  anmeldung,
  betriebsart,
  adresse,
}: {
  basis: BuehnenBasis;
  weg: boolean;
  anmeldung: BuehnenAnmeldung;
  betriebsart: ReturnType<typeof useBetriebsart>;
  adresse: BuehnenAdresse;
}) {
  // Aufbau, Erledigte und Infos gibt es nur in der Fassung „ablauf“ – die steht fest in der Adresse.
  const ablauf = adresse.ansicht === 'ablauf';
  const dienstgruppen = useBuehnenDienstgruppen(ablauf);
  const { quelle, jetzt } = useBuehnenLive({ basis, weg, anmeldung, betriebsart, dienstgruppen });
  return (
    <BuehnenFlaeche
      ansicht={adresse.ansicht}
      aufbau={adresse.aufbau}
      stand={buehnenStand(quelle, jetzt, ablauf ? adresse : undefined)}
    />
  );
}
