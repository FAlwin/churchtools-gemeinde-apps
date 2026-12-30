/**
 * **Was zur Einrichtung der Anmeldungen gehört** (Bauplan „Einrichtung“, ER-6a) – als Daten für den gemeinsamen Kern
 * `@shared/ct/einrichtung`. Die Rechte stehen genauso in der Tabelle der Anleitung (`docs/betrieb/ANMELDUNGEN.md`); der
 * Wächter `einrichtungSoll.test.ts` vergleicht beide.
 *
 * **Wer Rechte bekommt:** die gespeicherte Auswahl **und** alle, die „Anmeldungen sehen“ heute schon haben – auch
 * Gruppenart-Rollen (die Leitung der Nachweise) und einzelne Personen. Bis ER-6a bekamen sie alle die Rechte still beim
 * Öffnen; jetzt nennt die Prüfliste sie, und „Beheben …“ ergänzt nach der Vorschau.
 *
 * Die Rechte je Team und Kalender stehen in `teamSoll.ts` (ER-6b), „Anmelden“ und die Einladung in `anmeldenSoll.ts` (ER-6c).
 * Die Nachweise in `nachweisSoll.ts` (ER-6d); ihre Ablagen prüft ein eigener Durchgang (`fremdeAblage`).
 */
import { ctId } from '../ct/ctId';
import type { Punkt, RechtSoll } from '../ct/einrichtung';
import { nummernAus, type GruppenWahl } from '../ct/einrichtungAuswahl';
import { zielSchluessel, type GruppenartVorgabe, type RechtZiel } from '../ct/gruppenart';
import type { KategorieAngabe } from '../ct/modulDaten';
import type { Dokumentart } from '../ct/versionierterWert';
import { anmeldenAus, istAnmeldenPunkt } from './anmeldenSoll';
import { ANSICHTEN_KATEGORIE } from './ansichtenAblage';
import { istNachweisPunkt } from './nachweisSoll';
import { EINSTELLUNGEN_KATEGORIE } from './einstellungenKategorie';
import { istTeamPunkt, teamsAus, type TeamWahl } from './teamSoll';
import { VORLAGEN_KATEGORIE } from './vorlagenAblage';

// Gemeinsam mit den anderen Einrichtungen (ER-5b).
export { einrichtenStand, gruppenAusSummary } from '../ct/einrichtungAuswahl';

/** Die drei Ablagen der Grundeinrichtung. */
export const EINRICHTUNG_KATEGORIEN: readonly KategorieAngabe[] = [
  EINSTELLUNGEN_KATEGORIE,
  VORLAGEN_KATEGORIE,
  ANSICHTEN_KATEGORIE,
];

/**
 * Die Ablagen der Nachweise. Sie werden für sich geprüft: Wer sie nicht sieht, soll die Grundeinrichtung trotzdem machen können –
 * und umgekehrt darf eine unsichtbare Ablage der Nachweise nie als „fehlt“ gelten, sonst entstünde eine zweite.
 */
export const fremdeAblage = (name: string): boolean => name.startsWith('Nachweis-');

const an = (k: KategorieAngabe, ...rechte: RechtSoll['recht'][]): RechtSoll[] =>
  rechte.map((recht) => ({ recht, kategorie: k.kuerzel }));

/** Was alle bekommen, die mit den Anmeldungen arbeiten. Löschen bekommt niemand. */
export const RECHTE_MITARBEIT: readonly RechtSoll[] = [
  { recht: 'modulSehen', kategorie: null },
  ...an(EINSTELLUNGEN_KATEGORIE, 'kategorieSehen', 'datenSehen'),
  ...an(VORLAGEN_KATEGORIE, 'kategorieSehen', 'datenSehen', 'datenAnlegen', 'datenAendern'),
  ...an(ANSICHTEN_KATEGORIE, 'kategorieSehen', 'datenSehen', 'datenAnlegen', 'datenAendern'),
];

/** Die Gruppenart „Anmeldung“ (gemessen 26.12.2026: genau so steht sie in der Test-Instanz). */
export const ANMELDUNG_ART: GruppenartVorgabe = {
  name: 'Anmeldung',
  namePlural: 'Anmeldungen',
  shorty: 'AN',
  color: 'cyan',
  description:
    'Liste der Anmeldungen zu einer Veranstaltung. Liegt unter dem Team, das sie anbietet; angelegt über die Erweiterung „Anmeldungen“.',
};

/** Die Anleitung – der Link steht nur hier. */
export const ANMELDUNGEN_ANLEITUNG =
  'https://github.com/FAlwin/churchtools-gemeinde-apps/blob/main/docs/betrieb/ANMELDUNGEN.md';

// ── Die Auswahl ────────────────────────────────────────────────────────────────────────────────────────────────

export interface Auswahl {
  /** Status mit Zugriff. `0` ist eine gültige Nummer („Unbekannt“). */
  status: number[];
  gruppen: GruppenWahl[];
  /** Teams, die Veranstaltungen anbieten (seit ER-6b; ältere Werte haben keine). */
  teams: TeamWahl[];
  /** Status, die die Seite „Anmelden“ sehen (seit ER-6c). Fehlt: nie gefragt – nicht dasselbe wie „niemand“. */
  anmelden?: number[];
  /** Die Einladung zu ChurchTools anbieten (seit ER-6c). */
  einladung: boolean;
  /** Punkte (`Punkt.id`), die in der Vorschau bewusst abgewählt wurden – sie zählen nicht als offen. */
  weggelassen: string[];
  /** `false`: angefangen, aber noch nicht zu Ende. */
  fertig: boolean;
}

