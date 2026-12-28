import { useState } from 'react';
import { gesamtStand } from '@shared/ct/einrichtung';
import { ABLAGEN, abschnittVon, type Abschnitt } from '@shared/musik/einrichtungSoll';
import { EinrichtungsFenster } from '@ui/einrichtung/EinrichtungsFenster';
import { einrichtungsMeldung } from '@ui/einrichtung/meldung';
import { Pruefliste } from '@ui/einrichtung/Pruefliste';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { ladePruefung, pruefen, zugangGeben, type PruefStand } from '../../services/ctEinrichtung';
import type { Pruefergebnis } from '../../hooks/useEinrichtung';
import { Assistent } from './Assistent';
import { WeitereRechte } from './WeitereRechte';
import styles from './Einrichtung.module.scss';

const ABSCHNITTE: { id: Abschnitt; titel: string; text: string; schritt?: number }[] = [
  {
    id: 'nutzer',
    titel: 'Wer nutzt die App?',
    text: 'Alle mit diesem Status können die App öffnen.',
    schritt: 0,
  },
  {
    id: 'team',
    titel: 'Team-Notizen',
    text: 'Diese Personen teilen ihre Anmerkungen und sehen die der anderen.',
    schritt: 1,
  },
  {
    id: 'verwaltung',
    titel: 'Verwaltung',
    text: 'Damit du die Einstellungen der Gemeinde ändern kannst. Andere Admins öffnen dafür selbst diese Seite.',
  },
  { id: 'ablagen', titel: 'Ablagen', text: 'Hier speichert die App in ChurchTools.' },
];

type Ansicht =
  | { art: 'pruefung' }
  | { art: 'assistent'; schritt: number | null }
  | { art: 'zugang' };

/** Nicht prüfbar ist weder in Ordnung noch offen. */
function ergebnisVon(d: PruefStand): Pruefergebnis {
  if (d.art === 'ohneAuswahl') return null;
  if (d.art !== 'liste') return 'offen';
  const { art } = gesamtStand(d.befunde);
  return art === 'nichtPruefbar' ? null : art;
}

interface Props {
  onSchliessen: () => void;
  /** Etwas wurde (vielleicht) geschrieben – Einstellungen und Rechte neu laden. */
  onGeaendert: () => void;
  /** Das Ergebnis jeder Prüfung, für das Etikett in der Zeile. */
  onGeprueft: (ergebnis: Pruefergebnis) => void;
}

/**
 * **Einstellungen › Verwaltung › Einrichtung** (ER-5a, nur in der ChurchTools-Erweiterung, nur für Admins): die Prüfliste,
 * und von dort der Assistent. Wird nachgeladen – die übrige App braucht nichts davon.
 */
export default function Einrichtung({ onSchliessen, onGeaendert, onGeprueft }: Props) {
  const [ansicht, setAnsicht] = useState<Ansicht>({ art: 'pruefung' });
  const { daten, statt, neu } = useLadenMitWarten(
    (lauf) =>
      ladePruefung(lauf).then(
        (d) => {
          onGeprueft(ergebnisVon(d));
          return d;
        },
        (e: unknown) => {
          onGeprueft(null);
          throw e;
        },
      ),
    // Bei jeder Rückkehr zur Prüfliste frisch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
    { text: 'Wird geprüft …', fehlerText: (text) => `Nicht prüfbar: ${text}` },
  );

  const zurueck = (gelaufen: boolean) => {
    setAnsicht({ art: 'pruefung' });
    if (gelaufen) onGeaendert();
    neu();
  };

  if (ansicht.art === 'assistent')
    return (
      <Assistent
        schritt={ansicht.schritt}
        ergaenzen={daten?.art === 'liste' || daten?.art === 'ohneAuswahl'}
        // Vor dem ersten Einrichten gibt es dahinter nichts zu sehen: Schließen heißt dann „später“.
        onSchliessen={(gelaufen) =>
          daten?.art === 'neu' && !gelaufen ? onSchliessen() : zurueck(gelaufen)
        }
        onFertig={() => zurueck(true)}
      />
    );
  if (ansicht.art === 'zugang' && daten?.art === 'zugang')
    return (
      <EinrichtungsFenster
        titel="Rechte geben"
        fertigTitel="Du hast jetzt die Rechte"
        fertigKnopf="Weiter"
        fertigWeg="Einstellungen, Verwaltung"
        schritte={[]}
        punkte={[daten.punkt]}
        ablagen={ABLAGEN}
        pruefen={(p, lauf) => pruefen(p, [], lauf)}
        ausfuehren={(p, _ab, fertig, _voll, lauf) => zugangGeben(p, fertig, lauf)}
        meldung={einrichtungsMeldung}
        onSchliessen={zurueck}
        onFertig={() => zurueck(true)}
      />
    );
  return (
    <Sheet title="Einrichtung" mittel knoepfe={null} onClose={onSchliessen}>
      {daten ? (
        <Inhalt
          stand={daten}
          onAssistent={(schritt) => setAnsicht({ art: 'assistent', schritt })}
          onZugang={() => setAnsicht({ art: 'zugang' })}
          onNeu={neu}
        />
      ) : (
        statt
      )}
    </Sheet>
  );
}

