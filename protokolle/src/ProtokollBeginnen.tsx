import { useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { fehlerMeldung, type Fehlermeldung } from '@ui/ct/fehlerMeldung';
import { anfangsDokument } from '@shared/protokolle/beginnen';
import type { ProtokollTeil } from '@shared/protokolle/speicher';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import { protokollBeginnen } from './beginnen';
import { useAnfangWahl } from './AnfangWahl';
import { wannLang } from './anzeige';
import styles from './ProtokollBeginnen.module.scss';

/**
 * **Fenster „Protokoll beginnen“** (Bauplan S5-1, Entwurf 7) – für alle, die schreiben dürfen (Leitung, „Schreibt mit“ – W16), bei einer Sitzung ohne Protokoll (oder
 * einer geplanten): eine **Vorlage**, **„Wie letztes Mal“** (Tagesordnung des letzten freigegebenen Protokolls) oder
 * **leer**. Danach öffnet sich das Protokoll im Editor. Hat inzwischen jemand anderes begonnen, sagt das Fenster das
 * und öffnet dessen Protokoll.
 */
export function ProtokollBeginnen({
  sitzung,
  gruppeId,
  modul,
  kategorie,
  mitarbeit,
  protokolle,
  teile,
  ich,
  zeitzone,
  onBegonnen,
  onClose,
  frueher = false,
  zurueck,
}: {
  sitzung: Sitzung;
  gruppeId: number;
  modul: number;
  kategorie: number;
  mitarbeit: number | null;
  protokolle: readonly Sitzung[];
  teile: readonly ProtokollTeil[];
  ich: { person: number; name: string };
  zeitzone: string;
  /** Begonnen (oder schon da) – die Sitzung wird mit diesem Protokoll geöffnet. */
  onBegonnen: (sitzung: string) => void;
  onClose: () => void;
  /**
   * Eine **frühere** Sitzung („Frühere Treffen“, v1.0.1): Das Fenster sagt, womit das Protokoll verknüpft wird und woher
   * die Anwesenheit kommt.
   */
  frueher?: boolean;
  /** „‹“ zurück zur Auswahl im Fenster „Protokoll nachtragen“, aus dem dieses aufging – das Fenster ersetzt jenes. */
  zurueck?: () => void;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<Fehlermeldung | null>(null);
  const [ende, setEnde] = useState<{ sitzung: string; text: string } | null>(null);
  const { laden, anfang, auswahl } = useAnfangWahl({
    modul,
    mitarbeit,
    protokolle,
    teile,
    beginn: sitzung.beginn,
    zeitzone,
  });

  const beginnen = () => {
    const a = anfang();
    if (!a) return;
    setLaeuft(true);
    setFehler(null);
    protokollBeginnen({
      modul,
      kategorie,
      mitarbeit: mitarbeit === null ? null : { modul, kategorie: mitarbeit },
      gruppe: gruppeId,
      sitzung,
      dokument: anfangsDokument(a, () => crypto.randomUUID()),
      von: ich,
    }).then(
      (r) => {
        setLaeuft(false);
        if (r.art === 'schon')
          setEnde({
            sitzung: r.sitzung,
            text: 'Inzwischen hat jemand anderes dieses Protokoll begonnen – deine Wahl wurde nicht übernommen.',
          });
        else if (r.hinweis) setEnde({ sitzung: r.sitzung, text: r.hinweis });
        else onBegonnen(r.sitzung);
      },
      (e: unknown) => {
        setLaeuft(false);
        setFehler(fehlerMeldung(e));
      },
    );
  };

  return (
    <Sheet
      title="Protokoll beginnen"
      onClose={onClose}
      {...(zurueck ? { zurueck, einblenden: false } : {})}
      beschaeftigt={laeuft}
      knoepfe={
        ende ? (
          <FensterKnopf onClick={() => onBegonnen(ende.sitzung)}>Protokoll öffnen</FensterKnopf>
        ) : laden.art === 'fertig' && anfang() ? (
          <FensterKnopf disabled={laeuft} onClick={beginnen}>
            {laeuft ? 'Wird angelegt …' : 'Beginnen'}
          </FensterKnopf>
        ) : null
      }
    >
      <p className={styles.unter}>
        {sitzung.titel} · {wannLang(sitzung.beginn, zeitzone)}
      </p>
      {frueher && !ende && (
        <p className={styles.hinweis}>
          Das Protokoll wird mit{' '}
          {sitzung.termin && sitzung.treffen !== null
            ? 'diesem Termin und dem Gruppentreffen'
            : sitzung.termin
              ? 'diesem Termin'
              : 'diesem Gruppentreffen'}{' '}
          verknüpft.{' '}
          {sitzung.treffen !== null && sitzung.abgeschlossen
            ? 'Das Gruppentreffen ist abgeschlossen – die Anwesenheit steht in ChurchTools fest und wird so übernommen.'
            : sitzung.termin
              ? 'Die Anwesenheit wird aus den Antworten auf die Einladung vorbelegt.'
              : ''}
        </p>
      )}
      {ende && (
        <p className={styles.hinweis} role="status">
          {ende.text}
        </p>
      )}
      {!ende && auswahl(laeuft)}
      {fehler && (
        <p className={styles.fehler} role="alert">
          {fehler.text}
        </p>
      )}
    </Sheet>
  );
}
