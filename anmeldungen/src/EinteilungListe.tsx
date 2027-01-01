import type { ReactNode } from 'react';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import type { EinteilungsGruppe } from '@shared/anmeldung/einteilung';
import type { GruppenListe } from '@shared/anmeldung/einteilungSicht';
import type { EinteilungsPerson } from './einteilungLaden';
import styles from './EinteilungReiter.module.scss';

/** Die Liste links: „Ohne Gruppe“ oder die geöffnete Gruppe. Wer zusammengehört, steht oben im Rahmen. */
export function EinteilungListe({
  gruppe,
  liste,
  zeile,
  anzahlPersonen,
  onZurueck,
}: {
  gruppe: EinteilungsGruppe | null;
  liste: GruppenListe<EinteilungsPerson> & { rahmen: EinteilungsPerson[][] };
  zeile: (p: EinteilungsPerson) => ReactNode;
  anzahlPersonen: number;
  onZurueck: () => void;
}) {
  const { rahmen, teilnehmer, leitung } = liste;
  // Die Zahl zählt alle Teilnehmer, auch die im Rahmen.
  const zahl = teilnehmer.length + rahmen.flat().filter((p) => !p.leitung).length;
  return (
    <>
      <div className={styles.listenkopf}>
        {gruppe && (
          <ZeilenKnopf label="Zurück zu „Ohne Gruppe“" onClick={onZurueck}>
            <Icon name="chev-left" size={18} />
          </ZeilenKnopf>
        )}
        <h3>{gruppe ? gruppe.name : 'Ohne Gruppe'}</h3>
        <span>{zahl}</span>
      </div>
      {rahmen.map((block) => (
        <div key={block[0].id} className={styles.rahmen} role="group" aria-label="gehören zusammen">
          <p>gehören zusammen</p>
          {block.map(zeile)}
        </div>
      ))}
      {teilnehmer.map(zeile)}
      {leitung.length > 0 && <h4 className={styles.leitung}>Leitung</h4>}
      {leitung.map(zeile)}
      {!rahmen.length && !teilnehmer.length && !leitung.length && (
        <p className={styles.leer}>
          {gruppe
            ? 'Noch niemand in dieser Gruppe.'
            : anzahlPersonen
              ? 'Alle haben eine Gruppe.'
              : 'Noch ist niemand angemeldet.'}
        </p>
      )}
    </>
  );
}
