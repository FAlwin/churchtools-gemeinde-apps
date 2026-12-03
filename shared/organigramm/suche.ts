/**
 * **Die Suche im Organigramm** (O10-1, #1244): eine Lupe für alle Ansichten (Karten, Liste, von oben, von links,
 * Mindmap). Gefunden werden **Gruppen** über ihren Namen und **Personen** über ihren Namen – Personen aber nur dort, wo
 * die Anzeige-Regel ihren Namen ohnehin zeigen darf (`mitNamen` in `personen.ts`, abhängig von der Grenze der Gruppe):
 * Wo nur gezählt wird oder gar nichts, findet die Suche keinen Namen. Die Regel steht dort EINMAL; hier wird sie nur
 * benutzt (`findbarePersonen`).
 *
 * Übrig bleiben die Treffer und ihre Obergruppen (der **Weg**); Untergruppen eines Treffers, die selbst nichts
 * enthalten, fallen weg. Die Stellen werden wie überall am Pfad erkannt (`10/7/12`, `pfadKind`): Eine Gruppe mit zwei
 * Obergruppen steht unter beiden und ist an jeder Stelle für sich Treffer oder Weg.
 */
import type { Knoten } from './gruppen';
import { enthaelt, GEMEINDE, knotenAmPfad, pfadKind, suchText } from './ansichten';
import { mitNamen, type Mitglied, type PersonenGrenze } from './personen';
import type { Rolle } from './mitglieder';

/** Die Namen der Personen, die in dieser Gruppe gefunden werden dürfen. */
export type PersonenNamen = (gruppeId: number) => readonly string[];

/**
 * Welche Namen in einer Gruppe auffindbar sind: genau die, die die Stufe der Gruppe (`grenze`) mit Namen zeigt. Die eigene
 * Wahl („Aus · Nur Rollen · Alle“) und der Rollenfilter spielen keine Rolle – es zählt, was man sehen DARF.
 */
export function findbarePersonen(
  lesbar: ReadonlyMap<number, readonly Mitglied[]>,
  rollen: ReadonlyMap<number, Rolle>,
  grenze: PersonenGrenze,
  name: (personId: number) => string,
): PersonenNamen {
  return (id) => {
    const stufe = grenze(id);
    const namen = (lesbar.get(id) ?? [])
      .filter((m) => mitNamen(stufe, rollen, m.rolleId))
      .map((m) => name(m.personId))
      .filter((n) => n !== '');
    return [...new Set(namen)].sort((a, b) => a.localeCompare(b, 'de'));
  };
}

export interface SuchErgebnis {
  /** Nur Treffer und ihr Weg – bei einem „Bereich“ (Spitze) steht der Weg dorthin gleich mit, damit die Spitze gilt. */
  baum: Knoten[];
  /** Pfade der Gruppen, die selbst Treffer sind; alle anderen im Baum sind nur Weg. */
  treffer: ReadonlySet<string>;
  /** Pfad → die gefundenen Personen dieser Gruppe (nur wo Namen gefunden werden dürfen). */
  personen: ReadonlyMap<string, readonly string[]>;
  /** Pfade, die offen stehen – der Weg zu jedem Treffer (und die Gemeinde). */
  offen: ReadonlySet<string>;
  /** Nichts gefunden. */
  leer: boolean;
}

/**
 * Der Baum, gefiltert auf den Suchbegriff – `null`, wenn der Begriff leer ist (dann gilt der Baum unverändert). Mit
 * `spitze` (dem gewählten „Bereich“) wird nur darin gesucht; `baum` behält dann den Pfad bis zur Spitze, ist aber leer,
 * wenn dort nichts gefunden wird.
 */
export function sucheImBaum(
  baum: readonly Knoten[],
  spitze: string | null,
  begriff: string,
  personenIn: PersonenNamen,
): SuchErgebnis | null {
  const such = suchText(begriff);
  if (!such) return null;
  const treffer = new Set<string>();
  const personen = new Map<string, string[]>();
  const offen = new Set<string>([GEMEINDE]);

  const lauf = (k: Knoten, pfad: string): Knoten | null => {
    const kinder = k.kinder.flatMap((c) => lauf(c, pfadKind(pfad, c.gruppe.id)) ?? []);
    // Ein Platzhalter (O10-4) ist nie selbst Treffer – sein Name „Gruppe, die du nicht sehen kannst“ ist kein Gruppenname,
    // und Personen hat er nicht. Er bleibt nur als Weg stehen, wenn darunter etwas gefunden wird.
    const namen = k.verborgen ? [] : personenIn(k.gruppe.id).filter((n) => enthaelt(n, such));
    const selbst = !k.verborgen && (enthaelt(k.gruppe.name, such) || namen.length > 0);
    if (!selbst && kinder.length === 0) return null;
    if (selbst) {
      treffer.add(pfad);
      if (namen.length > 0) personen.set(pfad, namen);
    }
    if (kinder.length > 0) offen.add(pfad);
    return { ...k, kinder };
  };

  // Mit Spitze: der Weg dorthin bleibt (ohne ihn fände `sichtbarerBaum` die Spitze nicht), gesucht wird nur ab ihr.
  const ersetze = (ks: readonly Knoten[], ids: readonly string[], tiefe: number): Knoten[] =>
    ks
      .filter((k) => String(k.gruppe.id) === ids[tiefe])
      .flatMap((k) => {
        if (tiefe === ids.length - 1) {
          const r = lauf(k, ids.join('/'));
          return r ? [r] : [];
        }
        const kinder = ersetze(k.kinder, ids, tiefe + 1);
        return kinder.length ? [{ ...k, kinder }] : [];
      });

  const gefiltert =
    spitze !== null && knotenAmPfad(baum, spitze)
      ? ersetze(baum, spitze.split('/'), 0)
      : baum.flatMap((b) => lauf(b, String(b.gruppe.id)) ?? []);
  return { baum: gefiltert, treffer, personen, offen, leer: gefiltert.length === 0 };
}
