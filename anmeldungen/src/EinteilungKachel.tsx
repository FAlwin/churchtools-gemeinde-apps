import { KachelKnopf } from '@ui/bedienung/KachelKnopf';
import type { EinteilungsGruppe } from '@shared/anmeldung/einteilung';
import type { Anzeige, GruppenListe } from '@shared/anmeldung/einteilungSicht';
import { gruppenFarbeAus } from './einteilungFarben';
import type { EinteilungsPerson } from './einteilungLaden';
import styles from './EinteilungReiter.module.scss';

/**
 * Eine Gruppe als Kachel. „6 von 7“ zählt Teilnehmer, in der Anzeige „Mitarbeiter“ nur sie. In einer Gruppe „nur
 * Mitarbeiter“ gibt es keine Planzahl.
 */
export function EinteilungKachel({
  gruppe: g,
  liste,
  platz,
  anzeige,
  kurz,
  offen,
  gesperrt,
  onClick,
}: {
  gruppe: EinteilungsGruppe;
  liste: GruppenListe<EinteilungsPerson>;
  /** Planzahl für die gezeigte Art. */
  platz: number | null;
  anzeige: Anzeige;
  kurz: ReadonlyMap<number, string>;
  offen: boolean;
  gesperrt: boolean;
  onClick: () => void;
}) {
  const nurMa = g.fuer === 'ma';
  const { teilnehmer, mitarbeiter } = liste;
  const gezaehlt = nurMa || anzeige === 'ma' ? mitarbeiter : teilnehmer;
  const n = gezaehlt.length;
  const soll = nurMa ? null : platz;
  const zuViel = soll !== null && n > soll;
  const farbe = gruppenFarbeAus(g.farbe).wert;
  const namen = (p: EinteilungsPerson[]) => p.map((x) => kurz.get(x.id)).join(', ');
  // Nur, wenn die geöffnete Gruppe sie auch zeigt – sonst sähe es aus, als passe einer der Mitarbeiter nicht.
  const falsch = nurMa && anzeige !== 'ma' ? teilnehmer.length : 0;
  return (
    <KachelKnopf offen={offen} disabled={gesperrt} onClick={onClick}>
      <span className={styles.titel}>
        <span className={styles.punkt} style={{ background: farbe }} />
        <span className={styles.name}>{g.name}</span>
        <span className={styles.stand}>
          <b className={zuViel ? styles.zuViel : undefined}>{n}</b>
          {nurMa ? (
            <span className={styles.wort}> Mitarbeiter</span>
          ) : (
            soll !== null && ` von ${soll}`
          )}
        </span>
      </span>
      {soll !== null && (
        <span className={styles.balken} aria-hidden="true">
          <span
            className={zuViel ? styles.viel : undefined}
            style={{
              width: `${Math.min(100, (n / soll) * 100)}%`,
              ...(zuViel ? {} : { background: farbe }),
            }}
          />
        </span>
      )}
      {n > 0 && <span className={styles.namen}>{namen(gezaehlt)}</span>}
      {!nurMa && anzeige === 'alle' && mitarbeiter.length > 0 && (
        <span className={styles.namen}>Mitarbeiter: {namen(mitarbeiter)}</span>
      )}
      {falsch > 0 && (
        <span className={styles.hinweisKlein}>
          {falsch} {falsch === 1 ? 'passt' : 'passen'} nicht
        </span>
      )}
    </KachelKnopf>
  );
}
