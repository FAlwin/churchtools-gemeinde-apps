/**
 * **Was zur Einrichtung des Dienstplaners gehört** (Bauplan „Einrichtung“, ER-3) – als Daten für den gemeinsamen Kern
 * `@shared/ct/einrichtung`. Dieselben Rechte stehen in der Tabelle „Das setzt der Assistent“ der Anleitung
 * (`docs/betrieb/DIENSTPLANER.md`); der Wächter `einrichtungSoll.test.ts` vergleicht beide.
 *
 * **Entscheidungen (Alwin, 26.12.2026):** Die Rechte gehen an die Rollen **je Gruppe**, nicht an den Gruppentyp. Wer die
 * Gruppe eines Dienstes leitet, plant ohne weiteres Recht; das Planungsrecht bekommen nur ausdrücklich gewählte weitere
 * Rollen. „In freie Dienste eintragen“ ist nie vorausgewählt. Entzogen wird nie etwas.
 *
 * Abläufe, Termin-Infos und Abwesenheiten aller gibt es nur auf Wunsch (`einrichtungMehr.ts`). Nicht dabei: Erinnerungen,
 * ProPresenter, Bühne.
 */
import { ctId } from '../ct/ctId';
import type { FremdesRecht, JedesRecht, Punkt, RechtSoll } from '../ct/einrichtung';
import { istAktiveMitgliedschaft } from '../ct/gruppen';
import type { KategorieAngabe } from '../ct/modulDaten';
import { PP_KATEGORIE } from '../propresenter/ablage';
import { PLANER_RECHT } from './abfrageAutomatik';
import { mehrAus, type MehrWahl } from './einrichtungMehr';
import { schublade } from './entwuerfe';
import { KATEGORIE_PRAEFIX } from './kategorieNamen';
import { EINSTELLUNGEN_KATEGORIE } from './liveEinstellungen';
import { VERLAUF_KATEGORIE } from './liveVerlaufSpeicher';
import { antwortenSchublade } from './verfuegbarkeit';

/** Die Anleitung – der Link steht nur hier. */
export const DIENSTPLANER_ANLEITUNG =
  'https://github.com/FAlwin/churchtools-gemeinde-apps/blob/main/docs/betrieb/DIENSTPLANER.md';

interface MitName {
  id: number;
  name: string;
}

// ── Die Rechte ─────────────────────────────────────────────────────────────────────────────────────────────────

const an = (k: KategorieAngabe, rechte: readonly RechtSoll['recht'][]): RechtSoll[] =>
  rechte.map((recht) => ({ recht, kategorie: k.kuerzel }));

export const RECHTE_SEHEN = ['kategorieSehen', 'datenSehen'] as const;
export const RECHTE_SCHREIBEN = [
  ...RECHTE_SEHEN,
  'datenAnlegen',
  'datenAendern',
  'datenLoeschen',
] as const;
export const RECHTE_EINSTELLUNGEN_AENDERN = ['datenAnlegen', 'datenAendern'] as const;
/** Am Live-Verlauf: Wer mitmacht, kann auch steuern – sein Gerät schreibt dann jeden Wechsel mit. Gelöscht wird dort nie. */
export const RECHTE_VERLAUF = [...RECHTE_SEHEN, 'datenAnlegen', 'datenAendern'] as const;

const gruppenrecht = (schluessel: string, text: string): FremdesRecht => ({
  modul: 'churchservice',
  schluessel,
  text,
  dataId: null,
  gruppenrecht: true,
});
/** Gelten in der Gruppe der Rolle. */
export const TEAM_RECHTE: readonly FremdesRecht[] = [
  gruppenrecht('+view service', 'Dienste des Teams sehen'),
  gruppenrecht('+view absence', 'Abwesenheiten des Teams sehen'),
  // Ohne es nennt ChurchTools der Person die eigene Gruppe nicht, und Ja/Vielleicht bleibt gesperrt (gemessen 28.12.2026).
  {
    modul: 'churchdb',
    schluessel: '+see group',
    text: 'Gruppeninfos sehen',
    dataId: 1,
    gruppenrecht: true,
    stufe: true,
  },
];
export const FREI_RECHT = gruppenrecht('+entry free', 'In freie Dienste eintragen');
export const FREI_WARNUNG =
  'Danach kann sich jedes Teammitglied auch in ChurchTools selbst in jeden freien Platz seines Teams eintragen.';

