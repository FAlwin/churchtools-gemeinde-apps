import { VERBORGENE_GRUPPE } from '@shared/organigramm/gruppen';
import { Icon } from '@ui/icons/icons';
import styles from './VerborgeneGruppe.module.scss';

/**
 * **„Gruppe, die du nicht sehen kannst“** (O10-4, #1263) als Text-Kasten für Karten, Liste, Präsentation und Gruppenfenster:
 * grau, gestrichelt, mit Schloss – bewusst KEIN Knopf, denn ChurchTools verrät weder Namen noch Inhalt dieser Gruppe. Im
 * Diagramm und auf Papier zeichnet `DiagrammBild`/`BlattSeite` dasselbe als Vektor (`Schloss.tsx`).
 */
export function VerborgeneGruppe({ name = VERBORGENE_GRUPPE }: { name?: string }) {
  return (
    <span className={styles.verborgen} data-verborgen>
      <Icon name="lock" size={14} />
      {name}
    </span>
  );
}

/** Die Kachel dazu – wo eine Gruppe sonst ihren Anfangsbuchstaben auf der Gruppenfarbe zeigt: grau, gestrichelt, Schloss. */
export function VerborgeneKachel({ groesse = 28 }: { groesse?: number }) {
  return (
    <span className={styles.kachel} style={{ width: groesse, height: groesse }} aria-hidden="true">
      <Icon name="lock" size={Math.round(groesse * 0.55)} />
    </span>
  );
}
