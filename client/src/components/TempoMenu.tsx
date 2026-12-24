import { useEffect, useRef, useState } from 'react';
import { MAX_BPM, MIN_BPM, isPulsable } from '../utils/bpmPulse';
import { tempoAusTipps } from '../utils/tapTempo';
import {
  gezaehlteSchlaegeProTakt,
  gespeichertesTempo,
  gezaehltesTempo,
  klicksJeSchlag,
  moeglicheZaehlweisen,
  naechsteBetonung,
  type Betonung,
  UNTERTEILUNGEN,
  VORZAEHLER_TAKTE,
  type Unterteilung,
  wirksameZaehlweise,
} from '../utils/metronome';
import { Segment } from '@ui/bedienung/Segment';
import { Drehrad } from '@ui/bedienung/Drehrad';
import { SchlagPunkte } from '@ui/bedienung/SchlagPunkte';
import { NotenZeichen } from './NotenZeichen';
import { useSchlag } from '../hooks/useSchlag';
import eigene from './TempoMenu.module.scss';
import { Icon } from '@ui/icons/icons';
import type { KlickModus } from '../hooks/useMetronome';
import { WerkzeugFenster } from './WerkzeugFenster';
import styles from '../pages/ChordChart.module.scss';

/**
 * Das Tempo-Menü hinter dem Metronom – alles rund ums Tempo an EINER Stelle.
 *
 * **Ein Wert, vier Wege.** Oben steht genau EIN Tempo. Es beginnt bei dem, was in ChurchTools
 * hinterlegt ist, und lässt sich per −/+, per Texteingabe und per Antippen ändern. Vorher standen
 * hier zwei Zahlen nebeneinander (die des Lieds und die angetippte), und es war nicht zu erkennen,
 * welche gerade gilt. Jetzt gilt immer die eine – Puls und Klick laufen mit ihr, sodass man ein
 * angetipptes Tempo erst **hört** und dann speichert.
 *
 * **Die Trennlinie im Menü ist inhaltlich, nicht optisch:** Oberhalb steht, was nur MIR gehört
 * (Puls und Klick, nichts wird gespeichert). Unterhalb der Speichern-Knopf – der gilt für ALLE, die
 * das Lied öffnen. Deshalb ist er als einziger deutlich markiert.
 *
 * **Der Rahmen ist fest.** Breite fix, Hinweiszeile und Speichern-Knopf sind IMMER da (nur
 * abgeblendet, wenn nichts zu speichern ist). Vorher wuchs das Menü beim Antippen in beide
 * Richtungen und sprang unter dem Finger weg – gemeldet mit zwei Bildschirmfotos.
 */
interface TempoMenuProps {
  /** Tempo, das in ChurchTools steht. Maßstab dafür, ob etwas abweicht. */
  liedTempo: number | null;
  /** Eingestelltes Tempo. `null` heißt „wie im Lied". Damit laufen Puls und Klick. */
  wert: number | null;
  onWert: (bpm: number | null) => void;
  /** Taktart des Lieds – bestimmt Vorschlag und mögliche Zählweisen. */
  timeSig: string | null;
  /** Gewählte Zählweise, `null` = aus der Taktart abgeleitet. */
  zaehlweise: number | null;
  onZaehlweise: (z: number | null) => void;
  /** Die GELTENDE Unterteilung (K2) – was nicht aufgeht, steht hier schon als „schlag“. */
  unterteilung: Unterteilung;
  onUnterteilung: (u: Unterteilung | null) => void;
  /** Betonung je gezähltem Schlag (K3). */
  betonungen: Betonung[];
  onBetonungen: (muster: Betonung[]) => void;
  /** Blitz am Blattrand (K4). */
  blitz: boolean;
  onBlitz: (an: boolean) => void;
  /** „Folgt dem Ablauf“: beim Liedwechsel gilt das Tempo des neuen Lieds. */
  folgt: boolean;
  onFolgt: (an: boolean) => void;
  /** Ton an – aus heißt: Der Klick läuft, man sieht ihn nur. */
  ton: boolean;
  onTon: (an: boolean) => void;
  /** Lautstärke in Prozent. */
  lautstaerke: number;
  onLautstaerke: (prozent: number) => void;
  /** Takte des Vorzählers (0 = aus) – gilt für alle Lieder dieses Kontos. */
  vorzaehler: number;
  onVorzaehler: (takte: number) => void;
  /** Läuft der sichtbare Puls? */
  puls: boolean;
  onPuls: (an: boolean) => void;
  klick: KlickModus;
  onKlick: (modus: KlickModus) => void;
  /** Darf der Nutzer das Tempo in ChurchTools ändern? (gleiche Regel wie beim Bearbeiten) */
  darfSpeichern: boolean;
  /** Speichert das eingestellte Tempo. Meldet, ob es geklappt hat. */
  onSpeichern: (tempo: number) => Promise<void>;
  onClose: () => void;
}

