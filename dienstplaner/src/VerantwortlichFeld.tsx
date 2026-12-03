import { useEffect, useRef, useState } from 'react';
import { PersonBild } from '@ui/bedienung/PersonBild';
import { PersonenSuche } from '@ui/bedienung/PersonenSuche';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import type { Gefunden } from '@ui/ct/personen';
import { personOhneName } from '@shared/dienstplan/verantwortliche';
import styles from './VerantwortlichFeld.module.scss';

const volleName = (p: { vor: string; nach: string }): string => `${p.vor} ${p.nach}`.trim();

/**
 * **Die Zeile „Verantwortlich“ im Fenster „Termin bearbeiten“** (T3c, Entwurf `termin-bearbeiten-t3.html`): die
 * Verantwortlichen als Kärtchen mit Namen und Kreuz, dazu „+ Person“ – das öffnet die vorhandene Personensuche
 * (`PersonenSuche`, beim Tippen). Das Feld hält keinen eigenen Stand: Liste und Namen kommen vom Fenster, jede Änderung geht
 * über `onWahl`/`onEntfernen` dorthin; gespeichert wird mit dem gemeinsamen „Speichern“.
 */
export function VerantwortlichFeld({
  ids,
  namen,
  deaktiviert,
  onWahl,
  onEntfernen,
}: {
  ids: readonly number[];
  /** Die gelesenen Namen – wer fehlt, steht als „Person {Nummer}“ da. */
  namen: ReadonlyMap<number, string>;
  deaktiviert: boolean;
  onWahl: (p: { id: number; name: string }) => void;
  onEntfernen: (id: number) => void;
}) {
  const [sucht, setSucht] = useState(false);
  // Die Suche steht unten im Fenster: Beim Öffnen rückt sie nach oben, damit die Trefferliste darunter Platz hat und nicht
  // außerhalb des sichtbaren Bereichs aufklappt (Test-Instanz 03.12.2026). Klammern: Chrome 152 gibt bei `scrollIntoView` ein
  // Promise zurück – als Rückgabe des Effekts hielte React es für eine Aufräumfunktion.
  const suche = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (sucht) {
      suche.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
  }, [sucht]);
  const waehlen = (p: Gefunden) => {
    onWahl({ id: p.personId, name: volleName(p) || personOhneName(p.personId) });
    setSucht(false);
  };
  return (
    <div className={styles.feld} role="group" aria-label="Verantwortlich">
      <span className={styles.titel}>Verantwortlich</span>
      <ul className={styles.liste}>
        {ids.length === 0 && !sucht && <li className={styles.leer}>Niemand eingetragen.</li>}
        {ids.map((id) => {
          const name = namen.get(id) ?? personOhneName(id);
          return (
            <li key={id} className={styles.karte}>
              <span>{name}</span>
              <ZeilenKnopf
                label={`${name} entfernen`}
                disabled={deaktiviert}
                onClick={() => onEntfernen(id)}
              >
                <Icon name="x" size={14} stroke={2.4} />
              </ZeilenKnopf>
            </li>
          );
        })}
      </ul>
      {sucht ? (
        <div ref={suche} className={styles.sucheRaum}>
          <PersonenSuche
            beimTippen
            autoFocus
            label="Person suchen"
            klassen={{
              form: styles.hulle,
              feld: styles.suchfeld,
              liste: styles.treffer,
              zeile: styles.vorschlag,
              aktiv: styles.aktiv,
              leer: styles.trefferLeer,
              fehler: styles.fehler,
            }}
            gesperrt={(p) => ids.includes(p.personId)}
            zeile={(p) => (
              <>
                <PersonBild
                  name={volleName(p)}
                  bild={p.bild ?? null}
                  initialen={`${p.vor.charAt(0)}${p.nach.charAt(0)}`.toUpperCase()}
                  groesse={28}
                />
                <span>{volleName(p)}</span>
                {ids.includes(p.personId) && <small>schon eingetragen</small>}
              </>
            )}
            onWahl={waehlen}
          />
        </div>
      ) : (
        <div>
          <TextKnopf onClick={() => setSucht(true)} disabled={deaktiviert}>
            + Person
          </TextKnopf>
        </div>
      )}
    </div>
  );
}
