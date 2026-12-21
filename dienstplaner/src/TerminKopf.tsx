import type { ReactNode } from 'react';
import { kachel, tagKurz } from '@shared/ct/datum';
import { terminStand } from '@shared/dienstplan/plan';
import { standText } from './standText';
import { KachelLink } from './TerminLink';
import { MatrixSerie } from './MatrixSerie';
import { VorrangEtiketten } from './VorrangEtiketten';
import type { Sicht } from './planSicht';
import styles from './TerminKopf.module.scss';

/**
 * **Der Kopf eines Termins in Planen** – EIN Baustein für die Matrix und „Personen“ (Alwin, 21.12.2026, Entwurf
 * `planen-personen-wie-matrix.html` Variante A): Datumskachel, Wochentag · Uhrzeit, Name, Predigtserie, „zuerst/später“,
 * Füllbalken und „N frei“. Kachel und Name öffnen den Termin (`sicht.onTermin`). Die Zelle (`<th>`) bleibt beim Aufrufer –
 * Breite, Höhe und Kleben sind in beiden Tabellen verschieden; was nur eine Ansicht hat (die Antworten in „Personen“), kommt
 * als `children` darunter.
 *
 * `klein` (Entwurf `planen-personen-handy.html` K1): am Handy bleibt beim Scrollen nach unten nur die Kachel stehen – der
 * Rest ist dann nur noch für Vorleser da (die Kachel selbst ist für sie unsichtbar, der Name bleibt der Weg zum Termin).
 * Am Rechner hat `klein` keine Wirkung (`TerminKopf.module.scss`).
 */
export function TerminKopf({
  sicht,
  i,
  klein = false,
  children,
}: {
  sicht: Sicht;
  /** Index in `sicht.plan.spalten`. */
  i: number;
  klein?: boolean;
  children?: ReactNode;
}) {
  const s = sicht.plan.spalten[i];
  const k = kachel(s.tag);
  const stand = terminStand(sicht.gruppen, i, sicht.entwurf);
  const st = standText(s, stand);
  const oeffnen = sicht.onTermin ? () => sicht.onTermin?.(s.id) : undefined;
  return (
    <div className={styles.kopf} data-klein={klein || undefined}>
      <div className={styles.datum}>
        <KachelLink tag={k.tag} monat={k.monat} onKlick={oeffnen} />
        <small>
          {tagKurz(s.tag).slice(0, 2)} · {s.uhrzeit}
        </small>
      </div>
      <div className={styles.mehr}>
        {oeffnen ? (
          <button
            type="button"
            className={`${styles.name} ${styles.link}`}
            title={`${s.name} öffnen – Ablauf und Dienste`}
            onClick={oeffnen}
          >
            {s.name}
          </button>
        ) : (
          <span className={styles.name} title={s.name}>
            {s.name}
          </span>
        )}
        {/* Die Predigtserie (27.11.2026, Entwurf `predigtserie-matrix-3.html` C) – kursiv mit Buch. */}
        {sicht.ablauf && <MatrixSerie ma={sicht.ablauf} s={s} />}
        {/* „zuerst“/„später“ (Z1-3): nur mit eingeschalteter Regel der Dienstgruppe, an Terminen ab heute. */}
        <VorrangEtiketten marken={sicht.vorrang?.(i, sicht.gruppen) ?? []} />
        <div className={styles.fuellung} aria-hidden="true">
          <i
            style={{
              width: `${stand?.plaetze ? Math.round(((stand.plaetze - stand.frei) / stand.plaetze) * 100) : 0}%`,
            }}
          />
        </div>
        <span className={`${styles.stand}${st.offen ? ' ' + styles.offen : ''}`}>{st.text}</span>
        {children}
      </div>
    </div>
  );
}
