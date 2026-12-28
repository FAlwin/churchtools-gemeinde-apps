/**
 * **Wer bekommt Zugriff? – was jede Einrichtung dazu rechnet** (ER-5b, aus den Anmeldungen herausgezogen): die heutigen Träger
 * von „Erweiterung sehen“ als Auswahl, wie ein Ziel heißt und ob jemand einrichten darf. Ohne Netz und ohne Oberfläche; geladen
 * wird in `ui/einrichtung/traeger.ts`.
 */
import { ctId } from './ctId';
import type { RechtZiel } from './gruppenart';

export interface Eintrag {
  id: number;
  name: string;
}

/** Eine Gruppe (oder ein Gruppentyp) mit ausgewählten Rollen. */
export interface GruppenWahl {
  id: number;
  /** Rollen in dieser Gruppe (`group_role`) bzw. des Gruppentyps (`group_type_role`). */
  rollen: number[];
}

/** Die Rollen zur Wahl, je Gruppe oder Gruppentyp. */
export type RollenJe = Record<number, Eintrag[]>;

/** Nummern aus einer Liste – ohne Unlesbares und Doppeltes. `0` ist gültig (Status „Unbekannt“). */
export const nummernAus = (x: unknown): number[] =>
  Array.isArray(x)
    ? [...new Set(x.map(ctId).filter((n): n is number => n !== null && n >= 0))]
    : [];

const zuordnung = (summary: unknown, liste: string, id: string, rollen: string): GruppenWahl[] => {
  const zeilen = (summary as { assignments?: Record<string, unknown> } | null)?.assignments?.[
    liste
  ];
  return (Array.isArray(zeilen) ? (zeilen as (Record<string, unknown> | null)[]) : []).flatMap(
    (z) => {
      const nr = ctId(z?.[id]);
      const r = nummernAus(z?.[rollen]);
      return nr !== null && r.length ? [{ id: nr, rollen: r }] : [];
    },
  );
};

/** Zu welcher Gruppe eine Gruppenrolle gehört – aus `assignment-summary` (die Träger selbst nennen nur die Rolle). */
export const gruppenAusSummary = (summary: unknown): GruppenWahl[] =>
  zuordnung(summary, 'groups', 'groupId', 'groupRoleIds');

/** Dasselbe für die Rollen der Gruppentypen. */
export const typenAusSummary = (summary: unknown): GruppenWahl[] =>
  zuordnung(summary, 'groupTypes', 'groupTypeId', 'groupTypeRoleIds');

// ── Namen ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface NamenQuelle {
  status: Eintrag[];
  gruppen: Eintrag[];
  rollen: RollenJe;
  /** Gruppentyp-Rollen: „„Leiter“ in jeder Gruppe vom Typ „Nachweis““. */
  artRollen: Eintrag[];
  personen: Eintrag[];
  /** Welche Gruppenrolle zu welcher Gruppe gehört. */
  gruppeJeRolle: GruppenWahl[];
}

/** Wie ein Ziel heißt. Was ChurchTools nicht (mehr) nennt, behält seine Nummer. */
export function zielName(q: NamenQuelle, z: RechtZiel, auswahl: readonly GruppenWahl[]): string {
  const von = (l: readonly Eintrag[]) => l.find((x) => x.id === z.id)?.name;
  if (z.art === 'status') return `Status „${von(q.status) ?? z.id}“`;
  if (z.art === 'person') return von(q.personen) ?? `Person ${z.id}`;
  if (z.art === 'group_type_role') return von(q.artRollen) ?? `Gruppentyp-Rolle ${z.id}`;
  const g = [...auswahl, ...q.gruppeJeRolle].find((x) => x.rollen.includes(z.id))?.id;
  const rolle = g === undefined ? undefined : von(q.rollen[g] ?? []);
  const gruppe = q.gruppen.find((x) => x.id === g)?.name;
  return `„${rolle ?? `Rolle ${z.id}`}“ in „${gruppe ?? (g === undefined ? 'einer Gruppe' : `Gruppe ${g}`)}“`;
}

/** Eine Zeile aus `/group/roles` bzw. `/group/grouptypes` (nur was hier zählt). */
export interface NamenRoh {
  id: number;
  name?: string;
  nameTranslated?: string;
}

/** Die Rollen aller Gruppentypen mit ihrem vollen Namen. */
export const artRollenNamen = (
  rollen: readonly (NamenRoh & { groupTypeId?: number })[],
  arten: readonly NamenRoh[],
): Eintrag[] =>
  rollen.map((r) => {
    const art = arten.find((a) => a.id === r.groupTypeId);
    return {
      id: r.id,
      name: `„${r.nameTranslated || r.name || `Rolle ${r.id}`}“ in jeder Gruppe vom Typ „${art?.nameTranslated || art?.name || r.groupTypeId}“`,
    };
  });

// ── Wer darf einrichten? ───────────────────────────────────────────────────────────────────────────────────────

/**
 * Was jemand hier tun kann: `einrichten`, `rechtFehlt` (eines der zwei Rechte fehlt – die Seite sagt, welches) oder
 * `nichts` (keines von beiden). Sind alle Ablagen da, genügt „Berechtigungen verwalten“.
 */
export function einrichtenStand(l: {
  alleAblagen: boolean;
  /** „Kategorien erstellen“ an der Erweiterung. */
  darfAnlegen: boolean;
  /** „Berechtigungen verwalten“. */
  verwalten: boolean;
}): 'einrichten' | 'rechtFehlt' | 'nichts' {
  if (l.verwalten && (l.darfAnlegen || l.alleAblagen)) return 'einrichten';
  return l.verwalten || (l.darfAnlegen && !l.alleAblagen) ? 'rechtFehlt' : 'nichts';
}
