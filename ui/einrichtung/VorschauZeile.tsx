import { useState } from 'react';
import { punktZeilen, rechtText, type Befund } from '@shared/ct/einrichtung';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { TextKnopf } from '../bedienung/TextKnopf';
import { WahlZeile } from './WahlZeile';
import styles from './Einrichtung.module.scss';

/** Ein Punkt der Vorschau: abwählbar (Ablagen nicht), mit „Mehr“ steht da, was genau dazukommt. */
export function VorschauZeile({
  befund: b,
  ablagen,
  an,
  zusatz,
  onWechsel,
}: {
  befund: Befund;
  ablagen: readonly KategorieAngabe[];
  an: boolean;
  /** Leise dahinter, z. B. „gilt auch für Musik“. */
  zusatz?: string;
  onWechsel: (an: boolean) => void;
}) {
  const [offen, setOffen] = useState(false);
  const p = b.punkt;
  const rechte = b.stand.art === 'fehlt' ? b.stand.rechte : [];
  const folgen = 'folgen' in b.stand ? (b.stand.folgen ?? []) : [];
  const zeilen =
    p.art === 'rechte' && rechte.length
      ? rechte.map((r) => rechtText(r, ablagen))
      : punktZeilen(p, ablagen);
  const tut =
    p.art === 'ablage'
      ? 'wird angelegt, nötig'
      : !an
        ? 'nicht gewählt'
        : (p.zweck ??
          (p.art === 'eigen'
            ? 'wird gespeichert'
            : rechte.length === 1
              ? '1 Recht kommt dazu'
              : 'Rechte kommen dazu'));
  return (
    <li>
      <div className={styles.zeile}>
        <WahlZeile an={an} gesperrt={p.art === 'ablage'} onWechsel={onWechsel}>
          <b>{p.titel}</b>
          <small>
            {tut}
            {zusatz && `, ${zusatz}`}
          </small>
          {folgen.map((f) => (
            <small key={f} className={styles.folge}>
              {f}
            </small>
          ))}
        </WahlZeile>
        <TextKnopf
          onClick={() => setOffen(!offen)}
          ariaLabel={`${offen ? 'Weniger' : 'Mehr'} zu ${p.titel}`}
          ariaExpanded={offen}
        >
          {offen ? 'Weniger' : 'Mehr'}
        </TextKnopf>
      </div>
      {offen && (
        <ul className={styles.details}>
          {zeilen.map((z) => (
            <li key={z}>{z}</li>
          ))}
        </ul>
      )}
    </li>
  );
}
