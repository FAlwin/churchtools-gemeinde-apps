/** **Der Anschluss für den Schritt „Teams“ der Einrichtung** (ER-6b). Die Regeln stehen in `@shared/anmeldung/teamSoll`. */
import { ctPortMit } from '@ui/ct/ctPort';
import { ebenenAnschluss } from '@ui/ct/untergruppenEbene';
import type { Punkt } from '@shared/ct/einrichtung';
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';
import { gruppenartSuchen, type RechtZiel } from '@shared/ct/gruppenart';
import { merkeVersprechen } from '@shared/ct/versprechenMerker';
import { ANMELDUNGEN_ANLEITUNG } from '@shared/anmeldung/einrichtungSoll';
import { teamPunkte, type TeamWahl } from '@shared/anmeldung/teamSoll';
import { istAnmeldungArt } from '@shared/anmeldung/uebersicht';

const ebenen = ebenenAnschluss();
/** Je Lauf einmal gelesen. Gebraucht wird die Nummer erst ganz am Ende (`zuletzt`), wenn es den Typ gibt. */
const gruppentyp = merkeVersprechen<number | null>();

/** Zu Beginn jedes Prüfens und Einrichtens. */
export function teamStandVergessen(): void {
  ebenen.vergiss();
  gruppentyp.vergiss();
}

export const punkteDerTeams = (
  teams: readonly TeamWahl[],
  u: {
    zielName(z: RechtZiel): string;
    gruppen: readonly Eintrag[];
    kalender: readonly Eintrag[] | null;
  },
): Punkt[] =>
  teamPunkte(teams, {
    zielName: (z) => u.zielName(z),
    teamName: (id) => u.gruppen.find((g) => g.id === id)?.name ?? `Gruppe ${id}`,
    kalender: u.kalender,
    ebenen,
    gruppentyp: () =>
      gruppentyp.hole('', async () => (await gruppenartSuchen(ctPortMit(''), istAnmeldungArt)).id),
    link: {
      text: 'So geht es von Hand',
      adresse: `${ANMELDUNGEN_ANLEITUNG}#3-rechte-in-den-veranstaltungen-je-gruppe`,
    },
  });
