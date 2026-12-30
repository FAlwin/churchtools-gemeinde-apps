import { tagPunkt } from '@shared/ct/datum';

/**
 * **Das Löschdatum ist schon da** (A9-3a): Geschrieben entfernte ChurchTools sofort alle Anmeldungen – darum erst nach
 * ausdrücklicher Rückfrage (`loeschenBestaetigt`).
 */
export class LoeschdatumVorbei extends Error {
  /** `anzahl`: so viele Anmeldungen entfernte ChurchTools – gezählt, wenn abgeschaltete Abläufe wieder angehen (D5). */
  constructor(
    readonly datum: string,
    readonly anzahl?: number,
  ) {
    super(
      `Das Löschdatum (${tagPunkt(datum)}) ist schon erreicht – ChurchTools würde sofort ${anzahl === undefined ? 'alle Anmeldungen' : anzahl === 1 ? 'die eine Anmeldung' : `alle ${anzahl} Anmeldungen`} entfernen. Bitte unter „Datenschutz“ die Frist oder den Termin prüfen.`,
    );
    this.name = 'LoeschdatumVorbei';
  }
}
