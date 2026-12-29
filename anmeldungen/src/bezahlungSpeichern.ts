/**
 * **Bezahlung speichern** und das feste Zahlungsziel gegen den Anmeldeschluss prüfen – beides gegen den frisch gelesenen
 * Stand, denn der Anmeldeschluss lässt sich auch in ChurchTools ändern. Die Regel selbst: `shared/anmeldung/zahlungsziel.ts`.
 */
import { ApiError } from '@ui/ct/fehler';
import { ibanNormal, pruefeBezahlung, type Bezahlung } from '@shared/anmeldung/bezahlung';
import { zahlartenSauber } from '@shared/anmeldung/zahlung';
import { fristAmProblem, schlussTag } from '@shared/anmeldung/zahlungsziel';
import { gemeindeZeitzone } from '@shared/ct/zeit';
import { aendereEinstellungen, anmeldungVon, einstellungenVon } from './einrichten';

/** **Bezahlung speichern** (A4) – IBAN und BIC ohne Leerzeichen, geprüft wie im Fenster. */
export async function speichereBezahlung(id: number, b: Bezahlung): Promise<void> {
  const sauber: Bezahlung = {
    kontoinhaber: b.kontoinhaber.trim(),
    iban: ibanNormal(b.iban),
    bic: ibanNormal(b.bic),
    fristTage: b.fristTage,
    zweck: b.zweck.trim(),
    // Mit festem Datum keine Tage: Ein älteres Formular kennt das Datum nicht und nennte sonst eine falsche Frist.
    ...(b.fristAm !== undefined ? { fristAm: b.fristAm, fristTage: 0 } : {}),
  };
  const ohne = zahlartenSauber(b.ohneZahlarten ?? []);
  if (ohne.length) sauber.ohneZahlarten = ohne;
  const fehler = pruefeBezahlung(sauber);
  if (sauber.fristAm) {
    const ziel = fristAmProblem(
      sauber,
      schlussTag((await anmeldungVon(id)).bis, gemeindeZeitzone()),
    );
    if (ziel) fehler.push(ziel);
  }
  if (fehler.length) throw new ApiError(422, fehler.join(' '));
  await aendereEinstellungen(id, (e) => ({ ...e, bezahlung: sauber }));
}

/**
 * **Passt ein neuer Anmeldeschluss zum festen Zahlungsziel?** – vor dem Speichern im Fenster „Anmeldung“, gegen die frisch
 * gelesenen Einstellungen. Wirft mit dem Grund, bevor etwas geschrieben ist.
 */
export async function schlussPruefen(id: number, bis: string | null): Promise<void> {
  const problem = fristAmProblem(
    (await einstellungenVon(id)).bezahlung,
    schlussTag(bis, gemeindeZeitzone()),
  );
  if (problem) throw new ApiError(422, problem);
}
