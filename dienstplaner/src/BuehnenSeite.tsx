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
        ansicht={adresse.ansicht}
      />
    ) : (
      <BuehnenFlaeche
        ansicht={adresse.ansicht}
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
    <div className={styles.buehne} {...{ [BEREICH_ATTRIBUT]: '', [FLAECHE_ATTRIBUT]: '' }}>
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
  ansicht,
}: {
  basis: BuehnenBasis;
  weg: boolean;
  anmeldung: BuehnenAnmeldung;
  betriebsart: ReturnType<typeof useBetriebsart>;
  ansicht: string | null;
}) {
  const { quelle, jetzt } = useBuehnenLive({ basis, weg, anmeldung, betriebsart });
  return <BuehnenFlaeche ansicht={ansicht} stand={buehnenStand(quelle, jetzt)} />;
}
