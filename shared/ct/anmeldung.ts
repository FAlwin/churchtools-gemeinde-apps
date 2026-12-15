/**
 * **Anmelden mit Passwort und den Anmelde-Schlüssel holen** – die Regeln für den Server der Musik-App UND die
 * ProPresenter-Brücke (Dienstplaner A17-5). Vorher standen sie nur in `server/src/services/ctAuth.ts`; die Brücke hätte
 * sie sonst ein zweites Mal gebraucht.
 *
 * Gelesen in der OpenAPI der Test-Instanz (`/system/runtime/swagger/openapi.json`, 15.12.2026), zum Teil gemessen:
 * - **Falsche Zugangsdaten und gesperrte Konten antworten mit 400**, nicht 401 – die Antwort unterscheidet die beiden
 *   nicht. 401/403 nehmen wir dazu, wie der Server es seit jeher tut.
 * - **Eine 200 heißt nicht „angemeldet“.** `data.status` sagt, ob ein zweiter Schritt fehlt: `success` = fertig,
 *   `totp` = Code aus der Authenticator-App nötig (`POST /api/login/totp {code, personId}` in derselben Sitzung),
 *   `twoFactorSetup` = die Gemeinde verlangt Zwei-Faktor, das Konto hat sie noch nicht eingerichtet. Fehlt `status`
 *   (ältere ChurchTools), gilt die Anmeldung als fertig – wer danach etwas mit der Sitzung tut, merkt eine halbe
 *   Anmeldung ohnehin (`whoami` → niemand). Ungemessen: kein Testkonto mit Zwei-Faktor.
 * - **Der Anmelde-Schlüssel** (`GET /persons/{id}/logintoken`) ist eine Zeichenkette; brauchbar erst ab
 *   `SCHLUESSEL_MIN` Zeichen (echte sind rund 250 lang). Abrufen liefert den vorhandenen und legt nur einen an, wenn es
 *   keinen gibt. `DELETE` auf denselben Pfad widerriefe ihn **für alle**, die ihn nutzen – das ruft hier niemand auf.
 */

/** Kürzer ist kein Anmelde-Schlüssel (echte sind rund 250 Zeichen lang). */
export const SCHLUESSEL_MIN = 20;

/** Hat ChurchTools Benutzername/Passwort abgelehnt (falsch oder Konto gesperrt)? */
export function anmeldungAbgelehnt(status: number): boolean {
  return status === 400 || status === 401 || status === 403;
}

/** Was nach einer 200 von `POST /api/login` zu tun ist. */
export type LoginSchritt =
  | { art: 'fertig'; personId: number | null }
  | { art: 'code'; personId: number }
  | { art: 'einrichten' }
  | { art: 'unklar' };

/** `daten` ist der ausgepackte Rumpf (`data`) einer 200 von `POST /api/login`. */
export function loginSchritt(daten: unknown): LoginSchritt {
  const d = (daten ?? {}) as { status?: unknown; personId?: unknown };
  const personId =
    typeof d.personId === 'number' && Number.isInteger(d.personId) && d.personId > 0
      ? d.personId
      : null;
  if (d.status === undefined || d.status === 'success') return { art: 'fertig', personId };
  if (d.status === 'totp') return personId ? { art: 'code', personId } : { art: 'unklar' };
  if (d.status === 'twoFactorSetup') return { art: 'einrichten' };
  return { art: 'unklar' };
}

/** Den Anmelde-Schlüssel aus `data` von `GET /persons/{id}/logintoken` – `null`, wenn er unbrauchbar ist. */
export function schluesselAus(daten: unknown): string | null {
  return typeof daten === 'string' && daten.length >= SCHLUESSEL_MIN ? daten : null;
}
