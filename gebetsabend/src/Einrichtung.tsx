import { StandZeichen } from '@ui/einrichtung/StandZeichen';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { einrichtungsStand } from '@shared/gebetsabend/einrichten';
import { angefangen } from './angefangen';
import type { Start } from './start';
import styles from './Einrichtung.module.scss';

interface Props {
  start: Start;
  /** Den Assistenten öffnen. */
  onEinrichten: () => void;
}

/**
 * **Noch nicht eingerichtet** (ER-2). Wer Kategorien anlegen UND Berechtigungen verwalten darf, richtet hier mit dem
 * Assistenten ein; wem eines davon fehlt, erfährt welches; alle anderen sehen den Hinweis. Ist alles da, zeigt die Seite
 * statt dieser Karte das Zuhören (`App.tsx`).
 */
export function Einrichtung({ start, onEinrichten }: Props) {
  const stand = einrichtungsStand(start.einrichtung, start.darfAnlegen, start.verwalten);
  return (
    <section className={styles.karte} aria-labelledby="einrichtung-titel">
      <h2 id="einrichtung-titel">
        {stand === 'einrichten'
          ? 'Gemeinde-Stream einrichten'
          : stand === 'rechtFehlt'
            ? 'Dir fehlt noch ein Recht'
            : 'Gemeinde-Stream'}
      </h2>
      {stand === 'einrichten' && (
        <>
          <p>
            Du beantwortest zwei Fragen zu den Personen und eine zum Kalender. Danach siehst du jede
            Änderung, bevor etwas in ChurchTools gespeichert wird.
          </p>
          <div className={styles.knoepfe}>
            <FensterKnopf onClick={onEinrichten}>
              {angefangen(start) ? 'Weiter einrichten' : 'Einrichten'}
            </FensterKnopf>
          </div>
        </>
      )}
      {stand === 'rechtFehlt' && (
        <>
          <p>Zum Einrichten brauchst du in ChurchTools zwei Rechte:</p>
          <ul className={styles.rechte}>
            <li>
              <StandZeichen stand={start.darfAnlegen ? 'ok' : 'warn'} />
              Kategorien erstellen
            </li>
            <li>
              <StandZeichen stand={start.verwalten ? 'ok' : 'warn'} />
              Berechtigungen verwalten
            </li>
          </ul>
          <p className={styles.leise}>
            {start.verwalten
              ? '„Kategorien erstellen“ kannst du dir in ChurchTools unter Administration, Berechtigungen selbst geben. Öffne danach diese Seite neu.'
              : 'Bitte jemanden, der Berechtigungen vergeben darf, den Gemeinde-Stream einmal zu öffnen.'}
          </p>
        </>
      )}
      {stand === 'fehlt' && (
        <p>
          Der Gemeinde-Stream ist noch nicht eingerichtet, oder dir fehlt das Recht dazu. Bitte
          wende dich an die Verwaltung deiner Gemeinde.
        </p>
      )}
    </section>
  );
}

/** Schmale Karte über der laufenden Seite, wenn die Einrichtung angefangen, aber nicht zu Ende ist. */
export function NochNichtFertig({ onEinrichten }: { onEinrichten: () => void }) {
  return (
    <section className={styles.schmal}>
      <p>Die Einrichtung ist noch nicht fertig.</p>
      <FensterKnopf art="zweit" onClick={onEinrichten}>
        Weiter einrichten
      </FensterKnopf>
    </section>
  );
}
