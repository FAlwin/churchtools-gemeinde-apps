import { useMemo } from 'react';
import {
  dauerUebersicht,
  liederImAblauf,
  termineZumNachlesen,
  type DauerUebersicht,
  type LiedAngabe,
} from '@shared/ct/liveRueckblick';
import { mapLimit } from '@shared/ct/mapLimit';
import type { Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { useLaden } from '@ui/ct/useLaden';
import { ladeAblauf } from './ladeBeiwerk';
import { useVerlaufDaten } from './useVerlaufDaten';

/** So viele Abläufe werden gleichzeitig nachgelesen (#300: ChurchTools nicht überfahren). */
const GLEICHZEITIG = 3;

type Lieder = ReadonlyMap<number, LiedAngabe>;

/**
 * Nachgelesene Lieder je Termin – einmal je Seitenaufruf (wie `ladeAlleVerlaeufe`): Die Abläufe vergangener Termine ändern sich
 * kaum, und wer „Dauer der Ablaufpunkte“ zweimal öffnet, soll nicht zweimal lesen. Ein Fehler wird nicht gehalten.
 */
const gehalten = new Map<number, Lieder>();

/** Das Gehaltene verwerfen (in Tests). */
export function nachgeleseneLiederLeeren(): void {
  gehalten.clear();
}

/**
 * **Die „Dauer der Ablaufpunkte“** (Alwin 21.12.2026) für die Termine des Zeitraums: alle Live-Verläufe (`useVerlaufDaten`),
 * beschränkt auf die gezeigten Termine, gerechnet in `dauerUebersicht`. Verläufe von vor dem Mitschreiben kennen nur „Lied“ –
 * für sie wird der Ablauf gelesen (`termineZumNachlesen`, gedrosselt). Scheitert das bei einem Termin, zählen seine Lieder nur
 * bei „Alle Lieder“; `nochmal` versucht es wieder. Vorübergehend ist nicht endgültig: Nichts davon wird als „kein Lied“ gemerkt.
 */
export function useAblaufDauer(
  terminIds: readonly number[],
  lade: (terminId: number) => Promise<Lieder> = async (id) =>
    liederImAblauf((await ladeAblauf(id))?.items ?? []),
): {
  uebersicht: DauerUebersicht | null;
  laedt: boolean;
  fehler: Fehlermeldung | null;
  neuLesen: () => void;
  /** Abläufe werden gerade nachgelesen. */
  liederLaden: boolean;
  /** So viele Abläufe ließen sich nicht lesen. */
  liederFehler: number;
  nochmal: () => void;
} {
  const verlaeufe = useVerlaufDaten(true);
  const schluessel = terminIds.join(',');
  const termine = useMemo(
    () =>
      terminIds.flatMap((terminId) => {
        const verlauf = verlaeufe.termine?.get(terminId);
        return verlauf ? [{ terminId, verlauf }] : [];
      }),
    // `terminIds` steckt vollständig in `schluessel`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [schluessel, verlaeufe.termine],
  );
  const fehlend = useMemo(
    () => termineZumNachlesen(termine).filter((id) => !gehalten.has(id)),
    [termine],
  );
  // Gelesen wird über `useLaden` (#845): späte Antworten zählen nicht, „Nochmal“ ist `neu()`. Die Antwort ist die Zahl der
  // Abläufe, die sich nicht lesen ließen – ein einzelner Fehler bricht den Lauf nicht ab.
  const { stand, neu } = useLaden(() => {
    // Nach „Nochmal“ nur, was noch fehlt.
    const offen = fehlend.filter((id) => !gehalten.has(id));
    if (offen.length === 0) return null;
    let fehler = 0;
    return mapLimit(offen, GLEICHZEITIG, async (id) => {
      try {
        gehalten.set(id, await lade(id));
      } catch {
        fehler++;
      }
    }).then(() => fehler);
    // `lade` ist je Aufrufer fest; neu gelesen wird bei anderen Terminen oder „Nochmal“.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fehlend]);

  const nachgelesen = new Map(
    termine.flatMap(({ terminId }) => {
      const l = gehalten.get(terminId);
      return l ? [[terminId, l] as const] : [];
    }),
  );
  return {
    uebersicht: verlaeufe.termine ? dauerUebersicht(termine, nachgelesen) : null,
    laedt: verlaeufe.laedt,
    fehler: verlaeufe.fehler,
    neuLesen: verlaeufe.neuLesen,
    liederLaden: stand.art === 'laedt',
    liederFehler: stand.art === 'fertig' ? stand.daten : 0,
    nochmal: neu,
  };
}
