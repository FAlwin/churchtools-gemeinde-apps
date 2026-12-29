/**
 * **Was bei einem Fehler der Einrichtung zu sagen ist** (ER-2). `GruppenartFehler` (der gemeinsame Kern) ist kein
 * `ApiError`; `fehlerMeldung` läse ihn sonst als „ChurchTools antwortet gerade nicht“.
 */
import { GruppenartFehler } from '@shared/ct/gruppenart';
import type { Hindernis } from '@shared/ct/lauf';
import { ApiError, Entzogen, NichtUebernommen, Unklar } from '../ct/fehler';
import { fehlerMeldung, type Fehlermeldung } from '../ct/fehlerMeldung';
import { bremsRestMs, ChurchToolsBremst } from '../ct/verbindung';

/**
 * Übersetzt den Fehler des Bausteins in die Fehlerarten des Projekts; alles andere geht unverändert durch. Stand bis ER-2 in
 * den Anmeldungen (`nachweise.ts`), von dort weiter benutzt.
 *
 * - `nichtUebernommen` → `NichtUebernommen` (sagt, WAS fehlt),
 * - `unlesbar` → 502: ließ sich nicht nachlesen – vorübergehend, „Erneut versuchen“,
 * - `entzogen` → `Entzogen` (422): eine Entscheidung in ChurchTools, noch einmal versuchen hilft nicht,
 * - `anders` (z. B. „Rollen fehlen“) → **422** mit dem Text des Bausteins: Das ist keine Störung von ChurchTools, sondern
 *   etwas, das jemand in ChurchTools ansehen muss. Mit 502 las `fehlerMeldung` es als „antwortet gerade nicht“ (N1b).
 */
export function uebersetzt(e: unknown): unknown {
  if (!(e instanceof GruppenartFehler)) return e;
  if (e.art === 'nichtUebernommen') return new NichtUebernommen(e.was);
  if (e.art === 'entzogen') return new Entzogen(e.message);
  return new ApiError(e.art === 'anders' ? 422 : 502, e.message);
}

/**
 * **Hilft Warten?** `null` = nein, sofort anhalten: kein Recht, abgemeldet, „nicht übernommen“ (ein 502, der aber eine Antwort
 * ist). Gilt gerade die Bremse, ist jede Störung eine – das Speichern der Auswahl macht daraus unterwegs einen bloßen 503.
 */
export function hindernisAus(e: unknown): Hindernis | null {
  if (e instanceof GruppenartFehler || e instanceof NichtUebernommen || e instanceof Unklar)
    return null;
  if (e instanceof ApiError && ![502, 503, 504].includes(e.status)) return null;
  const restMs = Math.max(bremsRestMs(), e instanceof ChurchToolsBremst ? e.restMs : 0);
  return e instanceof ChurchToolsBremst || restMs > 0
    ? { art: 'bremse', restMs }
    : { art: 'stoerung' };
}

export function einrichtungsMeldung(e: unknown): Fehlermeldung {
  const h = hindernisAus(e);
  if (h?.art === 'bremse') {
    const minuten = Math.max(1, Math.ceil(h.restMs / 60_000));
    return {
      text: `ChurchTools nimmt gerade keine weiteren Anfragen an. Bitte versuch es in etwa ${minuten === 1 ? 'einer Minute' : `${minuten} Minuten`} noch einmal.`,
      nochmal: true,
    };
  }
  return fehlerMeldung(uebersetzt(e));
}
