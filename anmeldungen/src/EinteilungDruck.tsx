import { useMemo, useState } from 'react';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { PdfKnoepfe, PdfStandUndVorschau } from '@ui/teilen/pdfFenster';
import { useGebautesPdf, useStand } from '@ui/teilen/pdfFensterZustand';
import { druckDateiname } from '@shared/anmeldung/druckliste';
import type { EinteilungsStand } from '@shared/anmeldung/einteilung';
import { druckGruppen, fehltAufDemBlatt } from '@shared/anmeldung/einteilungDruck';
import type { EinteilungsPerson } from './einteilungLaden';
import { einteilungPdf, type EinteilungsBlatt } from './einteilungPdf';
import styles from './EinteilungFenster.module.scss';

/** **Die Einteilung drucken** (H4, PR 4b): Übersicht oder je Gruppe ein Blatt. `stand` ist der gespeicherte. */
export function EinteilungDruck({
  name,
  veranstaltung,
  gemeinde,
  stand,
  personen,
  onClose,
}: {
  /** Name der Einteilung. */
  name: string;
  veranstaltung: string;
  gemeinde: string | null;
  stand: EinteilungsStand;
  personen: EinteilungsPerson[];
  onClose: () => void;
}) {
  const [art, setArt] = useState<EinteilungsBlatt['art']>('uebersicht');
  const [mitarbeiter, setMitarbeiter] = useState(true);
  const [kuerzen, setKuerzen] = useState(true);
  const zeit = useStand();
  const gibtEs = personen.some(
    (p) => p.mitarbeiter && stand.gruppen.some((g) => g.key === stand.zu[p.id]),
  );
  const fehlt = fehltAufDemBlatt(stand, personen);

  const blatt = useMemo<EinteilungsBlatt>(
    () => ({
      art,
      gruppen: druckGruppen(stand, personen, { kuerzen, mitarbeiter }),
      titel: veranstaltung,
      untertitel: name,
      gemeinde,
      app: 'Anmeldungen',
      stand: zeit,
    }),
    [art, stand, personen, kuerzen, mitarbeiter, veranstaltung, name, gemeinde, zeit],
  );
  const n = blatt.gruppen.length;
  const { stand: pdf, geladen, setGeladen } = useGebautesPdf(blatt, einteilungPdf);
  const datei = druckDateiname(veranstaltung, name);

  const wahl = (wert: typeof art, text: string, dazu: string) => (
    <label className={styles.wahl}>
      <input
        type="radio"
        name="einteilung-druck"
        checked={art === wert}
        onChange={() => setArt(wert)}
      />
      <span>
        {text}
        <small>{dazu}</small>
      </span>
    </label>
  );

  return (
    <Sheet
      title="Drucken"
      onClose={onClose}
      knoepfe={
        <PdfKnoepfe
          pdf={pdf}
          dateiname={datei}
          onGeladen={() => setGeladen(true)}
          onClose={onClose}
        />
      }
    >
      <div className={styles.druck}>
        <div role="radiogroup" aria-label="Was drucken?">
          {wahl('uebersicht', 'Übersicht', 'Alle Gruppen auf einem Blatt')}
          {wahl('je', 'Je Gruppe ein Blatt', `${n} ${n === 1 ? 'Blatt' : 'Blätter'} zum Aushängen`)}
        </div>
        {gibtEs && (
          <SchalterKnopf an={mitarbeiter} onClick={() => setMitarbeiter(!mitarbeiter)}>
            Mitarbeiter mit drucken
          </SchalterKnopf>
        )}
        <SchalterKnopf an={kuerzen} onClick={() => setKuerzen(!kuerzen)}>
          Nachnamen abkürzen
        </SchalterKnopf>
        {fehlt && <p className={styles.leise}>{fehlt}</p>}
        <PdfStandUndVorschau pdf={pdf} dateiname={datei} geladen={geladen} />
      </div>
    </Sheet>
  );
}
