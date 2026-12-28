import type { ReactNode } from 'react';
import { ctBasis } from '@ui/ct/basis';
import { ohneDienste, type Start } from './start';
import styles from './Startseite.module.scss';

/** Events › Stammdaten in ChurchTools: Dienstkategorien und Dienste (gemessen 27.12.2026). */
export const STAMMDATEN_ADRESSE = () => `${ctBasis()}/?q=churchservice#MaintainView/`;

function Karte({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <section className={styles.karte} aria-labelledby="nichts-zu-planen">
      <div className={styles.kopf}>
        <h2 id="nichts-zu-planen">{titel}</h2>
      </div>
      <div className={styles.erklaerung}>{children}</div>
    </section>
  );
}

/** Für Admins: In ChurchTools fehlen noch Dienstkategorien oder Dienste – mit dem Weg dorthin (ER-3). */
export function NochKeineDienste() {
  return (
    <Karte titel="Noch keine Dienste in ChurchTools">
      <p>
        Der Dienstplaner zeigt die Dienste, die ihr in ChurchTools angelegt habt. Dort fehlen noch
        Dienstkategorien oder Dienste.
      </p>
      <p>
        Leg zuerst eine Dienstkategorie an, zum Beispiel „Technik“, und dann ihre Dienste. Gib jedem
        Dienst die Gruppe, aus der er besetzt wird.
      </p>
      <p>
        <a href={STAMMDATEN_ADRESSE()} target="_blank" rel="noreferrer">
          Stammdaten der Events in ChurchTools öffnen
        </a>
      </p>
    </Karte>
  );
}

/**
 * **`#/planen` ohne Planungsrecht** (ER-3, Entscheidung Alwin 26.12.2026): sagt, was fehlt, statt still zur Startseite zu
 * springen. Nur bei diesem Link – auf der Startseite steht davon nichts, denn Mitarbeitende sollen nicht planen müssen.
 */
export function NichtsZuPlanen({ start }: { start: Start }) {
  if (ohneDienste(start))
    return start.verwalten === true ? (
      <NochKeineDienste />
    ) : (
      <Karte titel="Hier ist noch nichts zu planen">
        <p>
          Du siehst keine Dienste. Entweder sind in ChurchTools noch keine angelegt, oder dir fehlt
          das Recht, sie zu sehen. Bitte wende dich an die Verwaltung deiner Gemeinde.
        </p>
      </Karte>
    );
  return (
    <Karte titel="Du kannst hier noch nichts planen">
      <p>Planen darf in ChurchTools, wer eines davon hat:</p>
      <ul>
        <li>die Leitung der Gruppe, aus der ein Dienst besetzt wird</li>
        <li>
          das Recht „Dienste einzelner Dienstkategorien bearbeiten“ für die eigene Dienstgruppe
        </li>
      </ul>
      <p>
        Möchtest du planen, wende dich an die Verwaltung deiner Gemeinde. Deine eigenen Dienste
        findest du unter „Dienste“.
      </p>
    </Karte>
  );
}
