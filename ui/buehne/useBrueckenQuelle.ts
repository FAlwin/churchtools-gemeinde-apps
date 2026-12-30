import { useEffect, useState } from 'react';
import type { BuehnenQuelle } from './buehnenStand';

/** Woher die Bühnenseite der Brücke ihre Rohdaten holt (`bruecke/src/seite/wege.ts`). */
export const STAND_PFAD = '/buehne/stand';
/** Die Brücke läuft auf demselben Rechner: jede Sekunde fragen kostet nichts. ChurchTools fragt sie selbst nur alle 2,5 s. */
export const FRAGE_MS = 1_000;
const ZEITGRENZE_MS = 5_000;

/**
 * Eine Antwort übernehmen: Hat die Brücke (noch) nichts gelesen, etwa gleich nach ihrem Neustart, bleibt stehen, was die Seite
 * schon zeigt, mit dem Schild „Keine Verbindung“ – nie leeren.
 */
export function uebernehmen(alt: BuehnenQuelle, neu: BuehnenQuelle): BuehnenQuelle {
  if (neu.roh || !alt.roh || neu.verbindung === 'abgelaufen') return neu;
  return { roh: alt.roh, verbindung: 'weg' };
}

/** **Die Quelle „Brücke“** (A17-6g): dieselben Rohdaten wie in der Erweiterung, fertig gelesen von der Brücke. */
export function useBrueckenQuelle(): BuehnenQuelle {
  const [quelle, setQuelle] = useState<BuehnenQuelle>({ roh: null, verbindung: 'ok' });
  useEffect(() => {
    let aus = false;
    let timer: number | undefined;
    async function runde(): Promise<void> {
      try {
        const res = await fetch(STAND_PFAD, {
          cache: 'no-store',
          signal: AbortSignal.timeout(ZEITGRENZE_MS),
        });
        if (!res.ok) throw new Error(String(res.status));
        const neu = (await res.json()) as BuehnenQuelle;
        if (!aus) setQuelle((alt) => uebernehmen(alt, neu));
      } catch {
        // Brücke beendet oder startet gerade: Der letzte Stand bleibt, dazu das Schild.
        if (!aus) setQuelle((alt) => ({ ...alt, verbindung: 'weg' }));
      }
      if (!aus) timer = window.setTimeout(() => void runde(), FRAGE_MS);
    }
    void runde();
    return () => {
      aus = true;
      window.clearTimeout(timer);
    };
  }, []);
  return quelle;
}
