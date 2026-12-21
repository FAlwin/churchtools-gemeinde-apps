import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { ladePpAblage, type PpAblage } from './ladePropresenter';

export interface PpAblageZustand {
  /** Der zuletzt gelesene Stand – bleibt bei einem Fehler stehen (vorübergehend ist nicht ungültig). */
  ablage: PpAblage | null;
  /** Der Satz zum letzten Lesefehler, `null` nach einem Erfolg. */
  fehler: string | null;
  /**
   * Einen frisch geschriebenen und nachgelesenen Stand sofort zeigen (nach dem Knopf). Hatte das Lesen aufgehört, weil es keine
   * Ablage gab, und bringt der Stand jetzt eine (nach „Ablage anlegen“, A17-6d), läuft der Takt wieder an.
   */
  uebernehmen: (a: PpAblage) => void;
}

/**
 * **Die Ablage „ProPresenter“ verfolgen** (A17-3): sofort lesen, dann alle `taktMs` – die nächste Abfrage erst, wenn die vorige
 * zurück ist, nur bei sichtbarer Seite (wird sie wieder sichtbar, sofort). `an: false` liest gar nicht. Ein vorübergehender
 * Fehler lässt den letzten Stand stehen; nach „abgemeldet“ oder „kein Recht“ wird nicht mehr gefragt. **Gibt es die Ablage
 * nicht (nicht eingerichtet oder nicht sichtbar), auch nicht** – sonst fragte in jeder Gemeinde ohne ProPresenter jeder Planer
 * und Steuernde alle 10 bzw. 30 Sekunden nach; wird sie angelegt, gilt sie nach dem Neuladen der Seite. Ändert sich `taktMs`,
 * gilt der neue Takt ab sofort (z. B. schneller, solange ein Auftrag unterwegs ist).
 */
export function usePpAblage(
  an: boolean,
  taktMs: number,
  lesen: typeof ladePpAblage = ladePpAblage,
): PpAblageZustand {
  const [ablage, setAblage] = useState<PpAblage | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const uebernommen = useRef(0);
  const ohneAblage = useRef(false);
  const [runde, setRunde] = useState(0);

  useEffect(() => {
    if (!an) return;
    let aus = false;
    let laeuft = false;
    let beendet = false;
    let timer: number | undefined;
    const planen = () => {
      window.clearTimeout(timer);
      if (!aus) timer = window.setTimeout(() => void holen(), taktMs);
    };
    async function holen(): Promise<void> {
      if (aus || beendet || laeuft || document.visibilityState === 'hidden') return;
      laeuft = true;
      const nr = uebernommen.current;
      try {
        const a = await lesen();
        if (aus) return;
        if (nr === uebernommen.current) {
          setAblage(a);
          setFehler(null);
        }
        if (a.kategorie === null) {
          beendet = true;
          ohneAblage.current = true;
        }
      } catch (e) {
        if (aus) return;
        setFehler(fehlerMeldung(e).text);
        if (e instanceof ApiError && (e.status === 401 || e.status === 403)) beendet = true;
      } finally {
        laeuft = false;
      }
      if (!beendet) planen();
    }
    const sichtbar = () => {
      if (document.visibilityState !== 'hidden') void holen();
    };
    document.addEventListener('visibilitychange', sichtbar);
    void holen();
    return () => {
      aus = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sichtbar);
    };
  }, [an, taktMs, lesen, runde]);

  const uebernehmen = useCallback((a: PpAblage) => {
    uebernommen.current++;
    setAblage(a);
    setFehler(null);
    if (a.kategorie !== null && ohneAblage.current) {
      ohneAblage.current = false;
      setRunde((r) => r + 1);
    }
  }, []);

  return { ablage, fehler, uebernehmen };
}
