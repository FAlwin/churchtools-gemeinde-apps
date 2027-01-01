import { ApiError } from '@ui/ct/fehler';
import { UNLESBAR } from '@shared/anmeldung/einteilungAblage';
import { istAuswahl } from '@shared/anmeldung/einteilungLesen';
import { einteilungenVon } from './einteilungAnschluss';
import { ctFelderLesen } from './formularFelder';

/** Eine Einteilung, wie man sie auswählt: ihr Feld in ChurchTools und dessen Name. */
export interface EinteilungsFeld {
  feld: number;
  name: string;
}

/**
 * **Welche Einteilungen hat die Veranstaltung?** (H4) – in der Reihenfolge, in der sie angelegt wurden. Hat jemand ein
 * Feld in ChurchTools gelöscht, fehlt seine Einteilung: So kann das Team neu beginnen, statt vor einem Fehler zu stehen.
 */
export async function einteilungsFelder(veranstaltung: number): Promise<EinteilungsFeld[]> {
  const g = await einteilungenVon(veranstaltung);
  if (g.art === 'unlesbar') throw new ApiError(422, UNLESBAR);
  if (g.art === 'keine' || !g.inhalt.einteilungen.length) return [];
  const felder = await ctFelderLesen(veranstaltung);
  return g.inhalt.einteilungen.flatMap(({ feld }) => {
    const f = felder.get(feld);
    return f && istAuswahl(f) ? [{ feld, name: f.name }] : [];
  });
}
