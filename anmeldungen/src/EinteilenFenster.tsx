import { useState } from 'react';
import { Segment } from '@ui/bedienung/Segment';
import { LaufStand } from '@ui/einrichtung/LaufStand';
import { useLauf } from '@ui/einrichtung/useLauf';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { offene } from '@shared/anmeldung/einteilung';
import type { FeldKandidat } from '@shared/anmeldung/einteilungLesen';
import { CT_FELDNAME_MAX } from '@shared/anmeldung/formular';
import { einteilungNeu, feldUebernehmen } from './einteilungAnlegen';
import { fehlerText, personenText } from './einteilungTexte';
import styles from './EinteilungFenster.module.scss';

/** **Eine Einteilung beginnen** (H4): neu anfangen oder ein Feld der Gemeinde übernehmen. */
export function EinteilenFenster({
  veranstaltung,
  kandidaten,
  weitere = false,
  onClose,
  onFertig,
}: {
  veranstaltung: number;
  kandidaten: FeldKandidat[];
  /** Es gibt schon eine. */
  weitere?: boolean;
  onClose: () => void;
  onFertig: (feld: number) => void;
}) {
  const [weg, setWeg] = useState<'neu' | 'feld'>('neu');
  const [name, setName] = useState('');
  const [wahl, setWahl] = useState(kandidaten[0]?.id);
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /** Übernommen, aber nicht alle zugeordnet – das muss gesagt werden, bevor es weitergeht. */
  const [teil, setTeil] = useState<{ feld: number; drin: number; warum: string | null } | null>(
    null,
  );
  const { anzeige, starten, anhalten } = useLauf();
  const k = kandidaten.find((x) => x.id === wahl);

  async function los() {
    setArbeitet(true);
    setFehler(null);
    try {
      if (weg === 'neu') return onFertig(await einteilungNeu(veranstaltung, name));
      const { feld, ausgang } = await feldUebernehmen(veranstaltung, k!, starten());
      if (!ausgang || (ausgang.fehler === null && offene(ausgang.arbeit).anzahl === 0))
        return onFertig(feld);
      setTeil({
        feld,
        drin: Object.keys(ausgang.arbeit.basis.zu).length,
        warum: ausgang.fehler === null ? null : fehlerText(ausgang.fehler),
      });
    } catch (e) {
      setFehler(fehlerText(e));
    }
    setArbeitet(false);
  }

  if (teil)
    return (
      <Sheet
        title="Einteilung angelegt"
        onClose={() => onFertig(teil.feld)}
        knoepfe={
          <FensterKnopf art="haupt" onClick={() => onFertig(teil.feld)}>
            Weiter
          </FensterKnopf>
        }
        cancelLabel={null}
      >
        <p role="alert">
          {personenText(teil.drin)} {teil.drin === 1 ? 'ist' : 'sind'} zugeordnet. Den Rest könnt
          ihr von Hand zuordnen.
        </p>
        {teil.warum && <p className={styles.leise}>{teil.warum}</p>}
      </Sheet>
    );

  return (
    <Sheet
      title={weitere ? 'Weitere Einteilung' : 'Einteilen'}
      onClose={onClose}
      beschaeftigt={arbeitet}
      knoepfe={
        <FensterKnopf
          art="haupt"
          disabled={arbeitet || (weg === 'neu' ? !name.trim() : !k)}
          onClick={() => void los()}
        >
          {weg === 'neu' ? 'Anlegen' : 'Übernehmen'}
        </FensterKnopf>
      }
    >
      {kandidaten.length > 0 && !arbeitet && (
        <Segment
          className={styles.umschalter}
          ariaLabel="Wie beginnen?"
          value={weg}
          onChange={(w) => {
            setWeg(w);
            setFehler(null);
          }}
          options={[
            { value: 'neu', label: 'Neu anfangen' },
            { value: 'feld', label: 'Feld übernehmen' },
          ]}
        />
      )}
      {arbeitet && weg === 'feld' ? (
        <LaufStand anzeige={anzeige} text="Wird übernommen …" onAnhalten={anhalten} />
      ) : weg === 'neu' ? (
        <label className={styles.frage}>
          Wie heißt die Einteilung?
          <input
            className={styles.feld}
            value={name}
            placeholder="z. B. Kleingruppe"
            maxLength={CT_FELDNAME_MAX}
            onChange={(e) => setName(e.target.value)}
          />
          <span className={styles.leise}>Die Gruppen legt ihr danach an.</span>
        </label>
      ) : (
        <>
          <div role="radiogroup" aria-label="Welches Feld?">
            {kandidaten.map((x) => (
              <label key={x.id} className={styles.wahl}>
                <input
                  type="radio"
                  name="einteilung-feld"
                  checked={x.id === wahl}
                  onChange={() => setWahl(x.id)}
                />
                <span>
                  {x.name}
                  <small>
                    {x.gruppen.join(', ')} · {personenText(x.personen)}
                  </small>
                </span>
              </label>
            ))}
          </div>
          {k?.art === 'text' && (
            <p className={styles.leise}>
              Daraus entsteht eine neue Auswahl. Das alte Feld bleibt, wie es ist.
            </p>
          )}
        </>
      )}
      {fehler && (
        <p className={styles.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}