/** Das Planungsrecht für eine Dienstgruppe. */
export const planungsRecht = (g: MitName): FremdesRecht => ({
  modul: PLANER_RECHT.modul,
  schluessel: PLANER_RECHT.recht,
  text: `${PLANER_RECHT.name}: ${g.name}`,
  dataId: g.id,
});

/** Ohne sie bekommt die App keine Termine – die Einrichtung prüft sie nur. */
export const GRUNDRECHTE = {
  events: { modul: 'churchservice', recht: 'view', name: '„Events“ sehen' },
  kalender: {
    modul: 'churchservice',
    recht: 'view events',
    name: 'Events von einzelnen Kalendern sehen',
  },
} as const;

// ── Die Ablagen ────────────────────────────────────────────────────────────────────────────────────────────────

export const ablagenFuer = (gruppen: readonly MitName[]): KategorieAngabe[] => [
  EINSTELLUNGEN_KATEGORIE,
  VERLAUF_KATEGORIE,
  ...gruppen.flatMap((g) => [schublade(g), antwortenSchublade(g)]),
];

/** Ablagen des Dienstplaners, die nicht zu dieser Einrichtung gehören (auch unter ihrem Namen bis 14.12.2026). */
const FREMDE = new Set(
  [PP_KATEGORIE.name].flatMap((name) => [
    name,
    name.startsWith(KATEGORIE_PRAEFIX) ? name.slice(KATEGORIE_PRAEFIX.length) : name,
  ]),
);
export const fremdeAblage = (name: string): boolean => FREMDE.has(name);

/** Dienstgruppen, für die es schon eine Ablage gibt – aus den Kürzeln der Kategorien. */
export const gruppenMitAblage = (
  gruppen: readonly MitName[],
  kuerzel: ReadonlySet<string>,
): number[] =>
  gruppen
    .filter((g) => [schublade(g), antwortenSchublade(g)].some((k) => kuerzel.has(k.kuerzel)))
    .map((g) => g.id);

// ── Die Auswahl ────────────────────────────────────────────────────────────────────────────────────────────────

/** Die Rollen (`group_role`) einer ChurchTools-Gruppe, aus der eine Dienstgruppe besetzt wird. */
export interface GruppenWahl {
  id: number;
  mitarbeit: number[];
  planer: number[];
  /** Die Mitmachenden dürfen sich selbst in freie Dienste eintragen. */
  frei: boolean;
}

export interface DienstgruppenWahl {
  id: number;
  gruppen: GruppenWahl[];
}

export interface Auswahl {
  dienstgruppen: DienstgruppenWahl[];
  /** Punkte (`Punkt.id`), die in der Vorschau bewusst abgewählt wurden – sie zählen nicht als offen. */
  weggelassen: string[];
  /** Zusätzliche Rechte. Fehlt das Feld, wurde nie danach gefragt – das ist etwas anderes als „niemand“ (`{}`). */
  mehr?: MehrWahl;
  /** `false`: angefangen, aber noch nicht zu Ende. */
  fertig: boolean;
}

const ids = (x: unknown): number[] =>
  Array.isArray(x) ? [...new Set(x.map(ctId).filter((n): n is number => n !== null && n > 0))] : [];

const liste = (x: unknown): Record<string, unknown>[] =>
  Array.isArray(x)
    ? x.filter((e): e is Record<string, unknown> => e !== null && typeof e === 'object')
    : [];

