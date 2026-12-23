import { useLayoutEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react';
import { Icon } from '@ui/icons/icons';
import { SchwebeMenue } from '@ui/bedienung/SchwebeMenue';
import { HINT_LASSO_MENUE, isTourDone, markTourDone } from '../utils/onboarding';
import type { Rahmen } from '../utils/lasso';
import { Coachmarks } from './Coachmarks';
import styles from './LassoEbene.module.scss';

const HINWEIS = [
  {
    selector: '[data-tour="lasso-menue"]',
    title: 'Übrigens',
    body: 'Was du mit dem Lasso einkreist, kannst du über die drei Punkte auch duplizieren oder löschen.',
  },
];

/** React reicht Ereignisse auch aus einem Portal an die Lasso-Ebene weiter – dort legten sie die Auswahl ab. */
const halt = (e: SyntheticEvent) => e.stopPropagation();
const NICHT_WEITER = {
  onPointerDown: halt,
  onPointerMove: halt,
  onPointerUp: halt,
  onPointerCancel: halt,
  onClick: halt,
};

/** Halber Knopf (px) und die Schritte, in denen er ausweicht. */
const RADIUS = 15;
const SCHRITT = 8;

/**
 * Wie weit (px der Ebene) der Knopf nach links rücken muss, damit an seiner rechten Kante die Ebene selbst liegt und
 * nichts darüber. 0, wenn es nirgends geht (z. B. gerade aus dem Bild gescrollt).
 */
function wegVonLeiste(stelle: HTMLElement, ebene: HTMLElement): number {
  // Ohne Layout (Tests) gibt es nichts zu messen.
  if (typeof document.elementFromPoint !== 'function') return 0;
  const e = ebene.getBoundingClientRect();
  // Beim Blättern kann hineingezoomt sein: Die Ebene ist dann größer als ihre eigenen Pixel.
  const zoom = ebene.offsetWidth ? e.width / ebene.offsetWidth : 1;
  const s = getComputedStyle(stelle);
  const rechts = e.left + (parseFloat(s.left) + RADIUS) * zoom;
  const mitte = e.top + parseFloat(s.top) * zoom;
  for (let px = 0; rechts - px > e.left + 2 * RADIUS * zoom; px += SCHRITT)
    if (ebene.contains(document.elementFromPoint(rechts - px, mitte))) return px / zoom;
  return 0;
}

/**
 * **„⋯“ oben rechts an der Lasso-Auswahl** (LM1, Alwin 22.12.2026, Entwurf Variante C): Duplizieren und Löschen.
 *
 * Der Aufrufer zeigt den Baustein nur, solange niemand zieht – so geht mit jedem Ziehen auch das Menü zu.
 */
export function LassoMenue({
  rahmen,
  onDuplizieren,
  onLoeschen,
}: {
  /** Wo die Auswahl steht (Anteile der Ebene). */
  rahmen: Rahmen;
  onDuplizieren: () => void;
  onLoeschen: () => void;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  // Liegt die Ecke unter der Werkzeugleiste oder außerhalb des Bildschirms (Handy, Auswahl über die ganze Breite), rückt
  // der Knopf nach links, bis man ihn trifft.
  const [weg, setWeg] = useState<number | null>(null);
  const { x, y, w, h } = rahmen;
  useLayoutEffect(() => {
    const stelle = huelle.current;
    const ebene = stelle?.parentElement;
    if (!stelle || !ebene) return;
    setWeg(wegVonLeiste(stelle, ebene));
  }, [x, y, w, h]);
  const [hinweis, setHinweis] = useState(() => !isTourDone(HINT_LASSO_MENUE));

  return (
    <div
      ref={huelle}
      className={styles.menueKnopfStelle}
      style={
        {
          '--rechts': `${(x + w) * 100}%`,
          '--oben': `${y * 100}%`,
          '--unten': `${(y + h) * 100}%`,
          '--weg': `${weg ?? 0}px`,
        } as CSSProperties
      }
      {...NICHT_WEITER}
    >
      <SchwebeMenue
        label="Menü der Auswahl"
        tour="lasso-menue"
        optionen={[
          {
            label: 'Duplizieren',
            symbol: <Icon name="kopieren" size={18} />,
            onClick: onDuplizieren,
          },
          {
            label: 'Löschen',
            symbol: <Icon name="trash" size={18} />,
            trenner: true,
            gefahr: true,
            onClick: onLoeschen,
          },
        ]}
      />
      {/* Erst nach dem Messen: Der Hinweis hebt den Knopf dort hervor, wohin er ausgewichen ist. */}
      {hinweis && weg !== null && (
        <Coachmarks
          hinweis
          steps={HINWEIS}
          onClose={() => {
            markTourDone(HINT_LASSO_MENUE);
            setHinweis(false);
          }}
        />
      )}
    </div>
  );
}
