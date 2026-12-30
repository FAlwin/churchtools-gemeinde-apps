import { useCallback, useMemo, useRef } from 'react';
import type { ToastAktion } from '@ui/fenster/Toast';
import type { PunktVertagen } from './PunktMenues';
import type { VertagErgebnis } from './useProtokollVorschlaege';

type Art = 'vertagen' | 'zurueck';

const MELDUNG: Record<Art, (titel: string) => string> = {
  vertagen: (t) => `„${t}“ wird bei den nächsten Sitzungen angeboten.`,
  zurueck: (t) => `„${t}“ wird doch heute besprochen.`,
};

/**
 * **Vertagen am Punkt – mit Rückmeldung an Ort und Stelle** (V1b): Der Kasten „Vorschläge“ steht oben und ist beim Tippen
 * weiter unten nicht zu sehen, darum meldet ein Hinweis unten Erfolg (mit „Rückgängig“) oder Fehler. Läuft schon etwas, ist
 * ein zweiter Tipp wirkungslos.
 */
export function usePunktVertagen({
  moeglich,
  vertagt,
  vertage,
  holeZurueck,
  showToast,
}: {
  /** „Mitarbeit“ ist da – dort stehen die vertagten Punkte. */
  moeglich: boolean;
  vertagt: ReadonlySet<string>;
  vertage: (blockIds: readonly string[]) => Promise<VertagErgebnis>;
  holeZurueck: (blockId: string) => Promise<VertagErgebnis>;
  showToast: (text: string, aktion?: ToastAktion) => void;
}): PunktVertagen {
  // „Rückgängig“ läuft Sekunden später: Dann zählen die Funktionen von dann – die alten kennen den Vorschlag noch nicht.
  const jetzt = useRef({ vertage, holeZurueck });
  jetzt.current = { vertage, holeZurueck };
  const laeuft = useRef(false);

  const tun = useCallback(
    (art: Art, blockId: string, titel: string) => {
      const lauf = async (a: Art, mitRueckgaengig: boolean) => {
        if (laeuft.current) return;
        laeuft.current = true;
        try {
          const r = await (a === 'vertagen'
            ? jetzt.current.vertage([blockId])
            : jetzt.current.holeZurueck(blockId));
          if (r.ok)
            showToast(
              MELDUNG[a](titel),
              mitRueckgaengig
                ? {
                    label: 'Rückgängig',
                    onClick: () => void lauf(a === 'vertagen' ? 'zurueck' : 'vertagen', false),
                  }
                : undefined,
            );
          else
            showToast(
              r.fehler ?? 'Der Punkt hat sich gerade geändert – bitte noch einmal versuchen.',
              {
                label: 'Erneut versuchen',
                onClick: () => void lauf(a, mitRueckgaengig),
              },
            );
        } finally {
          laeuft.current = false;
        }
      };
      void lauf(art, true);
    },
    [showToast],
  );

  return useMemo(() => ({ vertagt, tun: moeglich ? tun : null }), [vertagt, moeglich, tun]);
}
