import { useState } from 'react';
import { Sheet } from '@ui/fenster/Sheet';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import type { Sitzung } from '@shared/protokolle/sitzungen';
import {
  istVorgemerkt,
  NAECHSTE,
  neuerVorschlag,
  TITEL_MAX,
  VORGEMERKT,
  zielVon,
  type Vorschlag,
  type Vorschlagend,
  type VorschlagZiel,
} from '@shared/protokolle/vorschlaege';
import { datumText } from '@shared/ct/datum';
import { ortszeitAus } from '@shared/ct/zeit';
import type { FensterGruppe } from './vorschlagGruppen';
import { vorschlagEinreichen } from './vorschlaegeSchreiben';
import felder from './Fensterfelder.module.scss';
import styles from './Vorschlaege.module.scss';

const NAECHSTE_WERT = 'naechste';
const VORGEMERKT_WERT = 'vorgemerkt';

/** Was „Für“ zuerst zeigt: die gewünschte Sitzung, sonst die nächste – ohne festgelegte „Nächste Sitzung“. */
const fuerStart = (g: FensterGruppe | undefined, sitzung?: string | null): string =>
  (sitzung && g?.sitzungen.some((s) => s.schluessel === sitzung) ? sitzung : null) ??
  g?.sitzungen[0]?.schluessel ??
  NAECHSTE_WERT;

const sitzungText = (s: Sitzung, zeitzone: string) =>
  `${s.titel} · ${datumText(ortszeitAus(s.beginn, zeitzone).slice(0, 10))}`;

/**
 * **Fenster „Punkt vorschlagen“ / „Vorschlag ändern“** (S5-4; seit W17 ein Fenster für alle Einstiege): erst die Gruppe
 * (nur wählbar, wenn es mehrere gibt und `gruppeFest` fehlt – „Alle Gruppen“, To-Do), dann „Für“: die Sitzungen der Gruppe
 * ab heute (vorbelegt die gewünschte bzw. die nächste; ohne festgelegte „Nächste Sitzung“) und immer „Noch keine Sitzung –
 * nur vormerken“ (W17). Dann Thema und freiwillig ein Text. Speichern übernimmt der Aufrufer – das Fenster zeigt nur Lauf
 * und Fehler; scheitert es, bleibt es offen und ein zweiter Versuch ist möglich.
 */