/** Ein eigener Wert neben den Einstellungen der Gemeinde – deren Wert wird dadurch nie angefasst. */
export const AUSWAHL_DOKUMENT: Dokumentart = { art: 'anmeldungen-einrichtung', fassung: 1 };

/** Die gespeicherte Auswahl – `null`, wenn keine da ist oder sie sich nicht lesen lässt. */
export function auswahlAus(roh: unknown): Auswahl | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<keyof Auswahl, unknown>;
  return {
    status: nummernAus(r.status),
    gruppen: (Array.isArray(r.gruppen) ? (r.gruppen as Partial<GruppenWahl>[]) : []).flatMap(
      (g) => {
        const id = ctId(g?.id);
        const rollen = nummernAus(g?.rollen);
        return id !== null && id > 0 && rollen.length ? [{ id, rollen }] : [];
      },
    ),
    teams: teamsAus(r.teams),
    anmelden: anmeldenAus(r.anmelden),
    einladung: r.einladung === true,
    weggelassen: Array.isArray(r.weggelassen)
      ? r.weggelassen.filter((x): x is string => typeof x === 'string')
      : [],
    fertig: r.fertig === true,
  };
}

/**
 * Womit der Assistent anfängt, wenn noch keine Auswahl gespeichert ist: wer die Erweiterung heute schon sieht. Bewusst
 * keine Vorbelegung „alle Mitglieder“ – die Anmeldungen sind das Werkzeug der Teams, nicht der ganzen Gemeinde.
 */
export function vorschlag(traeger: readonly RechtZiel[], gruppen: readonly GruppenWahl[]): Auswahl {
  return {
    status: traeger.filter((z) => z.art === 'status').map((z) => z.id),
    gruppen: gruppen.map((g) => ({ ...g })),
    teams: [],
    einladung: false,
    weggelassen: [],
    fertig: false,
  };
}

/** Die Ziele der Auswahl. */
export const zieleAus = (a: Auswahl): RechtZiel[] => [
  ...a.status.map((id): RechtZiel => ({ art: 'status', id })),
  ...a.gruppen.flatMap((g) => g.rollen.map((id): RechtZiel => ({ art: 'group_role', id }))),
];

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Ablagen und Rechte: aus der Auswahl und für alle, die „Anmeldungen sehen“ heute schon haben (`traeger`). */
export function punkteAus(
  a: Auswahl,
  traeger: readonly RechtZiel[],
  name: (z: RechtZiel) => string,
  /** Zu welcher Gruppe die Gruppenrollen der heutigen Träger gehören. */
  gruppeJeRolle: readonly GruppenWahl[],
): Punkt[] {
  const gruppeVon = (z: RechtZiel) =>
    z.art === 'group_role'
      ? [...a.gruppen, ...gruppeJeRolle].find((g) => g.rollen.includes(z.id))?.id
      : undefined;
  const ziele = new Map([...zieleAus(a), ...traeger].map((z) => [zielSchluessel(z), z]));
  return [
    ...EINRICHTUNG_KATEGORIEN.map(
      (k): Punkt => ({
        art: 'ablage',
        id: `ablage:${k.kuerzel}`,
        titel: `Ablage „${k.name}“`,
        kategorie: k,
      }),
    ),
    ...[...ziele].map(
      ([id, ziel]): Punkt => ({
        art: 'rechte',
        id,
        titel: `Rechte für ${name(ziel)}`,
        ziel,
        gruppe: gruppeVon(ziel),
        rechte: RECHTE_MITARBEIT,
      }),
    ),
  ];
}

export const TRAEGER_PUNKT = 'traeger';
export const VORGABEN_PUNKT = 'vorgaben';
export const GRUPPENART_PUNKT = 'gruppenart';

/** Die Abschnitte der Prüfliste. */
export type Abschnitt =
  | 'ablagen'
  | 'zugriff'
  | 'teams'
  | 'anmelden'
  | 'neuePersonen'
  | 'gruppenart'
  | 'nachweise'
  | 'formular';

export function abschnittVon(p: Punkt): Abschnitt {
  if (istNachweisPunkt(p.id)) return 'nachweise';
  if (p.art === 'ablage') return 'ablagen';
  if (istTeamPunkt(p.id)) return 'teams';
  if (istAnmeldenPunkt(p.id)) return 'anmelden';
  if (p.art === 'rechte' || p.id === TRAEGER_PUNKT) return 'zugriff';
  if (p.id === VORGABEN_PUNKT) return 'neuePersonen';
  return p.id === GRUPPENART_PUNKT ? 'gruppenart' : 'formular';
}

// ── Wer darf einrichten? ───────────────────────────────────────────────────────────────────────────────────────

/** Welche der drei Ablagen man sieht und welche Rechte zum Einrichten man selbst hat. */
export interface EinrichtungsLage {
  einstellungen: boolean;
  alleAblagen: boolean;
  /** „Kategorien erstellen“ an der Erweiterung. */
  darfAnlegen: boolean;
  /** „Berechtigungen verwalten“. */
  verwalten: boolean;
  /** Eine Auswahl ist gespeichert, aber nicht zu Ende gebracht. */
  angefangen: boolean;
}
