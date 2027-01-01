/** **Wer in der Einteilung nicht dabei ist** (H4): die Zeile „abgesagt, angefragt, Warteliste“ unter der Liste. */
import type { Mitgliederstand } from './mitgliederstand';

export interface NichtDabei {
  abgesagt: { id: number; name: string; war: string | null }[];
  /** Nur die Zahl – Angefragte bekommen keine Namensliste. */
  angefragt: number;
  /** Nach Warteplatz. */
  warteliste: { id: number; name: string }[];
}

/** `feld`: das Feld der Einteilung. Ohne Verlauf (`ohneVerlauf`) wäre „abgesagt“ unvollständig – dann fehlt der Teil. */
export function nichtDabei(
  stand: Mitgliederstand & { ohneVerlauf?: true },
  feld: number,
): NichtDabei {
  const platz = (p: number | null) => p ?? Number.MAX_SAFE_INTEGER;
  return {
    abgesagt: stand.ohneVerlauf
      ? []
      : stand.absagen.map((a) => ({ id: a.personId, name: a.name, war: a.werte[feld] ?? null })),
    angefragt: stand.mitglieder.filter((m) => m.status === 'angefragt').length,
    warteliste: stand.mitglieder
      .filter((m) => m.status === 'wartet')
      .sort((a, b) => platz(a.warteplatz) - platz(b.warteplatz))
      .map((m) => ({ id: m.personId, name: `${m.vor} ${m.nach}`.trim() })),
  };
}

/** „1 abgesagt, 2 angefragt, 3 auf der Warteliste“ – `''`, wenn es niemanden gibt. */
export function nichtDabeiText({ abgesagt, angefragt, warteliste }: NichtDabei): string {
  return [
    abgesagt.length && `${abgesagt.length} abgesagt`,
    angefragt && `${angefragt} angefragt`,
    warteliste.length && `${warteliste.length} auf der Warteliste`,
  ]
    .filter(Boolean)
    .join(', ');
}
