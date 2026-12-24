import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import styles from './Drehrad.module.scss';

/** So viele Grad Drehung sind ein Schritt. */
export const RASTE_GRAD = 7.5;

/**
 * **Drehrad** (K3): im Kreis ziehen ändert einen Wert Schritt für Schritt, in der Mitte steht `children` (die Zahl
 * zum Eintippen, „Tippen“). Gerechnet wird ab dem Wert beim Aufsetzen – schnelle Bewegungen verlieren so keine Schritte.
 */
export function Drehrad({
  wert,
  min,
  max,
  onWert,
  label,
  children,
}: {
  wert: number;
  min: number;
  max: number;
  onWert: (wert: number) => void;
  label: string;
  children?: ReactNode;
}) {
  const [drehung, setDrehung] = useState(0);
  const zug = useRef<{ winkel: number; start: number; grad: number } | null>(null);
  const begrenzt = (n: number) => Math.min(max, Math.max(min, n));

  const winkel = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return (
      (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) /
      Math.PI
    );
  };
  const aufsetzen = (e: PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    zug.current = { winkel: winkel(e), start: wert, grad: 0 };
  };
  const ziehen = (e: PointerEvent<SVGSVGElement>) => {
    const z = zug.current;
    if (!z) return;
    const w = winkel(e);
    let d = w - z.winkel;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    z.winkel = w;
    z.grad += d;
    setDrehung((v) => v + d);
    const roh = z.start + Math.trunc(z.grad / RASTE_GRAD);
    const neu = begrenzt(roh);
    // Am Anschlag nicht „aufwickeln“: Zurückdrehen wirkt sofort wieder.
    if (neu !== roh) {
      z.start = neu;
      z.grad = 0;
    }
    if (neu !== wert) onWert(neu);
  };
  const loslassen = () => (zug.current = null);
  const taste = (e: KeyboardEvent) => {
    const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    e.stopPropagation(); // sonst blätterte dieselbe Taste das Liedblatt um
    onWert(begrenzt(wert + d));
  };

  return (
    <div className={styles.rahmen}>
      <svg
        className={styles.rad}
        viewBox="0 0 240 240"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuenow={wert}
        aria-valuemin={min}
        aria-valuemax={max}
        onPointerDown={aufsetzen}
        onPointerMove={ziehen}
        onPointerUp={loslassen}
        onPointerCancel={loslassen}
        onKeyDown={taste}
      >
        <circle className={styles.scheibe} cx="120" cy="120" r="114" />
        <g transform={`rotate(${drehung} 120 120)`}>
          {Array.from({ length: 48 }, (_, i) => (
            <line
              key={i}
              className={i % 4 === 0 ? `${styles.rille} ${styles.lang}` : styles.rille}
              x1="120"
              y1="10"
              x2="120"
              y2={i % 4 === 0 ? 28 : 20}
              transform={`rotate(${i * RASTE_GRAD} 120 120)`}
            />
          ))}
        </g>
        <circle className={styles.mitte} cx="120" cy="120" r="84" />
      </svg>
      <div className={styles.inhalt}>{children}</div>
    </div>
  );
}
