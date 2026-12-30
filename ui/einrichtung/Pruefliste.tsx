import { useState, type ReactNode } from 'react';
import { gesamtStand, istBehebbar, type Befund } from '@shared/ct/einrichtung';
import type { KachelAngabe } from '@shared/ct/einrichtungKacheln';
import type { KategorieAngabe } from '@shared/ct/modulDaten';
import { Etikett } from '../bedienung/Etikett';
import { KlickZeile } from '../bedienung/KlickZeile';
import { TextKnopf } from '../bedienung/TextKnopf';
import { FensterKnopf } from '../fenster/FensterKnopf';
import { KachelUrteil } from './KachelUrteil';
import { PunktZeile } from './PunktZeile';
import { StandZeichen } from './StandZeichen';
import styles from './Einrichtung.module.scss';

export interface PruefAbschnitt {
  id: string;
  titel: string;
  text: string;
  befunde: readonly Befund[];
  onAendern?: () => void;
  /** Was ohne Punkte dasteht (`null` = nichts); sonst „nichts gewählt“. */
  leer?: string | null;
  /** Wo steht, wie es von Hand geht (für Punkte, die die App nur prüft). */
  anleitung?: string;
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
  kacheln,
  children,
}: {
  abschnitte: readonly PruefAbschnitt[];
  ablagen: readonly KategorieAngabe[];
  onBeheben: () => void;
  /** Noch einmal prüfen – nach „nicht prüfbar“ oder einer Änderung in ChurchTools. */
  onNeu: () => void;
  /** Zeigt die Einheiten der App als Kacheln; in den Abschnitten bleibt nur, was für alle gilt. */
  kacheln?: KachelAngabe;
  /** Hinweise darunter. */
  children?: ReactNode;
}) {
  const alle = abschnitte.flatMap((a) => [...a.befunde]);
  const gesamt = gesamtStand(alle);
  const behebbar = alle.some(istBehebbar);
  const beheben = behebbar && <FensterKnopf onClick={onBeheben}>Beheben …</FensterKnopf>;
  const gezeigt = kacheln
    ? abschnitte.map((a) => ({
        ...a,
        befunde: a.befunde.filter((b) => kacheln.zu(b.punkt.id).length === 0),
      }))
    : abschnitte;
  const urteil = kacheln ? (
    <KachelUrteil kacheln={kacheln} befunde={alle} ablagen={ablagen} knopf={beheben} />
  ) : (
    <div className={styles.urteil}>
      {gesamt.art === 'ok' && <Etikett ton="gruen">Eingerichtet</Etikett>}
      {gesamt.art === 'offen' && (
        <Etikett ton="rot">
          {gesamt.zahl} {gesamt.zahl === 1 ? 'Punkt' : 'Punkte'} offen
        </Etikett>
      )}
      {gesamt.art === 'nichtPruefbar' && <Etikett>nicht prüfbar</Etikett>}
      {beheben}
    </div>
  );
  return (
    <div className={styles.inhalt}>
      {!kacheln && urteil}
      <div className={styles.geprueft}>
        <p className={styles.leise}>Gerade geprüft. Hier wird nichts von selbst geändert.</p>
        <TextKnopf onClick={onNeu}>Neu prüfen</TextKnopf>
      </div>
      {kacheln && urteil}
      {gezeigt.map((a) => (
        <Abschnitt key={a.id} abschnitt={a} ablagen={ablagen} klappt={kacheln !== undefined} />
      ))}
      {children}
    </div>
  );
}

/** Ein Abschnitt. `klappt` (neben Kacheln): Ist darin alles in Ordnung, genügt eine Zeile. */
function Abschnitt({
  abschnitt: a,
  ablagen,
  klappt,
}: {
  abschnitt: PruefAbschnitt;
  ablagen: readonly KategorieAngabe[];
  klappt: boolean;
}) {
  const [auf, setAuf] = useState(false);
  const zeile = klappt && a.befunde.every((b) => b.stand.art === 'ok');
  return (
    <section className={styles.karte} aria-label={a.titel}>
      {zeile && (
        <KlickZeile
          className={styles.zeile}
          pfeil={auf ? 'auf' : 'zu'}
          ariaExpanded={auf}
          onClick={() => setAuf(!auf)}
        >
          <StandZeichen stand="ok" />
          <span className={styles.wahlText}>
            <b>{a.titel}</b>
            <small>in Ordnung</small>
          </span>
        </KlickZeile>
      )}
      {(!zeile || auf) && (
        <>
          {!zeile && (
            <div className={styles.abschnittKopf}>
              <h3>{a.titel}</h3>
              {a.onAendern && (
                <TextKnopf onClick={a.onAendern} ariaLabel={`${a.titel} ändern`}>
                  Ändern …
                </TextKnopf>
              )}
            </div>
          )}
          <p className={styles.leise}>{a.text}</p>
          {a.befunde.length === 0 && a.leer !== null && (
            <p className={styles.leise}>{a.leer ?? 'nichts gewählt'}</p>
          )}
          {a.befunde.map((b) => (
            <PunktZeile key={b.punkt.id} befund={b} ablagen={ablagen} />
          ))}
          {a.anleitung && (
            <p className={styles.leise}>
              <a href={a.anleitung} target="_blank" rel="noreferrer">
                So geht es, Schritt für Schritt
              </a>
            </p>
          )}
        </>
      )}{' '}
    </section>
  );
}
