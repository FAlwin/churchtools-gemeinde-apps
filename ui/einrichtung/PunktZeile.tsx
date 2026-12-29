import { useState } from 'react';
import {
  entzogenBei,
  entzogenSatz,
  istVonHand,
  rechtText,
  type Befund,
} from '@shared/ct/einrichtung';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { KlickZeile } from '../bedienung/KlickZeile';
import { Details } from './Details';
import { StandZeichen, type Stand } from './StandZeichen';
import styles from './Einrichtung.module.scss';

const ZEICHEN: Record<Befund['stand']['art'], Stand> = {
  ok: 'ok',
  fehlt: 'warn',
  nichtPruefbar: 'unklar',
  weggelassen: 'weggelassen',
};

/** Ein Satz je Punkt: in Ordnung, genau was fehlt, nicht prüfbar oder weggelassen. */
function satz(b: Befund, ablagen: readonly KategorieAngabe[]): string {
  if (b.stand.art === 'ok') return 'in Ordnung';
  if (b.stand.art === 'nichtPruefbar') return 'nicht prüfbar';
  if (b.stand.art === 'weggelassen') return 'weggelassen';
  if (b.punkt.art === 'eigen' && b.punkt.offenText) return b.punkt.offenText;
  if (istVonHand(b.punkt)) return 'fehlt, das trägst du von Hand ein';
  if (entzogenBei(b).length > 0) {
    const fehlt = b.stand.rechte.map((r) => rechtText(r, ablagen)).join(', ');
    return `${fehlt && `Es fehlt: ${fehlt}. `}${entzogenSatz(b, ablagen)}`;
  }
  // Fehlt einer Rolle viel und alles, wäre die Aufzählung nur eine Wand – die Zeilen stehen beim Aufklappen.
  if (
    b.punkt.art === 'rechte' &&
    b.stand.rechte.length > 3 &&
    b.stand.rechte.length === b.punkt.rechte.length
  )
    return 'fehlt';
  return b.stand.rechte.length
    ? `Es fehlt: ${b.stand.rechte.map((r) => rechtText(r, ablagen)).join(', ')}`
    : 'fehlt';
}

/** Ein geprüfter Punkt: Zeichen und ein Satz, aufklappbar mit allen Zeilen. */
export function PunktZeile({
  befund: b,
  ablagen,
  zusatz,
}: {
  befund: Befund;
  ablagen: readonly KategorieAngabe[];
  /** Leise dahinter, z. B. „gilt auch für Musik“. */
  zusatz?: string;
}) {
  const [auf, setAuf] = useState(false);
  return (
    <div className={styles.punkt}>
      <KlickZeile
        className={styles.zeile}
        pfeil={auf ? 'auf' : 'zu'}
        ariaExpanded={auf}
        onClick={() => setAuf(!auf)}
      >
        <StandZeichen stand={ZEICHEN[b.stand.art]} />
        <span className={styles.wahlText}>
          <b>{b.punkt.titel}</b>
          <small>
            {satz(b, ablagen)}
            {zusatz && `, ${zusatz}`}
          </small>
        </span>
      </KlickZeile>
      {auf && <Details punkt={b.punkt} ablagen={ablagen} />}
    </div>
  );
}
