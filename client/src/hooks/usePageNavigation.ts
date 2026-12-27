import { useRef } from 'react';
import { tippZone } from '../utils/doppeltipp';

interface UsePageNavigationParams {
  pageIndex: number;
  pageCount: number;
  /** 1 (Hochformat) oder 2 (Querformat). */
  perView: number;
  /** Im Anmerkungsmodus wird nicht geblättert – dort gehört der Finger dem Stift. */
  drawMode: boolean;
  onPageIndex: (i: number) => void;
  onActivePage: (i: number) => void;
  /**
   * Übernimmt jeden Schritt samt der Randregel (nur bei „Live“ an, LK2): Beim letzten Blatt endet das Blättern hier sonst
   * still, dort soll Live aber noch weitergehen.
   */
  onBlaettern?: (delta: 1 | -1) => void;
  /**
   * Tipp in die MITTE (#319) – blendet Kopf- und Fußzeile aus bzw. wieder ein.
   *
   * Optional, weil das Blättern auch ohne funktionieren muss: `PageDeck` wird nicht nur von der
   * Chart-Ansicht benutzt. Mit der Stelle des Tipps (Bildschirm-Pixel) – der Doppeltipp (21.12.2026) braucht sie.
   * Gibt `true` zurück, wenn der Tipp das Blatt geschlossen hat: Dann wird der Klick verhindert, den der Touch
   * nachreicht – er käme erst an, wenn schon der Ablauf darunter liegt, und öffnete dort womöglich ein Lied.
   */
  onMiddleTap?: (x: number, y: number) => boolean | undefined;
  /** Ein zweiter Finger kommt dazu (Zoom): Ein wartender Tipp in die Mitte darf nichts mehr auslösen. */
  onTippAbbrechen?: () => void;
  /** Ein Finger setzt auf: Das Zeitfenster des Doppeltipps gilt bis zum Aufsetzen des zweiten (21.12.2026). */
  onTippRunter?: (x: number, y: number) => void;
}

/**
 * Blättern per Wisch und Tipp (#193 – vorher inline in `PageDeck`).
 *
 * Drei Zonen (`tippZone` in `utils/doppeltipp.ts`, je 18 % Rand): links zurück, rechts weiter, Mitte blendet die
 * Leisten aus bzw. wieder ein (#319) – oder schließt mit Doppeltipp das Blatt (`onMiddleTap`, 21.12.2026). Ein Wisch braucht ≥45 px und muss deutlich waagerechter als
 * senkrecht sein, ein Tipp darf sich kaum bewegen (<12 px) – dazwischen passiert nichts, damit ein
 * abgebrochener Wisch nicht als Tipp durchgeht.
 *
 * `suppressClick`: iOS reicht nach einem Touch zusätzlich ein `click` nach. Ohne die Sperre würde
 * jede Wisch-/Tipp-Navigation doppelt ausgeführt und eine Seite übersprungen.
 */
export function usePageNavigation({
  pageIndex,
  pageCount,
  perView,
  drawMode,
  onPageIndex,
  onActivePage,
  onBlaettern,
  onMiddleTap,
  onTippAbbrechen,
  onTippRunter,
}: UsePageNavigationParams) {
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  // Max. linke Seite: im 2-up so, dass NIE eine Seite allein rechts steht (immer 2 sichtbar);
  // nur bei genau 1 Seite gesamt bleibt eine einzelne (linksbündige) Seite.
  const maxLeft = perView === 2 && pageCount > 1 ? pageCount - 2 : Math.max(0, pageCount - 1);

  function go(delta: 1 | -1) {
    if (onBlaettern) return onBlaettern(delta);
    const target = pageIndex + delta;
    // Am Rand stehen bleiben. Früher gab es hier optionale Haken für „voriges/nächstes Lied" – seit
    // der Seitenstrom über ALLE Lieder durchgeht, sind sie überflüssig und wurden nie gesetzt (#251).
    if (target < 0 || target > maxLeft) return;
    if (target !== pageIndex) {
      onPageIndex(target);
      onActivePage(target);
    }
  }

  /** `true`, wenn der Tipp die Ansicht geschlossen hat (Doppeltipp). */
  function tapAt(clientX: number, clientY: number, root: HTMLElement): boolean {
    const r = root.getBoundingClientRect();
    const zone = tippZone((clientX - r.left) / r.width);
    if (zone === 'links') {
      go(-1); // linker Rand → zurück
      return false;
    }
    if (zone === 'rechts') {
      go(1); // rechter Rand → weiter
      return false;
    }
    // Mitte: Kopf- und Fußzeile aus-/einblenden (#319) – in BEIDEN Ausrichtungen, damit die
    // Bedienung sich nicht mit dem Drehen ändert.
    //
    // **Im Querformat wählt dieser Tipp KEINE Hälfte mehr** (#421, 03.10.2026). Bis dahin tat er
    // beides: Vollbild UND die angetippte Hälfte aktiv machen. Wer das andere Lied auswählen wollte,
    // landete dabei im Vollbild – die Kopfzeile verschwand, die Auswahl sah man erst nach dem
    // Zurückschalten. Ausgewählt wird über die Ablauf-Leiste der Kopfkarte (`BlattKopf`, Scheibe B2).
    return onMiddleTap?.(clientX, clientY) === true;
  }

  function onTouchStart(e: React.TouchEvent) {
    // Ein Finger = blättern (hier). Zwei+ Finger gehören der Zoom-Bibliothek (Zoom + Verschieben).
    if (drawMode || e.touches.length > 1) {
      touchStart.current = null;
      if (e.touches.length > 1) onTippAbbrechen?.();
      return;
    }
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    onTippRunter?.(touchStart.current.x, touchStart.current.y);
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (drawMode || !touchStart.current) return;
    const dx = touchStart.current.x - e.changedTouches[0].clientX;
    const dy = touchStart.current.y - e.changedTouches[0].clientY;
    const { x: startX, y: startY } = touchStart.current;
    touchStart.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx > 0 ? 1 : -1);
    else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
      // Doppeltipp hat geschlossen: Den nachgereichten Klick gibt es dann gar nicht erst (21.12.2026). Die Sperre unten
      // hilft hier nicht – sie hängt an diesem Element, und das ist beim Klick schon weg.
      if (tapAt(startX, startY, e.currentTarget as HTMLElement)) e.preventDefault();
    }
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 500);
  }

  function onClick(e: React.MouseEvent) {
    if (drawMode) return;
    if (suppressClick.current) {
      suppressClick.current = false; // war ein Touch-Tap (schon behandelt) → Klick ignorieren
      return;
    }
    tapAt(e.clientX, e.clientY, e.currentTarget as HTMLElement);
  }

  return { onTouchStart, onTouchEnd, onClick };
}
