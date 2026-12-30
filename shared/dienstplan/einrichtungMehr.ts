/**
 * **Zusätzliche Rechte auf Wunsch** (ER-4a, Schritte 7 bis 9 der Anleitung): Abläufe und Vorlagen schreiben, Termin-Infos ändern,
 * Abwesenheiten aller pflegen. Dieselben Rechte stehen in der Tabelle „Das setzt der Assistent auf Wunsch“ in
 * `docs/betrieb/DIENSTPLANER.md`; `einrichtungMehr.test.ts` vergleicht beide.
 *
 * **Ein Punkt entsteht nur, wenn er gewählt wurde** – sonst stünde bei jeder bestehenden Gemeinde plötzlich „fehlt“. Nur Rollen, die
 * planen, und nur einzeln gewählte Kalender, nie „Alle“. Gemessen sind diese Rechte an der Rolle der Gruppe (`messung-er3.md`).
 */
import type { FremdesRecht, Punkt } from '../ct/einrichtung';
import { nummernAus, type Eintrag } from '../ct/einrichtungAuswahl';
import { GruppenartFehler } from '../ct/gruppenart';
import type { Namen, RollenLage } from './einrichtungSoll';

/** Fehlt ein Abschnitt, bekommt niemand das Recht. `{}` heißt „gefragt, niemand“ – nie gefragt ist das fehlende Feld in `Auswahl`. */
export interface MehrWahl {
  ablauf?: { rollen: number[]; kalender: number[]; vorlagen: boolean };
  infos?: { rollen: number[]; kalender: number[] };
  abwesenheiten?: { rollen: number[] };
}

// Sortiert, damit Aus und wieder An nicht als Änderung gilt.
const ids = (x: unknown): number[] =>
  nummernAus(x)
    .filter((n) => n > 0)
    .sort((a, b) => a - b);

/** Aus dem Gespeicherten. Was ohne Rolle oder Kalender nichts bewirkt, fällt weg. */
export function mehrAus(roh: unknown): MehrWahl {
  const r = (roh ?? {}) as Partial<Record<keyof MehrWahl, Record<string, unknown> | null>>;
  const ablauf = {
    rollen: ids(r.ablauf?.rollen),
    kalender: ids(r.ablauf?.kalender),
    vorlagen: r.ablauf?.vorlagen === true,
  };
  const infos = { rollen: ids(r.infos?.rollen), kalender: ids(r.infos?.kalender) };
  const abwesenheiten = { rollen: ids(r.abwesenheiten?.rollen) };
  return {
    ...(ablauf.rollen.length && ablauf.kalender.length && { ablauf }),
    ...(infos.rollen.length && infos.kalender.length && { infos }),
    ...(abwesenheiten.rollen.length && { abwesenheiten }),
  };
}

const recht = (schluessel: string, text: string, dataId: number | null): FremdesRecht => ({
  modul: 'churchservice',
  schluessel,
  text,
  dataId,
});

/** Die Arten der Punkte (`<art>:<Rolle>`) und ihr Satz, wenn das Recht fehlt. */
export const MEHR_LUECKEN = {
  ablauf: 'Das Recht, Abläufe zu schreiben, fehlt',
  vorlagen: 'Das Recht, Ablaufvorlagen zu ändern, fehlt',
  infos: 'Das Recht, Termin-Infos zu ändern, fehlt',
  abwesenheiten: 'Das Recht, Abwesenheiten aller zu pflegen, fehlt',
} as const;
export type MehrArt = keyof typeof MEHR_LUECKEN;
export const MEHR_ARTEN = Object.keys(MEHR_LUECKEN) as MehrArt[];

// Ohne Namen ist die Rolle nur gerade nicht lesbar – Gelöschte hat die App vorher herausgenommen. Sie bleibt sichtbar.
const rollenName = (namen: Pick<Namen, 'rolle'>, l: RollenLage) =>
  namen.rolle(l.gruppe, l.rolle)?.name ?? `Rolle ${l.rolle}`;

/** Wie die Häkchen heißen – in der Frage und in der Übersicht darunter. */
export const MEHR_TITEL = {
  ablauf: 'Abläufe schreiben',
  infos: 'Infos und Dateien an Terminen ändern',
  abwesenheiten: 'Abwesenheiten aller sehen und pflegen',
} as const;

export interface MehrZeile {
  titel: string;
  /** Je Gruppe die gewählten Rollen: „Ton: Leiter, Co-Leiter“. */
  wer: string[];
  /** Namen der Kalender; `null` = gerade nicht lesbar, fehlt bei Rechten ohne Kalender. */
  kalender?: string[] | null;
}

