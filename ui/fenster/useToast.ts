import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastAktion } from './Toast';

/** Wie lange ein Hinweis mit Knopf („Rückgängig“) steht – länger als ein einfacher, man muss ihn ja noch erreichen. */
export const TOAST_MIT_AKTION_MS = 6000;

/**
 * Kleiner, selbst verschwindender Hinweis (z. B. „Offline nicht verfügbar"). Liefert den aktuellen
 * Text + `showToast`; die Darstellung übernimmt die `<Toast>`-Komponente (`Toast.tsx` daneben).
 *
 * **Mit Knopf** (`showToast(text, aktion)`, Z2 „Rückgängig“): `aktion` kommt mit zurück und gehört an `<Toast aktion=…>`; ein
 * solcher Hinweis steht `TOAST_MIT_AKTION_MS`. Ein späterer Hinweis ohne Knopf nimmt die alte Aktion mit weg.
 */
export function useToast(): {
  toast: string | null;
  aktion: ToastAktion | undefined;
  showToast: (msg: string, aktion?: ToastAktion) => void;
} {
  const [zustand, setZustand] = useState<{ text: string; aktion?: ToastAktion } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string, aktion?: ToastAktion) => {
    setZustand({ text: msg, aktion });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setZustand(null), aktion ? TOAST_MIT_AKTION_MS : 3000);
  }, []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return { toast: zustand?.text ?? null, aktion: zustand?.aktion, showToast };
}
