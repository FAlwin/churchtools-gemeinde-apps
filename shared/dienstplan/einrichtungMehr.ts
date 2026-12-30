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
    // Ohne Namen ist die Rolle nur gerade nicht lesbar – Gelöschte hat die App vorher herausgenommen. Der Punkt bleibt sichtbar.
    const rolle = namen.rolle(l.gruppe, l.rolle)?.name ?? `Rolle ${l.rolle}`;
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