/** Die gespeicherte Auswahl – `null`, wenn sie nicht diese Form hat. */
export function auswahlAus(roh: unknown): Auswahl | null {
  if (!roh || typeof roh !== 'object') return null;
  const r = roh as Record<keyof Auswahl, unknown>;
  if (!Array.isArray(r.dienstgruppen)) return null;
  return {
    dienstgruppen: liste(r.dienstgruppen).flatMap((d) => {
      const [id] = ids([d.id]);
      if (id === undefined) return [];
      const gruppen = liste(d.gruppen).flatMap((g) => {
        const [gruppe] = ids([g.id]);
        return gruppe === undefined
          ? []
          : [
              {
                id: gruppe,
                mitarbeit: ids(g.mitarbeit),
                planer: ids(g.planer),
                frei: g.frei === true,
              },
            ];
      });
      return [{ id, gruppen }];
    }),
    weggelassen: Array.isArray(r.weggelassen)
      ? r.weggelassen.filter((x): x is string => typeof x === 'string')
      : [],
    ...(r.mehr !== undefined && r.mehr !== null && { mehr: mehrAus(r.mehr) }),
    fertig: r.fertig === true,
  };
}

export interface Rolle extends MitName {
  leitung: boolean;
}

/** Womit eine Dienstgruppe anfängt: alle Rollen machen mit, die Leitungen planen. */
export const vorschlagFuer = (
  dienstgruppe: number,
  gruppen: readonly number[],
  rollen: (gruppe: number) => readonly Rolle[],
): DienstgruppenWahl => ({
  id: dienstgruppe,
  gruppen: gruppen.map((id) => ({
    id,
    mitarbeit: rollen(id).map((r) => r.id),
    planer: rollen(id)
      .filter((r) => r.leitung)
      .map((r) => r.id),
    frei: false,
  })),
});

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

export interface Namen {
  dienstgruppe: (id: number) => string;
  gruppe: (id: number) => string;
  /** `null`: Die Rolle gibt es nicht mehr. */
  rolle: (gruppe: number, id: number) => Rolle | null;
}

/** Eine Rolle bekommt ihre Rechte einmal, auch wenn ihre Gruppe mehrere Dienstgruppen besetzt. */
export interface RollenLage {
  gruppe: number;
  rolle: number;
  mitarbeit: MitName[];
  planer: MitName[];
  frei: boolean;
}

export function rollenLagen(a: Auswahl, namen: Namen): RollenLage[] {
  const je = new Map<number, RollenLage>();
  for (const d of a.dienstgruppen) {
    const dienstgruppe = { id: d.id, name: namen.dienstgruppe(d.id) };
    for (const g of d.gruppen) {
      // Wer plant, macht auch mit – sonst sähe er die Antworten nicht, nach denen er plant.
      for (const rolle of new Set([...g.mitarbeit, ...g.planer])) {
        const l = je.get(rolle) ?? { gruppe: g.id, rolle, mitarbeit: [], planer: [], frei: false };
        l.mitarbeit.push(dienstgruppe);
        if (g.planer.includes(rolle)) l.planer.push(dienstgruppe);
        l.frei ||= g.frei && g.mitarbeit.includes(rolle);
        je.set(rolle, l);
      }
    }
  }
  return [...je.values()];
}

