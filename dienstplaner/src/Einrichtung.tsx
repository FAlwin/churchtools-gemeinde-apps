import { useState } from 'react';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { useLaden } from '@ui/ct/useLaden';
import { Pruefliste } from '@ui/einrichtung/Pruefliste';
import { StandZeichen } from '@ui/einrichtung/StandZeichen';
import { useLadenMitWarten } from '@ui/einrichtung/useLadenMitWarten';
import { useLauf } from '@ui/einrichtung/useLauf';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { dienstgruppenKacheln } from '@shared/dienstplan/einrichtungKacheln';
import type { MehrZeile } from '@shared/dienstplan/einrichtungMehr';
import { ablagenFuer, DIENSTPLANER_ANLEITUNG } from '@shared/dienstplan/einrichtungSoll';
import {
  EinrichtungsAssistent,
  FRAGE_DIENSTGRUPPEN,
  FRAGE_MEHR,
  type Einstieg,
} from './EinrichtungsAssistent';
import { ladeErstEinrichtung, ladePruefung } from './einrichtungDaten';
import { NochKeineDienste } from './NichtsZuPlanen';
import { adresseFuerEinstellungen, type EinstellungenBereich } from './reiter';
import { ohneDienste, planbareDienstgruppen, type Start } from './start';
import styles from './Einrichtung.module.scss';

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
  const [offen, setOffen] = useState<{ schritt: Einstieg; neu: boolean } | null>(null);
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
          planbar={planbareDienstgruppen(start).length > 0}
          onAssistent={(schritt) => oeffnen({ schritt, neu: daten.neu })}
        />
      )}
      {fenster}
    </>
  );
}

function PrueflisteMit({
  daten: { befunde, auswahl, ohneAuswahl, neu: nieFertig, namen, mehr },
  onNeu,
  onAssistent,
  planbar,
}: {
  daten: Awaited<ReturnType<typeof ladePruefung>>;
  onNeu: () => void;
  onAssistent: (schritt: Einstieg) => void;
  /** Darf man die Bereiche für Planer in den Einstellungen sehen? Sonst führten die Wege dorthin nur zur Übersicht. */
  planbar: boolean;
}) {
  return (
    <Pruefliste
      kacheln={dienstgruppenKacheln(auswahl, namen)}
      abschnitte={[
        {
          id: 'alle',
          titel: 'Für alle Dienstgruppen',
          text: 'Die gemeinsamen Ablagen richtet die App ein. Ob alle die Termine sehen, prüft sie nur; ändern musst du das in ChurchTools.',
          befunde,
          anleitung: `${DIENSTPLANER_ANLEITUNG}#geführt-einrichten`,
        },
      ]}
      ablagen={ablagenFuer(
        auswahl.dienstgruppen.map((d) => ({ id: d.id, name: namen.dienstgruppe(d.id) })),
      )}
      // Nie (fertig) eingerichtet: erst die Fragen. Sonst gleich zur Vorschau.
      onBeheben={() => onAssistent(nieFertig ? FRAGE_DIENSTGRUPPEN : null)}
      onNeu={onNeu}
    >
      <div>
        <TextKnopf onClick={() => onAssistent(FRAGE_DIENSTGRUPPEN)}>
          Wer macht mit, wer plant? Ändern …
        </TextKnopf>
      </div>
      {ohneAuswahl && (
        <p className={styles.hinweis}>
          Es ist noch keine Auswahl gespeichert. Geprüft wird ein Vorschlag: Alle Rollen machen mit,
          die Leitungen planen. Mit „Wer macht mit, wer plant?“ legst du fest, wer wirklich
          dazugehören soll.
        </p>
      )}
      <WerDarfNochMehr
        mehr={mehr}
        festgelegt={!ohneAuswahl && !nieFertig}
        onFestlegen={() => onAssistent(FRAGE_MEHR)}
      />
      {planbar && (
        <div className={styles.wege}>
          <Weg bereich="erinnerungen">Erinnerungen per Mail einrichten</Weg>
          <Weg bereich="bildschirme">
            Bildschirm für die Bühne: Konto anlegen und Adresse zusammenstellen
          </Weg>
        </div>
      )}
    </Pruefliste>
  );
}

/** Die zusätzlichen Rechte: freiwillig, darum nie „fehlt“, solange niemand danach gefragt hat. */
function WerDarfNochMehr({
  mehr,
  festgelegt,
  onFestlegen,
}: {
  /** Was gewählt ist. Fehlt es, hat noch niemand die Frage beantwortet. */
  mehr: readonly MehrZeile[] | undefined;
  /** Die drei Fragen sind beantwortet und gespeichert – sonst käme der nie bestätigte Vorschlag mit ins Gespeicherte. */
  festgelegt: boolean;
  onFestlegen: () => void;
}) {
  return (
    <section className={styles.karte} aria-labelledby="einrichtung-mehr">
      <h3 id="einrichtung-mehr">Wer darf noch mehr?</h3>
      {mehr === undefined && (
        <p>
          Freiwillig: Manche Planer sollen auch Abläufe schreiben, Infos an Terminen ändern oder die
          Abwesenheiten aller pflegen. Das könnt ihr hier festlegen.
        </p>
      )}
      {mehr?.length === 0 && (
        <p>Hier ist nichts ausgewählt. Schon vergebene Rechte gelten in ChurchTools weiter.</p>
      )}
      {mehr && mehr.length > 0 && (
        <ul className={styles.gewaehlt}>
          {mehr.map((z) => (
            <li key={z.titel}>
              <b>{z.titel}</b>
              {z.wer.map((w) => (
                <span key={w}>{w}</span>
              ))}
              {z.kalender !== undefined && (
                <small>
                  {z.kalender
                    ? `Kalender: ${z.kalender.join(', ')}`
                    : 'Die Kalender ließen sich nicht lesen.'}
                </small>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className={styles.hinweis}>
        Geprüft wird nur, was du hier wählst. Was ihr in ChurchTools von Hand vergeben habt, gilt
        weiter, steht hier aber nicht.
      </p>
      {festgelegt ? (
        <TextKnopf onClick={onFestlegen}>{mehr ? 'Ändern …' : 'Festlegen …'}</TextKnopf>
      ) : (
        <p className={styles.hinweis}>Lege zuerst fest, wer mitmacht und wer plant.</p>
      )}
    </section>
  );
}

/** Ein Weg in einen anderen Bereich. Kein `<a href="#/…">`: ChurchTools setzt `<base>`, der Link führte aus der App heraus. */
const Weg = ({ bereich, children }: { bereich: EinstellungenBereich; children: string }) => (
  <TextKnopf
    onClick={() => {
      window.location.hash = adresseFuerEinstellungen(bereich);
    }}
  >
    {children}
  </TextKnopf>
);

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
          ? '„Kategorien erstellen“ kannst du dir in der Rechteverwaltung von ChurchTools selbst geben. Öffne danach diese Seite neu.'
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
