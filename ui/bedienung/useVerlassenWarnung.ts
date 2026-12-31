import { useEffect } from 'react';

/** **Der Browser fragt nach, bevor ungespeicherte Arbeit weg ist** (Tab zu, Neuladen). Nur solange `aktiv`. */
export function useVerlassenWarnung(aktiv: boolean): void {
  useEffect(() => {
    if (!aktiv) return;
    const warnen = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Ältere Browser fragen nur mit gesetztem `returnValue`.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warnen);
    return () => window.removeEventListener('beforeunload', warnen);
  }, [aktiv]);
}
