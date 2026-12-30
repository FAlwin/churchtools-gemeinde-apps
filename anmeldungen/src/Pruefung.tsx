import { Pruefliste, type PruefAbschnitt } from '@ui/einrichtung/Pruefliste';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import {
  ANMELDUNGEN_ANLEITUNG,
  VORGABEN_PUNKT,
  abschnittVon,
  type Abschnitt,
} from '@shared/anmeldung/einrichtungSoll';
import { NIEMAND_ANMELDEN, OHNE_ANMELDEN } from '@shared/anmeldung/anmeldenSoll';
import { FRAGE_ANMELDEN, FRAGE_NEUE_PERSONEN, FRAGE_TEAMS, FRAGE_ZUGRIFF } from './Assistent';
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
    id: 'teams',
    titel: 'Welche Teams bieten Veranstaltungen an?',
    text: 'Geprüft werden die Teams, die ihr hier ausgewählt habt.',
    frage: FRAGE_TEAMS,
  },
  {
    id: 'neuePersonen',
    titel: 'Was bekommen neue Personen?',
    text: 'Ohne diese Angaben nimmt ChurchTools keine Anmeldung an.',
    frage: FRAGE_NEUE_PERSONEN,
  },
  {
    id: 'anmelden',
    titel: 'Wer darf sich mit eigenem Zugang anmelden?',
    text: 'Die Seite „Anmelden“ für alle mit Zugang zu ChurchTools und die Einladung dorthin.',
    frage: FRAGE_ANMELDEN,
  },
  {
    id: 'gruppenart',
    titel: 'Gruppentyp',
    text: 'Daran erkennt die Erweiterung Veranstaltungen mit Anmeldung.',
  },
  {
    id: 'nachweise',
    titel: 'Nachweise',
    text: 'Zum Beispiel das Führungszeugnis. Geprüft werden alle Nachweis-Arten, die du sehen darfst.',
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
  const { daten, statt, neu } = useLadenMitWarten((lauf) => ladePruefung(lauf), [], {
    text: 'Wird geprüft …',
    fehlerText: (text) => `Nicht prüfbar: ${text}`,
  });
  if (!daten) return statt;
  const { befunde, ohneAuswahl, vorgabenOffen, ohneAnmelden, anmeldenNiemand } = daten;
  const abschnitte: PruefAbschnitt[] = ABSCHNITTE.map(({ frage, ...a }) => ({
    ...a,
    befunde: befunde.filter((b) => abschnittVon(b.punkt) === a.id),
    onAendern: frage === undefined ? undefined : () => onAssistent(frage),
    // Nicht installiert oder für niemanden ausgewählt ist kein Mangel – aber gesagt gehört es: Die Altersgruppe allein sähe
    // sonst nach „alles fertig“ aus.
    ...(a.id === 'anmelden' && ohneAnmelden && { text: OHNE_ANMELDEN, leer: null }),
    ...(a.id === 'anmelden' && anmeldenNiemand && { text: `${a.text} ${NIEMAND_ANMELDEN}` }),
  }))
    // Ohne den Gruppentyp „Nachweis“ nutzt die Gemeinde keine Nachweise – dann steht hier auch nichts davon.
    .filter((a) => a.id !== 'nachweise' || a.befunde.length > 0);
  // „Beheben …“ geht gleich zur Vorschau – außer es fehlt eine Antwort: Wurde nie (fertig) eingerichtet, wer Zugriff bekommt;
  // fehlt eine Angabe für neue Personen, diese.
  const vorgabenFragen =
    vorgabenOffen && befunde.some((b) => b.punkt.id === VORGABEN_PUNKT && b.stand.art === 'fehlt');
  const beheben = daten.neu ? FRAGE_ZUGRIFF : vorgabenFragen ? FRAGE_NEUE_PERSONEN : null;
  return (
    <Pruefliste
      abschnitte={abschnitte}
      ablagen={daten.ablagen}
      onBeheben={() => onAssistent(beheben)}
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
