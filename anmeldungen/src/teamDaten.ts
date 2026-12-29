/** **Der Anschluss für den Schritt „Teams“ der Einrichtung** (ER-6b). Die Regeln stehen in `@shared/anmeldung/teamSoll`. */
import { ctPortMit } from '@ui/ct/ctPort';
import { ApiError } from '@ui/ct/fehler';
import { ebenenAnschluss } from '@ui/ct/untergruppenEbene';
import { ctDaten } from '@ui/ct/verbindung';
import type { Punkt } from '@shared/ct/einrichtung';
import type { Eintrag } from '@shared/ct/einrichtungAuswahl';
import { gruppenartSuchen, type RechtZiel } from '@shared/ct/gruppenart';
import { merkeVersprechen } from '@shared/ct/versprechenMerker';
import { ANMELDUNGEN_ANLEITUNG } from '@shared/anmeldung/einrichtungSoll';
import { teamPunkte, type TeamWahl } from '@shared/anmeldung/teamSoll';
import { istAnmeldungArt } from '@shared/anmeldung/uebersicht';

/** Alle Kalender mit Namen – `null`, wenn man sie nicht sehen darf. Aussetzer werfen. */
export async function ladeKalender(): Promise<Eintrag[] | null> {
  try {
    const roh = await ctDaten<{ id?: unknown; name?: unknown }[]>('/calendars');
    return roh
      .flatMap((k) =>
        typeof k.id === 'number' && typeof k.name === 'string' ? [{ id: k.id, name: k.name }] : [],
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return null;
    throw e;
  }
}

const ebenen = ebenenAnschluss();
/** Nur eine gefundene Nummer wird gemerkt: Den Typ legt vielleicht erst derselbe Lauf an. */
const gruppentyp = merkeVersprechen<number | null>({ behalten: (id) => id !== null });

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
