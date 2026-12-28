/**
 * **Wer darf das Organigramm öffnen? – das Soll der geführten Einrichtung** (Bauplan „Einrichtung“, ER-5b) – als Daten für den
 * gemeinsamen Kern `@shared/ct/einrichtung`. „Zugang“ heißt es, weil „Einrichtung“ in diesem Ordner schon der Gruppenwechsel von
 * „Kinder & Jugend“ ist (`einrichtungPlan.ts` …). Die Rechte stehen genauso in der Tabelle der Anleitung
 * (`docs/betrieb/ORGANIGRAMM.md`); der Wächter `zugangSoll.test.ts` vergleicht beide.
 *
 * **Die Auswahl wird nicht gespeichert** (Entscheidung 26.12.2026), sondern jedes Mal aus ChurchTools abgelesen: Wer „Organigramm
 * sehen“ hat, gehört dazu. Folge: Bewusst Abgewähltes, das weiter Zugang hat, steht später wieder als offen da.
 *
 * Nicht dabei: „Geprüfte Hinweise“, der Plan, „Gruppenwechsel“ (`fremdeAblage`) und Schreibrechte weiterer Gruppen-Admins.
 */
import type { Punkt, RechtSoll } from '../ct/einrichtung';
import { einrichtenStand, type GruppenWahl } from '../ct/einrichtungAuswahl';
import { zielSchluessel, type RechtZiel } from '../ct/gruppenart';
import type { KategorieAngabe } from '../ct/modulDaten';
import { GEWOLLT_KATEGORIE, GW_KATEGORIE, PLAN_KATEGORIE, SICHTBAR_KATEGORIE } from './ablagen';

/** Was die Einrichtung anlegt. */
export const ZUGANG_ABLAGEN: readonly KategorieAngabe[] = [SICHTBAR_KATEGORIE];

const FREMD = [PLAN_KATEGORIE, GEWOLLT_KATEGORIE, GW_KATEGORIE].map((k) => k.name);

/**
 * Ablagen des Organigramms, die nicht hierher gehören: Wer sie nicht sieht, soll trotzdem einrichten können. Bewusst eine Liste
 * und nicht „alles außer der eigenen“ – sonst gälte eine umbenannte eigene als fremd, und es entstünde eine zweite.
 */
export const fremdeAblage = (name: string): boolean => FREMD.includes(name);

/** Was jede Person braucht, die das Organigramm öffnet: sehen und lesen, was für alle gilt. Schreiben bekommt niemand. */
export const ZUGANG_RECHTE: readonly RechtSoll[] = [
  { recht: 'modulSehen', kategorie: null },
  { recht: 'kategorieSehen', kategorie: SICHTBAR_KATEGORIE.kuerzel },
  { recht: 'datenSehen', kategorie: SICHTBAR_KATEGORIE.kuerzel },
];

// ── Die Auswahl ────────────────────────────────────────────────────────────────────────────────────────────────

export interface ZugangWahl {
  /** `0` ist eine gültige Nummer („Unbekannt“). */
  status: number[];
  /** Rollen je Gruppentyp – gelten in jeder Gruppe dieses Typs. */
  typen: GruppenWahl[];
  /** Rollen in einzelnen Gruppen. */
  gruppen: GruppenWahl[];
  /** Wer heute Zugang hat, ohne in eine der drei Fragen zu passen (einzelne Personen). Geprüft, aber nicht wählbar. */
  weitere: RechtZiel[];
}

const zieleVon = (art: RechtZiel['art'], wahl: readonly GruppenWahl[]): RechtZiel[] =>
  wahl.flatMap((g) => g.rollen.map((id) => ({ art, id })));

/** Alle Ziele der Auswahl, jedes einmal. */
export function zieleAus(w: ZugangWahl): RechtZiel[] {
  const alle: RechtZiel[] = [
    ...w.status.map((id): RechtZiel => ({ art: 'status', id })),
    ...zieleVon('group_type_role', w.typen),
    ...zieleVon('group_role', w.gruppen),
    ...w.weitere,
  ];
  return [...new Map(alle.map((z) => [zielSchluessel(z), z])).values()];
}

/** Womit der Assistent anfängt und was die Prüfliste prüft: genau wer heute Zugang hat. Sonst niemand. */
export function wahlAusTraegern(t: {
  ziele: readonly RechtZiel[];
  gruppen: readonly GruppenWahl[];
  typen: readonly GruppenWahl[];
}): ZugangWahl {
  const wahl: ZugangWahl = {
    status: t.ziele.filter((z) => z.art === 'status').map((z) => z.id),
    typen: t.typen.map((g) => ({ ...g })),
    gruppen: t.gruppen.map((g) => ({ ...g })),
    weitere: [],
  };
  // Alles, was oben nicht unterkam – auch eine Rolle, zu der ChurchTools die Gruppe nicht nennt. Keiner fällt weg.
  const da = new Set(zieleAus(wahl).map(zielSchluessel));
  return { ...wahl, weitere: t.ziele.filter((z) => !da.has(zielSchluessel(z))) };
}

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

export const TRAEGER_PUNKT = 'traeger';

/** Die Ablage und die Rechte je Ziel. */
export function punkteAus(w: ZugangWahl, name: (z: RechtZiel) => string): Punkt[] {
  return [
    ...ZUGANG_ABLAGEN.map(
      (k): Punkt => ({
        art: 'ablage',
        id: `ablage:${k.kuerzel}`,
        titel: `Ablage „${k.name}“`,
        kategorie: k,
      }),
    ),
    ...zieleAus(w).map(
      (ziel): Punkt => ({
        art: 'rechte',
        id: zielSchluessel(ziel),
        titel: `Rechte für ${name(ziel)}`,
        ziel,
        gruppe:
          ziel.art === 'group_role'
            ? w.gruppen.find((g) => g.rollen.includes(ziel.id))?.id
            : undefined,
        rechte: ZUGANG_RECHTE,
      }),
    ),
  ];
}

// ── Der Hinweis für die, die einrichten ────────────────────────────────────────────────────────────────────────

export interface ZugangLage {
  /** `unklar`: nicht zu sehen, aber vielleicht nur versteckt. Das ist nie „fehlt“. */
  ablage: 'da' | 'fehlt' | 'unklar';
  /** „Kategorien erstellen“ an der Erweiterung. */
  darfAnlegen: boolean;
  /** „Berechtigungen verwalten“. */
  verwalten: boolean;
}

/**
 * Was über dem Organigramm steht: `einrichten` (Knopf), welches der zwei Rechte fehlt – oder nichts. Gesperrt wird die Seite nie
 * (Entscheidung 26.12.2026); wer nichts einrichten kann, erfährt davon nichts.
 */
export function zugangHinweis(
  l: ZugangLage,
): 'einrichten' | 'anlegenFehlt' | 'verwaltenFehlt' | null {
  if (l.ablage === 'da' || (l.ablage === 'unklar' && l.verwalten)) return null;
  const stand = einrichtenStand({ ...l, alleAblagen: false });
  if (stand === 'nichts') return null;
  if (stand === 'einrichten') return 'einrichten';
  return l.verwalten ? 'anlegenFehlt' : 'verwaltenFehlt';
}
