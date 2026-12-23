/**
 * **Was bei einem Fehler der Einrichtung zu sagen ist** (ER-2). `GruppenartFehler` (der gemeinsame Kern) ist kein
 * `ApiError`; `fehlerMeldung` läse ihn sonst als „ChurchTools antwortet gerade nicht“.
 */
import { GruppenartFehler } from '@shared/ct/gruppenart';
import { ApiError, NichtUebernommen } from '../ct/fehler';
import { fehlerMeldung, type Fehlermeldung } from '../ct/fehlerMeldung';

/**
 * Übersetzt den Fehler des Bausteins in die Fehlerarten des Projekts; alles andere geht unverändert durch. Stand bis ER-2 in
 * den Anmeldungen (`nachweise.ts`), von dort weiter benutzt.
 *
 * - `nichtUebernommen` → `NichtUebernommen` (sagt, WAS fehlt),
 * - `unlesbar` → 502: ließ sich nicht nachlesen – vorübergehend, „Erneut versuchen“,
 * - `anders` (z. B. „Rollen fehlen“) → **422** mit dem Text des Bausteins: Das ist keine Störung von ChurchTools, sondern
 *   etwas, das jemand in ChurchTools ansehen muss. Mit 502 las `fehlerMeldung` es als „antwortet gerade nicht“ (N1b).
 */
export function uebersetzt(e: unknown): unknown {
  if (!(e instanceof GruppenartFehler)) return e;
  if (e.art === 'nichtUebernommen') return new NichtUebernommen(e.was);
  return new ApiError(e.art === 'anders' ? 422 : 502, e.message);
}

export function einrichtungsMeldung(e: unknown): Fehlermeldung {
  return fehlerMeldung(uebersetzt(e));
}
