import { begrenzungText } from '@shared/anmeldung/begrenzung';
import { lageVon, type Veranstaltung } from '@shared/anmeldung/uebersicht';
import { anzahlText } from './anzeige';
import styles from './Startseite.module.scss';

/** **Der Füllstand einer Veranstaltung** in der Liste („12 / 20 angemeldet“ mit Balken) – aus `Startseite.tsx` gelöst (G3). */
export function Fuellstand({ v }: { v: Veranstaltung }) {
  const l = lageVon(v);
  if (v.phase === 'entwurf' || !l) {
    const b = v.einstellungen.begrenzung;
    if (b) return <span className={styles.fuellung}>{begrenzungText(b)}</span>;
    return v.maxPlaetze !== null ? (
      <span className={styles.fuellung}>{anzahlText(v.maxPlaetze, 'Platz', 'Plätze')}</span>
    ) : null;
  }
  if (l.grenze === null) {
    return <span className={styles.fuellung}>{l.belegt} angemeldet</span>;
  }
  const ist = l.nach === 'anmeldungen' ? l.anmeldungen : l.belegt;
  const prozent = Math.min(100, Math.round((ist / Math.max(1, l.grenze)) * 100));
  return (
    <span className={styles.fuellung}>
      <span>
        <b>{ist}</b> / {l.grenze} {l.nach === 'anmeldungen' ? 'Anmeldungen' : 'angemeldet'}
      </span>
      <span className={`${styles.balken}${l.voll ? ' ' + styles.voll : ''}`}>
        <i style={{ width: `${prozent}%` }} />
      </span>
    </span>
  );
}
