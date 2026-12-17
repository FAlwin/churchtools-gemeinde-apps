import { WEITERE, type TerminAus } from '@shared/dienstplan/termine';
import type { TerminKalender } from '@shared/ct/kalenderFilter';
import { alleKeine, type FilterAbschnitt, type FilterOption } from '@ui/bedienung/filterAbschnitt';

/**
 * **Die Abschnitte „Kalender“ und „Veranstaltungen“ im Filter** – für Dienste-Liste und Matrix gleich (Wunsch 6,
 * 09.11.2026, Entwurf `w6-kalender-filter.html`). Was angeboten wird, rechnet `terminFilter`; hier wird es nur zu
 * Häkchen, darunter „Alle | Keine“ (16.12.2026). Einen Abschnitt mit nur einer Möglichkeit blendet der `FilterKnopf`
 * selbst aus.
 */
export function terminAbschnitte(
  angebot: { kalender: TerminKalender[]; arten: string[] },
  aus: TerminAus,
  onAus: (aus: { kalender: number[]; arten: string[] }) => void,
): FilterAbschnitt[] {
  const abschnitt = (
    titel: string,
    optionen: FilterOption[],
    ausgeblendet: string[],
    setzen: (aus: string[]) => void,
  ): FilterAbschnitt => ({
    titel,
    optionen,
    aus: ausgeblendet,
    onAus: setzen,
    kurz: alleKeine(optionen, ausgeblendet, setzen),
  });
  return [
    abschnitt(
      'Kalender',
      angebot.kalender.map((k) => ({ wert: String(k.id), text: k.name })),
      aus.kalender.map(String),
      (kalender) => onAus({ kalender: kalender.map(Number), arten: [...aus.arten] }),
    ),
    abschnitt(
      'Veranstaltungen',
      angebot.arten.map((art) => ({ wert: art, text: art === WEITERE ? 'Weitere' : art })),
      [...aus.arten],
      (arten) => onAus({ kalender: [...aus.kalender], arten }),
    ),
  ];
}
