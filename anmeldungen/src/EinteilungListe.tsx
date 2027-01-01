import type { ReactNode } from 'react';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import type { EinteilungsGruppe } from '@shared/anmeldung/einteilung';
import type { Anzeige, GruppenListe } from '@shared/anmeldung/einteilungSicht';
import type { EinteilungsPerson } from './einteilungLaden';
import styles from './EinteilungReiter.module.scss';

const ALLE_HABEN: Record<Anzeige, string> = {
  alle: 'Alle haben eine Gruppe.',
  tn: 'Alle Teilnehmer haben eine Gruppe.',
  ma: 'Alle Mitarbeiter haben eine Gruppe.',
};

/** Die Liste links: „Ohne Gruppe“ oder die geöffnete Gruppe. Wer zusammengehört, steht oben im Rahmen. */
export function EinteilungListe({
  gruppe,
  liste,
  zeile,
  anzahlPersonen,
  anzeige,
  onZurueck,
}: {
  gruppe: EinteilungsGruppe | null;
  liste: GruppenListe<EinteilungsPerson> & { rahmen: EinteilungsPerson[][] };
  zeile: (p: EinteilungsPerson) => ReactNode;
  anzahlPersonen: number;
  anzeige: Anzeige;
  onZurueck: () => void;
}) {
  const { rahmen, teilnehmer, mitarbeiter } = liste;
  const nurMa = anzeige === 'ma';
  // Die Zahl zählt alle Teilnehmer (in der Anzeige „Mitarbeiter“ sie), auch die im Rahmen.
  const zahl =
    (nurMa ? mitarbeiter : teilnehmer).length +
    rahmen.flat().filter((p) => p.mitarbeiter === nurMa).length;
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
      {mitarbeiter.length > 0 && !nurMa && <h4 className={styles.mitarbeiter}>Mitarbeiter</h4>}
      {mitarbeiter.map(zeile)}
      {!rahmen.length && !teilnehmer.length && !mitarbeiter.length && (
        <p className={styles.leer}>
          {gruppe
            ? 'Noch niemand in dieser Gruppe.'
            : anzahlPersonen
              ? ALLE_HABEN[anzeige]
              : 'Noch ist niemand angemeldet.'}
        </p>
      )}
    </>
  );
}
