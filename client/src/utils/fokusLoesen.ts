import type { MouseEvent } from 'react';

/**
 * **Nach einem Tipp gehört die Leertaste wieder dem Pedal** (LK2): Ein angetippter Knopf behält sonst den Fokus, und der
 * nächste Tritt eines Pedals, das eine Leertaste sendet, drückte ihn noch einmal – „Live weiter“ zweimal, „Live“ aus.
 * Wer den Knopf mit der Tastatur auslöst (`detail` 0), behält den Fokus.
 */
export function fokusLoesen(e: MouseEvent): void {
  if (e.detail > 0 && document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
