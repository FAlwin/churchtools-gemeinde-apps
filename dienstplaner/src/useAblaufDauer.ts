import { useEffect, useMemo, useState } from 'react';
import {
  dauerUebersicht,
  liederImAblauf,
  termineZumNachlesen,
  type DauerUebersicht,
  type LiedAngabe,
} from '@shared/ct/liveRueckblick';
import { mapLimit } from '@shared/ct/mapLimit';
import type { Fehlermeldung } from '@ui/ct/fehlerMeldung';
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
  const [stand, setStand] = useState<{ laeuft: boolean; fehler: number; runde: number }>({
    laeuft: false,
    fehler: 0,
    runde: 0,
  });
  const [, setGelesen] = useState(0);

  useEffect(() => {
    // Nach „Nochmal“ nur, was noch fehlt.
    const offen = fehlend.filter((id) => !gehalten.has(id));
    if (offen.length === 0) {
      setStand((s) => (s.laeuft || s.fehler ? { ...s, laeuft: false, fehler: 0 } : s));
      return;
    }
    let aktuell = true;
    let fehler = 0;
    setStand((s) => ({ ...s, laeuft: true }));
    void mapLimit(offen, GLEICHZEITIG, async (id) => {
      try {
        gehalten.set(id, await lade(id));
      } catch {
        fehler++;
      }
    }).then(() => {
      if (!aktuell) return;
      setGelesen((n) => n + 1);
      setStand((s) => ({ ...s, laeuft: false, fehler }));
    });
    return () => {
      aktuell = false;
    };
    // `lade` ist je Aufrufer fest; neu gelesen wird bei anderen Terminen oder „Nochmal“ (`runde`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fehlend, stand.runde]);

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
    liederLaden: stand.laeuft,
    liederFehler: stand.fehler,
    nochmal: () => setStand((s) => ({ ...s, runde: s.runde + 1 })),
  };
}
