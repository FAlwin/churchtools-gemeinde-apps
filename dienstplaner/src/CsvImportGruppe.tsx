import { useState, type ReactNode } from 'react';
import { Etikett, type EtikettTon } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import styles from './CsvImport.module.scss';

/** Eine aufklappbare Zeile mit Zahl („Neu … 12“); ohne Inhalt gibt es sie nicht. */
export function CsvImportGruppe({
  titel,
  klein,
  zahl,
  ton,
  children,
}: {
  titel: string;
  klein: string;
  zahl: number;
  ton: EtikettTon;
  children: () => ReactNode;
}) {
  const [auf, setAuf] = useState(false);
  if (zahl === 0) return null;
  return (
    <div>
      <KlickZeile
        className={styles.zeile}
        pfeil={auf ? 'auf' : 'zu'}
        ariaExpanded={auf}
        onClick={() => setAuf(!auf)}
      >
        <span className={styles.titel}>
          <b>{titel}</b>
          <small>{klein}</small>
        </span>
        <Etikett ton={ton}>{zahl}</Etikett>
      </KlickZeile>
      {auf && <div className={styles.details}>{children()}</div>}
    </div>
  );
}

/** Nach Grund gebündelt: „Grund (3). Was hilft.“ und darunter, wen es betrifft. */
export function CsvImportGruende({
  liste,
}: {
  liste: readonly { text: string; tipp?: string; wer: string }[];
}) {
  const je = new Map<string, { tipp?: string; wer: string[] }>();
  for (const { text, tipp, wer } of liste)
    je.set(text, { tipp, wer: [...(je.get(text)?.wer ?? []), wer] });
  return [...je].map(([text, { tipp, wer }]) => (
    <p key={text}>
      <b>{text}</b> ({wer.length}). {tipp}
      <br />
      <span className={styles.leise}>{wer.join(' · ')}</span>
    </p>
  ));
}
