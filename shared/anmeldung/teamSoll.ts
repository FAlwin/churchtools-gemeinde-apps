/**
 * **Was ein Team in ChurchTools braucht, um Veranstaltungen anzubieten** (ER-6b) – die Schritte 2 bis 4 der Anleitung
 * (`docs/betrieb/ANMELDUNGEN.md`, „In ChurchTools einrichten“) als Daten für `@shared/ct/einrichtung`. Gemessen 29.12.2026
 * (`messung-er6b.md`). Der Wächter `teamSoll.test.ts` vergleicht die Rechte mit der Tabelle der Anleitung.
 *
 * Jede Veranstaltung ist eine Untergruppe des Teams. Darum gelten fast alle Rechte **in den Untergruppen** – und wirken erst, wenn
 * das Team „Eine Ebene von Untergruppen“ hat (`@shared/ct/untergruppenEbene`).
 */
import type { EigenerPunkt, FremdesRecht, Punkt, RechtePunkt } from '../ct/einrichtung';
import { nummernAus, type Eintrag, type GruppenWahl } from '../ct/einrichtungAuswahl';
import { ctId } from '../ct/ctId';
import { GruppenartFehler, type RechtZiel } from '../ct/gruppenart';
import { ebenePunkt, tieferFolge, type EbenenPort } from '../ct/untergruppenEbene';

// ── Die Rechte ─────────────────────────────────────────────────────────────────────────────────────────────────

const HOCH = 3;

/** Ein Recht in den Veranstaltungen des Teams; mit `stufe` auf „Stufe 3 (Hoch)“, damit auch z. B. Allergien zu sehen sind. */
const unten = (schluessel: string, text: string, stufe?: true): FremdesRecht => ({
  modul: 'churchdb',
  schluessel,
  text: stufe ? `${text}, Stufe ${HOCH} (Hoch)` : text,
  dataId: stufe ? HOCH : null,
  gruppenrecht: true,
  untergruppen: true,
  ...(stufe && { stufe }),
});

/** Anmeldungen bearbeiten: „bezahlt“, Warteliste, absagen, von Hand anmelden. */
export const RECHTE_BEARBEITEN: readonly FremdesRecht[] = [
  unten('+see group', 'Gruppeninfos sehen', true),
  unten('+see persons', 'Gruppenmitglieder sehen', true),
  unten('+see group member fields', 'Gruppenmitgliedsfelder sehen', true),
  unten('+edit group member fields', 'Gruppenmitgliedsfelder bearbeiten', true),
  unten('+edit basic group memberships', 'Gruppenmitgliedschaften bearbeiten'),
  unten('+add person', 'Gruppenmitglieder hinzufügen'),
  unten('+remove from group', 'Gruppenmitglieder entfernen'),
];

/** Veranstaltungen einrichten und freigeben – dazu alles aus `RECHTE_BEARBEITEN`. */
export const RECHTE_EINRICHTEN: readonly FremdesRecht[] = [
  ...RECHTE_BEARBEITEN,
  unten('+edit group infos', 'Gruppeninfos bearbeiten'),
  unten('+edit group basic settings', 'Grundeinstellungen bearbeiten'),
  unten('+admin group member fields', 'Gruppenmitgliedsfelder verwalten'),
  unten('+admin routines', 'Routinen verwalten'),
];

/** Veranstaltungen anlegen – im Team selbst, nur vom Gruppentyp „Anmeldung“. Den legt derselbe Lauf vielleicht erst an. */
const rechtAnlegen = (gruppentyp: () => Promise<number | null>): FremdesRecht => ({
  modul: 'churchdb',
  schluessel: '+create group',
  text: 'Untergruppen erstellen und kopieren, nur vom Typ „Anmeldung“',
  dataId: null,
  gruppenrecht: true,
  auswahl: { lesen: gruppentyp, fehlt: 'Den Gruppentyp „Anmeldung“ gibt es noch nicht.' },
});

const rechtTermine = (kalender: Eintrag, lesbar: boolean): FremdesRecht => ({
  modul: 'churchcal',
  schluessel: 'edit category',
  text: `Im Kalender „${kalender.name}“ Termine erstellen, bearbeiten und löschen`,
  dataId: kalender.id,
  ...(!lesbar && {
    auswahl: {
      lesen: () =>
        Promise.reject(
          new GruppenartFehler('unlesbar', 'Die Kalender ließen sich nicht lesen.', 'Die Kalender'),
        ),
      fehlt: '',
    },
  }),
});

// ── Die Auswahl ────────────────────────────────────────────────────────────────────────────────────────────────

export interface TeamWahl {
  /** Die Gruppe. */
  id: number;
  /** Rollen, die Veranstaltungen anlegen, einrichten und freigeben. Sie bearbeiten auch die Anmeldungen. */
  einrichten: number[];
  /** Rollen, die nur die Anmeldungen bearbeiten. */
  bearbeiten: number[];
  /** Kalender, in die `einrichten` Termine stellt. */
  kalender: number[];
}

/** Hat das Team eine Rolle? Ohne gibt es nichts einzurichten. */
export const teamGewaehlt = (t: TeamWahl): boolean =>
  t.einrichten.length > 0 || t.bearbeiten.length > 0;

/** Aus dem gespeicherten Wert. Eine Rolle steht nur an einer Stelle; „einrichten“ enthält das Bearbeiten. */
export const teamsAus = (roh: unknown): TeamWahl[] =>
  (Array.isArray(roh) ? (roh as (Partial<TeamWahl> | null)[]) : []).flatMap((t) => {
    const id = ctId(t?.id);
    const einrichten = nummernAus(t?.einrichten);
    const wahl: TeamWahl = {
      id: id ?? 0,
      einrichten,
      bearbeiten: nummernAus(t?.bearbeiten).filter((r) => !einrichten.includes(r)),
      kalender: nummernAus(t?.kalender),
    };
    return wahl.id > 0 && teamGewaehlt(wahl) ? [wahl] : [];
  });

