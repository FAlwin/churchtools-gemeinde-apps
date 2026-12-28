import type { ReactNode } from 'react';
import styles from '../pages/Settings.module.scss';

/** Eine Karte der Einstellungen. Darüber steht, wovon sie handelt und für wen sie gilt („Nur dieses Gerät“). */
export function EinstellungsGruppe({
  titel,
  ort,
  children,
}: {
  titel?: string;
  ort?: string;
  children: ReactNode;
}) {
  const kopf = [titel, ort].filter(Boolean).join(' · ');
  return (
    <div className={styles.group}>
      {kopf && <div className={styles.groupHdr}>{kopf}</div>}
      <div className={styles.cardList}>{children}</div>
    </div>
  );
}
