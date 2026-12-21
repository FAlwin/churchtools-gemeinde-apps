import { useMemo } from 'react';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import type { Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { useLaden } from '@ui/ct/useLaden';
import type { VerlaufGrund } from '@shared/dienstplan/liveVerlaufSpeicher';
import {
  schnittAus,
  schnittSchluessel,
  type Schnitt,
  type VerlaufTermin,
} from '@shared/ct/liveRueckblick';
import { restText } from '@shared/ct/liveAgenda';
import { ladeAlleVerlaeufe } from './ladeVerlauf';

/**
 * **Der Grund eines gescheiterten Lesens als Fehler, den `fehlerMeldung` richtig einordnet** – nicht als Klartext-`Error`
 * mit dem Kürzel als Text (#1320): Der landete im Zweig „kein `ApiError`“ und hieß „ChurchTools antwortet gerade nicht“,
 * auch bei „kein Recht“. Jeder Grund einzeln: abgemeldet = 401, kein Recht = 403, vorübergehend = 503, nicht
 * nachgelesen = `NichtUebernommen`, der Rest (zu groß, Kategorie fehlt) = 409 mit eigener Meldung.
 */
export function verlaufFehler(grund: VerlaufGrund): ApiError {
  switch (grund) {
    case 'abgemeldet':
      return new ApiError(401, 'Session abgelaufen');
    case 'kein-recht':
      return new ApiError(403, 'Den Live-Verlauf darfst du in ChurchTools nicht sehen.');
    case 'voruebergehend':
      return new ApiError(503, 'ChurchTools antwortet gerade nicht.');
    case 'nicht-angekommen':
      return new NichtUebernommen('den Live-Verlauf');
    case 'zu-gross':
    case 'keine-kategorie':
      return new ApiError(409, 'Der Live-Verlauf ist nicht lesbar.');
  }
}

/** Die Verläufe aller Termine, wie der Speicher sie hält. */
export type VerlaufTermine = ReadonlyMap<number, VerlaufTermin>;

/**
 * **Alle Live-Verläufe für Rückblick und Schnitt** (L4-4): einmal je Seitenaufruf gelesen (`ladeAlleVerlaeufe`) – wer neu lesen
 * will, leert vorher `verlaufCacheLeeren` und ruft `neuLesen()`. Die alten Daten bleiben beim Neuladen stehen. Scheitert das Lesen, fehlt Rückblick und Ø leise (`termine: null`) – nichts geht kaputt.
 * `setze` ersetzt den Verlauf eines Termins sofort (nach dem Festhalten einer Markierung).
 */
export function useVerlaufDaten(
  /** Wird überhaupt etwas davon gezeigt? Sonst wird auch nicht gelesen. */
  an = true,
  laden: typeof ladeAlleVerlaeufe = ladeAlleVerlaeufe,
): {
  termine: VerlaufTermine | null;
  schnitt: Schnitt | null;
  /** Beim ersten Lesen – die „Dauer der Ablaufpunkte“ zeigt solange „wird geladen“. */
  laedt: boolean;
  /** Das Lesen ist gescheitert – Rückblick und Ø lassen es leise weg, die „Dauer der Ablaufpunkte“ sagt es. */
  fehler: Fehlermeldung | null;
  setzeTermin: (terminId: number, neu: VerlaufTermin) => void;
  /** Noch einmal lesen (leise: die bisherigen Daten bleiben stehen, bis neue da sind). */
  neuLesen: () => void;
} {
  const { stand, setze, neu } = useLaden<VerlaufTermine>(
    () =>
      an
        ? laden().then((r) => {
            if (!r.ok) throw verlaufFehler(r.grund);
            return r.termine;
          })
        : null,
    [an, laden],
    { behalten: true },
  );
  const termine = stand.art === 'fertig' ? stand.daten : null;
  const schnitt = useMemo(() => (termine ? schnittAus(termine.values()) : null), [termine]);
  return {
    termine,
    schnitt,
    laedt: an && stand.art === 'laedt',
    fehler: stand.art === 'fehler' ? stand.fehler : null,
    setzeTermin: (terminId, verlauf) => setze((alt) => new Map(alt).set(terminId, verlauf)),
    neuLesen: neu,
  };
}

/** „Ø 8:10“ für einen Punkt (Titel, Lied?) – `null`, wo es noch keinen Schnitt gibt. Die eine Stelle für Rückblick und Ablauf bearbeiten. */
export function schnittKurz(schnitt: Schnitt | null, titel: string, lied: boolean): string | null {
  const k = schnittSchluessel(titel, lied);
  const w = k === null ? undefined : schnitt?.get(k);
  return w ? `Ø ${restText(w.sek)}` : null;
}
