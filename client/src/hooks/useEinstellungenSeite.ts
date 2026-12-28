import { useCallback, useEffect, useState } from 'react';
import { BEREICHE, type EinstellungenBereich } from '../utils/einstellungenBereiche';

/** Schlüssel im `history.state` – die Adresse bleibt unverändert (Direktlink, ChurchTools). */
const SCHLUESSEL = 'einstellungenBereich';

function ausVerlauf(state: unknown): EinstellungenBereich | null {
  const b = (state as Record<string, unknown> | null)?.[SCHLUESSEL];
  return typeof b === 'string' && b in BEREICHE ? (b as EinstellungenBereich) : null;
}

export interface EinstellungenSeite {
  /** Der offene Bereich; `null` = die Übersicht (am iPad: noch keiner gewählt). */
  bereich: EinstellungenBereich | null;
  /** `verlauf`: am Handy legt das Öffnen einen Verlaufseintrag an, damit die Zurück-Taste zur Übersicht führt. */
  oeffnen: (b: EinstellungenBereich, verlauf: boolean) => void;
  /** Zurück zur Übersicht („‹ Einstellungen“, Reiterwechsel, erneuter Tipp auf den Reiter). */
  zurueck: () => void;
}

/**
 * **Welcher Bereich der Einstellungen offen ist** (28.12.2026). In `App`, nicht in der Seite: Der erneute Tipp auf den
 * Reiter „Einstellungen“ muss ihn schließen können. Verlaufseinträge nur am Handy (am iPad steht die Übersicht immer
 * daneben); beim Verlassen wird der eigene Eintrag wieder abgebaut, damit kein toter Schritt bleibt.
 */
export function useEinstellungenSeite(): EinstellungenSeite {
  const [bereich, setBereich] = useState(() => ausVerlauf(window.history.state));

  useEffect(() => {
    const folgen = (e: PopStateEvent) => setBereich(ausVerlauf(e.state));
    window.addEventListener('popstate', folgen);
    return () => window.removeEventListener('popstate', folgen);
  }, []);

  const oeffnen = useCallback((b: EinstellungenBereich, verlauf: boolean) => {
    const da = ausVerlauf(window.history.state) !== null;
    if (verlauf || da) {
      const state = { ...(window.history.state as object | null), [SCHLUESSEL]: b };
      if (da) window.history.replaceState(state, '');
      else window.history.pushState(state, '');
    }
    setBereich(b);
  }, []);

  const zurueck = useCallback(() => {
    if (ausVerlauf(window.history.state) !== null) window.history.back();
    setBereich(null);
  }, []);

  return { bereich, oeffnen, zurueck };
}
