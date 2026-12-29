/**
 * Demo: die Rechte der Nachweise, wie die Einrichtung sie setzt (ER-6d) – Nummern wie in der Test-Instanz. `?demo=nachweise` zeigt eine
 * Gemeinde, in der etwas fehlt: die Ablage „Nachweis-Stand“, das Austragen und alles für „JuLeiCa“ (Art von früher).
 */
import { NACHWEIS_LEITER_RECHTE, NACHWEIS_TEILNEHMER_RECHTE } from '@shared/anmeldung/nachweise';

type Zeile = { authId: number; dataId: number | null };

const KATEGORIE_STAND = 51;
const KATEGORIE_JULEICA = 53;
const GEHT_AUSTRAGEN = 10118;

/** Ablagen, die in `?demo=nachweise` fehlen. */
export const DEMO_FEHLENDE_ABLAGEN = [KATEGORIE_STAND, KATEGORIE_JULEICA];

const nur = ({ authId, dataId }: Zeile): Zeile => ({ authId, dataId });
const an = (dataId: number, ...rechte: number[]): Zeile[] =>
  rechte.map((authId) => ({ authId, dataId }));

/** Rechte je Rolle: am Gruppentyp (Leiter, Teilnehmer) und in den Nachweis-Gruppen 61 und 62. */
export function demoNachweisRechte(
  leiter: number,
  teilnehmer: number,
  lueckenhaft: boolean,
): { amTyp: [number, Zeile[]][]; inGruppen: [number, Zeile[]][] } {
  return {
    amTyp: [
      [
        leiter,
        [
          ...NACHWEIS_LEITER_RECHTE.filter((r) => !lueckenhaft || r.authId !== GEHT_AUSTRAGEN).map(
            nur,
          ),
          { authId: 2020, dataId: null },
          { authId: 1108, dataId: 5 },
          ...(lueckenhaft ? [] : an(KATEGORIE_STAND, 2021, 2025, 2026, 2027)),
        ],
      ],
      [teilnehmer, NACHWEIS_TEILNEHMER_RECHTE.map(nur)],
    ],
    inGruppen: [
      [4061, an(52, 2021, 2025, 2026, 2027, 2028)],
      ...(lueckenhaft
        ? []
        : [[4062, an(KATEGORIE_JULEICA, 2021, 2025, 2026, 2027, 2028)] as [number, Zeile[]]]),
    ],
  };
}
