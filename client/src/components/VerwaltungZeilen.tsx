import type { SiteConfig } from '@shared/types/index';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import type { EinrichtungsHook } from '../hooks/useEinrichtung';
import type { Verwaltung } from '../hooks/useVerwaltung';
import { funktionen } from '../services/funktionen';
import { speicherFehler } from '../utils/speicherFehler';
import { SchalterZeile } from './SchalterZeile';
import { EinstellungsGruppe } from './EinstellungsGruppe';
import { ORT_GEMEINDE } from '../utils/einstellungenBereiche';
import styles from '../pages/Settings.module.scss';

/**
 * Die Zeilen der Verwaltung (Einstellungen › Verwaltung) – nur für Admins (#407: aus `pages/Settings.tsx`
 * herausgelöst). Drei Gruppen (28.12.2026), in ChurchTools dazu die Einrichtung (ER-5a). Jede Zeile öffnet ein Fenster aus `VerwaltungFenster`. Was es in dieser
 * Auslieferung (noch) nicht gibt, fehlt – eine Einstellung ohne Wirkung wäre ein toter Knopf (`funktionen.ts`).
 */
export function VerwaltungZeilen({
  site,
  v,
  einrichtung,
}: {
  site: SiteConfig;
  v: Verwaltung;
  einrichtung: EinrichtungsHook;
}) {
  const arten = (site.terminArten ?? []).length;
  return (
    <>
      <EinstellungsGruppe titel="Gemeinde" ort={ORT_GEMEINDE}>
        {funktionen.gemeindeName && (
          <button className={`${styles.setRow} ${styles.tappable}`} onClick={v.openOrg}>
            <span className={styles.setLabel}>Organisation / Name</span>
            <span className={styles.setValue}>{site.orgName}</span>
          </button>
        )}
        <button className={`${styles.setRow} ${styles.tappable}`} onClick={v.openLinks}>
          <span className={styles.setLabel}>Links verwalten</span>
          <span className={styles.setValue}>
            {site.links.length === 0
              ? 'keine'
              : `${site.links.length} ${site.links.length === 1 ? 'Link' : 'Links'}`}
          </span>
        </button>
      </EinstellungsGruppe>

      <EinstellungsGruppe titel="Liedblatt" ort={ORT_GEMEINDE}>
        <button className={`${styles.setRow} ${styles.tappable}`} onClick={v.openAnsicht}>
          <span className={styles.setLabel}>Standard-Ansicht</span>
          <span className={styles.setValue}>
            {site.standardAnsicht === 'dokument' ? 'PDF zuerst' : 'Akkorde'}
          </span>
        </button>
        <SchalterZeile
          label="Logo zeigen"
          hinweis="Oben rechts auf jedem Liedblatt, im geteilten PDF und im Liederheft – für alle."
          an={v.logoAn}
          onUmschalten={v.toggleLogo}
        />
      </EinstellungsGruppe>
      {v.logoFehler != null && (
        <div className={styles.fehlerUnter}>{speicherFehler(v.logoFehler)}</div>
      )}

      <EinstellungsGruppe titel="Team und Termine" ort={ORT_GEMEINDE}>
        <button className={`${styles.setRow} ${styles.tappable}`} onClick={v.openNotes}>
          <span className={styles.setLabel}>Anmerkungen</span>
          <span className={styles.setValue}>
            {site.musicianGroupIds.length === 0
              ? 'aus'
              : `${site.musicianGroupIds.length} ${site.musicianGroupIds.length === 1 ? 'Gruppe' : 'Gruppen'}`}
          </span>
        </button>
        {funktionen.abwesenheiten && (
          <button className={`${styles.setRow} ${styles.tappable}`} onClick={v.openTerminArten}>
            <span className={styles.setLabel}>Termin-Arten</span>
            <span className={styles.setValue}>
              {arten === 0 ? 'kein Filter' : `${arten} ${arten === 1 ? 'Art' : 'Arten'}`}
            </span>
          </button>
        )}
      </EinstellungsGruppe>
      {einrichtung.zeile && (
        <EinstellungsGruppe titel="ChurchTools" ort={ORT_GEMEINDE}>
          <KlickZeile className={styles.setRow} onClick={einrichtung.oeffnen}>
            <span className={styles.textMitHinweis}>
              <span className={styles.setLabel}>Einrichtung</span>
              <span className={styles.zeilenHinweis}>{einrichtung.zeile.hinweis}</span>
            </span>
            {einrichtung.zeile.etikett && (
              <Etikett ton={einrichtung.zeile.etikett.ton}>
                {einrichtung.zeile.etikett.text}
              </Etikett>
            )}
          </KlickZeile>
        </EinstellungsGruppe>
      )}
    </>
  );
}
