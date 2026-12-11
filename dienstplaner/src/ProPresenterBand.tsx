import { useEffect, useState } from 'react';
import { KopfKnopf } from '@ui/bedienung/KopfKnopf';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { ConfirmDialog } from '@ui/fenster/ConfirmDialog';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { ctJetzt } from '@ui/ct/verbindung';
import { Icon } from '@ui/icons/icons';
import { bandKnopf, bandStand, bandZuruecknehmen } from '@shared/propresenter/anzeige';
import { ladePpAblage, ppAuftragGeben, ppAuftragZuruecknehmen } from './ladePropresenter';
import {
  BAND_KNOPF,
  BAND_ZURUECKNEHMEN,
  bandText,
  RUECKFRAGE_WARNUNG,
  rueckfrageSatz,
} from './propresenterTexte';
import { BAND_TAKT_UNTERWEGS_MS } from './ppBand';
import { usePpAblage } from './usePpAblage';
import styles from './ProPresenterBand.module.scss';

/**
 * **Band „In ProPresenter aktualisieren“** (A17-3, Entwurf Teil 4) – in der Live-Ansicht (Takt 10 s) und über dem Ablauf der
 * Termin-Ansicht (Takt 30 s), nie in der Matrix. Pausiert die Brücke den Abgleich (Live läuft), meldet sie, was noch nicht in
 * ProPresenter ist; der Knopf gibt dann den Auftrag, die Playlist trotzdem anzugleichen – nach einer Rückfrage mit genau den
 * Zeilen, die die Brücke gemeldet hat (nachgebaut wird hier nichts).
 *
 * **Nur, wer handeln darf, sieht und liest es** (`an`): Steuer-Recht für die Live-Agenda oder Planer. Für alle anderen wird
 * nichts abgefragt. Geschrieben wird nie automatisch wiederholt; ein Fehler steht unter dem Band.
 */
export function ProPresenterBand({
  an,
  terminId,
  wer,
  zeitzone,
  taktMs,
  className,
  lesen = ladePpAblage,
  geben = ppAuftragGeben,
  zuruecknehmen = ppAuftragZuruecknehmen,
}: {
  /** Lesen und zeigen – nur für die, die handeln dürfen, und nur dort, wo das Band hingehört. */
  an: boolean;
  terminId: number;
  wer: { personId: number; name: string };
  zeitzone: string;
  taktMs: number;
  className?: string;
  /** Nur für Tests. */
  lesen?: typeof ladePpAblage;
  geben?: typeof ppAuftragGeben;
  zuruecknehmen?: typeof ppAuftragZuruecknehmen;
}) {
  const [schnell, setSchnell] = useState(false);
  const { ablage, uebernehmen } = usePpAblage(an, schnell ? BAND_TAKT_UNTERWEGS_MS : taktMs, lesen);
  const [frage, setFrage] = useState(false);
  const [arbeitet, setArbeitet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const jetzt = ablage ? Math.max(ablage.jetzt, ctJetzt()) : 0;
  const stand = ablage ? bandStand(ablage.werte, terminId, jetzt) : { art: 'keins' as const };
  const unterwegs = stand.art === 'unterwegs';
  useEffect(() => {
    setSchnell(unterwegs);
  }, [unterwegs]);

  const text = an ? bandText(stand, zeitzone, jetzt) : null;
  if (!text) return null;

  const ausfuehren = async (was: () => Promise<Awaited<ReturnType<typeof lesen>>>) => {
    setArbeitet(true);
    setFehler(null);
    try {
      uebernehmen(await was());
      setFrage(false);
    } catch (e) {
      setFrage(false);
      setFehler(fehlerMeldung(e).text);
    } finally {
      setArbeitet(false);
    }
  };

  const offen = stand.art === 'offen' ? stand.offen : [];
  const rechner =
    stand.art === 'offen' ? stand.rechner : stand.art === 'fehlgeschlagen' ? [stand.rechner] : [];

  return (
    <div className={className}>
      <div className={`${styles.band} ${styles[text.ton]}`} role="status" aria-label="ProPresenter">
        <span className={styles.text}>
          <b>{text.titel}</b>
          {text.rest}
          <small>{text.unter}</small>
        </span>
        {bandKnopf(stand) && (
          <KopfKnopf
            onClick={() => setFrage(true)}
            label={BAND_KNOPF}
            symbol={<Icon name="refresh" size={16} />}
            wortAmHandy
            disabled={arbeitet}
          />
        )}
        {bandZuruecknehmen(stand) && (
          <TextKnopf
            onClick={() => void ausfuehren(() => zuruecknehmen(terminId))}
            disabled={arbeitet}
          >
            {BAND_ZURUECKNEHMEN}
          </TextKnopf>
        )}
      </div>
      {fehler && (
        <p className={styles.fehler} role="alert">
          {fehler}
        </p>
      )}
      {frage && (
        <ConfirmDialog
          title="In ProPresenter aktualisieren?"
          message={rueckfrageSatz(rechner, offen.length > 0)}
          confirmLabel="Aktualisieren"
          harmlos
          beschaeftigt={arbeitet}
          onConfirm={() => void ausfuehren(() => geben(terminId, wer))}
          onCancel={() => setFrage(false)}
        >
          {offen.length > 0 && (
            <ul className={styles.liste}>
              {offen.map((z) => (
                <li key={z}>{z}</li>
              ))}
            </ul>
          )}
          <p className={styles.warnung}>{RUECKFRAGE_WARNUNG}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