/**
 * Startwert für −/+, wenn weder im Lied noch im Menü ein Tempo steht.
 *
 * 120 ist der Voreinstellwert praktisch jedes Metronoms und liegt in der Mitte dessen, was in
 * Gottesdiensten vorkommt. Von dort sind es in beide Richtungen wenige Tipps – ein Startwert am
 * Rand des Bereichs (20 oder 300) wäre praktisch unbrauchbar.
 */
const START_OHNE_TEMPO = 120;

const UNTERTEILUNG_NAME: Record<Unterteilung, string> = {
  schlag: 'Schlag',
  achtel: 'Achtel',
  triolen: 'Triolen',
  sechzehntel: 'Sechzehntel',
};

/**
 * Auf den erlaubten Bereich begrenzen. Die Grenzen kommen aus `@shared/tempo`.
 *
 * Gedeckelt wird der Wert, der GESPEICHERT wird – der gefühlte Schlag –, nicht das gezählte Tempo:
 * Genau diese Zahl prüft auch der Server, und genau sie bekommen später andere zu sehen. Die Grenze
 * hängt so nicht von einer persönlichen Einstellung ab.
 */
function begrenzen(bpm: number): number {
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

export function TempoMenu({
  liedTempo,
  wert,
  onWert,
  timeSig,
  zaehlweise,
  onZaehlweise,
  unterteilung,
  onUnterteilung,
  vorzaehler,
  onVorzaehler,
  betonungen,
  onBetonungen,
  blitz,
  onBlitz,
  folgt,
  onFolgt,
  ton,
  onTon,
  lautstaerke,
  onLautstaerke,
  puls,
  onPuls,
  klick,
  onKlick,
  darfSpeichern,
  onSpeichern,
  onClose,
}: TempoMenuProps) {
  const gilt = wert ?? liedTempo;
  const abweichend = gilt !== null && gilt !== liedTempo;

  const zw = wirksameZaehlweise(zaehlweise, timeSig);
  const moeglich = moeglicheZaehlweisen(timeSig);
  const gezaehlt = gezaehltesTempo(gilt, zw, timeSig);

  // Die Tipp-Zeitpunkte sind KEIN Zustand: Sie lösen kein Neuzeichnen aus, das ermittelte Tempo
  // schon. In einer Ref bleiben sie über Renders erhalten, ohne bei jedem Tipp zu rendern.
  const tipps = useRef<number[]>([]);
  const [speichert, setSpeichert] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /** Erklärung, wenn eine eingetippte Zahl begrenzt wurde. */
  const [meldung, setMeldung] = useState('');
  const [imFeld, setImFeld] = useState(false);
  const schlag = useSchlag();

  // Eigener Zustand fürs Eingabefeld: Beim Tippen entstehen zwischendurch unfertige Eingaben („1",
  // leer, „12"). Würde jede davon sofort nach oben gemeldet, spränge der Puls auf 1 und das Feld
  // ließe sich nicht leeren. Gemeldet wird erst, was im erlaubten Bereich liegt.
  const [eingabe, setEingabe] = useState(gilt === null ? '' : String(gilt));
  const zuletztGezeigt = useRef(gilt);
  useEffect(() => {
    // Von AUSSEN geändert (−/+, Antippen, anderes Lied)? Dann das Feld nachziehen. Bei Änderungen
    // aus dem Feld selbst darf das nicht passieren – sonst würde „07" beim Tippen zu „7".
    if (gilt !== zuletztGezeigt.current) {
      zuletztGezeigt.current = gilt;
      setEingabe(gilt === null ? '' : String(gilt));
    }
  }, [gilt]);

  const setzen = (bpm: number) => {
    const b = begrenzen(bpm);
    zuletztGezeigt.current = b;
    setEingabe(String(b));
    onWert(b);
    setFehler(null);
    setMeldung('');
  };

  const schritt = (d: number) => setzen((gilt ?? START_OHNE_TEMPO) + d);

  const eingetippt = (text: string) => {
    setEingabe(text);
    const n = Number(text);
    if (text.trim() !== '' && Number.isInteger(n) && n >= MIN_BPM && n <= MAX_BPM) {
      zuletztGezeigt.current = n;
      onWert(n);
      setFehler(null);
      setMeldung('');
    }
  };

  // Beim Antippen leert sich das Feld, die alte Zahl bleibt grau sichtbar: Markieren ist am iPad unzuverlässig.
  const feldBetreten = () => {
    setImFeld(true);
    setEingabe('');
  };
  // Beim Verlassen aufräumen: Außerhalb des Bereichs wird begrenzt und das gesagt, sonst steht wieder der geltende Wert.
  const feldVerlassen = () => {
    setImFeld(false);
    const n = Number(eingabe);
    if (eingabe.trim() !== '' && Number.isInteger(n) && (n < MIN_BPM || n > MAX_BPM)) {
      setzen(n);
      setMeldung(
        n > MAX_BPM
          ? `Höchstens ${MAX_BPM} – auf ${MAX_BPM} gesetzt`
          : `Mindestens ${MIN_BPM} – auf ${MIN_BPM} gesetzt`,
      );
      return;
    }
    setEingabe(gilt === null ? '' : String(gilt));
  };

  const antippen = () => {
    tipps.current = [...tipps.current, performance.now()].slice(-16);
    const t = tempoAusTipps(tipps.current);
    // Getippt wird in GEZÄHLTEN Schlägen, gespeichert wird der gefühlte Schlag (bei 6/8 das
    // punktierte Viertel) – die Umkehrung steht in `gespeichertesTempo`, nicht hier.
    if (t !== null) setzen(gespeichertesTempo(t, zw, timeSig));
  };

  const zuruecksetzen = () => {
    tipps.current = [];
    onWert(null);
    zuletztGezeigt.current = liedTempo;
    setEingabe(liedTempo === null ? '' : String(liedTempo));
    setFehler(null);
    setMeldung('');
  };

  const speichern = async () => {
    if (gilt === null) return;
    setSpeichert(true);
    setFehler(null);
    try {
      await onSpeichern(gilt);
      tipps.current = [];
      onClose();
    } catch (e) {
      // Der Fehler bleibt stehen und das Menü offen – das eingestellte Tempo ist Arbeit, die nicht
      // verloren gehen darf, nur weil ChurchTools kurz nicht wollte (#270).
      setFehler(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setSpeichert(false);
    }
  };

  const laeuft = klick !== 'aus';
  /** Starten schließt das Fenster – dann ist das Zählbild frei. Stoppen lässt es offen. */
  const starten = (modus: KlickModus) => {
    onKlick(modus);
    if (modus !== 'aus') onClose();
  };
  const tonMoeglich = isPulsable(gezaehlt);

  /** Was unter der Trennlinie steht. Immer EINE Zeile, damit der Rahmen nicht springt. */
  const hinweis = fehler
    ? fehler
    : gezaehlt !== null && !tonMoeglich
      ? `Zu ${gezaehlt < MIN_BPM ? 'langsam' : 'schnell'} zum Klicken – andere Zählweise wählen`
      : !darfSpeichern
        ? 'Zum Ändern in ChurchTools fehlt dir die Berechtigung – der Wert gilt nur hier.'
        : abweichend
          ? 'Speichern setzt das Tempo in ChurchTools – für alle, die dieses Lied öffnen.'
          : 'Puls und Klick laufen nur bei dir – in ChurchTools ändert sich nichts.';

  return (
    <WerkzeugFenster className={styles.tempoMenu} onClose={onClose}>
      <div className={eigene.spalten}>
        <div className={eigene.radSpalte}>
          <div className={styles.menuLblRow}>
            <span className={styles.menuLbl}>Tempo</span>
            <button
              className={styles.menuLink}
              onClick={zuruecksetzen}
              disabled={!abweichend}
              title="Zurück auf das Tempo aus ChurchTools"
            >
              Zurücksetzen
            </button>
          </div>
          <Drehrad
            label="Tempo-Drehrad"
            wert={gilt ?? START_OHNE_TEMPO}
            min={MIN_BPM}
            max={MAX_BPM}
            onWert={setzen}
          >
            <input
              className={eigene.zahl}
              type="text"
              inputMode="numeric"
              enterKeyHint="done"
              value={eingabe}
              onChange={(e) => eingetippt(e.target.value)}
              onFocus={feldBetreten}
              onBlur={feldVerlassen}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              aria-label={`Tempo in Schlägen je Minute (${MIN_BPM} bis ${MAX_BPM})`}
              placeholder={imFeld && gilt !== null ? String(gilt) : '–'}
            />
            <span className={eigene.bpm}>bpm</span>
          </Drehrad>
          <div className={eigene.meldung} aria-live="polite">
            {meldung}
          </div>
          <div className={eigene.tasten}>
            <button
              className={styles.iconBtn}
              onClick={() => schritt(-1)}
              aria-label="Tempo verringern"
            >
              <Icon name="minus" size={20} stroke={2.2} />
            </button>
            <button
              className={styles.segBtn}
              onClick={antippen}
              aria-label="Tempo antippen – im Takt mittippen"
              title="Im Takt mittippen"
            >
              <Icon name="tap" size={18} stroke={1.9} /> Antippen
            </button>
            <button
              className={styles.iconBtn}
              onClick={() => schritt(1)}
              aria-label="Tempo erhöhen"
            >
              <Icon name="plus" size={20} stroke={2.2} />
            </button>
          </div>
          {/* IMMER da – eine Zeile, die kommt und geht, ließe das Fenster springen. */}
          <div className={eigene.rate}>
            {gezaehlt === null
              ? 'kein Tempo eingestellt'
              : `klickt ${Math.round(gezaehlt)} ×/min${ton ? '' : ' · ohne Ton'}`}
          </div>

          {/* „Los“ klickt dauerhaft – mit Vorzähler erst eingezählt. „Nur einzählen“ endet in Stille. */}
          <div className={styles.klickKnoepfe}>
            <button
              className={styles.menuGo}
              onClick={() => starten(laeuft ? 'aus' : 'dauerhaft')}
              disabled={!tonMoeglich && !laeuft}
            >
              <Icon name={laeuft ? 'pause' : 'play'} size={16} stroke={2} />
              {laeuft ? 'Klick stoppen' : vorzaehler > 0 ? 'Einzählen & los' : 'Los'}
            </button>
            <button
              className={`${styles.segBtn}${klick === 'einzaehlen' ? ' ' + styles.on : ''}`}
              onClick={() => starten(klick === 'einzaehlen' ? 'aus' : 'einzaehlen')}
              disabled={!tonMoeglich || vorzaehler === 0}
              aria-pressed={klick === 'einzaehlen'}
            >
              Nur einzählen
            </button>
          </div>
        </div>

        <div className={eigene.regler}>
          <div className={styles.menuLbl}>Schläge · Tipp: betont / normal / stumm</div>
          <SchlagPunkte
            muster={betonungen}
            jetzt={schlag?.imTakt ?? null}
            onTipp={(i) =>
              onBetonungen(betonungen.map((b, j) => (j === i ? naechsteBetonung(b) : b)))
            }
          />

          {/* Auf den Knöpfen steht, was man ZÄHLT (Schläge je Takt), nicht wie gruppiert wird. Angeboten wird nur,
                was in der Taktart aufgeht; der Rest bleibt gesperrt stehen. */}
          <div className={styles.menuLbl}>Schläge je Takt</div>
          <Segment
            ariaLabel="Schläge je Takt"
            className={styles.klickWahl}
            value={zaehlweise === null ? 'auto' : String(zaehlweise)}
            onChange={(v) => onZaehlweise(v === 'auto' ? null : Number(v))}
            disabled={([1, 2, 3] as const).filter((z) => !moeglich.includes(z)).map(String)}
            options={[
              { value: 'auto', label: 'Auto' },
              // Ein Strich statt einer Zahl, wenn es nicht aufgeht: Im 4/4 fiele die Dreier-Wahl sonst auf denselben
              // Wert wie die Einzel-Wahl zurück – zwei Knöpfe mit einer 4, einer davon gesperrt.
              ...([1, 2, 3] as const).map((z) => ({
                value: String(z),
                label: moeglich.includes(z) ? gezaehlteSchlaegeProTakt(timeSig, z) : '–',
                name: moeglich.includes(z)
                  ? `${gezaehlteSchlaegeProTakt(timeSig, z)} Schläge je Takt`
                  : 'in dieser Taktart nicht möglich',
              })),
            ]}
          />
          <div className={styles.menuLbl}>Unterteilung</div>
          <Segment
            ariaLabel="Unterteilung"
            className={styles.klickWahl}
            value={unterteilung}
            onChange={(u) => onUnterteilung(u === 'schlag' ? null : u)}
            disabled={UNTERTEILUNGEN.filter((u) => klicksJeSchlag(u, timeSig, zw) === null)}
            options={UNTERTEILUNGEN.map((u) => ({
              value: u,
              label: <NotenZeichen art={u} />,
              name: UNTERTEILUNG_NAME[u],
            }))}
          />
          <div className={styles.menuLbl}>Vorzähler</div>
          <Segment
            ariaLabel="Vorzähler"
            className={styles.klickWahl}
            value={String(vorzaehler)}
            onChange={(t) => onVorzaehler(Number(t))}
            options={VORZAEHLER_TAKTE.map((t) => ({
              value: String(t),
              label: t === 0 ? 'Aus' : t === 1 ? '1 Takt' : '2 Takte',
            }))}
          />

          {(
            [
              ['Blitz am Blattrand', blitz, onBlitz, false],
              ['Sichtbarer Puls', puls, onPuls, !tonMoeglich],
              ['Folgt dem Ablauf', folgt, onFolgt, false],
              ['Ton', ton, onTon, false],
            ] as const
          ).map(([name, an, setzeAn, gesperrt]) => (
            <div key={name} className={eigene.zeile}>
              <span className={styles.menuLbl}>{name}</span>
              <Segment
                ariaLabel={name}
                className={eigene.anAus}
                value={an ? 'an' : 'aus'}
                onChange={(v) => setzeAn(v === 'an')}
                disabled={gesperrt ? ['an'] : []}
                options={[
                  { value: 'aus', label: 'Aus' },
                  { value: 'an', label: 'An' },
                ]}
              />
            </div>
          ))}

          <div className={eigene.zeile}>
            <span className={styles.menuLbl}>Lautstärke</span>
            <span className={eigene.rate}>{ton ? `${lautstaerke} %` : 'Ton aus'}</span>
          </div>
          <input
            className={eigene.laut}
            type="range"
            min={0}
            max={100}
            value={lautstaerke}
            aria-label="Lautstärke"
            disabled={!ton}
            onChange={(e) => onLautstaerke(Number(e.target.value))}
          />
        </div>
      </div>

      <div className={`${styles.menuHint}${fehler ? ' ' + styles.menuError : ''}`}>{hinweis}</div>
      <button
        className={`${styles.menuGo} ${styles.menuSpeichern}`}
        onClick={() => void speichern()}
        disabled={!darfSpeichern || !abweichend || speichert}
      >
        {speichert ? (
          'Speichern…'
        ) : (
          <>
            <Icon name="metronome" size={16} stroke={2} /> {gilt ?? '–'} in ChurchTools speichern
          </>
        )}
      </button>
    </WerkzeugFenster>
  );
}
