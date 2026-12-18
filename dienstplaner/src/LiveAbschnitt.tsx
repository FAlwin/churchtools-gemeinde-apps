import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import type { Betriebsart } from '@shared/ct/liveAgenda';
import type { EinstellungenStand } from '@shared/dienstplan/liveEinstellungen';
import { BETRIEBSART_WAHL, einstellungenFehlerText, LIVE_ERKLAERUNG } from './einstellungenTexte';
import { Erklaerung } from './Erklaerung';
import karten from './EinstellungenKarten.module.scss';

/**
 * **Bereich „Live-Ansicht“** (A3/A4, eine Unterseite seit EO-1, kompakt seit EO-3 – Entwurf `einstellungen-ordnung.html`): die drei
 * Betriebsarten als Karte mit Auswahlzeilen und kurzer Unterzeile, für alle gleich. Alle sehen die Wahl, ändern dürfen nur
 * Planer (das sagt die Seite Nicht-Planern offen). Die längeren Sätze, für wen es gilt und wer weiterklicken darf, stehen unter
 * „Wie funktioniert das?“; Lesefehler und „Wird geladen“ bleiben offen. Gespeichert wird mit der Leiste der Seite.
 */
export function LiveAbschnitt({
  darfAendern,
  stand,
  wahl,
  onWahl,
  gesperrt,
  laden,
}: {
  darfAendern: boolean;
  /** Der gelesene Stand; `null`, solange gelesen wird. */
  stand: EinstellungenStand | null;
  wahl: Betriebsart;
  onWahl: (b: Betriebsart) => void;
  /** Nicht änderbar (kein Planer, noch nicht gelesen, Lesefehler oder die Seite speichert). */
  gesperrt: boolean;
  /** „Nochmal versuchen“ nach einem Lesefehler. */
  laden: () => void;
}) {
  return (
    <>
      {!darfAendern && <p className={karten.leise}>Ändern dürfen nur Planer.</p>}
      {stand === null ? (
        <p className={karten.leise} role="status">
          Wird geladen …
        </p>
      ) : (
        <div className={karten.karte} role="radiogroup" aria-label="Live-Ansicht – für alle">
          {BETRIEBSART_WAHL.map((w) => (
            <label key={w.wert} className={`${karten.zeile} ${karten.wahlZeile}`}>
              <input
                type="radio"
                name="betriebsart"
                checked={wahl === w.wert}
                disabled={gesperrt}
                onChange={() => onWahl(w.wert)}
              />
              <span className={karten.lab}>
                {w.label}
                <small>{w.kurz}</small>
              </span>
            </label>
          ))}
        </div>
      )}
      {stand?.fehler && (
        <>
          <p className={karten.fehler} role="alert">
            {einstellungenFehlerText(stand.fehler, true)}
          </p>
          <FensterKnopf art="zweit" onClick={laden}>
            Nochmal versuchen
          </FensterKnopf>
        </>
      )}
      <Erklaerung punkte={LIVE_ERKLAERUNG} />
    </>
  );
}
