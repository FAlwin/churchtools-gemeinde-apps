import { CenterMessage } from '@ui/bedienung/CenterMessage';
import { useLaden } from '@ui/ct/useLaden';
import { Pruefliste, type PruefAbschnitt } from '@ui/einrichtung/Pruefliste';
import {
  ANMELDUNGEN_ANLEITUNG,
  EINRICHTUNG_KATEGORIEN,
  VORGABEN_PUNKT,
  abschnittVon,
  type Abschnitt,
} from '@shared/anmeldung/einrichtungSoll';
import { FRAGE_NEUE_PERSONEN, FRAGE_ZUGRIFF } from './Assistent';
import { ladePruefung } from './einrichtungDaten';
import f from './Formular.module.scss';

const ABSCHNITTE: {
  id: Abschnitt;
  titel: string;
  text: string;
  frage?: number;
  anleitung?: string;
}[] = [
  {
    id: 'ablagen',
    titel: 'Ablagen',
    text: 'Hier speichern die Anmeldungen ihre Einstellungen, Vorlagen und Ansichten in ChurchTools.',
  },
  {
    id: 'zugriff',
    titel: 'Wer arbeitet mit den Anmeldungen?',
    text: 'Eure Auswahl und alle, die „Anmeldungen sehen“ in ChurchTools schon haben.',
    frage: FRAGE_ZUGRIFF,
  },
  {
    id: 'neuePersonen',
    titel: 'Was bekommen neue Personen?',
    text: 'Ohne diese Angaben nimmt ChurchTools keine Anmeldung an.',
    frage: FRAGE_NEUE_PERSONEN,
  },
  {
    id: 'gruppenart',
    titel: 'Gruppentyp',
    text: 'Daran erkennt die Erweiterung Veranstaltungen mit Anmeldung.',
  },
  {
    id: 'formular',
    titel: 'Formular für Gäste',
    text: 'Das prüft die App nur. Einrichten musst du es selbst.',
    anleitung: `${ANMELDUNGEN_ANLEITUNG}#das-formular-für-gäste-voraussetzung`,
  },
];

/** Die Prüfliste der Grundeinrichtung: geprüft wird erst hier, frisch bei jedem Öffnen. Liest nur. */
export function Pruefung({ onAssistent }: { onAssistent: (schritt: number | null) => void }) {
  const { stand, neu } = useLaden(() => ladePruefung(), []);
  if (stand.art === 'fehler')
    return (
      <CenterMessage icon="warnung" text={`Nicht prüfbar: ${stand.fehler.text}`} onRetry={neu} />
    );
  if (stand.art !== 'fertig') return <CenterMessage loading text="Wird geprüft …" />;
  const { befunde, ohneAuswahl, vorgabenOffen } = stand.daten;
  const abschnitte: PruefAbschnitt[] = ABSCHNITTE.map(({ frage, ...a }) => ({
    ...a,
    befunde: befunde.filter((b) => abschnittVon(b.punkt) === a.id),
    onAendern: frage === undefined ? undefined : () => onAssistent(frage),
  }));
  // Fehlt noch eine Angabe für neue Personen, muss „Beheben …“ erst danach fragen – die Vorschau allein könnte nichts tun.
  const fragen =
    vorgabenOffen && befunde.some((b) => b.punkt.id === VORGABEN_PUNKT && b.stand.art === 'fehlt');
  return (
    <Pruefliste
      abschnitte={abschnitte}
      ablagen={EINRICHTUNG_KATEGORIEN}
      onBeheben={() => onAssistent(fragen ? FRAGE_NEUE_PERSONEN : null)}
      onNeu={neu}
    >
      {ohneAuswahl && (
        <p className={f.hinweis}>
          Es ist noch keine Auswahl gespeichert. Geprüft wird, wer die Anmeldungen heute sieht. Mit
          „Ändern …“ legst du fest, wer dazugehören soll.
        </p>
      )}
    </Pruefliste>
  );
}
