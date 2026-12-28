/**
 * **Was zur Einrichtung der Musik-App gehört** (Bauplan „Einrichtung“, ER-5a) – als Daten für den gemeinsamen Kern
 * `@shared/ct/einrichtung`. Nur in der ChurchTools-Erweiterung. Die Rechte stehen genauso in der Tabelle „Rechte der
 * Erweiterung“ der Anleitung (`docs/betrieb/ERWEITERUNG.md`); der Wächter `einrichtungSoll.test.ts` vergleicht beide.
 *
 * **Wer Team-Notizen nutzt, steht nur an einer Stelle:** in den Einstellungen der App (`musicianGroupIds`, `noteRoles`).
 * Die Auswahl hier merkt sich nur, was es sonst nirgends gibt.
 */
import { ctId } from '../ct/ctId';
import { EINSTELLUNGEN_KATEGORIE } from '../ct/einstellungen';
import type { EigenerPunkt, FremdesRecht, JedesRecht, Punkt, RechtSoll } from '../ct/einrichtung';
import type { RechtZiel } from '../ct/gruppenart';
import type { KategorieAngabe } from '../ct/modulDaten';
import { gruppenRollenAus, type RolleRoh } from '../ct/rollenRechte';
import type { StatusEintrag } from '../ct/status';
import { TEILEN_KATEGORIE } from '../ct/teilen';
import type { Dokumentart } from '../ct/versionierterWert';
import type { NoteRolePerm } from '../types/index';

export const ABLAGEN: readonly KategorieAngabe[] = [EINSTELLUNGEN_KATEGORIE, TEILEN_KATEGORIE];

const fuer = (k: KategorieAngabe, ...rechte: RechtSoll['recht'][]): RechtSoll[] =>
  rechte.map((recht) => ({ recht, kategorie: k.kuerzel }));

/** Alle, die die App öffnen: die Einstellungen der Gemeinde lesen. */
export const RECHTE_NUTZER: readonly RechtSoll[] = [
  { recht: 'modulSehen', kategorie: null },
  ...fuer(EINSTELLUNGEN_KATEGORIE, 'kategorieSehen', 'datenSehen'),
];

/** Wer Team-Notizen nutzt: dazu das eigene Teilen ein- und ausschalten. */
export const RECHTE_MUSIKER: readonly RechtSoll[] = [
  ...RECHTE_NUTZER,
  ...fuer(TEILEN_KATEGORIE, 'kategorieSehen', 'datenSehen', 'datenAnlegen', 'datenLoeschen'),
];

/** Ablagen anlegen – ein Recht am ganzen Modul, darum mit dessen Kürzel (`musik-app`, in der Test-Instanz anders). */
export const ablagenAnlegen = (modul: string): FremdesRecht => ({
  modul,
  schluessel: 'create custom category',
  text: 'Ablagen anlegen',
  dataId: null,
});

/** Wer die App verwaltet: dazu die Einstellungen der Gemeinde ändern. */
export const rechteVerwaltung = (modul: string): readonly JedesRecht[] => [
  ...RECHTE_MUSIKER,
  ...fuer(EINSTELLUNGEN_KATEGORIE, 'datenAnlegen', 'datenAendern'),
  ablagenAnlegen(modul),
];

// ── Die Auswahl ────────────────────────────────────────────────────────────────────────────────────────────────

export interface Auswahl {
  /** Status, die die App nutzen. `0` ist eine gültige Nummer („Unbekannt“). */
  status: number[];
  /** Punkte (`Punkt.id`), die in der Vorschau bewusst abgewählt wurden – sie zählen nicht als offen. */
  weggelassen: string[];
  /** `false`: angefangen, aber noch nicht zu Ende. */
  fertig: boolean;
}

/** Liegt als eigenes Dokument neben den Einstellungen – die schreibt die Verwaltung als Ganzes neu. */
export const AUSWAHL_DOKUMENT: Dokumentart = { art: 'musikapp-einrichtung', fassung: 1 };

/** Die gespeicherte Auswahl – `null`, wenn keine da ist oder sie sich nicht lesen lässt. */
export function auswahlAus(roh: unknown): Auswahl | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<keyof Auswahl, unknown>;
  const status = (Array.isArray(r.status) ? r.status : []).map(ctId);
  return {
    status: [...new Set(status.filter((n): n is number => n !== null && n >= 0))],
    weggelassen: Array.isArray(r.weggelassen)
      ? r.weggelassen.filter((x): x is string => typeof x === 'string')
      : [],
    fertig: r.fertig === true,
  };
}

/**
 * Womit der Assistent anfängt: Läuft die App schon (`traeger` von „Erweiterung sehen“), dann genau die Status, die sie heute
 * sehen – auch keiner, wenn die Gemeinde sie nur über Gruppen freigibt; sonst stünde dort ungefragt die ganze Gemeinde.
 * Rechte einzelner Personen zählen nicht (die hat, wer die Erweiterung gerade erst hochgeladen hat). Neu: alle „Mitglied“.
 */
export function vorschlag(
  status: readonly StatusEintrag[],
  traeger: readonly RechtZiel[],
): Auswahl {
  const heute = new Set(traeger.filter((z) => z.art === 'status').map((z) => z.id));
  const laeuft = traeger.some((z) => z.art !== 'person');
  const gewaehlt = status.filter((s) => (laeuft ? heute.has(s.id) : s.mitglied));
  return { status: gewaehlt.map((s) => s.id), weggelassen: [], fertig: false };
}

// ── Team-Notizen ───────────────────────────────────────────────────────────────────────────────────────────────

