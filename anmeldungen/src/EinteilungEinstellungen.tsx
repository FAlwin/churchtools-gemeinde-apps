import { useState } from 'react';
import { Segment } from '@ui/bedienung/Segment';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import {
  gleich,
  type Arbeit,
  type EinteilungsGruppe,
  type PersonenWahl,
} from '@shared/anmeldung/einteilung';
import type { MitarbeiterFrage } from '@shared/anmeldung/einteilungMitarbeiter';
import { freieFarbe, namenFehler, neuerSchluessel } from '@shared/anmeldung/einteilungSicht';
import { GruppenAnsehen, GruppenBearbeiten } from './EinteilungGruppen';
import type { GeladenePerson } from './einteilungLaden';
import { MitarbeiterWaehlen } from './EinteilungPersonen';
import styles from './EinteilungFenster.module.scss';

function zeileNeu(arbeit: Arbeit, gruppen: EinteilungsGruppe[]): EinteilungsGruppe {
  // Jede je benutzte Nummer zählt: auch die aus dem Verlauf und aus diesem Entwurf.
  const staende = [arbeit.basis, arbeit.jetzt, ...arbeit.verlauf].map((s) => s.gruppen);
  return {
    key: neuerSchluessel([...staende, gruppen]),
    name: '',
    farbe: freieFarbe(gruppen),
    fuer: 'alle',
  };
}

export interface Einstellungen {
  gruppen: EinteilungsGruppe[];
  mitarbeiter: PersonenWahl['mitarbeiter'];
}

/**
 * **„Einstellungen“ der Einteilung** (H4): an einem Entwurf; „Übernehmen“ ist EIN Schritt für „Rückgängig“ und gilt wie
 * alles erst mit „Speichern“.
 */
export function EinteilungEinstellungen({
  arbeit,
  personen,
  fragen,
  darf,
  mitNeuer,
  onUebernehmen,
  onClose,
}: {
  arbeit: Arbeit;
  personen: GeladenePerson[];
  fragen: MitarbeiterFrage[];
  /** Darf Gruppen anlegen und ändern. */
  darf: boolean;
  /** Über „+ Gruppe“ geöffnet: gleich mit leerer Zeile. */
  mitNeuer: boolean;
  onUebernehmen: (neu: Einstellungen) => void;
  onClose: () => void;
}) {
  const { jetzt } = arbeit;
  const [frisch] = useState(() => (mitNeuer && darf ? zeileNeu(arbeit, jetzt.gruppen) : null));
  const [anfang] = useState<Einstellungen>(() => ({
    gruppen: frisch ? [...jetzt.gruppen, frisch] : jetzt.gruppen,
    mitarbeiter: jetzt.personen.mitarbeiter,
  }));
  const [teil, setTeil] = useState<'gruppen' | 'personen'>('gruppen');
  const [entwurf, setEntwurf] = useState(anfang);
  const { gruppen, mitarbeiter } = entwurf;
  const namenFehlen = darf && namenFehler(gruppen).some(Boolean);
  const weg = new Set(
    jetzt.gruppen.filter((g) => !gruppen.some((x) => x.key === g.key)).map((g) => g.key),
  );

  return (
    <Sheet
      title="Einstellungen"
      onClose={onClose}
      // Ein Tipp daneben darf nichts verwerfen.
      onHintergrund={gleich(entwurf, anfang) ? onClose : () => undefined}
      mittel
      knoepfe={
        <FensterKnopf
          art="haupt"
          disabled={namenFehlen}
          onClick={() =>
            onUebernehmen({
              gruppen: gruppen.map((g) => ({ ...g, name: g.name.trim() })),
              // Keine Antwort angehakt heißt dasselbe wie keine Frage.
              mitarbeiter: mitarbeiter?.antworten.length ? mitarbeiter : null,
            })
          }
        >
          Übernehmen
        </FensterKnopf>
      }
    >
      <Segment
        className={styles.umschalter}
        ariaLabel="Was einstellen?"
        value={teil}
        onChange={setTeil}
        options={[
          { value: 'gruppen', label: 'Gruppen' },
          { value: 'personen', label: 'Personen' },
        ]}
      />
      {teil === 'personen' ? (
        <>
          <MitarbeiterWaehlen
            fragen={fragen}
            wahl={mitarbeiter}
            personen={personen}
            onWahl={(m) => setEntwurf({ ...entwurf, mitarbeiter: m })}
          />
          {namenFehlen && (
            <p className={styles.fehler} role="alert">
              Unter „Gruppen“ fehlt noch ein Name, oder einer ist doppelt.
            </p>
          )}
        </>
      ) : darf ? (
        <GruppenBearbeiten
          gruppen={gruppen}
          onGruppen={(g) => setEntwurf({ ...entwurf, gruppen: g })}
          neueZeile={() => zeileNeu(arbeit, gruppen)}
          frisch={frisch?.key ?? null}
          verwaist={personen.filter((p) => weg.has(jetzt.zu[p.id])).length}
        />
      ) : (
        <GruppenAnsehen gruppen={gruppen} />
      )}
    </Sheet>
  );
}
