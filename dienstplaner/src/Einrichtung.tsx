import { useState } from 'react';
import { useLaden } from '@ui/ct/useLaden';
import { Pruefliste, type PruefAbschnitt } from '@ui/einrichtung/Pruefliste';
import { StandZeichen } from '@ui/einrichtung/StandZeichen';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { useLauf } from '@ui/einrichtung/useLauf';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import {
  ablagenFuer,
  abschnittVon,
  DIENSTPLANER_ANLEITUNG,
  type Abschnitt,
} from '@shared/dienstplan/einrichtungSoll';
import {
  EinrichtungsAssistent,
  FRAGE_DIENSTGRUPPEN,
  FRAGE_MITMACHEN,
  FRAGE_PLANEN,
} from './EinrichtungsAssistent';
import { ladeErstEinrichtung, ladePruefung } from './einrichtungDaten';
import { NochKeineDienste } from './NichtsZuPlanen';
import { ohneDienste, type Start } from './start';
import styles from './Einrichtung.module.scss';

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
    text: 'Hier speichert der Dienstplaner Entwürfe, Antworten und Einstellungen in ChurchTools.',
    frage: FRAGE_DIENSTGRUPPEN,
  },
  {
    id: 'mitmachen',
    titel: 'Wer macht mit?',
    text: 'Diese Rollen sehen ihre Dienste und antworten unter „Verfügbarkeit“.',
    frage: FRAGE_MITMACHEN,
  },
  {
    id: 'planen',
    titel: 'Wer plant?',
    text: 'Diese Rollen sehen auch die Entwürfe und die Personenliste.',
    frage: FRAGE_PLANEN,
  },
  {
    id: 'termine',
    titel: 'Termine sehen',
    text: 'Das prüft die App nur. Ändern musst du es in ChurchTools.',
    anleitung: `${DIENSTPLANER_ANLEITUNG}#geführt-einrichten`,
  },
];

/** Was die App dazu gibt – für die Karte auf der Startseite und die Seite in den Einstellungen dasselbe. */
export interface EinrichtungProps {
  start: Start;
  /** Der letzte Knopf nach der ersten Einrichtung. */
  fertigKnopf: string;
  /** In ChurchTools wurde etwas geändert – die App liest ihre Rechte neu. */
  onGelaufen: () => void;
  /** Zum ersten Mal fertig eingerichtet und bestätigt. */
  onFertigNeu: () => void;
}

/** Der Assistent mit seinem Auf und Zu. Er steht neben der Liste: Sie darf neu laden, ohne ihn zu schließen. */
function useAssistent(p: EinrichtungProps, neu: () => void) {
  const [offen, setOffen] = useState<{ schritt: number | null; neu: boolean } | null>(null);
  const zu = (gelaufen: boolean) => {
    setOffen(null);
    if (!gelaufen) return;
    neu();
    p.onGelaufen();
  };
  return {
    oeffnen: setOffen,
    fenster: offen && (
      <EinrichtungsAssistent
        start={p.start}
        schritt={offen.schritt}
        aendern={!offen.neu}
        fertigKnopf={offen.neu ? p.fertigKnopf : 'Fertig'}
        onSchliessen={zu}
        onFertig={() => {
          zu(true);
          if (offen.neu) p.onFertigNeu();
        }}
      />
    ),
  };
}

/**
 * **Einstellungen › Einrichtung** (ER-3): die Prüfliste, mit dem Assistenten zum Ergänzen. Geprüft wird erst hier, frisch bei
 * jedem Öffnen; das liest nur. Ohne die zwei nötigen Rechte steht da, welches fehlt – dann wäre eine leere Antwort von
 * ChurchTools kein Beleg, dass etwas fehlt.
 */
export function Einrichtung(p: EinrichtungProps) {
  if (!darfEinrichten(p.start)) return <RechtFehlt start={p.start} />;
  if (ohneDienste(p.start)) return <NochKeineDienste />;
  return <Liste {...p} />;
}

const darfEinrichten = (start: Start) =>
  start.verwalten === true && start.kategorienAnlegen === true;

function Liste(p: EinrichtungProps) {
  const { start } = p;
  const { daten, statt, neu } = useLadenMitWarten((lauf) => ladePruefung(start, lauf), [start], {
    text: 'Wird geprüft …',
    fehlerText: (text) => `Nicht prüfbar: ${text}`,
  });
  const { oeffnen, fenster } = useAssistent(p, neu);
  return (
    <>
      {!daten ? (
        statt
      ) : daten.neu && daten.ohneAuswahl ? (
        // Noch gar nichts da: Eine Liste, in der alles fehlt, hilft niemandem.
        <Einladung
          lage="neu"
          onOeffnen={() => oeffnen({ schritt: FRAGE_DIENSTGRUPPEN, neu: true })}
        />
      ) : (
        <PrueflisteMit
          daten={daten}
          onNeu={neu}
          onAssistent={(schritt) => oeffnen({ schritt, neu: daten.neu })}
        />
      )}
      {fenster}
    </>
  );
}