/** Die Rollen der Teams – damit ein Ziel seinen Namen bekommt. */
export const teamRollen = (teams: readonly TeamWahl[]): GruppenWahl[] =>
  teams.map((t) => ({ id: t.id, rollen: [...t.einrichten, ...t.bearbeiten] }));

const RICHTET_EIN = /^(co-?\s?)?leiter(\*?in)?$|^organisator(\*?in)?$/i;
const BEARBEITET = /^mitarbeiter(\*?in)?$/i;

/**
 * Womit ein dazugenommenes Team anfängt (Entscheidung Alwin, 29.12.2026): nach dem Namen der Rolle. Nur ein Vorschlag – ändern
 * lässt er sich, und gesetzt wird erst nach der Vorschau. Kalender sind nie vorgewählt.
 */
export function teamVorschlag(id: number, rollen: readonly Eintrag[]): TeamWahl {
  const nach = (muster: RegExp) =>
    rollen.filter((r) => muster.test(r.name.trim())).map((r) => r.id);
  return { id, einrichten: nach(RICHTET_EIN), bearbeiten: nach(BEARBEITET), kalender: [] };
}

/** Ein Team im Assistenten. `neu`: gerade dazugenommen – sobald seine Rollen da sind, gilt der Vorschlag. */
export type TeamZeile = TeamWahl & { neu?: true };

/** Neue Teams mit ihrem Vorschlag; wer schon etwas gewählt hat oder gespeichert ist, bleibt unberührt. */
export const mitVorschlag = (
  teams: readonly TeamZeile[],
  rollen: Readonly<Record<number, Eintrag[]>>,
): TeamZeile[] => teams.map((t) => (t.neu && rollen[t.id] ? teamVorschlag(t.id, rollen[t.id]) : t));

// ── Die Punkte ─────────────────────────────────────────────────────────────────────────────────────────────────

const PRAEFIX = 'team:';
export const istTeamPunkt = (id: string): boolean => id.startsWith(PRAEFIX);

export interface TeamUmfeld {
  /** „„Leiter“ in „Technik““. */
  zielName(z: RechtZiel): string;
  teamName(gruppe: number): string;
  /** `null`: ließen sich nicht lesen. */
  kalender: readonly Eintrag[] | null;
  ebenen: EbenenPort;
  /** Die Nummer des Gruppentyps „Anmeldung“, `null` = gibt es nicht; wirft, wenn nicht lesbar. */
  gruppentyp(): Promise<number | null>;
  link: EigenerPunkt['link'];
}

function punkteEinesTeams(t: TeamWahl, u: TeamUmfeld): Punkt[] {
  const punkt = (
    was: string,
    rolle: number,
    titel: string,
    rechte: readonly FremdesRecht[],
    rest: Partial<RechtePunkt> = {},
  ): RechtePunkt => ({
    art: 'rechte',
    id: `${PRAEFIX}${was}:${rolle}`,
    titel: `${u.zielName({ art: 'group_role', id: rolle })}: ${titel}`,
    ziel: { art: 'group_role', id: rolle },
    gruppe: t.id,
    rechte,
    ...rest,
  });
  const inVeranstaltungen = {
    zweck: 'gilt in den Veranstaltungen (Untergruppen) des Teams',
    folgen: () => tieferFolge(u.ebenen, t.id),
  };
  // Einen Kalender, den es nicht mehr gibt, bekommt niemand.
  const kalender =
    u.kalender?.filter((k) => t.kalender.includes(k.id)) ??
    t.kalender.map((id) => ({ id, name: `Kalender ${id}` }));
  const unten = [
    ...t.einrichten.map((r) =>
      punkt(
        'einrichten',
        r,
        'Veranstaltungen einrichten und freigeben',
        RECHTE_EINRICHTEN,
        inVeranstaltungen,
      ),
    ),
    ...t.bearbeiten.map((r) =>
      punkt('bearbeiten', r, 'Anmeldungen bearbeiten', RECHTE_BEARBEITEN, inVeranstaltungen),
    ),
  ];
  const team = u.teamName(t.id);
  return [
    ...unten,
    ...(kalender.length
      ? t.einrichten.map((r) =>
          punkt(
            'termine',
            r,
            'Termine in den Kalender stellen',
            kalender.map((k) => rechtTermine(k, u.kalender !== null)),
            { zweck: `Kalender: ${kalender.map((k) => k.name).join(', ')}` },
          ),
        )
      : []),
    ebenePunkt(u.ebenen, t.id, unten, {
      id: `${PRAEFIX}ebene:${t.id}`,
      titel: `„${team}“: Rechte in den Untergruppen einschalten`,
      zweck: 'gilt für eine Ebene von Untergruppen, also die Veranstaltungen',
      zeilen: [
        'Ohne diesen Schalter stehen die Rechte für die Veranstaltungen nur da und wirken nicht',
        'Rechteverwaltung → Gruppe → „Berechtigung für die Untergruppen“ → „Eine Ebene von Untergruppen“',
      ],
      link: u.link,
    }),
    ...t.einrichten.map((r) =>
      punkt('anlegen', r, 'Veranstaltungen anlegen', [rechtAnlegen(() => u.gruppentyp())], {
        zweck: 'nur Untergruppen vom Typ „Anmeldung“',
        zuletzt: true,
      }),
    ),
  ];
}

export const teamPunkte = (teams: readonly TeamWahl[], u: TeamUmfeld): Punkt[] =>
  teams.filter(teamGewaehlt).flatMap((t) => punkteEinesTeams(t, u));
