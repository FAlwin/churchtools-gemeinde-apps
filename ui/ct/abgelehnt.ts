import { ApiError } from './fehler';
import { KeinSpeicherRecht } from './verbindung';

/**
 * ChurchTools hat beim Schreiben **ausdrücklich abgelehnt** – dann ist nichts passiert: fehlendes Recht
 * (`KeinSpeicherRecht`) oder ein anderes 4xx. Ein 403 ohne ChurchTools-Rumpf (Proxy) und eine Zeitgrenze sind dagegen
 * **unklar** (`fehlerAus`): Dort kann es angekommen sein, und ein vorübergehender Fehler ist kein „abgelehnt“. Die eine
 * Stelle dafür: Termine anlegen und bearbeiten in den Protokollen (`terminAnlegen`, `bearbeiten`) und „Termin bearbeiten“
 * im Dienstplaner (T3a) – bis dahin stand sie in `protokolle/src/terminAnlegen.ts`.
 */
export const abgelehnt = (e: unknown): boolean =>
  e instanceof KeinSpeicherRecht ||
  (e instanceof ApiError &&
    e.status >= 400 &&
    e.status < 500 &&
    e.status !== 403 &&
    e.status !== 408);
