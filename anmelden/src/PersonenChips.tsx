import { PersonBild } from '@ui/bedienung/PersonBild';
import { initialenAus } from '@shared/organigramm/mitglieder';
import type { AnmeldePerson } from '@shared/anmeldung/offene';
import styles from './App.module.scss';

/**
 * **„Für wen?“** – die Personen, die man anmelden darf (`signUpPersons`, das entscheidet ChurchTools). Nur Anzeige:
 * Die Auswahl kommt mit dem Anmelden in L2, bis dahin sind es keine Knöpfe. Ohne Personen steht hier nichts.
 */
export function PersonenChips({ personen }: { personen: AnmeldePerson[] }) {
  if (personen.length === 0) return null;
  return (
    <section className={styles.abschnitt} aria-labelledby="fuer-wen">
      <h2 id="fuer-wen" className={styles.ueberschrift}>
        Für wen?
      </h2>
      <ul className={styles.personen}>
        {personen.map((p) => (
          <li key={p.id} className={styles.person}>
            <PersonBild name={p.name} bild={null} initialen={initialenAus(p.name)} groesse={28} />
            <span>{p.name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
