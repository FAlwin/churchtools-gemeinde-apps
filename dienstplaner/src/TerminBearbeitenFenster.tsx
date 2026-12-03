import { useEffect, useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Icon } from '@ui/icons/icons';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { ladeSchreibKalender, type KalenderEintrag } from '@ui/ct/kalenderListe';
import { speichereInfos } from '@ui/ct/terminInfosPort';
import { INFOS_MAX } from '@shared/ct/terminInfos';
import {
  aenderungen,
  aenderungsZeilen,
  endeVorBeginn,
  felderAusFenster,
  felderFehler,
  fensterFelder,
  graueFelderSatz,
  type FensterFelder,
  type SerienUmfang,
  type TerminFelder,
  type TerminRechte,
} from '@shared/dienstplan/terminAendern';
import { verantwortlicheGeaendert } from '@shared/dienstplan/verantwortliche';
import { SerieFrage } from './SerieFrage';
import { TerminAbsagenFenster } from './TerminAbsagenFenster';
import { terminAendern, terminVorschau, type Vorschau } from './terminAendern';
import { VerantwortlichFeld } from './VerantwortlichFeld';
import { ladeNamen, verantwortlicheAendern } from './verantwortliche';
import styles from './TerminBearbeitenFenster.module.scss';

/** Was sich beim Speichern geändert hat – die Termin-Ansicht liest den Termin dann leise neu. */
export interface Gespeichert {
  /** Titel, Zeit oder Kalender sind in ChurchTools geändert. */
  termin: boolean;
  /** Die neuen Infos, wenn sie geändert wurden (sonst `null`). */
  infos: string | null;
  /** Die Verantwortlichen sind in ChurchTools geändert (T3c) – nur gesetzt, wenn es so ist. */
  verantwortliche?: true;
}

/**
 * **„Termin bearbeiten“** (Scheibe T3a, Entwurf `termin-bearbeiten-t3.html` Variante B, Alwin 02.12.2026): das Fenster hinter
 * dem Stift im Kopf der Termin-Ansicht – Titel, Datum, Beginn, Ende, Kalender und Weitere Infos wie in ChurchTools' „Änderungen
 * im Datensatz“. Wer den Kalender des Termins nicht bearbeiten darf, sieht Titel, Zeit und Kalender ausgegraut mit dem
 * Satz, warum; die Infos bleiben frei (T1-Regel). Bei einer Serie fragt nach „Speichern“ erst `SerieFrage`.
 *
 * Geschrieben wird in zwei getrennten Schritten, jeder nur, wenn er sich geändert hat: Titel/Zeit/Kalender über den
 * Kalendereintrag (`terminAendern`), die Infos über `speichereInfos` (T1). Klappt der erste und der zweite nicht, sagt das
 * Fenster das ausdrücklich – ein zweiter Klick schreibt nur noch die Infos. Wer die Infos in der Zwischenzeit woanders
 * geändert hat, bekommt dieselbe Rückfrage wie im Infos-Fenster (nie still überschreiben).
 *
 * **Verantwortlich (T3c):** die Zeile gibt es nur mit `rechte.verantwortlich` (Termin ändern **und** „Stammdaten bearbeiten“).
 * Sie ist ein dritter, eigener Schritt (`verantwortlicheAendern`, nur wenn sich die Liste geändert hat); die Personensuche ist
 * der gemeinsame Baustein `PersonenSuche`.
 */
