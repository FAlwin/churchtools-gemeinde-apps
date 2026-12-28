import { Spinner } from '../bedienung/Spinner';
import { Icon } from '../icons/icons';
import styles from './StandZeichen.module.scss';

/** Was ein Punkt gerade ist. `offen` = noch nicht dran, `laeuft` = gerade dran (beim Einrichten). */
export type Stand = 'ok' | 'warn' | 'fehler' | 'unklar' | 'weggelassen' | 'offen' | 'laeuft';

const WORT: Record<Stand, string> = {
  ok: 'in Ordnung',
  warn: 'stimmt nicht',
  fehler: 'nicht geklappt',
  unklar: 'nicht prüfbar',
  weggelassen: 'weggelassen',
  offen: 'noch offen',
  laeuft: 'läuft gerade',
};

/**
 * **Das runde Zeichen vor einem Punkt** (Prüfliste, Einrichtung; aus dem Organigramm herausgezogen, ER-2). Nie nur Farbe:
 * Es hat ein eigenes Zeichen und einen Text für Vorlese-Programme (`label` ersetzt ihn, etwa „erledigt“).
 */
export function StandZeichen({ stand, label }: { stand: Stand; label?: string }) {
  return (
    <span
      className={`${styles.zeichen} ${styles[stand]}`}
      role="img"
      aria-label={label ?? WORT[stand]}
    >
      {stand === 'ok' && <Icon name="check" size={14} />}
      {stand === 'warn' && <Icon name="warnung" size={14} />}
      {stand === 'fehler' && <Icon name="x" size={14} />}
      {stand === 'unklar' && '?'}
      {stand === 'weggelassen' && <Icon name="minus" size={14} />}
      {stand === 'offen' && '·'}
      {stand === 'laeuft' && <Spinner />}
    </span>
  );
}
