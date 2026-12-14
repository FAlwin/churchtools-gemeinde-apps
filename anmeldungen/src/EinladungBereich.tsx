import { useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { EINLADUNG_NAME } from '@shared/anmeldung/einladung';
import { einladungEinrichten, einladungLesen } from './einladung';
import { fehlerMeldung } from './zustand';
import f from './Formular.module.scss';

/**
 * **„Einladung zu ChurchTools“ im Fenster „Einstellungen der Gemeinde“** (Paket L, L4) – zeigt, ob die Einladungsgruppe
 * „Zugang zu ChurchTools“ steht, und richtet sie mit „Einrichten“ ein. Ist sie eingerichtet, zeigt das öffentliche
 * Formular jeder Veranstaltung den freiwilligen Haken (E102), sobald die Veranstaltung einmal gespeichert wurde (E115).
 *
 * `bereit`: Die Einstellungen der Gemeinde sind gespeichert (die Gruppe braucht deren Vorgaben für neue Personen).
 */
export function EinladungBereich({ bereit }: { bereit: boolean }) {
  const { stand, neu } = useLaden(() => einladungLesen(), []);
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function einrichten() {
    setArbeitet(true);
    setFehler(null);
    try {
      await einladungEinrichten();
    } catch (e) {
      setFehler(fehlerMeldung(e).text);
    } finally {
      setArbeitet(false);
      // Danach immer frisch lesen – auch nach einem Fehler zeigt der Bereich, was jetzt steht.
      neu();
    }
  }

  const lage = stand.art === 'fertig' ? stand.daten : null;
  const knopf = (
    <div>
      <FensterKnopf art="zweit" disabled={arbeitet || !bereit} onClick={() => void einrichten()}>
        {arbeitet ? 'Wird eingerichtet …' : 'Einrichten'}
      </FensterKnopf>
    </div>
  );

  return (
    <section className={f.feld} aria-label="Einladung zu ChurchTools">
      <span>Einladung zu ChurchTools</span>
      <p className={f.hinweis}>
        Im Anmeldeformular erscheint ein freiwilliger Haken: Wer ihn setzt, bekommt von ChurchTools
        eine Einladung für einen eigenen Zugang. Dafür legt „Einrichten“ die Gruppe „
        {EINLADUNG_NAME}“ an.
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
        </p>
      )}
      {lage?.art === 'unvollstaendig' && (
        <>
          <p className={f.hinweis}>
            Die Gruppe „{lage.name}“ (Nr. {lage.id}) ist nicht vollständig eingerichtet. Es fehlt:{' '}
            {lage.was.join(', ')}. „Einrichten“ holt es nach.
          </p>
          {knopf}
        </>
      )}
      {lage?.art === 'verschwunden' && (
        <>
          <p className={f.hinweis}>
            Die Gruppe Nr. {lage.id} gibt es in ChurchTools nicht mehr. „Einrichten“ legt eine neue
            an.
          </p>
          {knopf}
        </>
      )}
      {lage?.art === 'fehlt' && (
        <>
          <p className={f.hinweis}>Noch nicht eingerichtet.</p>
          {knopf}
        </>
      )}
      {lage && lage.art !== 'eingerichtet' && !bereit && (
        <p className={f.hinweis}>Erst die Einstellungen oben speichern, dann einrichten.</p>
      )}
      {fehler && (
        <p className={f.fehler} role="alert">
          {fehler}
        </p>
      )}
    </section>
  );
}
