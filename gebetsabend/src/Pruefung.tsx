import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { useLaden } from '@ui/ct/useLaden';
import { Pruefliste, type PruefAbschnitt } from '@ui/einrichtung/Pruefliste';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { abschnittVon, type Abschnitt } from '@shared/gebetsabend/einrichtungSoll';
import { KATEGORIEN } from '@shared/gebetsabend/einrichten';
import { ladePruefung } from './einrichtungDaten';
import type { Start } from './start';
import styles from './EinstellungenFenster.module.scss';

const ABSCHNITTE: { id: Abschnitt; titel: string; text: string; schritt: number | null }[] = [
  {
    id: 'ablagen',
    titel: 'Ablagen',
    text: 'Hier speichert der Gemeinde-Stream seine Daten in ChurchTools.',
    schritt: null,
  },
  {
    id: 'zuhoeren',
    titel: 'Wer darf zuhören?',
    text: 'Alle mit diesem Status sehen den Gemeinde-Stream im Menü.',
    schritt: 0,
  },
  {
    id: 'technik',
    titel: 'Wer startet die Übertragung?',
    text: 'Diese Personen dürfen starten, beenden und die Einstellungen ändern.',
    schritt: 1,
  },
  {
    id: 'kalender',
    titel: 'Wann wird übertragen?',
    text: 'Daraus nimmt die Seite den nächsten Termin.',
    schritt: 2,
  },
];

/** Die Prüfliste im Einstellungen-Fenster: geprüft wird erst hier, frisch bei jedem Öffnen. */
export function Pruefung({
  start,
  onAssistent,
}: {
  start: Start;
  onAssistent: (schritt: number | null) => void;
}) {
  // Ohne `behalten`: Scheitert „Neu prüfen“, darf kein altes „Eingerichtet“ stehen bleiben.
  const { stand, neu } = useLaden(() => ladePruefung(start), [start]);
  if (stand.art === 'fehler')
    return (
      <CenterMessage icon="warnung" text={`Nicht prüfbar: ${stand.fehler.text}`} onRetry={neu} />
    );
  if (stand.art !== 'fertig') return <CenterMessage loading text="Wird geprüft …" />;
  if (stand.daten.art === 'keine')
    return (
      <div className={styles.felder}>
        <p>Es läuft schon, hier ist noch keine Auswahl gespeichert.</p>
        <p className={styles.leise}>
          Lege fest, wer zuhört und wer überträgt – dann kann die App die Rechte prüfen.
        </p>
        <FensterKnopf onClick={() => onAssistent(0)}>Auswahl festlegen</FensterKnopf>
      </div>
    );
  const { befunde, hinweise } = stand.daten;
  const abschnitte: PruefAbschnitt[] = ABSCHNITTE.map((a) => ({
    id: a.id,
    titel: a.titel,
    text: a.text,
    befunde: befunde.filter((b) => abschnittVon(b.punkt) === a.id),
    onAendern: a.schritt === null ? undefined : () => onAssistent(a.schritt),
  }));
  return (
    <Pruefliste
      abschnitte={abschnitte}
      ablagen={KATEGORIEN}
      onBeheben={() => onAssistent(null)}
      onNeu={neu}
    >
      {hinweise.map((h) => (
        <p key={h} className={styles.leise}>
          {h}
        </p>
      ))}
    </Pruefliste>
  );
}
