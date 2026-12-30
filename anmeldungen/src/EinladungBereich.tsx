import { useLaden } from '@ui/ct/useLaden';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { WEG_ZUR_EINRICHTUNG } from '@shared/anmeldung/einstellungenKategorie';
import { einladungLesen } from './einladung';
import f from './Formular.module.scss';

/**
 * **„Einladung zu ChurchTools“ im Fenster „Einstellungen der Gemeinde“** (Paket L, L4) – zeigt, ob die Einladungsgruppe
 * „Zugang zu ChurchTools“ steht. Ist sie eingerichtet, zeigt das öffentliche Formular jeder Veranstaltung den freiwilligen
 * Haken (E102), sobald die Veranstaltung einmal gespeichert wurde (E115).
 *
 * **Eingerichtet wird hier nichts mehr** (ER-6c): „Einrichten …“ öffnet den Einrichtungsassistenten, der erst zeigt, was sich in
 * ChurchTools ändert. Ohne „Berechtigungen verwalten“ (`onEinrichten` fehlt) ging es auch vorher nicht – ChurchTools lehnte ab.
 */
export function EinladungBereich({ onEinrichten }: { onEinrichten?: () => void }) {
  const { stand, neu } = useLaden(() => einladungLesen(), []);
  const lage = stand.art === 'fertig' ? stand.daten : null;
  return (
    <section className={f.feld} aria-label="Einladung zu ChurchTools">
      <span>Einladung zu ChurchTools</span>
      <p className={f.hinweis}>
        Im Anmeldeformular erscheint ein freiwilliger Haken: Wer ihn setzt, bekommt von ChurchTools
        eine Einladung für einen eigenen Zugang.
      </p>
      {stand.art === 'laedt' && <p className={f.hinweis}>Wird geladen …</p>}
      {stand.art === 'fehler' && (
        <>
          <p className={f.fehler} role="alert">
            {stand.fehler.text}
          </p>
          {stand.fehler.nochmal && (
            <div>
              <FensterKnopf art="zweit" onClick={neu}>
                Noch einmal versuchen
              </FensterKnopf>
            </div>
          )}
        </>
      )}
      {lage?.art === 'eingerichtet' && (
        <p className={f.hinweis}>
          ✓ Eingerichtet: Gruppe „{lage.name}“ (Nr. {lage.id}). Den Haken zeigt jede Veranstaltung,
          sobald sie einmal gespeichert wurde.
          {lage.rechtEntzogen &&
            ' Leitungen können Angemeldete nicht selbst einladen: Das Recht dafür ist in ChurchTools entzogen. Die App lässt das so.'}
        </p>
      )}
      {lage && lage.art !== 'eingerichtet' && (
        <>
          <p className={f.hinweis}>
            {lage.art === 'fehlt'
              ? 'Noch nicht eingerichtet.'
              : lage.art === 'verschwunden'
                ? `Die Gruppe Nr. ${lage.id} gibt es in ChurchTools nicht mehr.`
                : `Die Gruppe „${lage.name}“ (Nr. ${lage.id}) ist nicht vollständig eingerichtet. Es fehlt: ${lage.was.join(', ')}.`}
            {!onEinrichten && ` ${WEG_ZUR_EINRICHTUNG}`}
          </p>
          {onEinrichten && (
            <div>
              <FensterKnopf art="zweit" onClick={onEinrichten}>
                Einrichten …
              </FensterKnopf>
            </div>
          )}
        </>
      )}
    </section>
  );
}
