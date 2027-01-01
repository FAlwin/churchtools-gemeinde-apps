import type { ReactNode } from 'react';
import { Segment } from '@ui/bedienung/Segment';
import { SuchLupe } from '@ui/bedienung/SuchLupe';
import type { EinteilungsPerson } from './einteilungLaden';
import styles from './EinteilungReiter.module.scss';

export interface Suche {
  begriff: string;
  /** Gewählter Zahlknopf (`sexId`). */
  knopf: number | null;
}

/** „Suchen und eingrenzen“ statt Listenkopf und Liste. */
export function EinteilungSuche({
  begriff,
  knopf,
  knoepfe,
  treffer,
  zeile,
  onBegriff,
  onKnopf,
  onSchliessen,
}: Suche & {
  /** Nur die mit mindestens einer Person. */
  knoepfe: { sexId: number; name: string; anzahl: number }[];
  treffer: EinteilungsPerson[];
  zeile: (p: EinteilungsPerson) => ReactNode;
  onBegriff: (begriff: string) => void;
  onKnopf: (sexId: number | null) => void;
  onSchliessen: () => void;
}) {
  const sucht = begriff.trim() !== '';
  return (
    <>
      <div className={styles.suche}>
        <SuchLupe
          offen
          begriff={begriff}
          onOeffnen={() => {}}
          onBegriff={onBegriff}
          onSchliessen={onSchliessen}
          platzhalter="Name suchen"
          feldName="Name suchen"
        />
      </div>
      {!sucht && knoepfe.length > 0 && (
        <Segment
          className={styles.zahlen}
          ariaLabel="Eingrenzen"
          value={knopf === null ? '' : String(knopf)}
          options={knoepfe.map((k) => ({
            value: String(k.sexId),
            label: `${k.name} ${k.anzahl}`,
          }))}
          onChange={(v) => onKnopf(Number(v) === knopf ? null : Number(v))}
        />
      )}
      {treffer.map(zeile)}
      {sucht && !treffer.length && <p className={styles.leer}>Niemand mit diesem Namen.</p>}
      {!sucht && knopf === null && (
        <p className={styles.leer}>
          Findet alle, auch wer schon eine Gruppe hat.
          {knoepfe.length > 0 && ' Die Knöpfe zeigen, wer noch keine hat.'}
        </p>
      )}
    </>
  );
}
