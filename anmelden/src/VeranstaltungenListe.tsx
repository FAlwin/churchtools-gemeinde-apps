import { Etikett } from '@ui/bedienung/Etikett';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { etikettenAus, kannAnmelden, type OffeneVeranstaltung } from '@shared/anmeldung/offene';
import styles from './App.module.scss';

/**
 * **Die offenen Veranstaltungen** – je Zeile Name, Datum und Ort (`wann`, dieselbe Zeile wie im Formular) und je
 * Person mit Stand ein Etikett („angemeldet“, „angefragt“). „Anmelden“ (L2) öffnet das Fenster – als stiller Knopf in der
 * Zeile (R2: kein gefüllter Knopf in einer Liste); sind alle schon dabei, stehen nur die Etiketten da.
 */
export function VeranstaltungenListe({
  veranstaltungen,
  onAnmelden,
}: {
  veranstaltungen: OffeneVeranstaltung[];
  onAnmelden: (v: OffeneVeranstaltung) => void;
}) {
  return (
    <section className={styles.abschnitt} aria-labelledby="offene">
      <h2 id="offene" className={styles.ueberschrift}>
        Offene Veranstaltungen
      </h2>
      <ul className={styles.liste}>
        {veranstaltungen.map((v) => (
          <li key={v.id} className={styles.zeile}>
            <div className={styles.text}>
              <span className={styles.name}>{v.name}</span>
              <span className={styles.wann}>{v.wann}</span>
            </div>
            <div className={styles.etiketten}>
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
        ))}
      </ul>
    </section>
  );
}