function PrueflisteMit({
  daten: { befunde, auswahl, ohneAuswahl, neu: nieFertig, namen },
  onNeu,
  onAssistent,
}: {
  daten: Awaited<ReturnType<typeof ladePruefung>>;
  onNeu: () => void;
  onAssistent: (schritt: number | null) => void;
}) {
  const abschnitte: PruefAbschnitt[] = ABSCHNITTE.map(({ frage, ...a }) => ({
    ...a,
    befunde: befunde.filter((b) => abschnittVon(b.punkt) === a.id),
    onAendern: frage === undefined ? undefined : () => onAssistent(frage),
  }));
  return (
    <Pruefliste
      abschnitte={abschnitte}
      ablagen={ablagenFuer(
        auswahl.dienstgruppen.map((d) => ({ id: d.id, name: namen.dienstgruppe(d.id) })),
      )}
      // Nie (fertig) eingerichtet: erst die Fragen. Sonst gleich zur Vorschau.
      onBeheben={() => onAssistent(nieFertig ? FRAGE_DIENSTGRUPPEN : null)}
      onNeu={onNeu}
    >
      {ohneAuswahl && (
        <p className={styles.hinweis}>
          Es ist noch keine Auswahl gespeichert. Geprüft wird ein Vorschlag: Alle Rollen machen mit,
          die Leitungen planen. Mit „Ändern …“ legst du fest, wer wirklich dazugehören soll.
        </p>
      )}
    </Pruefliste>
  );
}

function RechtFehlt({ start }: { start: Start }) {
  return (
    <section className={styles.karte}>
      <h3>Dir fehlt noch ein Recht</h3>
      <p>Zum Einrichten brauchst du in ChurchTools zwei Rechte:</p>
      <ul className={styles.rechte}>
        <li>
          <StandZeichen stand={start.kategorienAnlegen ? 'ok' : 'warn'} />
          Kategorien erstellen (bei der Erweiterung „Dienstplaner“)
        </li>
        <li>
          <StandZeichen stand={start.verwalten ? 'ok' : 'warn'} />
          Berechtigungen verwalten
        </li>
      </ul>
      <p className={styles.hinweis}>
        {start.verwalten
          ? '„Kategorien erstellen“ kannst du dir in ChurchTools unter Administration, Berechtigungen selbst geben. Öffne danach diese Seite neu.'
          : 'Bitte jemanden, der Berechtigungen verwalten darf, den Dienstplaner einmal zu öffnen und einzurichten.'}
      </p>
    </section>
  );
}

/**
 * **Die Karte auf der Startseite** für Admins, solange nichts eingerichtet (oder ein Lauf nicht zu Ende) ist. Wer schon von
 * Hand eingerichtet hat, sieht sie nie; lässt es sich nicht lesen, bleibt sie weg.
 */
export function EinrichtungsKarte(p: EinrichtungProps) {
  // Wer das Fenster in einer Pause von ChurchTools schließt, soll die Karte trotzdem wiederfinden – sie wartet mit.
  const { starten } = useLauf();
  const { stand, neu } = useLaden(() => starten().lesen(ladeErstEinrichtung), [starten]);
  const { oeffnen, fenster } = useAssistent(p, neu);
  const lage = stand.art === 'fertig' ? stand.daten : null;
  if (ohneDienste(p.start)) return null;
  return (
    <>
      {lage !== null &&
        (darfEinrichten(p.start) ? (
          <Einladung
            lage={lage}
            onOeffnen={() => oeffnen({ schritt: FRAGE_DIENSTGRUPPEN, neu: true })}
          />
        ) : (
          <RechtFehlt start={p.start} />
        ))}
      {fenster}
    </>
  );
}

function Einladung({ lage, onOeffnen }: { lage: 'neu' | 'angefangen'; onOeffnen: () => void }) {
  return (
    <section className={styles.karte} aria-labelledby="einrichtung-karte">
      <h2 id="einrichtung-karte">
        {lage === 'neu' ? 'Dienstplaner einrichten' : 'Die Einrichtung ist noch nicht fertig'}
      </h2>
      <p>
        Du beantwortest drei kurze Fragen zu euren Dienstgruppen und Rollen. Danach siehst du jede
        Änderung, bevor etwas in ChurchTools gespeichert wird.
      </p>
      <FensterKnopf onClick={onOeffnen}>
        {lage === 'neu' ? 'Einrichten' : 'Weiter einrichten'}
      </FensterKnopf>
    </section>
  );
}
