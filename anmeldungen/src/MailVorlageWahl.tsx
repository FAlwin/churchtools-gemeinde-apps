import { useLaden } from '@ui/ct/useLaden';
import { VORLAGEN_HINWEIS } from '@shared/anmeldung/mailVorlage';
import { mailVorlagenLaden, type MailVorlage } from './mailVorlage';
import f from './Formular.module.scss';
import a from './AnmeldungenReiter.module.scss';

/** Die Vorlagen fürs Fenster – einmal je Öffnen, `null`, solange sie laden oder nicht lesbar sind. */
export function useMailVorlagen() {
  const { stand } = useLaden(mailVorlagenLaden, []);
  return {
    vorlagen: stand.art === 'fertig' ? stand.daten : null,
    fehler: stand.art === 'fehler' ? stand.fehler.text : null,
  };
}

/** Lässt sich mit dieser Vorlage eine Vorschau zeigen? Ohne das Recht verweigert ChurchTools sie. */
export const vorschauVorlage = (
  vorlagen: readonly MailVorlage[] | null,
  wert: number | null,
): number | null => (vorlagen?.some((v) => v.id === wert && v.lage === 'da') ? wert : null);

/**
 * **„Gestaltung“ im Fenster „Mails“** (G3) – eine E-Mail-Vorlage der Gemeinde um alle Mails an Gäste. Vorlagen ohne Stelle
 * für den Text stehen da, sind aber nicht wählbar. Wer die Vorlagen nicht sehen darf, sieht, dass eine gewählt ist, und kann
 * sie nicht ändern – die Wahl geht so nie still verloren.
 */
export function MailVorlageWahl({
  wert,
  onWert,
  vorlagen,
  fehler,
}: {
  wert: number | null;
  onWert: (vorlage: number | null) => void;
  vorlagen: readonly MailVorlage[] | null;
  fehler: string | null;
}) {
  const gewaehlt = vorlagen?.find((v) => v.id === wert);
  const leer = vorlagen?.length === 0;
  return (
    <>
      <label className={f.feld}>
        <span>Gestaltung</span>
        <select
          className={f.eingabe}
          value={wert ?? ''}
          disabled={!vorlagen?.length}
          onChange={(ev) => onWert(ev.target.value ? Number(ev.target.value) : null)}
        >
          <option value="">ohne Vorlage</option>
          {wert !== null && !gewaehlt && (
            <option value={wert}>
              {vorlagen === null && !fehler ? 'Wird geladen …' : `E-Mail-Vorlage Nr. ${wert}`}
            </option>
          )}
          {vorlagen?.map((v) => (
            <option key={v.id} value={v.id} disabled={v.lage !== 'da'}>
              {v.lage === 'da' ? v.name : `${v.name} – geht nicht, die Stelle für den Text fehlt`}
            </option>
          ))}
        </select>
      </label>
      {fehler && <p className={f.fehler}>Vorlagen nicht geladen: {fehler}</p>}
      {gewaehlt?.lage === 'ohneText' && <p className={f.fehler}>{VORLAGEN_HINWEIS.ohneText}</p>}
      {leer && (
        <p className={a.leise}>
          {wert === null
            ? 'ChurchTools zeigt dir keine E-Mail-Vorlagen der Gemeinde. Entweder gibt es noch keine, oder dir fehlt das Recht dazu.'
            : 'Die gewählte Vorlage bleibt. Ändern kann sie, wer in ChurchTools E-Mail-Vorlagen der Gemeinde benutzen darf.'}{' '}
          Mehr dazu steht in der Anleitung.
        </p>
      )}
      {!leer && (
        <p className={a.leise}>
          Rahmen mit Logo und Farben aus den E-Mail-Vorlagen eurer Gemeinde. Gilt für alle Mails an
          Gäste dieser Veranstaltung.
        </p>
      )}
      <p className={a.leise}>
        Bitte nur hier ändern. Was ihr in ChurchTools an diesen Mails ändert, wird beim nächsten
        Öffnen ersetzt.
      </p>
    </>
  );
}
