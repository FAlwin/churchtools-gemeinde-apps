import { useState } from 'react';
import { LeisesPlus } from '@ui/bedienung/LeisesPlus';
import { FarbWahl } from '@ui/bedienung/FarbWahl';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { Icon } from '@ui/icons/icons';
import type { EinteilungsGruppe, FuerWen } from '@shared/anmeldung/einteilung';
import { namenFehler, verschoben } from '@shared/anmeldung/einteilungSicht';
import { KEINE_GRUPPEN } from './einteilungAnschluss';
import { GRUPPEN_FARBEN, gruppenFarbeAus } from './einteilungFarben';
import { personenText } from './einteilungTexte';
import styles from './EinteilungFenster.module.scss';

const HEIKEL =
  'Bitte keine heiklen Namen: Gruppennamen lassen sich bei öffentlichen Veranstaltungen von außen abrufen.';
const FEHLER = {
  leer: 'Bitte gib einen Namen ein.',
  doppelt: 'Diesen Namen gibt es schon.',
};
const FUER: { wert: FuerWen; text: string }[] = [
  { wert: 'alle', text: 'für alle' },
  { wert: 'ma', text: 'nur Mitarbeiter' },
];

/** Reiter „Gruppen“: Name, Farbe, Reihenfolge, für wen. */
export function GruppenBearbeiten({
  gruppen,
  onGruppen,
  neueZeile,
  frisch,
  verwaist,
}: {
  gruppen: EinteilungsGruppe[];
  onGruppen: (gruppen: EinteilungsGruppe[]) => void;
  neueZeile: () => EinteilungsGruppe;
  /** Die Zeile, mit der das Fenster aufging. */
  frisch: string | null;
  /** So viele Personen haben danach keine Gruppe mehr. */
  verwaist: number;
}) {
  /** Die frische Zeile: Dort steht der Cursor, und bis zum ersten Buchstaben meckert sie nicht. */
  const [fokus, setFokus] = useState(frisch);
  const fehler = namenFehler(gruppen);
  const aendern = (key: string, teil: Partial<EinteilungsGruppe>) =>
    onGruppen(gruppen.map((g) => (g.key === key ? { ...g, ...teil } : g)));

  return (
    <>
      {gruppen.map((g, i) => {
        const name = g.name.trim() || `Gruppe ${i + 1}`;
        const f = fehler[i] === 'leer' && g.key === fokus ? null : fehler[i];
        return (
          <div key={g.key} className={styles.gruppe}>
            <FarbWahl
              farben={GRUPPEN_FARBEN}
              wert={g.farbe}
              name={name}
              onWahl={(farbe) => aendern(g.key, { farbe })}
            />
            <input
              className={styles.feld}
              aria-label={`Name der Gruppe ${i + 1}`}
              aria-invalid={f !== null}
              aria-describedby={f ? `gruppe-${g.key}-fehler` : undefined}
              placeholder="Name der Gruppe"
              value={g.name}
              autoFocus={g.key === fokus}
              onChange={(e) => {
                setFokus(null);
                aendern(g.key, { name: e.target.value });
              }}
            />
            <select
              className={styles.fuer}
              aria-label={`Für wen ist ${name}?`}
              value={g.fuer}
              onChange={(e) => aendern(g.key, { fuer: e.target.value as FuerWen })}
            >
              {FUER.map((x) => (
                <option key={x.wert} value={x.wert}>
                  {x.text}
                </option>
              ))}
            </select>
            <span className={styles.zeilenKnoepfe}>
              <ZeilenKnopf
                label={`${name} nach oben`}
                disabled={i === 0}
                onClick={() => onGruppen(verschoben(gruppen, i, -1))}
              >
                <Icon name="chev-up" size={16} />
              </ZeilenKnopf>
              <ZeilenKnopf
                label={`${name} nach unten`}
                disabled={i === gruppen.length - 1}
                onClick={() => onGruppen(verschoben(gruppen, i, 1))}
              >
                <Icon name="chev-down" size={16} />
              </ZeilenKnopf>
              <ZeilenKnopf
                label={`${name} löschen`}
                onClick={() => onGruppen(gruppen.filter((x) => x.key !== g.key))}
              >
                <Icon name="trash" size={16} />
              </ZeilenKnopf>
            </span>
            {f && (
              <small id={`gruppe-${g.key}-fehler`} className={styles.fehler}>
                {FEHLER[f]}
              </small>
            )}
          </div>
        );
      })}
      <LeisesPlus
        label="Gruppe"
        onClick={() => {
          const neu = neueZeile();
          onGruppen([...gruppen, neu]);
          setFokus(neu.key);
        }}
      />
      {verwaist > 0 && (
        <p role="status">
          {personenText(verwaist)} {verwaist === 1 ? 'hat' : 'haben'} danach keine Gruppe.
        </p>
      )}
      <p className={styles.leise}>
        „nur Mitarbeiter“ passt für Küche, Technik oder Fahrdienst: Die Gruppe zählt bei der Größe
        der übrigen nicht mit.
      </p>
      <p className={styles.leise}>{HEIKEL}</p>
    </>
  );
}

export function GruppenAnsehen({ gruppen }: { gruppen: EinteilungsGruppe[] }) {
  return (
    <>
      <p>{KEINE_GRUPPEN}</p>
      <ul className={styles.ansehen}>
        {gruppen.map((g) => (
          <li key={g.key}>
            <span className={styles.punkt} style={{ background: gruppenFarbeAus(g.farbe).wert }} />
            {g.name}
            {g.fuer === 'ma' && <span className={styles.leise}>nur Mitarbeiter</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
