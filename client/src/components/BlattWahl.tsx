import { Segment } from '@ui/bedienung/Segment';
import { Etikett } from '@ui/bedienung/Etikett';
import { BLATT_OPTIONS, useBlatt } from '../hooks/useBlatt';
import einst from '../pages/Settings.module.scss';

/**
 * **Liedblatt: Hell · Dunkel · Wie die App** (OS3) – derselbe Umschalter in den Einstellungen und im Menü „Aussehen“.
 * Beide stellen EINEN Wert je Gerät um (`worship:blatt`); wer ihn an einem Ort ändert, sieht ihn am anderen sofort.
 */
export function BlattWahl({ className }: { className?: string }) {
  const { blatt, setBlatt } = useBlatt();
  return (
    <Segment
      className={className}
      value={blatt}
      ariaLabel="Liedblatt"
      options={BLATT_OPTIONS}
      onChange={setBlatt}
    />
  );
}

/** Die Zeile in den Einstellungen (Gruppe „Darstellung“) samt Erklärung. */
export function BlattEinstellung() {
  return (
    <>
      <div className={`${einst.setRow} ${einst.setRowUmbruch}`}>
        <span className={einst.setLabel}>
          Liedblatt <Etikett ton="blau">neu</Etikett>
        </span>
        <BlattWahl className={einst.themeSeg} />
      </div>
      <p className={einst.installHint}>
        „Dunkel“ zeigt das Liedblatt weiß auf Schwarz, etwa für den Bildschirm auf der Bühne. Teilen
        und Drucken bleiben hell. Gilt nur für dieses Gerät. Du findest es auch im Liedblatt unter
        „Aussehen“.
      </p>
    </>
  );
}