export function VorschlagFenster({
  gruppen,
  start,
  gruppeFest = false,
  vorher = null,
  jetzt = null,
  vorbelegt,
  hinweis,
  zeitzone,
  onSpeichern,
  onClose,
}: {
  /** Mindestens eine. */
  gruppen: readonly FensterGruppe[];
  /** Vorgewählt: Gruppe und – wenn angegeben – diese Sitzung (`schluessel`). */
  start: { gruppe: number; sitzung?: string | null };
  /** Die Gruppe steht fest (Reiter einer Gruppe, geöffnete Sitzung, Ändern). */
  gruppeFest?: boolean;
  /** Beim Ändern: der Vorschlag. */
  vorher?: Vorschlag | null;
  /** Beim Ändern: die Sitzung, zu der er gerade gehört (`zielSitzung`). */
  jetzt?: Sitzung | null;
  /** Thema und Text schon ausgefüllt (aus einem To-Do, W17). */
  vorbelegt?: { titel: string; text: string };
  /** Ein Satz über dem Knopf – was danach noch geschieht (aus einem To-Do: „wird abgehakt“). */
  hinweis?: string;
  zeitzone: string;
  onSpeichern: (x: {
    gruppe: FensterGruppe;
    titel: string;
    text: string;
    ziel: VorschlagZiel;
  }) => Promise<void>;
  onClose: () => void;
}) {
  const [gruppeId, setGruppeId] = useState(start.gruppe);
  const gruppe = gruppen.find((g) => g.id === gruppeId) ?? gruppen[0];
  // Vorbelegt: beim Ändern, wohin er gerade gehört (auch „vorgemerkt“); sonst die gewünschte bzw. nächste Sitzung.
  const [fuer, setFuer] = useState<string>(() =>
    vorher
      ? istVorgemerkt(vorher)
        ? VORGEMERKT_WERT
        : (jetzt?.schluessel ?? NAECHSTE_WERT)
      : fuerStart(gruppe, start.sitzung),
  );
  const [titel, setTitel] = useState(vorher?.titel ?? vorbelegt?.titel ?? '');
  const [text, setText] = useState(vorher?.text ?? vorbelegt?.text ?? '');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const sitzungen = gruppe?.sitzungen ?? [];
  // Die gewählte Sitzung – beim Ändern auch eine, die nicht (mehr) in der Liste ab heute steht (Protokoll von gestern).
  const auswahl = [...sitzungen, ...(jetzt && !sitzungen.includes(jetzt) ? [jetzt] : [])];
  const bereit = !!titel.trim() && !laeuft && !!gruppe;
  const waehlbar = !gruppeFest && gruppen.length > 1;

  const speichern = async () => {
    if (!bereit || !gruppe) return;
    const s = auswahl.find((x) => x.schluessel === fuer);
    setLaeuft(true);
    setFehler(null);
    try {
      await onSpeichern({
        gruppe,
        titel,
        text,
        ziel: fuer === VORGEMERKT_WERT ? VORGEMERKT : s ? zielVon(s) : NAECHSTE,
      });
    } catch (e) {
      setLaeuft(false);
      setFehler(fehlerMeldung(e).text);
    }
  };

  return (
    <Sheet
      title={vorher ? 'Vorschlag ändern' : 'Punkt vorschlagen'}
      onClose={onClose}
      beschaeftigt={laeuft}
      knoepfe={
        <FensterKnopf disabled={!bereit} onClick={() => void speichern()}>
          {laeuft ? 'Wird gespeichert …' : vorher ? 'Speichern' : 'Vorschlagen'}
        </FensterKnopf>
      }
    >
      {waehlbar ? (
        <label className={felder.feld}>
          <span>Gruppe</span>
          <select
            className={felder.eingabe}
            value={gruppe?.id}
            disabled={laeuft}
            onChange={(e) => {
              const g = gruppen.find((x) => x.id === Number(e.target.value));
              setGruppeId(Number(e.target.value));
              // „Nur vormerken“ bleibt; sonst die nächste Sitzung der neuen Gruppe.
              if (fuer !== VORGEMERKT_WERT) setFuer(fuerStart(g));
            }}
          >
            {gruppen.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className={felder.unter}>{gruppe?.name}</p>
      )}
      <label className={felder.feld}>
        {/* Ohne Uhrzeit – am Handy war die Zeile sonst abgeschnitten. */}
        <span>Für</span>
        <select
          className={felder.eingabe}
          value={fuer}
          disabled={laeuft}
          onChange={(e) => setFuer(e.target.value)}
        >
          {auswahl.length ? (
            auswahl.map((s) => (
              <option key={s.schluessel} value={s.schluessel}>
                {sitzungText(s, zeitzone)}
              </option>
            ))
          ) : (
            <option value={NAECHSTE_WERT}>Nächste Sitzung (noch nicht festgelegt)</option>
          )}
          <option value={VORGEMERKT_WERT}>Noch keine Sitzung – nur vormerken</option>
        </select>
        {fuer === VORGEMERKT_WERT ? (
          <small className={styles.klein}>
            Der Punkt wartet in der Gruppe, bis jemand ihm eine Sitzung gibt.
          </small>
        ) : (
          !auswahl.length && (
            <small className={styles.klein}>
              Sobald die Leitung die nächste Sitzung festlegt, steht dein Vorschlag dort.
            </small>
          )
        )}
      </label>
      <label className={felder.feld}>
        <span>Thema</span>
        <input
          className={felder.eingabe}
          value={titel}
          maxLength={TITEL_MAX}
          disabled={laeuft}
          placeholder="z. B. Kinderbetreuung beim Gemeindeessen"
          onChange={(e) => setTitel(e.target.value)}
        />
      </label>
      <label className={felder.feld}>
        <span>Worum geht es? (freiwillig)</span>
        <textarea
          className={`${felder.eingabe} ${styles.text}`}
          value={text}
          rows={3}
          disabled={laeuft}
          placeholder="Ein, zwei Sätze für die Leitung"
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <p className={felder.leise}>
        {gruppe?.direkt
          ? 'In dieser Gruppe kommt dein Vorschlag direkt als Punkt ins Protokoll.'
          : 'Die Leitung entscheidet, ob der Punkt auf die Tagesordnung kommt. Bis dahin kannst du ihn ändern oder zurückziehen.'}{' '}
        Alle in der Gruppe sehen ihn.
      </p>
      {hinweis && <p className={felder.hinweis}>{hinweis}</p>}
      {fehler && (
        <p className={felder.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}

/**
 * **„Punkt vorschlagen“ über Gruppen hinweg** (W17: „Alle Gruppen“, To-Do): das Fenster samt Einreichen in die „Mitarbeit“
 * der gewählten Gruppe. Die ID steht beim Öffnen fest – ein zweiter Versuch legt keinen zweiten Vorschlag an. `danach`
 * läuft erst, wenn der Vorschlag nachgelesen steht (aus einem To-Do: abhaken); scheitert es, bleibt das Fenster offen und
 * „Vorschlagen“ versucht beides noch einmal – der Vorschlag selbst bleibt dabei, wie er ist.
 */
export function VorschlagNeu({
  id: festeId,
  modul,
  gruppen,
  start,
  ich,
  zeitzone,
  vorbelegt,
  hinweis,
  danach,
  onFertig,
  onClose,
}: {
  /**
   * Die ID des Vorschlags, wenn sie das Fenster überdauern muss: aus einem To-Do kann man nach einem halben Erfolg
   * (Vorschlag steht, Abhaken scheiterte) abbrechen und neu öffnen – dann darf kein zweiter Vorschlag entstehen.
   */
  id?: string;
  modul: number;
  gruppen: readonly FensterGruppe[];
  /** Vorgewählte Gruppe – fehlt sie (oder ist sie nicht dabei), die erste. */
  start?: number;
  ich: Vorschlagend;
  zeitzone: string;
  vorbelegt?: { titel: string; text: string };
  hinweis?: string;
  danach?: () => Promise<void>;
  onFertig: (g: FensterGruppe) => void;
  onClose: () => void;
}) {
  const [eigeneId] = useState(() => crypto.randomUUID());
  const id = festeId ?? eigeneId;
  const erste = gruppen.find((g) => g.id === start) ?? gruppen[0];
  if (!erste) return null;
  return (
    <VorschlagFenster
      gruppen={gruppen}
      start={{ gruppe: erste.id }}
      vorbelegt={vorbelegt}
      hinweis={hinweis}
      zeitzone={zeitzone}
      onSpeichern={async ({ gruppe, titel, text, ziel }) => {
        await vorschlagEinreichen(
          { modul, kategorie: gruppe.mitarbeit },
          neuerVorschlag({
            id,
            gruppe: gruppe.id,
            titel,
            text,
            ziel,
            ich,
            am: new Date().toISOString(),
          }),
        );
        await danach?.();
        onFertig(gruppe);
      }}
      onClose={onClose}
    />
  );
}

/**
 * **„Sitzung wählen“** (W17) für einen vorgemerkten Vorschlag: eine der kommenden Sitzungen der Gruppe. Der Vorschlag bleibt
 * offen und steht danach bei ihr. Speichern übernimmt der Aufrufer.
 */
export function SitzungWaehlen({
  vorschlag,
  sitzungen,
  zeitzone,
  onWaehlen,
  onClose,
}: {
  vorschlag: Pick<Vorschlag, 'titel' | 'name'>;
  /** Die kommenden Sitzungen ab heute – mindestens eine. */
  sitzungen: readonly Sitzung[];
  zeitzone: string;
  onWaehlen: (s: Sitzung) => Promise<void>;
  onClose: () => void;
}) {
  const [fuer, setFuer] = useState(sitzungen[0]?.schluessel ?? '');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const waehlen = async () => {
    const s = sitzungen.find((x) => x.schluessel === fuer);
    if (!s) return;
    setLaeuft(true);
    setFehler(null);
    try {
      await onWaehlen(s);
    } catch (e) {
      setLaeuft(false);
      setFehler(fehlerMeldung(e).text);
    }
  };
  return (
    <Sheet
      title="Sitzung wählen"
      onClose={onClose}
      beschaeftigt={laeuft}
      knoepfe={
        <FensterKnopf disabled={laeuft || !fuer} onClick={() => void waehlen()}>
          {laeuft ? 'Wird gespeichert …' : 'Zuordnen'}
        </FensterKnopf>
      }
    >
      <p className={felder.unter}>
        <b>{vorschlag.titel}</b> · von {vorschlag.name}
      </p>
      <label className={felder.feld}>
        <span>Für</span>
        <select
          className={felder.eingabe}
          value={fuer}
          disabled={laeuft}
          onChange={(e) => setFuer(e.target.value)}
        >
          {sitzungen.map((s) => (
            <option key={s.schluessel} value={s.schluessel}>
              {sitzungText(s, zeitzone)}
            </option>
          ))}
        </select>
      </label>
      {fehler && (
        <p className={felder.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}

/**
 * **Vorschlag ablehnen** (S5-4, auch für To-Do-Vorschläge W9b) – die Begründung ist freiwillig; wer vorschlug, sieht sie beim
 * Vorschlag. `sieht` ersetzt den Satz, wie lange und wo sie zu sehen ist.
 */
export function VorschlagAblehnen({
  vorschlag,
  sieht,
  onAblehnen,
  onClose,
}: {
  vorschlag: Pick<Vorschlag, 'titel' | 'name'>;
  sieht?: string;
  onAblehnen: (grund: string) => Promise<void>;
  onClose: () => void;
}) {
  const [grund, setGrund] = useState('');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const ablehnen = async () => {
    setLaeuft(true);
    setFehler(null);
    try {
      await onAblehnen(grund);
    } catch (e) {
      setLaeuft(false);
      setFehler(fehlerMeldung(e).text);
    }
  };
  const vorname = vorschlag.name.split(' ')[0];
  return (
    <Sheet
      title="Vorschlag ablehnen"
      onClose={onClose}
      beschaeftigt={laeuft}
      knoepfe={
        <FensterKnopf disabled={laeuft} art="gefahr" onClick={() => void ablehnen()}>
          {laeuft ? 'Wird gespeichert …' : 'Ablehnen'}
        </FensterKnopf>
      }
    >
      <p className={felder.unter}>
        <b>{vorschlag.titel}</b> · von {vorschlag.name}
      </p>
      <label className={felder.feld}>
        <span>Begründung (freiwillig – {sieht ?? `${vorname} sieht sie beim Vorschlag`})</span>
        <textarea
          className={`${felder.eingabe} ${styles.text}`}
          value={grund}
          rows={3}
          disabled={laeuft}
          placeholder="z. B. Klären wir im Gemeinderat."
          onChange={(e) => setGrund(e.target.value)}
        />
      </label>
      {fehler && (
        <p className={felder.fehler} role="alert">
          {fehler}
        </p>
      )}
    </Sheet>
  );
}
