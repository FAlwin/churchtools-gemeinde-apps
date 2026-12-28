import { useCallback, useEffect, useState } from 'react';
import { HANDY_BREITE, useMedienAbfrage } from '@ui/bedienung/useMedienAbfrage';
import { ErweiterungsSeite, type SeitenZustand } from '@ui/erweiterung/ErweiterungsSeite';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { useLauf } from '@ui/einrichtung/useLauf';
import { Angehalten } from '@shared/ct/lauf';
import { einrichtungsStand } from '@shared/gebetsabend/einrichten';
import { ladeStart, type Start } from './start';
import { angefangen } from './angefangen';
import { Einrichtung, NochNichtFertig } from './Einrichtung';
import { Assistent } from './Assistent';
import { useNaechsterTermin } from './naechsterTermin';
import { Technik } from './Technik';
import { EinstellungenFenster } from './EinstellungenFenster';
import type { Zugang } from '@shared/gebetsabend/zugang';
import { Zuhoeren } from './Zuhoeren';
import styles from './App.module.scss';

type Fenster =
  | { art: 'einstellungen'; anfang: 'formular' | 'pruefung' }
  | { art: 'assistent'; schritt: number | null; aus: 'seite' | 'einstellungen' };

/**
 * Der Gebetsabend in ChurchTools (Bauplan Gebetsabend G1–G3): Ist er eingerichtet, stehen der nächste Termin und
 * „Zuhören“ da, für die Technik obendrüber „Übertragung“; sonst der Stand der Einrichtung. Scheitert das Laden
 * vorübergehend, gibt es „Erneut versuchen“ statt einer halben Seite.
 *
 * Ob DIESES Gerät sendet (`gesendet`), weiß nur die Seite – Technik und Zuhören brauchen es beide (kein Zuhören auf
 * dem Sender-Gerät).
 *
 * **Aufbau wie Dienstplaner und Anmeldungen** (Entwurf v4, Alwin 05.11.2026: „sieht noch nicht wie die anderen und wie
 * eine von ChurchTools aus“ – Aufbau B): Die Technik bekommt am Computer zwei Spalten, links „Übertragung“ mit dem Bild,
 * rechts „Wer hört zu?“ und den Gebetsabend. Alle anderen haben nur die eine Karte – über die volle Breite wie
 * in allen Erweiterungen (Alwin 16.11.2026: „sollte schon einheitlich sein“; vorher schmal in der Mitte).
 * „Einstellungen“ ist der letzte Reiter wie in allen Erweiterungen (E24, „Ruhige Bedienung“ B8b) – nur mit dem Recht dazu.
 */
export function App() {
  const [zustand, setZustand] = useState<SeitenZustand>({ art: 'laedt' });
  const [start, setStart] = useState<Start | null>(null);
  const [gesendet, setGesendet] = useState<Zugang | null>(null);
  /** Zählt hoch, wenn die Technik etwas gespeichert hat – Zuhören und Termin fragen dann sofort nach. */
  const [zugangNeu, setZugangNeu] = useState(0);
  const [einstellungenNeu, setEinstellungenNeu] = useState(0);
  /** Das offene Fenster – nie zwei gleichzeitig. Der Assistent merkt sich, ob er aus den Einstellungen kam. */
  const [fenster, setFenster] = useState<Fenster | null>(null);
  const handy = useMedienAbfrage(HANDY_BREITE);

  const laden = useCallback(() => {
    setZustand({ art: 'laedt' });
    ladeStart().then(
      (s) => {
        setStart(s);
        setZustand({ art: 'fertig', vorname: s.vorname, gemeinde: s.gemeinde });
      },
      (e: unknown) => setZustand({ art: 'fehler', fehler: fehlerMeldung(e) }),
    );
  }, []);

  useEffect(laden, [laden]);

  const zugang = start?.einrichtung.zugang ?? null;
  const fertig =
    start &&
    zugang !== null &&
    einrichtungsStand(start.einrichtung, start.darfAnlegen, start.verwalten) === 'fertig';
  const termin = useNaechsterTermin(
    start?.modul ?? 0,
    fertig ? (start.einrichtung.einstellungen ?? null) : null,
    einstellungenNeu,
  );
  const technik = !!fertig && start.technik;
  const einstellungen =
    fertig &&
    ((start.einstellungenAendern && start.einrichtung.einstellungen !== null) || start.verwalten);

  const { starten } = useLauf();
  /**
   * Nach der Einrichtung frisch lesen – mit Geduld, falls ChurchTools gerade bremst. So lange bleibt die Seite stehen (eine
   * laufende Übertragung nicht abbrechen); läuft sie schon, lässt ein Lesefehler den alten Stand.
   */
  const nachladen = () => {
    starten()
      .lesen(ladeStart)
      .then(setStart, (e: unknown) => {
        if (!fertig && !(e instanceof Angehalten))
          setZustand({ art: 'fehler', fehler: fehlerMeldung(e) });
      });
  };
  const einrichten = () => setFenster({ art: 'assistent', schritt: 0, aus: 'seite' });
  return (
    <ErweiterungsSeite
      app="Gemeinde-Stream"
      handy={handy}
      zustand={zustand}
      onNochmal={laden}
      // „Einstellungen“ ist der letzte Reiter (E24, B8b) – vorher ein Knopf im Kopf neben „Hallo …“.
      einstellungen={
        einstellungen
          ? {
              onOeffnen: () => setFenster({ art: 'einstellungen', anfang: 'formular' }),
              offen: fenster?.art === 'einstellungen',
            }
          : undefined
      }
    >
      {start && !fertig && <Einrichtung start={start} onEinrichten={einrichten} />}
      {start && fertig && start.verwalten && angefangen(start) && (
        <NochNichtFertig onEinrichten={einrichten} />
      )}
      {start && fertig && zugang !== null && (
        <div className={technik ? styles.raster : styles.spalte}>
          {technik && (
            <Technik
              start={start}
              kategorie={zugang}
              gesendet={gesendet}
              onGesendet={setGesendet}
              onGeaendert={() => setZugangNeu((n) => n + 1)}
            />
          )}
          <Zuhoeren
            modul={start.modul}
            kategorie={zugang}
            name={start.name}
            sendetHier={gesendet !== null}
            aktualisiert={zugangNeu}
            termin={termin}
          />
        </div>
      )}
      {/* Außerhalb der Spalten – das Fenster soll keinen Platz im Raster belegen. */}
      {start && fenster?.art === 'einstellungen' && start.einrichtung.einstellungen !== null && (
        <EinstellungenFenster
          start={start}
          kategorie={start.einrichtung.einstellungen}
          anfang={fenster.anfang}
          onGespeichert={() => setEinstellungenNeu((n) => n + 1)}
          onSchliessen={() => setFenster(null)}
          onAssistent={(schritt) => setFenster({ art: 'assistent', schritt, aus: 'einstellungen' })}
        />
      )}
      {start && fenster?.art === 'assistent' && (
        <Assistent
          start={start}
          schritt={fenster.schritt}
          aendern={fenster.aus === 'einstellungen'}
          onSchliessen={(gelaufen) => {
            setFenster(
              fenster.aus === 'einstellungen' ? { art: 'einstellungen', anfang: 'pruefung' } : null,
            );
            if (gelaufen) {
              setEinstellungenNeu((n) => n + 1);
              nachladen();
            }
          }}
          onFertig={() => {
            setFenster(null);
            setEinstellungenNeu((n) => n + 1);
            nachladen();
          }}
        />
      )}
    </ErweiterungsSeite>
  );
}
