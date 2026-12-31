import { ApiError } from '@ui/ct/fehler';
import { UNLESBAR } from '@shared/anmeldung/einteilungAblage';
import { istAuswahl } from '@shared/anmeldung/einteilungLesen';
import { einteilungenVon } from './einteilungAnschluss';
import { ctFelderLesen } from './formularFelder';

/**
 * **Hat die Veranstaltung eine Einteilung?** (H4) – das Feld der ersten, die es noch gibt. Hat jemand das Feld in
 * ChurchTools gelöscht, gilt sie als keine: So kann das Team neu beginnen, statt vor einem Fehler zu stehen.
 */
export async function einteilungsFeld(veranstaltung: number): Promise<{ feld: number | null }> {
  const g = await einteilungenVon(veranstaltung);
  if (g.art === 'unlesbar') throw new ApiError(422, UNLESBAR);
  if (g.art === 'keine' || !g.inhalt.einteilungen.length) return { feld: null };
  const felder = await ctFelderLesen(veranstaltung);
  const da = g.inhalt.einteilungen.find((e) => {
    const f = felder.get(e.feld);
    return !!f && istAuswahl(f);
  });
  return { feld: da?.feld ?? null };
}
