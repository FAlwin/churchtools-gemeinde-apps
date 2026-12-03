import { GruppenKachel } from '@ui/bedienung/GruppenKachel';
import { PersonBild } from '@ui/bedienung/PersonBild';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { Icon } from '@ui/icons/icons';
import { Fragment, useState } from 'react';
import { gruppenFarbe } from '@shared/organigramm/farbe';
import type { Hinweis, MehrfachZeile } from '@shared/organigramm/hinweise';
import type { EinsaetzeStand } from './ladeEinsaetze';
import type { MitgliederDaten } from './ladeMitglieder';
import type { Start } from './start';
import { sperrText, type GewolltStand } from './useGewollt';
import styles from './Hinweise.module.scss';

/** Die Haken „gewollt“ (O10-3), wie `useGewollt` sie hält – die Bedienung steht in der App. */
export interface GewolltAnsicht {
  stand: GewolltStand;
  beschaeftigt: boolean;
  schreibSperre: boolean;
  meldung: string | null;
  onUmschalten: (gruppeId: number, an: boolean) => void;
  onNochmal: () => void;
}

interface Props {
  start: Start;
  hinweise: Hinweis[];
  mitglieder: MitgliederDaten | null;
  einsaetze: EinsaetzeStand;
  /** Gruppen, die im eigenen Bereich als gewollt abgehakt sind (stehen nicht in der Karte). */
  gewolltZeilen: MehrfachZeile[];
  gewollt: GewolltAnsicht;
  onGruppe: (id: number) => void;
  onPerson: (id: number) => void;
  onEinsaetzeNachladen: () => void;
}

/**
 * **Hinweise** (O3) im eigenen Bereich – Karten wie „Status“ in ChurchTools, mit den betroffenen Gruppen und Personen
 * zum Anklicken. Gerechnet wird in `shared/organigramm/hinweise.ts`.
 */
export function Hinweise({
  start,
  hinweise,
  mitglieder,
  einsaetze,
  gewolltZeilen,
  gewollt,
  onGruppe,
  onPerson,
  onEinsaetzeNachladen,
}: Props) {
  const [gewolltOffen, setGewolltOffen] = useState(false);
  if (!mitglieder) return <p className={styles.leise}>Hinweise werden berechnet …</p>;
  const kannAbhaken = gewollt.stand.art === 'da' && !gewollt.beschaeftigt && !gewollt.schreibSperre;
  /** Eine Gruppe als Knopf – öffnet ihr Fenster. EINE Stelle für die Verweise und die Zeilen der Karte „mehrere Obergruppen“. */
  const gruppenKnopf = (id: number) => {
    const g = start.gruppen.find((x) => x.id === id);
    return g ? (
      <button type="button" className={styles.verweis} onClick={() => onGruppe(id)}>
        <GruppenKachel name={g.name} farbe={gruppenFarbe(g, start.typFarben)} groesse={18} />
        {g.name}
      </button>
    ) : null;
  };
  const zeilen = (liste: MehrfachZeile[], haken: boolean) => (
    <ul className={styles.zeilen}>
      {liste.map((z) => {
        const g = start.gruppen.find((x) => x.id === z.gruppeId);
        if (!g) return null;
        return (
          <li key={z.gruppeId} className={styles.zeile}>
            {gruppenKnopf(z.gruppeId)}
            <span className={styles.wege}>unter {z.wege.join(' · ')}</span>
            <label className={styles.haken}>
              <input
                type="checkbox"
                checked={haken}
                disabled={!kannAbhaken}
                aria-label={`„${g.name}“ ist gewollt`}
                onChange={() => gewollt.onUmschalten(z.gruppeId, !haken)}
              />
              gewollt
            </label>
          </li>
        );
      })}
    </ul>
  );
  const mitMehrfach = gewolltZeilen.length > 0 || hinweise.some((h) => h.id === 'mehrfach');
  const sperre = gewollt.stand.art === 'gesperrt' ? sperrText(gewollt.stand.warum) : null;
  return (
    <div className={styles.liste}>
      {mitMehrfach && sperre && (
        <p className={styles.leise} role="status">
          {sperre.text}{' '}
          {sperre.nochmal && (
            <TextKnopf kompakt onClick={gewollt.onNochmal}>
              Erneut versuchen
            </TextKnopf>
          )}
        </p>
      )}
      {mitMehrfach && gewollt.meldung && (
        <p className={styles.leise} role="status">
          {gewollt.meldung}
        </p>
      )}
      {einsaetze.art === 'laedt' && <p className={styles.leise}>Einsätze werden geladen …</p>}
      {einsaetze.art === 'fehler' && (
        <p className={styles.leise} role="status">
          Ohne Einsätze fehlen „fast jede Woche“ und „ohne Einsatz“.{' '}
          <button type="button" className={styles.link} onClick={onEinsaetzeNachladen}>
            Erneut versuchen
          </button>
        </p>
      )}
      {hinweise.length === 0 && <p className={styles.leise}>Keine Hinweise in deinem Bereich.</p>}
      {hinweise.map((h) => (
        <section
          key={h.id}
          className={`${styles.karte} ${h.art === 'warnung' ? styles.warnung : styles.info}`}
          aria-label={h.titel}
        >
          <span className={styles.symbol} aria-hidden="true">
            <Icon name="info" size={18} />
          </span>
          <div className={styles.inhalt}>
            <h3>{h.titel}</h3>
            <p>{h.text}</p>
            {h.zeilen && zeilen(h.zeilen, false)}
            <div className={styles.verweise}>
              {(h.zeilen ? [] : h.gruppen).map((id) => (
                <Fragment key={`g${id}`}>{gruppenKnopf(id)}</Fragment>
              ))}
              {h.personen.map((id) => {
                const p = mitglieder.personen.get(id);
                return (
                  <button
                    key={`p${id}`}
                    type="button"
                    className={styles.verweis}
                    onClick={() => onPerson(id)}
                  >
                    {p && (
                      <PersonBild
                        name={p.name}
                        bild={p.bild}
                        initialen={p.initialen}
                        groesse={20}
                      />
                    )}
                    {p?.name ?? `Person ${id}`}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ))}
      {gewolltZeilen.length > 0 && (
        <div className={styles.gewollt}>
          <TextKnopf kompakt ariaExpanded={gewolltOffen} onClick={() => setGewolltOffen((o) => !o)}>
            {gewolltZeilen.length === 1
              ? '1 Gruppe als gewollt markiert'
              : `${gewolltZeilen.length} Gruppen als gewollt markiert`}
          </TextKnopf>
          {gewolltOffen && zeilen(gewolltZeilen, true)}
        </div>
      )}
    </div>
  );
}
