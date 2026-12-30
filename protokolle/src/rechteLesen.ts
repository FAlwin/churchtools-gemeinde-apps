/**
 * **Die eigenen Rechte lesen** – eine leere Antwort von ChurchTools ist ein Aussetzer und kein „keine Rechte“ (ER-7a).
 */
import { rechteAntwortPruefen } from '@shared/ct/rechte';
import { ApiError } from '@ui/ct/fehler';
import { ctDaten } from '@ui/ct/verbindung';

export type RechteRoh = Record<string, Record<string, unknown>>;

export const rechteFehler = (status: number, meldung: string): ApiError =>
  new ApiError(status, meldung);

export async function rechteLesen(pfad: string): Promise<RechteRoh> {
  const roh = await ctDaten<RechteRoh | null>(pfad);
  // `{ data: null }` reicht `ctDaten` als ganzen Rumpf durch – auch das ist leer.
  const rechte = roh && Object.hasOwn(roh, 'data') ? null : roh;
  rechteAntwortPruefen(rechte, rechteFehler);
  return rechte;
}