export function TerminBearbeitenFenster({
  fuer,
  eventId,
  tag,
  felder,
  eintrag,
  kalenderName,
  rechte,
  kalenderRecht,
  infos,
  verantwortliche = [],
  zeitzone,
  onGespeichert,
  onAbgesagt,
  onClose,
  ladeKalender = ladeSchreibKalender,
  pruefen = terminVorschau,
  aendern = terminAendern,
  infosSpeichern = speichereInfos,
  verantwortlicheSpeichern = verantwortlicheAendern,
  namenLaden = ladeNamen,
}: {
  /** „Gottesdienst · So, 08.11.2026“ – steht über den Feldern. */
  fuer: string;
  eventId: number;
  /** Der Tag des Termins (`JJJJ-MM-TT`, Ortszeit) – für das Fenster „Termin absagen“. */
  tag: string;
  /** Titel, Zeit und Kalender, wie die Termin-Ansicht sie zuletzt kennt. */
  felder: TerminFelder;
  /** Der Kalendereintrag – `null`, wenn der Termin keinen hat. */
  eintrag: number | null;
  /** Name des Kalenders des Termins (für den Satz bei fehlendem Recht und für „Kalender“). */
  kalenderName: string;
  rechte: TerminRechte;
  /** Kalender, in denen man Termine bearbeiten darf – daraus die Auswahl (plus der aktuelle). */
  kalenderRecht: readonly number[];
  infos: string;
  /** Die Verantwortlichen (Personennummern, `adminIds`) beim Öffnen – gebraucht nur mit `rechte.verantwortlich`. */
  verantwortliche?: readonly number[];
  zeitzone: string;
  onGespeichert: (r: Gespeichert) => void;
  /**
   * Der Termin ist abgesagt (und ggf. gelöscht, T3b) – mit der Meldung dafür. Ohne diesen Anschluss gibt es kein „Absagen …“.
   * Wer absagen darf, entscheidet `rechte.infos` – dieselbe Regel wie für die Infos (gemessen 02.12.2026).
   */
  onAbgesagt?: (meldung: string) => void;
  onClose: () => void;
  /** Nur für Tests. */
  ladeKalender?: typeof ladeSchreibKalender;
  pruefen?: typeof terminVorschau;
  aendern?: typeof terminAendern;
  infosSpeichern?: typeof speichereInfos;
  verantwortlicheSpeichern?: typeof verantwortlicheAendern;
  namenLaden?: typeof ladeNamen;
}) {
  // Was beim Öffnen (bzw. nach dem letzten erfolgreichen Schritt) in ChurchTools stand – daran misst sich „geändert“.
  const [gesehen, setGesehen] = useState(felder);
  const [gesehenInfos, setGesehenInfos] = useState(infos);
  const [w, setW] = useState<FensterFelder>(() => fensterFelder(felder, zeitzone));
  const [infosText, setInfosText] = useState(infos);
  // Verantwortliche (T3c): der Stand beim Öffnen (bleibt stehen – liest die Termin-Ansicht im Hintergrund neu, darf sich
  // „gesehen“ nicht verschieben), die Liste im Fenster und die gelesenen Namen (wer fehlt, steht als „Person {Nummer}“ da).
  const [gesehenVerantw] = useState<readonly number[]>(verantwortliche);
  const [verantw, setVerantw] = useState<readonly number[]>(verantwortliche);
  const [personNamen, setPersonNamen] = useState<ReadonlyMap<number, string>>(new Map());
  const [kalender, setKalender] = useState<readonly KalenderEintrag[]>([]);
  const [kalenderFehler, setKalenderFehler] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [konflikt, setKonflikt] = useState<string | null>(null);
  const [frage, setFrage] = useState<Vorschau | null>(null);
  // „Absagen …“ (T3b): das Fenster liegt über diesem – „Abbrechen“ dort führt hierher zurück, nichts Eingegebenes geht verloren.
  const [absageOffen, setAbsageOffen] = useState(false);

  // Die Kalender zum Wählen – nur, wenn man sie ändern darf. Scheitert das Laden, bleibt der aktuelle Kalender stehen.
  useEffect(() => {
    if (!rechte.felder) return;
    let weg = false;
    ladeKalender(kalenderRecht).then(
      (liste) => !weg && setKalender(liste),
      () => !weg && setKalenderFehler(true),
    );
    return () => {
      weg = true;
    };
  }, [rechte.felder, kalenderRecht, ladeKalender]);

  // Die Namen der Verantwortlichen – nur, wenn die Zeile da ist und etwas fehlt. `namenLaden` liefert für jede Nummer einen
  // Namen (zur Not „Person {Nummer}“), die Schleife endet also.
  useEffect(() => {
    if (!rechte.verantwortlich) return;
    const fehlen = verantw.filter((id) => !personNamen.has(id));
    if (fehlen.length === 0) return;
    let weg = false;
    void namenLaden(fehlen).then((neu) => {
      if (!weg) setPersonNamen((alt) => new Map([...alt, ...neu]));
    });
    return () => {
      weg = true;
    };
  }, [rechte.verantwortlich, verantw, personNamen, namenLaden]);

  const namen = new Map<number, string>(kalender.map((k) => [k.id, k.name]));
  namen.set(felder.kalender, namen.get(felder.kalender) ?? kalenderName);
  const kalenderMitName = (id: number) => namen.get(id) ?? `Kalender ${id}`;
  const auswahl = [...namen].map(([id, name]) => ({ id, name }));

  const neu = felderAusFenster(w, gesehen, zeitzone);
  const a = aenderungen(gesehen, neu);
  const terminGeaendert = rechte.felder && a.irgendeine;
  const infosGeaendert = rechte.infos && infosText !== gesehenInfos;
  const verantwGeaendert =
    rechte.verantwortlich && verantwortlicheGeaendert(gesehenVerantw, verantw);
  const zuLang = infosText.length > INFOS_MAX;
  const eingabeFehler = !rechte.felder
    ? null
    : (felderFehler(w) ?? (endeVorBeginn(neu) ? 'Das Ende liegt vor dem Beginn.' : null));
  const kannSpeichern =
    !laeuft &&
    (terminGeaendert || infosGeaendert || verantwGeaendert) &&
    !zuLang &&
    (!terminGeaendert || eingabeFehler === null);

  const setze = (teil: Partial<FensterFelder>) => setW((alt) => ({ ...alt, ...teil }));

  /**
   * Speichern. `umfang` ist die Antwort der Rückfrage (nur bei Serien); ohne wird zuerst nachgesehen, ob eine Rückfrage
   * nötig ist. Nach dem ersten Schritt gilt der Stand als gesehen – ein erneuter Versuch schreibt nur noch den Rest.
   */
  async function speichern(umfang?: SerienUmfang, trotzdem = false): Promise<void> {
    setLaeuft(true);
    setFehler(null);
    // Was schon in ChurchTools steht, wenn ein späterer Schritt scheitert – und welcher Schritt gerade dran ist.
    const fertig: ('termin' | 'infos')[] = [];
    let schritt: 'termin' | 'infos' | 'verantwortliche' = 'termin';
    try {
      if (terminGeaendert) {
        let wahl = umfang;
        if (!wahl) {
          const v = await pruefen(eventId, zeitzone);
          if (v.serie) {
            setFrage(v);
            return;
          }
          wahl = 'diese';
        }
        await aendern({ eventId, zeitzone, gesehen, gewollt: neu, umfang: wahl });
        fertig.push('termin');
        setGesehen(neu);
        onGespeichert({ termin: true, infos: null });
      }
      if (infosGeaendert) {
        schritt = 'infos';
        const r = await infosSpeichern(eventId, infosText, gesehenInfos, trotzdem);
        if (!r.ok) {
          setFrage(null);
          setKonflikt(r.aktuell);
          return;
        }
        setKonflikt(null);
        fertig.push('infos');
        setGesehenInfos(r.text);
        onGespeichert({ termin: false, infos: r.text });
      }
      if (verantwGeaendert) {
        schritt = 'verantwortliche';
        // Zusammengeführt wird im Schreiber auf dem frisch gelesenen Stand; danach schließt das Fenster.
        await verantwortlicheSpeichern({ eventId, gesehen: gesehenVerantw, gewollt: verantw });
        onGespeichert({ termin: false, infos: null, verantwortliche: true });
      }
      onClose();
    } catch (e) {
      const text = fehlerMeldung(e).text;
      if (fertig.length > 0) {
        setFrage(null);
        const wasFehlt = schritt === 'infos' ? 'die Infos' : 'die Verantwortlichen';
        const wasSteht = fertig.includes('termin')
          ? fertig.includes('infos')
            ? 'Titel, Zeit, Kalender und Infos sind'
            : 'Titel, Zeit und Kalender sind'
          : 'Die Infos sind';
        setFehler(`${wasSteht} gespeichert – ${wasFehlt} nicht. ${text}`);
      } else {
        setFehler(text);
      }
    } finally {
      setLaeuft(false);
    }
  }

  /** „Ihre übernehmen“: der Text von ChurchTools ins Feld – so ist er der Stand, auf dem man weiterarbeitet. */
  function uebernehmen(): void {
    if (konflikt === null) return;
    setGesehenInfos(konflikt);
    setInfosText(konflikt);
    setKonflikt(null);
    onGespeichert({ termin: false, infos: konflikt });
  }

  if (frage?.serie) {
    return (
      <SerieFrage
        tag={frage.tag}
        serie={frage.serie}
        zeilen={aenderungsZeilen(gesehen, neu, zeitzone, kalenderMitName)}
        laeuft={laeuft}
        fehler={fehler}
        onZurueck={() => {
          setFrage(null);
          setFehler(null);
        }}
        onAusfuehren={(umfang) => void speichern(umfang)}
      />
    );
  }

  const geaendert = terminGeaendert || infosGeaendert || verantwGeaendert;
  return (
    <>
      <Sheet
        title="Termin bearbeiten"
        onClose={onClose}
        mittel
        beschaeftigt={laeuft || absageOffen}
        // Roter Text links unten (E6-O O3): ein Weg, der nichts speichert, sondern etwas anderes tut.
        links={
          rechte.infos && onAbgesagt ? (
            <FensterKnopf art="loeschen" disabled={laeuft} onClick={() => setAbsageOffen(true)}>
              Absagen …
            </FensterKnopf>
          ) : undefined
        }
        // Ein Tipp daneben soll nichts verwerfen.
        onHintergrund={geaendert ? () => {} : undefined}
        knoepfe={
          konflikt !== null ? (
            <>
              <FensterKnopf art="zweit" disabled={laeuft} onClick={uebernehmen}>
                Ihre übernehmen
              </FensterKnopf>
              <FensterKnopf disabled={laeuft} onClick={() => void speichern(undefined, true)}>
                Meine speichern
              </FensterKnopf>
            </>
          ) : (
            <FensterKnopf disabled={!kannSpeichern} onClick={() => void speichern()}>
              {laeuft ? 'Speichert …' : 'Speichern'}
            </FensterKnopf>
          )
        }
      >
        <p className={styles.fuer}>{fuer}</p>
        {!rechte.felder && (
          <p className={styles.sperre}>
            <Icon name="lock" size={14} />
            <span>{graueFelderSatz(eintrag !== null, kalenderName)}</span>
          </p>
        )}
        <label className={styles.feld}>
          <span>Titel</span>
          <input
            className={styles.eingabe}
            value={w.titel}
            disabled={!rechte.felder || laeuft}
            autoFocus={rechte.felder}
            onChange={(ev) => setze({ titel: ev.target.value })}
          />
        </label>
        <label className={styles.feld}>
          <span>Datum</span>
          <input
            type="date"
            className={styles.eingabe}
            value={w.tag}
            disabled={!rechte.felder || laeuft}
            onChange={(ev) => setze({ tag: ev.target.value })}
          />
        </label>
        <div className={styles.zeit}>
          <label className={styles.feld}>
            <span>Beginn</span>
            <input
              type="time"
              className={styles.eingabe}
              value={w.von}
              disabled={!rechte.felder || laeuft}
              onChange={(ev) => setze({ von: ev.target.value })}
            />
          </label>
          <label className={styles.feld}>
            <span>Ende</span>
            <input
              type="time"
              className={styles.eingabe}
              value={w.bis}
              disabled={!rechte.felder || laeuft}
              onChange={(ev) => setze({ bis: ev.target.value })}
            />
          </label>
        </div>
        <label className={styles.feld}>
          <span>Kalender</span>
          <select
            className={`${styles.eingabe} ${styles.auswahl}`}
            value={w.kalender}
            disabled={!rechte.felder || laeuft}
            onChange={(ev) => setze({ kalender: Number(ev.target.value) })}
          >
            {auswahl.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
          {kalenderFehler && (
            <small className={styles.hinweis}>
              Die anderen Kalender ließen sich nicht laden – bitte das Fenster neu öffnen.
            </small>
          )}
        </label>
        <label className={styles.feld}>
          <span>Weitere Infos</span>
          <textarea
            className={`${styles.eingabe} ${styles.textarea}`}
            value={infosText}
            rows={5}
            disabled={!rechte.infos || laeuft}
            onChange={(ev) => setInfosText(ev.target.value)}
          />
        </label>
        {rechte.infos && (
          <p className={`${styles.zaehler}${zuLang ? ` ${styles.zuLang}` : ''}`} aria-live="polite">
            {infosText.length} / {INFOS_MAX}
            {zuLang && ' – zu lang, ChurchTools nimmt höchstens 4000 Zeichen'}
          </p>
        )}
        {konflikt !== null && (
          <div className={styles.konflikt} role="alert">
            <b>Die Infos wurden eben woanders geändert.</b> In ChurchTools steht jetzt:
            <p>{konflikt || '(keine Infos)'}</p>
          </div>
        )}
        {rechte.verantwortlich && (
          <VerantwortlichFeld
            ids={verantw}
            namen={personNamen}
            deaktiviert={laeuft}
            onWahl={(p) => {
              setPersonNamen((alt) => new Map(alt).set(p.id, p.name));
              setVerantw((alt) => (alt.includes(p.id) ? alt : [...alt, p.id]));
            }}
            onEntfernen={(id) => setVerantw((alt) => alt.filter((x) => x !== id))}
          />
        )}
        {eingabeFehler && geaendert && <p className={styles.hinweis}>{eingabeFehler}</p>}
        {fehler && (
          <p className={styles.fehler} role="alert">
            {fehler}
          </p>
        )}
      </Sheet>
      {absageOffen && onAbgesagt && (
        <TerminAbsagenFenster
          eventId={eventId}
          titel={gesehen.titel}
          tag={tag}
          onFertig={onAbgesagt}
          onClose={() => setAbsageOffen(false)}
        />
      )}
    </>
  );
}
