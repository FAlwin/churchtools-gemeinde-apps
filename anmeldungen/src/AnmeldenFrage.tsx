/** Die Frage „Wer darf die Seite „Anmelden“ nutzen?“ mit der Einladung zu ChurchTools (ER-6c). */
import styles from '@ui/einrichtung/Einrichtung.module.scss';
import { WahlZeile } from '@ui/einrichtung/WahlZeile';
import { StatusWahl } from '@ui/einrichtung/ZugriffWahl';
import { OHNE_ANMELDEN, type AnmeldenLage } from '@shared/anmeldung/anmeldenSoll';
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';

export function AnmeldenFrage({
  lage,
  alleStatus,
  vorher,
  status,
  onStatus,
  einladung,
  eingerichtet,
  onEinladung,
}: {
  lage: AnmeldenLage;
  alleStatus: readonly Eintrag[];
  /** Womit es losging. */
  vorher: readonly number[];
  status: readonly number[];
  onStatus: (aendern: (alt: number[]) => number[]) => void;
  einladung: boolean;
  /** Die Einladungsgruppe gibt es schon – abwählen nähme in ChurchTools nichts weg. */
  eingerichtet: boolean;
  onEinladung: (an: boolean) => void;
}) {
  return (
    <>
      {lage.art === 'fehlt' && <p>{OHNE_ANMELDEN}</p>}
      {lage.art === 'unklar' && (
        <p className={styles.hinweis}>
          Wer die Seite heute schon sieht, ließ sich in ChurchTools nicht lesen.
        </p>
      )}
      {lage.art !== 'fehlt' && (
        <StatusWahl alle={alleStatus} vorher={vorher} wahl={status} onWahl={onStatus} />
      )}
      <fieldset className={styles.wahlGruppe}>
        <legend>Einladung zu ChurchTools</legend>
        <WahlZeile an={einladung || eingerichtet} gesperrt={eingerichtet} onWechsel={onEinladung}>
          Im Anmeldeformular einen Zugang zu ChurchTools anbieten
          <small>
            {eingerichtet
              ? 'ist schon eingerichtet und wird mit geprüft'
              : 'freiwilliger Haken; wer ihn setzt, bekommt eine Einladung per E-Mail'}
          </small>
        </WahlZeile>
        <p className={styles.leise}>
          Damit kann sich jede Person mit einer eigenen E-Mail-Adresse einen Zugang holen. Sie
          bekommt den Status für neue Personen. Sieh vorher in ChurchTools nach, was dieser Status
          sehen darf.
        </p>
      </fieldset>
    </>
  );
}
