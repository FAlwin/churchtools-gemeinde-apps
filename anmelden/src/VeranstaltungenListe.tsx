import { Etikett } from '@ui/bedienung/Etikett';
import { etikettenAus, type OffeneVeranstaltung } from '@shared/anmeldung/offene';
import styles from './App.module.scss';

/**
 * **Die offenen Veranstaltungen** – je Zeile Name, Datum und Ort (`wann`, dieselbe Zeile wie im Formular) und je
 * Person mit Stand ein Etikett („angemeldet“, „angefragt“). Nur Anzeige; die Zeile öffnet in L2 das Anmelde-Fenster.
 */
export function VeranstaltungenListe({
  veranstaltungen,
}: {
  veranstaltungen: OffeneVeranstaltung[];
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
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
