import type { DependencyList, ReactNode } from 'react';
import { Angehalten, type Lauf } from '@shared/ct/lauf';
import { CenterMessage } from '../bedienung/CenterMessage';
import { useLaden } from '../ct/useLaden';
import { AngehaltenHinweis, LaufStand } from './LaufStand';
import { einrichtungsMeldung } from './meldung';
import { useLauf } from './useLauf';

/**
 * **`useLaden` für die Einrichtung** – Prüfliste und Assistent aller Erweiterungen: wartet, wenn ChurchTools bremst, und bringt gleich
 * mit, was solange dasteht. `daten` ist `null`, bis alles da ist; dann zeigt man `statt` (lädt, Pause, angehalten, Fehler).
 */
export function useLadenMitWarten<T>(
  laden: (lauf: Lauf) => Promise<T>,
  deps: DependencyList,
  o: { text: string; fehlerText?: (text: string) => string; behalten?: boolean },
): { daten: T | null; statt: ReactNode; neu: () => void } {
  const { anzeige, starten, anhalten } = useLauf();
  const { stand, neu } = useLaden(
    () =>
      laden(starten()).then(
        (daten) => ({ art: 'da' as const, daten }),
        // Selbst gefangen, damit die Meldung nach langem Warten die Restzeit nennt.
        (e: unknown) =>
          e instanceof Angehalten
            ? { art: 'angehalten' as const }
            : { art: 'fehler' as const, text: einrichtungsMeldung(e).text },
      ),
    // Die Prüfregel sieht `useLadenMitWarten` beim Aufrufer an (`eslint.config.mjs`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps,
    { behalten: o.behalten },
  );
  const ergebnis = stand.art === 'fertig' ? stand.daten : null;
  if (ergebnis?.art === 'da') return { daten: ergebnis.daten, statt: null, neu };
  const statt =
    ergebnis?.art === 'fehler' ? (
      <CenterMessage
        icon="warnung"
        text={o.fehlerText?.(ergebnis.text) ?? ergebnis.text}
        onRetry={neu}
      />
    ) : ergebnis ? (
      <AngehaltenHinweis onWeiter={neu} />
    ) : (
      <LaufStand anzeige={anzeige} text={o.text} onAnhalten={anhalten} />
    );
  return { daten: null, statt, neu };
}
