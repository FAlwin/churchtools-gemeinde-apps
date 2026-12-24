import type { Unterteilung } from '../utils/metronome';

/** Noten-Zeichen für die Unterteilung (K2): Viertel, Achtel, Triole, Sechzehntel. */
export function NotenZeichen({ art }: { art: Unterteilung }) {
  const kopf = (x: number, y: number) => (
    <ellipse key={x} cx={x} cy={y} rx="2.6" ry="2" fill="currentColor" stroke="none" />
  );
  const bild = {
    schlag: (
      <>
        {kopf(10, 19)}
        <path d="M12.4 19V4" />
      </>
    ),
    achtel: (
      <>
        {[5, 17].map((x) => kopf(x, 19))}
        <path d="M7.4 19V5M19.4 19V5" />
        <path d="M7.4 5h12" strokeWidth="3" />
      </>
    ),
    triolen: (
      <>
        {[3, 11, 19].map((x) => kopf(x, 20))}
        <path d="M5.4 20V10M13.4 20V10M21.4 20V10" />
        <path d="M5.4 10h16" strokeWidth="2.6" />
        <text x="13.4" y="7" textAnchor="middle" fontSize="8" fontWeight="700" stroke="none">
          3
        </text>
      </>
    ),
    sechzehntel: (
      <>
        {[3, 10, 17, 24].map((x) => kopf(x, 20))}
        <path d="M5.3 20V6M12.3 20V6M19.3 20V6M26.3 20V6" />
        <path d="M5.3 6h21M5.3 11h21" strokeWidth="2.4" />
      </>
    ),
  }[art];
  return (
    <svg
      width={art === 'sechzehntel' ? 30 : 26}
      height="26"
      viewBox={art === 'sechzehntel' ? '0 0 28 24' : '0 0 24 24'}
      stroke="currentColor"
      strokeWidth="1.5"
      fill="currentColor"
      aria-hidden="true"
    >
      {bild}
    </svg>
  );
}