function Inhalt({
  stand,
  onAssistent,
  onZugang,
  onNeu,
}: {
  stand: PruefStand;
  onAssistent: (schritt: number | null) => void;
  onZugang: () => void;
  onNeu: () => void;
}) {
  if (stand.art === 'liste')
    return (
      <Pruefliste
        abschnitte={ABSCHNITTE.map(({ id, titel, text, schritt }) => ({
          id,
          titel,
          text,
          befunde: stand.befunde.filter((b) => abschnittVon(b.punkt) === id),
          onAendern: schritt === undefined ? undefined : () => onAssistent(schritt),
        }))}
        ablagen={ABLAGEN}
        onBeheben={() => onAssistent(null)}
        onNeu={onNeu}
      >
        <WeitereRechte />
      </Pruefliste>
    );
  if (stand.art === 'neu' && !stand.darfAnlegen)
    return (
      <div className={styles.inhalt}>
        <p>
          Dir fehlt in ChurchTools bei der Musik App das Recht „Kategorien erstellen“. Ohne das kann
          die App ihre Ablagen nicht anlegen.
        </p>
        <p className={styles.leise}>
          Du kannst es dir in ChurchTools unter Administration, Berechtigungen selbst geben. Prüfe
          danach erneut.
        </p>
        <FensterKnopf onClick={onNeu}>Erneut prüfen</FensterKnopf>
      </div>
    );
  if (stand.art === 'zugang')
    return (
      <div className={styles.inhalt}>
        <p>
          Die Musik App ist in ChurchTools schon eingerichtet. Dir fehlen aber Rechte an ihren
          Einstellungen.
        </p>
        <p className={styles.leise}>
          Bis dahin siehst du hier vielleicht nur die Vorgaben und kannst nichts speichern.
        </p>
        <FensterKnopf onClick={onZugang}>Rechte geben …</FensterKnopf>
      </div>
    );
  const [text, leise, knopf] = {
    neu: [
      'Die Musik App ist in ChurchTools noch nicht eingerichtet.',
      'Du beantwortest zwei kurze Fragen. Danach siehst du jede Änderung, bevor etwas gespeichert wird.',
      'Einrichten …',
    ],
    angefangen: [
      'Die Einrichtung ist noch nicht fertig.',
      'Deine Antworten sind gespeichert.',
      'Weiter einrichten …',
    ],
    ohneAuswahl: [
      'Die Musik App läuft schon.',
      'Lege fest, wer sie nutzt. Dann kann sie prüfen, ob alle die nötigen Rechte haben.',
      'Auswahl festlegen …',
    ],
  }[stand.art];
  return (
    <div className={styles.inhalt}>
      <p>{text}</p>
      <p className={styles.leise}>{leise}</p>
      <FensterKnopf onClick={() => onAssistent(0)}>{knopf}</FensterKnopf>
    </div>
  );
}
