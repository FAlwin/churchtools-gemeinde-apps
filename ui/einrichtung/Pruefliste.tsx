import { useState, type ReactNode } from 'react';
import { gesamtStand, istVonHand, rechtText, type Befund } from '@shared/ct/einrichtung';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { Etikett } from '../bedienung/Etikett';
import { KlickZeile } from '../bedienung/KlickZeile';
import { TextKnopf } from '../bedienung/TextKnopf';
import { FensterKnopf } from '../fenster/FensterKnopf';
import { Details } from './Details';
import { StandZeichen, type Stand } from './StandZeichen';
import styles from './Einrichtung.module.scss';

export interface PruefAbschnitt {
  id: string;
  titel: string;
  text: string;
  befunde: readonly Befund[];
  onAendern?: () => void;
  /** Wo steht, wie es von Hand geht (für Punkte, die die App nur prüft). */
  anleitung?: string;
}

const ZEICHEN: Record<Befund['stand']['art'], Stand> = {
  ok: 'ok',
  fehlt: 'warn',
  nichtPruefbar: 'unklar',
  weggelassen: 'weggelassen',
};

/** Ein Satz je Punkt: in Ordnung, genau was fehlt, nicht prüfbar oder weggelassen. */
function satz(b: Befund, ablagen: readonly KategorieAngabe[]): string {
  if (b.stand.art === 'ok') return 'in Ordnung';
  if (b.stand.art === 'nichtPruefbar') return 'nicht prüfbar';
  if (b.stand.art === 'weggelassen') return 'weggelassen';
  if (istVonHand(b.punkt)) return 'fehlt, das trägst du von Hand ein';
  // Fehlt einer Rolle viel und alles, wäre die Aufzählung nur eine Wand – die Zeilen stehen beim Aufklappen.
  if (
    b.punkt.art === 'rechte' &&
    b.stand.rechte.length > 3 &&
    b.stand.rechte.length === b.punkt.rechte.length
  )
    return 'fehlt';
  return b.stand.rechte.length
    ? `Es fehlt: ${b.stand.rechte.map((r) => rechtText(r, ablagen)).join(', ')}`
    : 'fehlt';
}

/**
 * **Die Prüfliste** (ER-2): je Abschnitt die Punkte mit Zeichen und einem Satz, aufklappbar mit allen Zeilen. Oben das
 * Urteil; „Beheben …“ nur, wenn etwas fehlt. Sie liest nur – geschrieben wird im Assistenten.
 */
export function Pruefliste({
  abschnitte,
  ablagen,
  onBeheben,
  onNeu,
  children,
}: {
  abschnitte: readonly PruefAbschnitt[];
  ablagen: readonly KategorieAngabe[];
  onBeheben: () => void;
  /** Noch einmal prüfen – nach „nicht prüfbar“ oder einer Änderung in ChurchTools. */
  onNeu: () => void;
  /** Hinweise darunter. */
  children?: ReactNode;
}) {
  const [offen, setOffen] = useState<ReadonlySet<string>>(new Set());
  const alle = abschnitte.flatMap((a) => [...a.befunde]);
  const gesamt = gesamtStand(alle);
  const behebbar = alle.some((b) => b.stand.art === 'fehlt' && !istVonHand(b.punkt));
  return (
    <div className={styles.inhalt}>
      <div className={styles.urteil}>
        {gesamt.art === 'ok' && <Etikett ton="gruen">Eingerichtet</Etikett>}
        {gesamt.art === 'offen' && (
          <Etikett ton="rot">
            {gesamt.zahl} {gesamt.zahl === 1 ? 'Punkt' : 'Punkte'} offen
          </Etikett>
        )}
        {gesamt.art === 'nichtPruefbar' && <Etikett>nicht prüfbar</Etikett>}
        {behebbar && <FensterKnopf onClick={onBeheben}>Beheben …</FensterKnopf>}
      </div>
      <div className={styles.geprueft}>
        <p className={styles.leise}>Gerade geprüft. Hier wird nichts von selbst geändert.</p>
        <TextKnopf onClick={onNeu}>Neu prüfen</TextKnopf>
      </div>
      {abschnitte.map((a) => (
        <section key={a.id} className={styles.karte} aria-label={a.titel}>
          <div className={styles.abschnittKopf}>
            <h3>{a.titel}</h3>
            {a.onAendern && (
              <TextKnopf onClick={a.onAendern} ariaLabel={`${a.titel} ändern`}>
                Ändern …
              </TextKnopf>
            )}
          </div>
          <p className={styles.leise}>{a.text}</p>
          {a.befunde.length === 0 && <p className={styles.leise}>nichts gewählt</p>}
          {a.befunde.map((b) => {
            const auf = offen.has(b.punkt.id);
            return (
              <div key={b.punkt.id} className={styles.punkt}>
                <KlickZeile
                  className={styles.zeile}
                  pfeil={auf ? 'auf' : 'zu'}
                  ariaExpanded={auf}
                  onClick={() =>
                    setOffen((alt) => {
                      const neu = new Set(alt);
                      if (!neu.delete(b.punkt.id)) neu.add(b.punkt.id);
                      return neu;
                    })
                  }
                >
                  <StandZeichen stand={ZEICHEN[b.stand.art]} />
                  <span className={styles.wahlText}>
                    <b>{b.punkt.titel}</b>
                    <small>{satz(b, ablagen)}</small>
                  </span>
                </KlickZeile>
                {auf && <Details punkt={b.punkt} ablagen={ablagen} />}
              </div>
            );
          })}
          {a.anleitung && (
            <p className={styles.leise}>
              <a href={a.anleitung} target="_blank" rel="noreferrer">
                So geht es, Schritt für Schritt
              </a>
            </p>
          )}
        </section>
      ))}
      {children}
    </div>
  );
}
