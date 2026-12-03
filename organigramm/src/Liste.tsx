import type { CSSProperties, ReactNode } from 'react';
import type { SichtKnoten } from '@shared/organigramm/ansichten';
import { rollenZahl } from '@shared/organigramm/personen';
import type { SuchErgebnis } from '@shared/organigramm/suche';
import { Icon } from '@ui/icons/icons';
import { GruppenKachel } from '@ui/bedienung/GruppenKachel';
import type { KastenInhalt } from './kastenPersonen';
import { mehrfachText } from './messung';
import { VerborgeneGruppe } from './VerborgeneGruppe';
import styles from './Liste.module.scss';

interface Props {
  sicht: SichtKnoten;
  onUmklappen: (schluessel: string) => void;
  /** `schluessel` ist der Pfad der Stelle im Baum – daran erkennt das Gruppenfenster, wo man herkam (O10-2). */
  onGruppe: (id: number, schluessel: string) => void;
  /** Farbe der Kachel vor dem Namen (O7b-8) – dieselbe wie im Diagramm; `null` = keine (die Gemeinde). */
  farbe: (k: SichtKnoten) => string | null;
  /** Personen unter dem Namen (O7b-6) – dieselbe Regel wie in den Kästchen des Diagramms. */
  inhalt?: (id: number) => KastenInhalt | null;
  /** Bei einer Suche (O10-1): Treffer hervorgehoben, ihr Weg blass, darunter die gefundenen Personen. */
  suche?: Pick<SuchErgebnis, 'treffer' | 'personen'>;
  /** Gruppe → Zahl der Obergruppen (nur ab 2, O10-2): ein leises „2×“ hinter dem Namen. */
  mehrfach?: ReadonlyMap<number, number>;
  /** Der Pfad, zu dem gerade gesprungen wurde (O10-2): blinkt kurz auf. */
  blinkt?: string | null;
}

/** Größe der Kachel vor dem Namen – auch für den Einzug der Personen (`--liste-kachel` im Stil). */
const KACHEL = 22;

const anzahl = (n: number) => `${n} ${n === 1 ? 'Untergruppe' : 'Untergruppen'}`;

/**
 * **Die Liste** (O7b-2, Entwurf `o7b-ansichten-v1.html`): die Gemeinde als Gliederung mit Linien, jede Gruppe mit
 * Untergruppen klappt auf und zu. Gut am Handy, wo ein breites Organigramm nicht hinpasst. Klick auf eine Gruppe →
 * Gruppenfenster; die Gemeinde selbst ist keine Gruppe und öffnet nichts. Unter dem Namen auf Wunsch die Personen nach
 * Rollen (O7b-6), wie im Kästchen des Diagramms.
 */
export function Liste({
  sicht,
  onUmklappen,
  onGruppe,
  farbe,
  inhalt,
  suche,
  mehrfach,
  blinkt,
}: Props) {
  const zeile = (k: SichtKnoten): ReactNode => {
    const fett = k.ebene <= 1;
    const id = k.id;
    const name = <span className={fett ? styles.fett : undefined}>{k.name}</span>;
    // Ein Platzhalter (O10-4) ist keine Gruppe: weder Kachel noch Personen noch „2×“ noch Klick.
    const leute = id === null || k.verborgen || !inhalt ? null : inhalt(id);
    const kachel = k.verborgen ? null : farbe(k);
    // Die Gemeinde an der Spitze ist weder Treffer noch Weg.
    const marke =
      !suche || id === null ? null : suche.treffer.has(k.schluessel) ? 'treffer' : 'weg';
    const gefunden = suche?.personen.get(k.schluessel);
    const obergruppen = id === null || k.verborgen ? undefined : mehrfach?.get(id);
    return (
      <li key={k.schluessel}>
        <div
          data-stelle={k.schluessel}
          className={[
            styles.zeile,
            marke ? styles[marke] : '',
            blinkt === k.schluessel ? styles.blinkt : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {k.kinderZahl > 0 ? (
            <button
              type="button"
              className={styles.pfeil}
              aria-expanded={k.offen}
              aria-label={`${k.name} ${k.offen ? 'zuklappen' : 'aufklappen'}`}
              onClick={() => onUmklappen(k.schluessel)}
            >
              <Icon name={k.offen ? 'chev-down' : 'chev-right'} size={16} />
            </button>
          ) : (
            <span className={styles.pfeilLeer} />
          )}
          {kachel !== null && <GruppenKachel name={k.name} farbe={kachel} groesse={KACHEL} />}
          {/* Name und „13 Untergruppen“ brechen gemeinsam um: Ist kein Platz, steht die Zahl unter dem Namen – vorher
              schob sie sich am Handy über ihn (16.11.2026). */}
          <span className={styles.nameZahl}>
            {k.verborgen ? (
              <span className={styles.name}>
                <VerborgeneGruppe />
              </span>
            ) : id === null ? (
              <span className={styles.name}>{name}</span>
            ) : (
              <button
                type="button"
                className={styles.name}
                onClick={() => onGruppe(id, k.schluessel)}
              >
                {name}
              </button>
            )}
            {obergruppen !== undefined && (
              <span
                className={styles.mehrfach}
                role="img"
                aria-label={`steht unter ${obergruppen} Obergruppen`}
                title={`steht unter ${obergruppen} Obergruppen`}
              >
                {mehrfachText(obergruppen)}
              </span>
            )}
            {!k.offen && k.kinderZahl > 0 && (
              <span className={styles.zahl}>{anzahl(k.kinderZahl)}</span>
            )}
          </span>
        </div>
        {gefunden && gefunden.length > 0 && (
          <div className={styles.gefunden}>Gefunden: {gefunden.join(', ')}</div>
        )}
        {leute && (
          <div className={styles.leute}>
            {leute.art === 'hinweis' ? (
              <span className={styles.hinweis}>{leute.text}</span>
            ) : (
              <>
                {leute.gruppen.map((g, i) => (
                  <span key={i} className={styles.rolle}>
                    <span className={styles.rollenName}>{g.rolle}</span>{' '}
                    {g.nurZahl ? <i>{rollenZahl(g)}</i> : g.namen.join(', ')}
                  </span>
                ))}
                {leute.ausgeblendet && <span className={styles.hinweis}>{leute.ausgeblendet}</span>}
              </>
            )}
          </div>
        )}
        {k.kinder.length > 0 && <ul className={styles.unter}>{k.kinder.map(zeile)}</ul>}
      </li>
    );
  };
  return (
    <ul className={styles.liste} style={{ '--liste-kachel': `${KACHEL}px` } as CSSProperties}>
      {zeile(sicht)}
    </ul>
  );
}
