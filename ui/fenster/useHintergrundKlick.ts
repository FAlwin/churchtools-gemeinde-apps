import { useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * **„Ein Tipp daneben schließt“ – nur, wenn Druck UND Loslassen auf dem Hintergrund liegen** (30.12.2026, gemeldet von
 * einer Gemeinde: Wer im Fenster Text markiert und außerhalb loslässt, verlor es samt Eingaben).
 *
 * Der Browser schickt den `click` dann an den gemeinsamen Vorfahren von Anfang und Ende – also an den Hintergrund,
 * obwohl niemand daneben getippt hat. Darum merkt sich der Hintergrund, ob der Druck oder das Loslassen innen lag. In
 * der Fangphase (`Capture`), damit auch Elemente zählen, die das Ereignis im Fenster anhalten. Ein `click` ohne
 * vorangegangenen Druck (Bedienungshilfen) schließt wie bisher.
 *
 * Gehört auf den Hintergrund, der das Fenster **umschließt**: `<div {...useHintergrundKlick(onClose)}>`. Ein Schleier
 * **neben** dem Fenster braucht das nicht – dort landet der `click` beim gemeinsamen Elternteil, nicht am Schleier.
 *
 * `schliessen` = `undefined`: Der Klick daneben tut gerade nichts (es läuft etwas).
 */
export function useHintergrundKlick(schliessen: (() => void) | undefined) {
  const innen = useRef(false);
  return {
    onPointerDownCapture: (e: PointerEvent) => {
      innen.current = e.target !== e.currentTarget;
    },
    onPointerUpCapture: (e: PointerEvent) => {
      if (e.target !== e.currentTarget) innen.current = true;
    },
    onClick: (e: MouseEvent) => {
      const vonInnen = innen.current;
      innen.current = false;
      if (!vonInnen && e.target === e.currentTarget) schliessen?.();
    },
  };
}
