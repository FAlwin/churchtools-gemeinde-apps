import { useState } from 'react';
import { LeisesPlus } from '@ui/bedienung/LeisesPlus';
import { FarbWahl } from '@ui/bedienung/FarbWahl';
import { ZeilenKnopf } from '@ui/bedienung/ZeilenKnopf';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { Icon } from '@ui/icons/icons';
import { gleich, type Arbeit, type EinteilungsGruppe } from '@shared/anmeldung/einteilung';
import {
  freieFarbe,
  namenFehler,
  neuerSchluessel,
  verschoben,
} from '@shared/anmeldung/einteilungSicht';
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

function neueZeile(arbeit: Arbeit, gruppen: EinteilungsGruppe[]): EinteilungsGruppe {
  // Jede je benutzte Nummer zählt: auch die aus dem Verlauf und aus diesem Entwurf.
  const staende = [arbeit.basis, arbeit.jetzt, ...arbeit.verlauf].map((s) => s.gruppen);
  return {
    key: neuerSchluessel([...staende, gruppen]),
    name: '',
    farbe: freieFarbe(gruppen),
    fuer: 'alle',
  };
}

/** **„Gruppen bearbeiten“** (H4): an einem Entwurf; „Übernehmen“ ist EIN Schritt für „Rückgängig“. */
export function GruppenFenster({
  arbeit,
  anzahl,
  darf,
  mitNeuer,
  onUebernehmen,
  onClose,
}: {
  arbeit: Arbeit;
  /** Personen je Gruppe, Leitung mitgezählt. */
  anzahl: ReadonlyMap<string, number>;
  darf: boolean;
  /** Über „+ Gruppe“ geöffnet: gleich mit leerer Zeile. */
  mitNeuer: boolean;
  onUebernehmen: (gruppen: EinteilungsGruppe[]) => void;
  onClose: () => void;
}) {
  const vorher = arbeit.jetzt.gruppen;
  const [start] = useState(() => (mitNeuer && darf ? neueZeile(arbeit, vorher) : null));
  const [gruppen, setGruppen] = useState(() => (start ? [...vorher, start] : vorher));
  /** Die frische Zeile: Dort steht der Cursor, und bis zum ersten Buchstaben meckert sie nicht. */
  const [fokus, setFokus] = useState(start?.key ?? null);
  const fehler = namenFehler(gruppen);
  const verwaist = vorher
    .filter((g) => !gruppen.some((x) => x.key === g.key))
    .reduce((n, g) => n + (anzahl.get(g.key) ?? 0), 0);

  if (!darf)
    return (
      <Sheet title="Gruppen bearbeiten" onClose={onClose} mittel knoepfe={null} cancelLabel={null}>
        <p>{KEINE_GRUPPEN}</p>
        <ul className={styles.ansehen}>
          {vorher.map((g) => (
            <li key={g.key}>
              <span
                className={styles.punkt}
                style={{ background: gruppenFarbeAus(g.farbe).wert }}
              />
              {g.name}
            </li>
          ))}
        </ul>
      </Sheet>
    );

  const aendern = (key: string, teil: Partial<EinteilungsGruppe>) =>
    setGruppen(gruppen.map((g) => (g.key === key ? { ...g, ...teil } : g)));
  const geaendert = !gleich(gruppen, start ? [...vorher, start] : vorher);

  return (
    <Sheet
      title="Gruppen bearbeiten"
      onClose={onClose}
      // Ein Tipp daneben darf nichts verwerfen.
      onHintergrund={geaendert ? () => undefined : onClose}
      mittel
      knoepfe={
        <FensterKnopf
          art="haupt"
          disabled={fehler.some(Boolean)}
          onClick={() => onUebernehmen(gruppen.map((g) => ({ ...g, name: g.name.trim() })))}
        >
          Übernehmen
        </FensterKnopf>
      }
    >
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
            <ZeilenKnopf
              label={`${name} nach oben`}
              disabled={i === 0}
              onClick={() => setGruppen(verschoben(gruppen, i, -1))}
            >
              <Icon name="chev-up" size={16} />
            </ZeilenKnopf>
            <ZeilenKnopf
              label={`${name} nach unten`}
              disabled={i === gruppen.length - 1}
              onClick={() => setGruppen(verschoben(gruppen, i, 1))}
            >
              <Icon name="chev-down" size={16} />
            </ZeilenKnopf>
            <ZeilenKnopf
              label={`${name} löschen`}
              onClick={() => setGruppen(gruppen.filter((x) => x.key !== g.key))}
            >
              <Icon name="trash" size={16} />
            </ZeilenKnopf>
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
          const neu = neueZeile(arbeit, gruppen);
          setGruppen([...gruppen, neu]);
          setFokus(neu.key);
        }}
      />
      {verwaist > 0 && (
        <p role="status">
          {personenText(verwaist)} {verwaist === 1 ? 'hat' : 'haben'} danach keine Gruppe.
        </p>
      )}
      <p className={styles.leise}>{HEIKEL}</p>
    </Sheet>
  );
}
