/**
 * **Den Ablauf eines Lieds direkt am Liedblatt einstellen** (#1216, Entwurf freigegeben 30.11.2026).
 *
 * Öffnet sich aus dem Lied-Menü („Bearbeiten › Ablauf“, nur mit Editor-Recht) und zeigt dieselben Kärtchen wie der
 * Editor (`AblaufKarte`: ziehen, entfernen, „+ Teil“, „Wie im Text“) – ohne den ganzen Editor. Regeln werden hier nicht
 * nachgebaut:
 *  - **Lesen und Schreiben der Flow-Zeile:** `AblaufKarte` + `flowSetzen`, angewandt auf den GESPEICHERTEN Text der
 *    Version (`versionText`) – nicht auf den angezeigten, der transponiert sein kann. So bleibt der Rest des Texts
 *    Zeichen für Zeichen, wie er war.
 *  - **Speichern:** `versionSchreiben` aus `useChartEditor`, derselbe Weg wie der Editor (eine geänderte Version erst neu
 *    schreiben, dann die alte weg; Einstellungen gehen mit).
 *
 * **Am Original** legt das Fenster eine neue Version an – wie der Editor (Alwin, 30.11.2026): Das Original überschreibt
 * die App nie. Dafür steht ein Namensfeld da; der Name wird erst beim Schreiben geprüft (`versionsName`, „Original“ ist
 * reserviert), was ChurchTools ablehnt, steht danach hier im Fenster.
 *
 * Der Ablauf gilt für alle, die diese Version ansehen – das sagt der Hinweis. Ob das eigene Blatt ihn zeigt, regelt die
 * persönliche Auswahl „Eigener Ablauf“, die deshalb auch hier steht (dieselbe wie in Einstellungen).
 */
import { useState } from 'react';
import { flowSetzen } from '@shared/lieder/chordpro';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { AblaufKarte } from '@ui/lied/editor/AblaufKarte';
import feld from '@ui/lied/SongFields.module.scss';
import formular from '@ui/lied/NewSongSheet.module.scss';
import { ApiError } from '../services/api';
import { Segment } from '@ui/bedienung/Segment';
import { useEigenerAblauf } from '../hooks/useEigenerAblauf';
import { ABLAUF_ANZEIGEN, setAblaufAnzeige } from '../utils/eigenerAblauf';
import styles from './AblaufFenster.module.scss';

interface Props {
  /** Der gespeicherte Text der gezeigten Version (`versionText`), nicht der transponierte. */
  text: string;
  /** Ist das Original gezeigt? Dann legt Speichern eine neue Version an. */
  isOriginal: boolean;
  /** Name der gezeigten Version (für den Hinweis und beim Ändern – der Name bleibt). */
  versionName: string;
  /** Schreibt die Version (`useChartEditor.versionSchreiben`); wirft bei einem Fehler. */
  schreiben: (text: string, name: string, neu: boolean) => Promise<unknown>;
  /** Nach dem Speichern: Meldung zeigen. */
  onGespeichert: (meldung: string) => void;
  /** X: schließt das Fenster. */
  onClose: () => void;
  /** „‹“: zurück ins Lied-Menü. */
  zurueck: () => void;
}

export function AblaufFenster({
  text: gespeichert,
  isOriginal,
  versionName,
  schreiben,
  onGespeichert,
  onClose,
  zurueck,
}: Props) {
  const [text, setText] = useState(gespeichert);
  const [name, setName] = useState('');
  const [speichert, setSpeichert] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const eigenerAblauf = useEigenerAblauf();

  const geaendert = text !== gespeichert;
  const bereit = !speichert && geaendert && (!isOriginal || name.trim() !== '');

  function setzen(eintraege: string[]) {
    const a = flowSetzen(text, eintraege);
    if (a) setText(text.slice(0, a.from) + a.insert + text.slice(a.to));
  }

  async function speichern() {
    if (!bereit) return;
    setSpeichert(true);
    setFehler(null);
    try {
      const neuerName = isOriginal ? name.trim() : versionName;
      await schreiben(text, neuerName, isOriginal);
      onGespeichert(
        isOriginal ? `Version „${neuerName}“ mit eigenem Ablauf angelegt.` : 'Ablauf gespeichert.',
      );
      onClose();
    } catch (e) {
      setFehler(e instanceof ApiError ? e.message : 'Speichern fehlgeschlagen.');
      setSpeichert(false);
    }
  }

  return (
    <Sheet
      title="Ablauf"
      onClose={onClose}
      zurueck={zurueck}
      beschaeftigt={speichert}
      // Ein Tipp daneben soll keinen umgestellten Ablauf verwerfen.
      onHintergrund={geaendert ? () => undefined : onClose}
      knoepfe={
        <FensterKnopf disabled={!bereit} onClick={() => void speichern()}>
          {speichert ? 'Wird gespeichert …' : isOriginal ? 'Als Version speichern' : 'Speichern'}
        </FensterKnopf>
      }
    >
      {fehler && (
        <div className={formular.err} role="alert">
          {fehler}
        </div>
      )}
      <AblaufKarte text={text} setzen={setzen} immerOffen />
      {isOriginal && (
        <form
          className={`${feld.field} ${styles.name}`}
          onSubmit={(e) => {
            e.preventDefault();
            void speichern();
          }}
        >
          <label className={feld.label} htmlFor="ablauf-version-name">
            Name der neuen Version
          </label>
          <input
            id="ablauf-version-name"
            className={feld.input}
            value={name}
            maxLength={100}
            placeholder="Gottesdienst"
            disabled={speichert}
            onChange={(e) => setName(e.target.value)}
          />
        </form>
      )}
      <p className={styles.hinweis}>
        {isOriginal
          ? 'Das Original bleibt, wie es ist. Der Ablauf kommt in eine neue Version, die dann alle sehen können.'
          : `Gilt für alle, die die Version „${versionName}“ ansehen.`}
      </p>
      <div className={styles.schalter}>
        <span className={feld.label}>Auf meinem Blatt</span>
        <Segment
          className={styles.auswahl}
          value={eigenerAblauf}
          ariaLabel="Auf meinem Blatt"
          options={ABLAUF_ANZEIGEN}
          onChange={setAblaufAnzeige}
        />
        <p className={styles.hinweis}>
          Nur für dich – dieselbe Auswahl wie in Einstellungen „Eigener Ablauf“.
        </p>
      </div>
    </Sheet>
  );
}
