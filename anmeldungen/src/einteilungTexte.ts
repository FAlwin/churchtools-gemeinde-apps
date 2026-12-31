import { Angehalten } from '@shared/ct/lauf';
import { GruppenName } from '@shared/anmeldung/einteilungSpeichern';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';

export const personenText = (n: number) => `${n} ${n === 1 ? 'Person' : 'Personen'}`;

/**
 * Warum etwas nicht gespeichert wurde. Der Kern meldet Eigenes als schlichten `Error` mit fertigem Satz – den darf
 * `fehlerMeldung` nicht zu „ChurchTools antwortet nicht“ machen.
 */
export function fehlerText(e: unknown): string {
  if (e instanceof Angehalten) return 'Angehalten. Der Rest ist noch nicht gespeichert.';
  if (e instanceof GruppenName || (e instanceof Error && e.constructor === Error)) return e.message;
  return fehlerMeldung(e).text;
}
