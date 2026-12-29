import type { Veranstaltung } from '@shared/anmeldung/uebersicht';
import { anzahlText } from './anzeige';
import styles from './Startseite.module.scss';

/** **Der Füllstand einer Veranstaltung** in der Liste („12 / 20 angemeldet“ mit Balken) – aus `Startseite.tsx` gelöst (G3). */
export function Fuellstand({ v }: { v: Veranstaltung }) {
  if (v.phase === 'entwurf' || !v.belegung) {
    return v.maxPlaetze !== null ? (
      <span className={styles.fuellung}>{anzahlText(v.maxPlaetze, 'Platz', 'Plätze')}</span>
    ) : null;
  }
  const { aktiv } = v.belegung;
  if (v.maxPlaetze === null) {
    return <span className={styles.fuellung}>{aktiv} angemeldet</span>;
  }
  const prozent = Math.min(100, Math.round((aktiv / Math.max(1, v.maxPlaetze)) * 100));
  return (
    <span className={styles.fuellung}>
      <span>
        <b>{aktiv}</b> / {v.maxPlaetze} angemeldet
      </span>
      <span className={`${styles.balken}${aktiv >= v.maxPlaetze ? ' ' + styles.voll : ''}`}>
        <i style={{ width: `${prozent}%` }} />
      </span>
    </span>
  );
}
