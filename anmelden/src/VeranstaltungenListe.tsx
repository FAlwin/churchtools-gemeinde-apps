import { useState } from 'react';
import { Etikett } from '@ui/bedienung/Etikett';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import {
  etikettenAus,
  kannAnmelden,
  nachPassen,
  passtStand,
  type OffeneVeranstaltung,
} from '@shared/anmeldung/offene';
import { fuerWenText } from '@shared/anmeldung/fuerWen';
import styles from './App.module.scss';

/** Eine Zeile: Name, Datum und Ort, für wen (wenn eingeschränkt), „passt für …“ und der Stand je Person. */
function Zeile({
  v,
  onAnmelden,
}: {
  v: OffeneVeranstaltung;
  onAnmelden: (v: OffeneVeranstaltung) => void;
}) {
  const fuer = fuerWenText(v.fuerWen);
  const passt = passtStand(v).etikett;
  return (
    <li className={styles.zeile}>
      <div className={styles.text}>
        <span className={styles.name}>{v.name}</span>
        <span className={styles.wann}>{v.wann}</span>
        {fuer && <span className={styles.wann}>Für {fuer}</span>}
      </div>
      <div className={styles.etiketten}>
        {passt && <Etikett ton="blau">{passt}</Etikett>}
        {etikettenAus(v.personen).map((e) => (
          <Etikett key={e.text} ton={e.ton}>
            {e.text}
          </Etikett>
        ))}
        {kannAnmelden(v) && (
          <TextKnopf onClick={() => onAnmelden(v)} ariaLabel={`${v.name} anmelden`}>
            Anmelden
          </TextKnopf>
        )}
      </div>
    </li>
  );
}

/**
 * **Die offenen Veranstaltungen** – je Zeile Name, Datum und Ort (`wann`, dieselbe Zeile wie im Formular) und je
 * Person mit Stand ein Etikett („angemeldet“, „angefragt“). „Anmelden“ (L2) öffnet das Fenster – als stiller Knopf in der
 * Zeile (R2: kein gefüllter Knopf in einer Liste); sind alle schon dabei, stehen nur die Etiketten da.
 *
 * **Sortiert, nicht gesperrt** (L3, E105): Was zu den Personen passt (`nachPassen`), steht oben und trägt das Etikett
 * „passt für …“; der Rest liegt zugeklappt unter „Weitere offene Veranstaltungen“ und lässt sich trotzdem anmelden.
 * Gibt es nichts Unpassendes, gibt es auch den Klappbereich nicht.
 */
export function VeranstaltungenListe({
  veranstaltungen,
  onAnmelden,
}: {
  veranstaltungen: OffeneVeranstaltung[];
  onAnmelden: (v: OffeneVeranstaltung) => void;
}) {
  const { passend, weitere } = nachPassen(veranstaltungen);
  const [auf, setAuf] = useState(false);
  return (
    <>
      <section className={styles.abschnitt} aria-labelledby="offene">
        <h2 id="offene" className={styles.ueberschrift}>
          Offene Veranstaltungen
        </h2>
        {passend.length > 0 ? (
          <ul className={styles.liste}>
            {passend.map((v) => (
              <Zeile key={v.id} v={v} onAnmelden={onAnmelden} />
            ))}
          </ul>
        ) : (
          <p className={styles.leer}>Gerade passt nichts zu euch – unten stehen die weiteren.</p>
        )}
      </section>
      {weitere.length > 0 && (
        <section className={styles.abschnitt} aria-label="Weitere offene Veranstaltungen">
          <div className={styles.liste}>
            <KlickZeile
              className={styles.klappZeile}
              pfeil={auf ? 'auf' : 'zu'}
              ariaExpanded={auf}
              onClick={() => setAuf((x) => !x)}
            >
              <span className={styles.name}>Weitere offene Veranstaltungen ({weitere.length})</span>
            </KlickZeile>
          </div>
          {auf && (
            <ul className={styles.liste}>
              {weitere.map((v) => (
                <Zeile key={v.id} v={v} onAnmelden={onAnmelden} />
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
