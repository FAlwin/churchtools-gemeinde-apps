/**
 * **Was zur Einrichtung des Gemeinde-Streams gehört** (Bauplan „Einrichtung“, ER-2) – als Daten für den gemeinsamen Kern
 * `@shared/ct/einrichtung`. Die Rechte stehen genauso in der Tabelle der Anleitung (`docs/betrieb/GEBETSABEND.md`); der
 * Wächter `einrichtungSoll.test.ts` vergleicht beide.
 *
 * Die **Auswahl** (wer hört zu, wer überträgt, was bewusst weggelassen wurde) liegt als eigenes Dokument in der Ablage
 * „Einstellungen“ – nicht in den Einstellungen selbst, denn die schreibt das Einstellungen-Fenster als Ganzes neu.
 */
import { ctId } from '../ct/ctId';
import type { Punkt, RechtSoll } from '../ct/einrichtung';
import type { RechtZiel } from '../ct/gruppenart';
import type { Dokumentart } from '../ct/versionierterWert';
import { KATEGORIE_EINSTELLUNGEN, KATEGORIE_ZUGANG, KATEGORIEN } from './einrichten';

const jeAblage = (...rechte: RechtSoll['recht'][]): RechtSoll[] =>
  [KATEGORIE_ZUGANG, KATEGORIE_EINSTELLUNGEN].flatMap((k) =>
    rechte.map((recht) => ({ recht, kategorie: k.kuerzel })),
  );

/** Zuhören: nur sehen. */
export const RECHTE_ZUHOEREN: readonly RechtSoll[] = [
  { recht: 'modulSehen', kategorie: null },
  ...jeAblage('kategorieSehen', 'datenSehen'),
];

/** Übertragen: dazu starten, beenden und die Einstellungen ändern. */
export const RECHTE_TECHNIK: readonly RechtSoll[] = [
  { recht: 'modulSehen', kategorie: null },
  ...jeAblage('kategorieSehen', 'datenSehen', 'datenAnlegen', 'datenAendern', 'datenLoeschen'),
];

export interface Auswahl {
  /** Status, die zuhören dürfen. `0` ist eine gültige Nummer („Unbekannt“). */
  status: number[];
  /** Die Gruppe der Technik; `null` = noch keine gewählt. */
  gruppe: number | null;
  /** Rollen in dieser Gruppe (`group_role`). */
  rollen: number[];
  /** Punkte (`Punkt.id`), die in der Vorschau bewusst abgewählt wurden – sie zählen nicht als offen. */
  weggelassen: string[];
  /** `false`: angefangen, aber noch nicht zu Ende – dann heißt der Knopf „Weiter einrichten“. */
  fertig: boolean;
}

export const AUSWAHL_DOKUMENT: Dokumentart = { art: 'gebetsabend-einrichtung', fassung: 1 };

const nummern = (x: unknown): number[] =>
  Array.isArray(x)
    ? [...new Set(x.map(ctId).filter((n): n is number => n !== null && n >= 0))]
    : [];

/** Die gespeicherte Auswahl – `null`, wenn keine da ist oder sie sich nicht lesen lässt. */
export function auswahlAus(roh: unknown): Auswahl | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<keyof Auswahl, unknown>;
  const gruppe = ctId(r.gruppe);
  return {
    status: nummern(r.status),
    gruppe: gruppe !== null && gruppe > 0 ? gruppe : null,
    rollen: nummern(r.rollen),
    weggelassen: Array.isArray(r.weggelassen)
      ? r.weggelassen.filter((x): x is string => typeof x === 'string')
      : [],
    fertig: r.fertig === true,
  };
}

/** Ein Status aus `GET /statuses`, wie die Oberfläche ihn braucht. */
export interface StatusEintrag {
  id: number;
  name: string;
  /** „Mitglied“ in ChurchTools – die Vorbelegung bei „Wer darf zuhören?“. */
  mitglied: boolean;
}

/** `name` ist oft nur ein Übersetzungsschlüssel („status.member“) – der Anzeigename steht in `nameTranslated`. */
export function statusAus(roh: unknown): StatusEintrag[] {
  return (Array.isArray(roh) ? roh : []).flatMap(
    (s: { id?: unknown; name?: unknown; nameTranslated?: unknown; isMember?: unknown }) => {
      const id = ctId(s?.id);
      if (id === null) return [];
      const name = [s.nameTranslated, s.name].find((t) => typeof t === 'string' && t !== '');
      return [
        {
          id,
          name: typeof name === 'string' ? name : `Status ${id}`,
          mitglied: s.isMember === true,
        },
      ];
    },
  );
}

/**
 * **Womit der Assistent anfängt, wenn noch keine Auswahl gespeichert ist.** Eine schon laufende Installation wurde von Hand
 * eingerichtet: Dann zählt, wer die Erweiterung heute sieht (`traeger` von „Erweiterung sehen“). Sonst alle Status, die in
 * ChurchTools „Mitglied“ sind. Die Technik-Gruppe rät der Assistent nicht.
 */
export function vorschlag(
  status: readonly StatusEintrag[],
  traeger: readonly RechtZiel[],
): Auswahl {
  const heute = new Set(traeger.filter((z) => z.art === 'status').map((z) => z.id));
  const gewaehlt = status.filter((s) => (heute.size > 0 ? heute.has(s.id) : s.mitglied));
  return {
    status: gewaehlt.map((s) => s.id),
    gruppe: null,
    rollen: [],
    weggelassen: [],
    fertig: false,
  };
}

/** Die Namen zu den Nummern der Auswahl – ein gelöschter Status oder eine gelöschte Rolle behält ihre Nummer im Text. */
export interface Namen {
  status: (id: number) => string | null;
  rolle: (id: number) => string | null;
  gruppe: string | null;
}

/** Die Abschnitte der Prüfliste und der Vorschau. */
export type Abschnitt = 'ablagen' | 'zuhoeren' | 'technik' | 'kalender';

export const abschnittVon = (p: Punkt): Abschnitt =>
  p.art === 'ablage'
    ? 'ablagen'
    : p.art === 'eigen'
      ? 'kalender'
      : p.ziel.art === 'status'
        ? 'zuhoeren'
        : 'technik';

/** Ablagen und Rechte aus der Auswahl. Den Kalender-Punkt gibt die App dazu (er liest und schreibt die Einstellungen). */
export function punkteAus(a: Auswahl, namen: Namen): Punkt[] {
  return [
    ...KATEGORIEN.map(
      (k): Punkt => ({
        art: 'ablage',
        id: `ablage:${k.kuerzel}`,
        titel: `Ablage „${k.name}“`,
        kategorie: k,
      }),
    ),
    ...a.status.map(
      (id): Punkt => ({
        art: 'rechte',
        id: `status:${id}`,
        titel: `Rechte für Status „${namen.status(id) ?? id}“`,
        ziel: { art: 'status', id },
        rechte: RECHTE_ZUHOEREN,
      }),
    ),
    ...(a.gruppe === null ? [] : a.rollen).map(
      (id): Punkt => ({
        art: 'rechte',
        id: `rolle:${id}`,
        titel: `Rechte für „${namen.rolle(id) ?? `Rolle ${id}`}“ in „${namen.gruppe ?? `Gruppe ${a.gruppe}`}“`,
        ziel: { art: 'group_role', id },
        gruppe: a.gruppe!,
        rechte: RECHTE_TECHNIK,
      }),
    ),
  ];
}
