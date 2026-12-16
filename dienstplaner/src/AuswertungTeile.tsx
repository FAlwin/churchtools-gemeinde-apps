import { Etikett } from '@ui/bedienung/Etikett';
import { pauseText } from '@shared/dienstplan/personenliste';
import type { AuswertungPerson, Zahlen } from '@shared/dienstplan/auswertung';
import styles from './Auswertung.module.scss';

/** Was Tabelle, Liste und Personen-Fenster der „Auswertung“ (Z6) gemeinsam zeigen. */

/** Der Balken zu `verfuegbarText` – nur Beiwerk, die Zahlen stehen als Text daneben. */
export function VerfuegbarBalken({ z, hoch = false }: { z: Zahlen; hoch?: boolean }) {
  return (
    <span className={`${styles.balken}${hoch ? ' ' + styles.hoch : ''}`} aria-hidden="true">
      {z.ja > 0 && <i className={styles.ja} style={{ flexGrow: z.ja }} />}
      {z.vielleicht > 0 && <i className={styles.vielleicht} style={{ flexGrow: z.vielleicht }} />}
      {z.nein > 0 && <i className={styles.nein} style={{ flexGrow: z.nein }} />}
      {z.offen > 0 && <i className={styles.offen} style={{ flexGrow: z.offen }} />}
    </span>
  );
}

export function Schilder({ p }: { p: AuswertungPerson }) {
  return (
    <>
      {p.gast && <Etikett>Gast</Etikett>}
      {p.seltenDran && (
        <Etikett ton="blau" title="Kann oft, ist aber deutlich seltener eingeteilt als die anderen">
          selten dran
        </Etikett>
      )}
      {p.pause && <Etikett>{pauseText(p.pause)}</Etikett>}
    </>
  );
}