/** Wer was bekommen soll, zum Lesen. Wie bei den Punkten zählen nur Rollen, die planen, und Kalender, die es gibt. */
export function mehrZeilen(
  mehr: MehrWahl,
  lagen: readonly RollenLage[],
  namen: Pick<Namen, 'gruppe' | 'rolle'>,
  kalender: readonly Eintrag[] | null,
): MehrZeile[] {
  const zeile = (titel: string, w?: { rollen: number[]; kalender?: number[] }): MehrZeile[] => {
    const je = new Map<number, string[]>();
    for (const l of lagen)
      if (w?.rollen.includes(l.rolle) && l.planer.length > 0)
        je.set(l.gruppe, [...(je.get(l.gruppe) ?? []), rollenName(namen, l)]);
    const gewaehlt = w?.kalender;
    const dazu =
      gewaehlt && (kalender?.filter((k) => gewaehlt.includes(k.id)).map((k) => k.name) ?? null);
    if (je.size === 0 || dazu?.length === 0) return [];
    const wer = [...je].map(([g, rollen]) => `${namen.gruppe(g)}: ${rollen.join(', ')}`);
    return [{ titel, wer, ...(dazu !== undefined && { kalender: dazu }) }];
  };
  const { ablauf, infos, abwesenheiten } = mehr;
  return [
    ...zeile(
      ablauf?.vorlagen ? `${MEHR_TITEL.ablauf}, auch Ablaufvorlagen` : MEHR_TITEL.ablauf,
      ablauf,
    ),
    ...zeile(MEHR_TITEL.infos, infos),
    ...zeile(MEHR_TITEL.abwesenheiten, abwesenheiten),
  ];
}

/** Die Punkte dazu. `kalender: null` = nicht lesbar: Dann bleibt der Punkt „nicht prüfbar“, geschrieben wird nichts. */
export function mehrPunkte(
  mehr: MehrWahl,
  lagen: readonly RollenLage[],
  namen: Pick<Namen, 'gruppe' | 'rolle'>,
  kalender: readonly Eintrag[] | null,
): Punkt[] {
  const jeKalender = (gewaehlt: readonly number[], schluessel: string, text: string) =>
    kalender === null
      ? gewaehlt.map((id) => ({
          ...recht(schluessel, `${text}: Kalender ${id}`, id),
          auswahl: {
            lesen: () =>
              Promise.reject(
                new GruppenartFehler(
                  'unlesbar',
                  'Die Kalender ließen sich nicht lesen.',
                  'Die Kalender',
                ),
              ),
            fehlt: '',
          },
        }))
      : // Einen Kalender, den es nicht mehr gibt, bekommt niemand.
        kalender
          .filter((k) => gewaehlt.includes(k.id))
          .map((k) => recht(schluessel, `${text}: ${k.name}`, k.id));

  return lagen.flatMap((l): Punkt[] => {
    if (l.planer.length === 0) return [];
    const rolle = rollenName(namen, l);
    const punkt = (art: MehrArt, was: string, zweck: string, rechte: FremdesRecht[]): Punkt[] =>
      // Ohne ein einziges Recht wäre der Punkt immer „in Ordnung“.
      rechte.length === 0
        ? []
        : [
            {
              art: 'rechte',
              id: `${art}:${l.rolle}`,
              titel: `${was}: „${rolle}“ in „${namen.gruppe(l.gruppe)}“`,
              zweck,
              ziel: { art: 'group_role', id: l.rolle },
              gruppe: l.gruppe,
              rechte,
            },
          ];
    const { ablauf, infos, abwesenheiten } = mehr;
    return [
      ...(ablauf?.rollen.includes(l.rolle)
        ? [
            ...punkt(
              'ablauf',
              'Abläufe',
              'darf Abläufe schreiben',
              jeKalender(ablauf.kalender, 'edit agenda', 'Ablauf bearbeiten'),
            ),
            ...(ablauf.vorlagen
              ? punkt(
                  'vorlagen',
                  'Ablaufvorlagen',
                  'darf Ablaufvorlagen ändern',
                  jeKalender(ablauf.kalender, 'edit agenda templates', 'Ablaufvorlagen bearbeiten'),
                )
              : []),
          ]
        : []),
      ...(infos?.rollen.includes(l.rolle)
        ? punkt(
            'infos',
            'Termin-Infos',
            'darf Termine im Kalender bearbeiten',
            jeKalender(infos.kalender, 'edit events', 'Events bearbeiten'),
          )
        : []),
      ...(abwesenheiten?.rollen.includes(l.rolle)
        ? punkt(
            'abwesenheiten',
            'Abwesenheiten aller',
            'sieht und ändert die Abwesenheiten der ganzen Gemeinde',
            [recht('manage absent', 'Abwesenheiten aller verwalten', null)],
          )
        : []),
    ];
  });
}