/** Ablagen und Rechte aus der Auswahl. Die Punkte, die nur geprüft werden, gibt die App dazu. */
export function punkteAus(a: Auswahl, namen: Namen): Punkt[] {
  const gruppen = a.dienstgruppen.map((d) => ({ id: d.id, name: namen.dienstgruppe(d.id) }));
  const rechte = rollenLagen(a, namen).flatMap((l): Punkt[] => {
    const rolle = namen.rolle(l.gruppe, l.rolle);
    const wer = `„${rolle?.name ?? `Rolle ${l.rolle}`}“ in „${namen.gruppe(l.gruppe)}“`;
    const punkt = (art: string, was: string, r: readonly JedesRecht[]): Punkt => ({
      art: 'rechte',
      id: `${art}:${l.rolle}`,
      titel: `${was}: ${wer}`,
      ziel: { art: 'group_role', id: l.rolle },
      gruppe: l.gruppe,
      rechte: r,
    });
    return [
      punkt('mitmachen', 'Mitmachen', [
        { recht: 'modulSehen', kategorie: null },
        ...TEAM_RECHTE,
        ...l.mitarbeit.flatMap((g) => an(antwortenSchublade(g), RECHTE_SCHREIBEN)),
        ...an(EINSTELLUNGEN_KATEGORIE, RECHTE_SEHEN),
        ...an(VERLAUF_KATEGORIE, RECHTE_VERLAUF),
      ]),
      ...(l.frei ? [punkt('frei', 'Selbst in freie Dienste eintragen', [FREI_RECHT])] : []),
      ...(l.planer.length
        ? [
            punkt('planen', 'Planen', [
              ...l.planer.flatMap((g) => an(schublade(g), RECHTE_SCHREIBEN)),
              ...an(EINSTELLUNGEN_KATEGORIE, RECHTE_EINSTELLUNGEN_AENDERN),
            ]),
          ]
        : []),
      // Leitungen planen ohne dieses Recht; eine Rolle, die es nicht mehr gibt, bekommt keins.
      ...(l.planer.length && rolle?.leitung === false
        ? [punkt('planungsrecht', 'Planungsrecht', l.planer.map(planungsRecht))]
        : []),
    ];
  });
  return [
    ...ablagenFuer(gruppen).map(
      (k): Punkt => ({
        art: 'ablage',
        id: `ablage:${k.kuerzel}`,
        titel: `Ablage „${k.name}“`,
        kategorie: k,
      }),
    ),
    ...rechte,
  ];
}

// ── Was nur geprüft wird ───────────────────────────────────────────────────────────────────────────────────────

/** Ein Mitglied, wie `GET /groups/{id}/members` es liefert (soweit gebraucht). */
export interface MitgliedRoh {
  personId?: unknown;
  groupTypeRoleId?: unknown;
  groupMemberStatus?: unknown;
  memberEndDate?: unknown;
}

/** Die aktiven, nicht beendeten Personen in bestimmten Rollen (`typRollen` = `groupTypeRoleId`). */
export const personenIn = (
  mitglieder: readonly MitgliedRoh[],
  typRollen: ReadonlySet<number>,
): number[] =>
  mitglieder.flatMap((m) => {
    const person = ctId(m.personId);
    const rolle = ctId(m.groupTypeRoleId);
    return person !== null && rolle !== null && istAktiveMitgliedschaft(m) && typRollen.has(rolle)
      ? [person]
      : [];
  });

export const EVENTS_PUNKT = 'grundrecht:events';
export const KALENDER_PUNKT = 'grundrecht:kalender';
/** Der Punkt, der einer Rolle ohne Leitung das Planungsrecht gibt. */
export const planungsrechtId = (rolle: number): string => `planungsrecht:${rolle}`;
export const leitungPunktId = (dienstgruppe: number): string => `leitung:${dienstgruppe}`;

/**
 * **Soll der Admin auf der Startseite zum Einrichten eingeladen werden?** Nur, wenn es noch keine Ablage gibt oder ein Lauf
 * angefangen, aber nicht beendet ist. Eine Gemeinde, die von Hand eingerichtet hat, sieht davon nichts.
 */
export function erstEinrichtung(
  kuerzel: readonly string[],
  auswahl: Pick<Auswahl, 'fertig'> | null,
): 'neu' | 'angefangen' | null {
  if (auswahl?.fertig === false) return 'angefangen';
  // „Live-Verlauf“ zählt nicht: Den legt schon das erste Klicken in der Live-Ansicht an.
  const eigene = [
    EINSTELLUNGEN_KATEGORIE.kuerzel,
    schublade({ id: 0, name: '' }).kuerzel.slice(0, -1),
    antwortenSchublade({ id: 0, name: '' }).kuerzel.slice(0, -1),
  ];
  return kuerzel.some((k) => eigene.some((e) => k.startsWith(e))) ? null : 'neu';
}