/** Eine Rolle, die Team-Notizen nutzen darf. */
export interface TeamRolle {
  gruppe: number;
  /** `groupTypeRoleId` – so steht sie in den Einstellungen der App. */
  typRolle: number;
  /** `group_role` – daran hängen die Rechte. `null`: In dieser Gruppe gibt es die Rolle nicht (mehr). */
  rolle: number | null;
  /** Die Rollen dieser Gruppe darf man nicht sehen – ob es die Rolle gibt, ist offen. */
  verborgen?: true;
}

/**
 * **Von der Rolle in den Einstellungen zur Rolle für die Rechte.** Die Einstellungen merken sich die Rolle am Gruppentyp
 * (so steht sie an den Mitgliedschaften), Rechte gehen an die Rolle in der Gruppe – beides sind Zahlen, verwechselt gäbe es
 * Rechte an einer fremden Rolle. `rollen`: `GET /groups/{id}/roles` je Gruppe,
 * `null` = nicht sichtbar.
 *
 * Nur gewählte Gruppen zählen, und nur ihre freigegebenen Rollen – leer heißt niemand (wie `computeTeamNotesAllowed`).
 */
export function teamRollenAus(
  einstellung: { musicianGroupIds: readonly number[]; noteRoles?: readonly NoteRolePerm[] },
  rollen: ReadonlyMap<number, readonly RolleRoh[] | null>,
): TeamRolle[] {
  return einstellung.musicianGroupIds.flatMap((gruppe) => {
    const erlaubt = einstellung.noteRoles?.find((r) => r.groupId === gruppe)?.roles ?? [];
    return erlaubt.map((typRolle) => ({
      gruppe,
      typRolle,
      rolle: ctId(rollen.get(gruppe)?.find((r) => ctId(r.groupTypeRoleId) === typRolle)?.id),
      ...(rollen.get(gruppe) === null && { verborgen: true as const }),
    }));
  });
}

/** Eine Rolle zur Auswahl: `typRolle` kommt in die Einstellungen, der Name an die Oberfläche. */
export interface RolleZurWahl {
  typRolle: number;
  name: string;
}

/** Die aktiven Rollen einer Gruppe zur Auswahl. */
export const rollenZurWahl = (roh: readonly RolleRoh[]): RolleZurWahl[] =>
  gruppenRollenAus(roh).flatMap(({ id, name }) => {
    const typRolle = ctId(roh.find((r) => ctId(r.id) === id)?.groupTypeRoleId);
    return typRolle === null ? [] : [{ typRolle, name }];
  });

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Die Namen zu den Nummern – Gelöschtes behält seine Nummer im Text. */
export interface Namen {
  status: (id: number) => string | null;
  gruppe: (id: number) => string | null;
  rolle: (r: TeamRolle) => string | null;
}

export interface Eingabe {
  status: readonly number[];
  team: readonly TeamRolle[];
}

/** Die Abschnitte der Vorschau und der Prüfliste. */
export type Abschnitt = 'ablagen' | 'nutzer' | 'team' | 'verwaltung';

export const abschnittVon = (p: Punkt): Abschnitt =>
  p.art === 'ablage' ? 'ablagen' : (p.id.slice(0, p.id.indexOf(':')) as Abschnitt);

/** Eine freigegebene Rolle, die es in der Gruppe nicht mehr gibt: sichtbar offen, aber nichts, woran Rechte gehen könnten. */
const rolleWeg = (id: string, titel: string): EigenerPunkt => ({
  art: 'eigen',
  id,
  titel,
  zeilen: ['Diese Rolle gibt es in der Gruppe nicht mehr. Bitte neu wählen.'],
  vonHand: true,
  stimmt: () => Promise.resolve(false),
  tun: () => Promise.resolve(),
});

/** Die Rollen der Gruppe sind für einen selbst nicht sichtbar: nicht prüfbar, nie „fehlt“ – und nichts zu tun. */
const rolleVerborgen = (id: string, titel: string): EigenerPunkt => ({
  art: 'eigen',
  id,
  titel,
  zeilen: ['Die Rollen dieser Gruppe sind für dich in ChurchTools nicht sichtbar.'],
  vonHand: true,
  stimmt: () => Promise.reject(new Error('Rollen nicht sichtbar')),
  tun: () => Promise.resolve(),
});

/**
 * Ablagen und Rechte für alle, die die App nutzen. Dazu gibt die App zwei eigene Punkte: die Wahl der Team-Gruppen (sie steht
 * in ihren Einstellungen) und den Zugang der Person, die einrichtet (`eigenerZugang.ts`).
 */
export function punkteAus(e: Eingabe, namen: Namen): Punkt[] {
  return [
    ...ABLAGEN.map(
      (k): Punkt => ({
        art: 'ablage',
        id: `ablage:${k.kuerzel}`,
        titel: `Ablage „${k.name}“`,
        kategorie: k,
      }),
    ),
    ...e.status.map(
      (id): Punkt => ({
        art: 'rechte',
        id: `nutzer:status:${id}`,
        titel: `Status „${namen.status(id) ?? id}“`,
        zweck: 'darf die App nutzen',
        ziel: { art: 'status', id },
        rechte: RECHTE_NUTZER,
      }),
    ),
    ...e.team.map((r): Punkt => {
      const id = `team:${r.gruppe}:${r.typRolle}`;
      const titel = `„${namen.rolle(r) ?? `Rolle ${r.typRolle}`}“ in „${namen.gruppe(r.gruppe) ?? `Gruppe ${r.gruppe}`}“`;
      if (r.verborgen) return rolleVerborgen(id, titel);
      if (r.rolle === null) return rolleWeg(id, titel);
      return {
        art: 'rechte',
        id,
        titel,
        zweck: 'darf Team-Notizen nutzen',
        ziel: { art: 'group_role', id: r.rolle },
        gruppe: r.gruppe,
        rechte: RECHTE_MUSIKER,
      };
    }),
  ];
}
