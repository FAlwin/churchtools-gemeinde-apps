import { useMemo } from 'react';
import { BuehnenFlaeche } from '@ui/buehne/BuehnenFlaeche';
import { buehnenDemo, demoMitGruppen } from '@ui/buehne/buehnenDemo';
import { buehnenStand } from '@ui/buehne/buehnenStand';
import { gemeindeZeitzone } from '@shared/ct/zeit';
import type { InfoGruppe } from '@shared/types/index';
import type { BuehnenEinstellung } from './reiter';
import styles from './BuehnenVorschau.module.scss';

/**
 * **Vorschau im Fenster „Bildschirme“**: die echte Bühnen-Fläche (`BuehnenFlaeche`) mit Beispieldaten der Demo (ein Gottesdienst
 * mit laufender Predigt) und den echten Dienstgruppen – kein eigener Nachbau. „Klein“ und „Nur Zeit“ bekommen das Seitenverhältnis,
 * in dem sie im Bühnen-Layout stehen, alles andere 16:9. Eine feste Zeit, damit die Vorschau nicht tickt.
 */
export function BuehnenVorschau({
  einstellung,
  gruppen,
}: {
  einstellung: BuehnenEinstellung;
  gruppen: readonly InfoGruppe[];
}) {
  const jetzt = useMemo(() => Date.now(), []);
  const quelle = useMemo(() => {
    const q = buehnenDemo(jetzt, gemeindeZeitzone()).laeuft;
    return q.roh ? { ...q, roh: demoMitGruppen(q.roh, gruppen) } : q;
  }, [jetzt, gruppen]);
  const ablauf = einstellung.ansicht === 'ablauf';
  return (
    <div
      className={`${styles.rahmen} ${einstellung.ansicht === 'zeit' ? styles.zeit : einstellung.ansicht === 'klein' ? styles.klein : ''}`}
      aria-label="Vorschau"
      role="img"
    >
      <BuehnenFlaeche
        stand={buehnenStand(quelle, jetzt, ablauf ? einstellung : undefined)}
        ansicht={einstellung.ansicht}
        aufbau={einstellung.aufbau}
      />
    </div>
  );
}
