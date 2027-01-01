import { useState } from 'react';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { nichtDabeiText, type NichtDabei } from '@shared/anmeldung/nichtDabei';
import styles from './EinteilungReiter.module.scss';

/** Die Zeile am Ende der Liste, aufklappbar; die Namen stehen darüber. */
export function EinteilungNichtDabei({ wer }: { wer: NichtDabei }) {
  const [offen, setOffen] = useState(false);
  const { abgesagt, warteliste } = wer;
  const text = nichtDabeiText(wer);
  if (!text) return null;
  // Nur Angefragte: nichts zum Aufklappen.
  if (!abgesagt.length && !warteliste.length) return <p className={styles.nichtDabei}>{text}</p>;
  return (
    <>
      {offen && (
        <div className={styles.namensliste}>
          {abgesagt.length > 0 && (
            <>
              <h4>Abgesagt</h4>
              {abgesagt.map((a) => (
                <p key={a.id}>
                  <b>{a.name}</b>
                  {a.war && `, war in ${a.war}`}
                </p>
              ))}
            </>
          )}
          {warteliste.length > 0 && (
            <>
              <h4>Auf der Warteliste</h4>
              {warteliste.map((w) => (
                <p key={w.id}>
                  <b>{w.name}</b>
                </p>
              ))}
              <p className={styles.spaeter}>
                Einteilen könnt ihr sie, sobald sie nachgerückt sind.
              </p>
            </>
          )}
        </div>
      )}
      <KlickZeile
        className={styles.nichtDabei}
        pfeil={offen ? 'auf' : 'zu'}
        ariaExpanded={offen}
        onClick={() => setOffen(!offen)}
      >
        {text}
      </KlickZeile>
    </>
  );
}
