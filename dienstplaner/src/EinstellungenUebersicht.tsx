import type { ReactNode } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { KopfZurueck } from '@ui/bedienung/KopfKnopf';
import { Icon } from '@ui/icons/icons';
import {
  BEREICH_INFO,
  BEREICH_TITEL_ID,
  BLOCK_TITEL,
  GELTUNG_SATZ,
  type Geltung,
} from './einstellungenTexte';
import type { Stand } from './einstellungenStand';
import type { EinstellungenBereich } from './reiter';
import styles from './EinstellungenUebersicht.module.scss';

/** Die Blöcke der Übersicht in ihrer Reihenfolge. */
const BLOECKE: Geltung[] = ['ich', 'gruppe', 'alle'];

/** Id der Überschrift der Übersicht – daran hängt der Name der Seite. */
export const UEBERSICHT_TITEL_ID = 'einstellungen-titel';

/**
 * **Die Übersicht der Einstellungen** (EO-1, Entwurf B): drei Blöcke – „Für mich“, die Dienstgruppe (die Überschrift ist ihre
 * Wahl, `dienstgruppe`) und „Für alle“ – mit je einer Zeile je Bereich: Symbol, Name, darunter der **Stand** (was gerade gewählt
 * ist, `einstellungenStand.ts`), ggf. ein Etikett, am Ende „›“. Ein blauer Punkt sagt, dass der Bereich Ungespeichertes hat
 * (die eine Leiste der Seite speichert alles). Die Zeile ist selbst der Knopf; die Unterseite öffnet `onOeffnen`.
 */
export function EinstellungenUebersicht({
  bereiche,
  staende,
  ungespeichert,
  dienstgruppe,
  onOeffnen,
}: {
  /** Die Bereiche, die diese Person sieht (`sichtbareBereiche`). */
  bereiche: readonly EinstellungenBereich[];
  staende: Record<EinstellungenBereich, Stand>;
  ungespeichert: Partial<Record<EinstellungenBereich, boolean>>;
  /** Die Überschrift des Blocks der Dienstgruppe: ihre Wahl (`TitelWahl`) oder – bei nur einer – ihr Name. */
  dienstgruppe: ReactNode;
  onOeffnen: (b: EinstellungenBereich) => void;
}) {
  return (
    <>
      <h2 id={UEBERSICHT_TITEL_ID} className={styles.seitenTitel}>
        Einstellungen
      </h2>
      {BLOECKE.map((geltung) => {
        const zeilen = bereiche.filter((b) => BEREICH_INFO[b].geltung === geltung);
        if (zeilen.length === 0) return null;
        return (
          <div key={geltung} className={styles.block}>
            {geltung === 'gruppe' ? (
              <div className={styles.gruppenWahl}>{dienstgruppe}</div>
            ) : (
              <h3 className={styles.blockTitel}>{BLOCK_TITEL[geltung]}</h3>
            )}
            <ul className={styles.liste}>
              {zeilen.map((b) => {
                const info = BEREICH_INFO[b];
                const stand = staende[b];
                return (
                  <li key={b}>
                    <KlickZeile className={styles.zeile} onClick={() => onOeffnen(b)}>
                      <Icon name={info.icon} size={22} className={styles.symbol} />
                      <span className={styles.text}>
                        <b>
                          {info.titel}
                          {ungespeichert[b] && (
                            <span
                              className={styles.ungespeichert}
                              role="img"
                              aria-label="nicht gespeichert"
                            />
                          )}
                        </b>
                        <small>{stand.text}</small>
                      </span>
                      {stand.etikett && (
                        <span className={styles.etikett}>
                          <Etikett ton={stand.etikett.ton}>{stand.etikett.text}</Etikett>
                        </span>
                      )}
                    </KlickZeile>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </>
  );
}

/**
 * **Der Kopf einer Unterseite** (EO-1): „‹ Einstellungen“ führt zurück zur Übersicht, darunter der Name des Bereichs (die
 * Überschrift der Seite). Bei Bereichen je Dienstgruppe steht darunter die Wahl der Gruppe (`dienstgruppe`, dieselbe wie in
 * der Übersicht), sonst leise für wen der Bereich gilt. `zusatz` hängt etwas an die Überschrift (das Etikett von ProPresenter).
 */
export function EinstellungenUnterseitenKopf({
  bereich,
  dienstgruppe,
  zusatz,
  onZurueck,
}: {
  bereich: EinstellungenBereich;
  dienstgruppe: ReactNode;
  zusatz?: ReactNode;
  onZurueck: () => void;
}) {
  const info = BEREICH_INFO[bereich];
  return (
    <div className={styles.kopf}>
      <KopfZurueck onClick={onZurueck} ziel="Einstellungen" />
      <h2 id={BEREICH_TITEL_ID} className={styles.seitenTitel}>
        {info.titel}
        {zusatz && <> {zusatz}</>}
      </h2>
      {info.geltung === 'gruppe' ? (
        <div className={styles.gruppenWahl}>{dienstgruppe}</div>
      ) : (
        <p className={styles.geltung}>{GELTUNG_SATZ[info.geltung]}</p>
      )}
    </div>
  );
}
