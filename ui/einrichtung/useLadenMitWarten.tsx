import type { DependencyList, ReactNode } from 'react';
import { Angehalten, type Lauf } from '@shared/ct/lauf';
import { CenterMessage } from '../bedienung/CenterMessage';
import { useLaden } from '../ct/useLaden';
import { AngehaltenHinweis, LaufStand } from './LaufStand';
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
        (daten) => ({ daten }),
        (e: unknown) => {
          if (e instanceof Angehalten) return null;
          throw e;
        },
      ),
    // Die Prüfregel sieht `useLadenMitWarten` beim Aufrufer an (`eslint.config.mjs`).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps,
    { behalten: o.behalten },
  );
  if (stand.art === 'fertig' && stand.daten) return { daten: stand.daten.daten, statt: null, neu };
  const statt =
    stand.art === 'fehler' ? (
      <CenterMessage
        icon="warnung"
        text={o.fehlerText?.(stand.fehler.text) ?? stand.fehler.text}
        onRetry={neu}
      />
    ) : stand.art === 'fertig' ? (
      <AngehaltenHinweis onWeiter={neu} />
    ) : (
      <LaufStand anzeige={anzeige} text={o.text} onAnhalten={anhalten} />
    );
  return { daten: null, statt, neu };
}
