/**
 * **Was die Einteilung aus den Antworten von ChurchTools liest** (H4) – rein; geholt wird beim Aufrufer
 * (`anmeldungen/src/einteilungAnschluss.ts`).
 */
import { istAktiveMitgliedschaft } from '../ct/gruppen';
import type { FrischerStand } from './einteilungSpeichern';
import { eigeneNummer, mitEigenenFeldern } from './eigeneFelder';
import { rohWert } from './feldwert';
import type { OeffentlicheEinstellungen } from './formular';
import type { CtGruppenfeld, Mitgliederstand, MitgliedRoh } from './mitgliederstand';

/** Die Antwort-Nummer, die ein Mitglied im Feld trägt – `null`, wenn leer (oder eine Liste: keine Auswahl). */
export function gruppeVon(m: MitgliedRoh, feld: number): string | null {
  const w = rohWert(m.fields?.find((f) => Number(f.id) === feld)?.value);
  return typeof w === 'string' && w.trim() !== '' ? w.trim() : null;
}

/** Der frische Stand aus den Mitgliedern – ohne den eigenen Wert aus dem Speicher der Erweiterung. */
export function frischAus(a: {
  veranstaltung: number;
  feld: number;
  optionen: { id: string; name: string }[];
  roh: MitgliedRoh[];
}): Omit<FrischerStand, 'wert' | 'version'> {
  const da = new Set(a.optionen.map((o) => o.id));
  const personen = new Map<number, MitgliedRoh>();
  const belegt = new Set<string>();
  for (const m of a.roh) {
    // Auch Wartende, Angefragte und Beendete tragen die Nummer: Ihre Gruppe darf nicht gelöscht werden.
    const nummer = gruppeVon(m, a.feld);
    if (nummer) belegt.add(nummer);
    if (typeof m.personId === 'number' && istAktiveMitgliedschaft(m)) personen.set(m.personId, m);
  }
  const reihe = [...personen].sort(([x], [y]) => x - y);
  return {
    optionen: a.optionen,
    personen: reihe.map(([id]) => ({ id, veranstaltung: a.veranstaltung })),
    zu: Object.fromEntries(
      reihe.flatMap(([id, m]) => {
        const nummer = gruppeVon(m, a.feld);
        return nummer && da.has(nummer) ? [[id, nummer]] : [];
      }),
    ),
    belegt: [...belegt],
    // Der Aufrufer wirft, wenn er nicht alles lesen darf.
    vollstaendig: true,
  };
}

/** Ein Feld der Gemeinde, aus dem eine Einteilung werden kann („Feld übernehmen“). */
export interface FeldKandidat {
  id: number;
  name: string;
  art: 'auswahl' | 'text';
  gruppen: string[];
  /** Wie viele Mitglieder mit Platz schon einen Wert haben. */
  personen: number;
}

/** Ist das eine einfache Auswahl – nur daran kann eine Einteilung hängen. */
export const istAuswahl = (f: Pick<CtGruppenfeld, 'fieldTypeCode'>): boolean =>
  f.fieldTypeCode === 'select' || f.fieldTypeCode === 'radioselect';

/** **Die Gruppen aus den Texten** – ohne leere; „Blau“ und „ blau “ sind eine (erste Schreibweise). */
export function gruppenAusTexten(texte: Iterable<string>): string[] {
  const namen = new Map<string, string>();
  for (const roh of texte) {
    const name = roh.trim();
    if (name && !namen.has(name.toLowerCase())) namen.set(name.toLowerCase(), name);
  }
  return [...namen.values()].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
}

/** `schon` = Felder, an denen schon eine Einteilung hängt. */
export function feldKandidaten(
  e: OeffentlicheEinstellungen,
  felder: ReadonlyMap<number, CtGruppenfeld>,
  stand: Mitgliederstand,
  schon: readonly number[],
): FeldKandidat[] {
  const eigene = mitEigenenFeldern(e, { ...stand, felder }).eigeneFelder ?? [];
  const mitPlatz = stand.mitglieder.filter((m) => m.status === 'aktiv');
  return eigene.flatMap((frage): FeldKandidat[] => {
    const f = felder.get(eigeneNummer(frage)!);
    if (!f || schon.includes(f.id)) return [];
    const art = istAuswahl(f) ? 'auswahl' : f.fieldTypeCode === 'text' ? 'text' : null;
    if (!art) return [];
    const werte = mitPlatz.flatMap((m) => m.werte[f.id]?.trim() || []);
    const gruppen =
      art === 'auswahl' ? (f.options ?? []).map((o) => o.name) : gruppenAusTexten(werte);
    // Aus einem Textfeld ohne einen einzigen Wert würde nichts.
    if (art === 'text' && !gruppen.length) return [];
    return [{ id: f.id, name: f.name, art, gruppen, personen: werte.length }];
  });
}
