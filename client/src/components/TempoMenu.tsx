import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MAX_BPM, MIN_BPM } from '../utils/bpmPulse';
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
  type Unterteilung,
  wirksameZaehlweise,
} from '../utils/metronome';
import {
  EINZAEHL_TAKTE,
  einzaehlKurz,
  einzaehlLaenge,
  einzaehlSatz,
  type EinzaehlTakte,
  mitSignal,
  type Signal,
  signalUmschalten,
  startText,
} from '../utils/klickLauf';
import type { TempoSteuerung } from '../hooks/useTempoSteuerung';
import { useSchlag } from '../hooks/useSchlag';
import { Segment } from '@ui/bedienung/Segment';
import { Drehrad } from '@ui/bedienung/Drehrad';
import { KlickZeile } from '@ui/bedienung/KlickZeile';
import { SchalterKnopf } from '@ui/bedienung/SchalterKnopf';
import { SchlagPunkte } from '@ui/bedienung/SchlagPunkte';
import { TextKnopf } from '@ui/bedienung/TextKnopf';
import { Icon } from '@ui/icons/icons';
import { NotenZeichen } from './NotenZeichen';
import { WerkzeugFenster } from './WerkzeugFenster';
import styles from './TempoMenu.module.scss';

/**
 * **Das Klick-Fenster hinter dem Metronom** (Entwurf 4, 24.12.2026): eine schmale Spalte, EIN Startknopf, Seltenes auf
 * zwei Unterseiten.
 *
 * **Ein Tempo, vier Wege:** Rad, −/+, Eintippen und „Tippen“ ändern dieselbe Zahl; der laufende Takt zieht mit. So hört
 * oder sieht man ein Tempo erst und speichert es dann.
 *
 * **Speichern gilt für alle, alles andere nur hier.** Darum erscheinen „Zurücksetzen“ und „… in ChurchTools speichern“
 * nur, wenn das Tempo vom Lied abweicht – ganz unten, damit darüber nichts unter dem Finger wegspringt.
 */
interface TempoMenuProps {
  steuerung: TempoSteuerung;
  /** Tempo, das in ChurchTools steht. Maßstab dafür, ob etwas abweicht. */
  liedTempo: number | null;
  /** Taktart des Lieds – bestimmt Vorschlag und mögliche Zählweisen. */
  timeSig: string | null;
  /** Gewählte Zählweise, `null` = aus der Taktart abgeleitet. */
  zaehlweise: number | null;
  onZaehlweise: (z: number | null) => void;
  onUnterteilung: (u: Unterteilung | null) => void;
  onBetonungen: (muster: Betonung[]) => void;
  /** Darf der Nutzer das Tempo in ChurchTools ändern? (gleiche Regel wie beim Bearbeiten) */
  darfSpeichern: boolean;
  /** Speichert das eingestellte Tempo. Wirft, wenn es nicht geklappt hat. */
  onSpeichern: (tempo: number) => Promise<void>;
  onClose: () => void;
}

/**
 * Startwert für Rad und −/+, wenn weder im Lied noch im Fenster ein Tempo steht: der Voreinstellwert praktisch jedes
 * Metronoms, von dem aus es in beide Richtungen nur wenige Schritte sind.
 */
const START_OHNE_TEMPO = 120;

const UNTERTEILUNG_NAME: Record<Unterteilung, string> = {
  schlag: 'Schlag',
  achtel: 'Achtel',
  triolen: 'Triolen',
  sechzehntel: 'Sechzehntel',
};

const SIGNAL_ZEICHEN: { id: Signal; name: string; bild: ReactNode }[] = [
  {
    id: 'ton',
    name: 'Ton',
    bild: (
      <>
        <path d="M4 9v6h4l5 4V5L8 9z" />
        <path d="M17 9a4 4 0 0 1 0 6" />
      </>
    ),
  },
  { id: 'puls', name: 'Puls', bild: <circle cx="12" cy="12" r="5" fill="currentColor" /> },
  { id: 'rand', name: 'Rand', bild: <rect x="4" y="4" width="16" height="16" rx="2" /> },
  { id: 'zahl', name: 'Zahl', bild: <path d="M9 8l4-3v14" /> },
];

/**
 * Auf den erlaubten Bereich begrenzen (`@shared/tempo`). Gedeckelt wird der gefühlte Schlag, der gespeichert wird –
 * genau diese Zahl prüft auch der Server –, nicht das gezählte Tempo.
 */
function begrenzen(bpm: number): number {
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

export function TempoMenu({
  steuerung,
  liedTempo,
  timeSig,
  zaehlweise,
  onZaehlweise,
  onUnterteilung,
  onBetonungen,
  darfSpeichern,
  onSpeichern,
  onClose,
}: TempoMenuProps) {
  const {
    tempoWert: wert,
    setTempoWert: onWert,
    soLaeuft,
    setSoLaeuft,
    betonungen,
    unterteilung,
    laeuft,
    spielbar,
    lautstaerke,
  } = steuerung;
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
  const [seite, setSeite] = useState<'start' | 'einzaehlen' | 'takt'>('start');
  const schlag = useSchlag();

  // Eigener Zustand fürs Eingabefeld: Beim Tippen entstehen zwischendurch unfertige Eingaben („1",
  // leer, „12"). Würde jede davon sofort nach oben gemeldet, spränge der Takt auf 1 und das Feld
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
      // Der Fehler bleibt stehen und das Fenster offen – das eingestellte Tempo ist Arbeit, die nicht
      // verloren gehen darf, nur weil ChurchTools kurz nicht wollte (#270).
      setFehler(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
    } finally {
      setSpeichert(false);
    }
  };

  /** Starten schließt das Fenster – dann ist das Blatt mit dem Zählbild frei. Stoppen lässt es offen. */
  const startStopp = () => {
    if (laeuft) return steuerung.stoppen();
    steuerung.starten();
    onClose();
  };

  /** Die Zeile unter dem Rad ist immer da – so springt nichts, wenn eine Meldung kommt oder geht. */
  const unterDemRad =
    meldung ||
    (gezaehlt === null
      ? 'Kein Tempo eingestellt'
      : !spielbar
        ? `Zu ${gezaehlt < MIN_BPM ? 'langsam' : 'schnell'} – unter „Takt & Klang“ andere Schläge je Takt wählen`
        : '');

  const unterseite = (titel: string, inhalt: ReactNode) => (
    // `key`: Jede Seite beginnt oben – am Handy quer blieb sonst stehen, wohin man auf der vorigen gescrollt hatte.
    <WerkzeugFenster key={seite} className={styles.tempoMenu} onClose={onClose}>
      <div className={styles.unterkopf}>
        <TextKnopf onClick={() => setSeite('start')} ariaLabel="Zurück">
          <Icon name="chev-left" size={20} stroke={2.2} />
        </TextKnopf>
        {titel}
      </div>
      {inhalt}
    </WerkzeugFenster>
  );

  if (seite === 'einzaehlen') {
    const ohne = soLaeuft.takte === 0;
    return unterseite(
      'Einzählen',
      <>
        <div className={styles.titel}>Länge</div>
        <Segment
          ariaLabel="Länge"
          className={styles.wahl}
          value={String(soLaeuft.takte)}
          onChange={(t) =>
            setSoLaeuft(mitSignal({ ...soLaeuft, takte: Number(t) as EinzaehlTakte }))
          }
          options={EINZAEHL_TAKTE.map((t) => ({ value: String(t), label: einzaehlLaenge(t) }))}
        />
        <div className={styles.titel}>Nach dem Einzählen</div>
        <Segment
          ariaLabel="Nach dem Einzählen"
          className={styles.wahl}
          // Ohne Einzählen läuft der Takt gleich los – die gemerkte Wahl gilt wieder, sobald eingezählt wird.
          value={ohne ? 'weiter' : soLaeuft.danach}
          disabled={ohne ? ['stille', 'weiter'] : []}
          onChange={(danach) => setSoLaeuft({ ...soLaeuft, danach })}
          options={[
            { value: 'stille', label: 'Stille' },
            { value: 'weiter', label: 'Takt läuft weiter' },
          ]}
        />
        <div className={styles.satz}>{einzaehlSatz(soLaeuft)}</div>
      </>,
    );
  }

  if (seite === 'takt') {
    return unterseite(
      'Takt & Klang',
      <>
        <div className={styles.titel}>Betonung (antippen)</div>
        <SchlagPunkte
          muster={betonungen}
          jetzt={schlag?.imTakt ?? null}
          onTipp={(i) =>
            onBetonungen(betonungen.map((b, j) => (j === i ? naechsteBetonung(b) : b)))
          }
        />
        {/* Auf den Knöpfen steht, was man ZÄHLT, nicht wie gruppiert wird. Was in der Taktart nicht aufgeht, bleibt
            gesperrt stehen – mit Strich, sonst stünden im 4/4 zwei Knöpfe mit einer 4 da. */}
        <div className={styles.titel}>Schläge je Takt</div>
        <Segment
          ariaLabel="Schläge je Takt"
          className={styles.wahl}
          value={zaehlweise === null ? 'auto' : String(zaehlweise)}
          onChange={(v) => onZaehlweise(v === 'auto' ? null : Number(v))}
          disabled={([1, 2, 3] as const).filter((z) => !moeglich.includes(z)).map(String)}
          options={[
            { value: 'auto', label: 'Auto' },
            ...([1, 2, 3] as const).map((z) => ({
              value: String(z),
              label: moeglich.includes(z) ? gezaehlteSchlaegeProTakt(timeSig, z) : '–',
              name: moeglich.includes(z)
                ? `${gezaehlteSchlaegeProTakt(timeSig, z)} Schläge je Takt`
                : 'in dieser Taktart nicht möglich',
            })),
          ]}
        />
        <div className={styles.titel}>Unterteilung</div>
        <Segment
          ariaLabel="Unterteilung"
          className={styles.wahl}
          value={unterteilung}
          onChange={(u) => onUnterteilung(u === 'schlag' ? null : u)}
          disabled={UNTERTEILUNGEN.filter((u) => klicksJeSchlag(u, timeSig, zw) === null)}
          options={UNTERTEILUNGEN.map((u) => ({
            value: u,
            label: <NotenZeichen art={u} />,
            name: UNTERTEILUNG_NAME[u],
          }))}
        />
        <div className={styles.titel}>
          <span>Lautstärke</span>
          <span>{soLaeuft.ton ? `${lautstaerke} %` : 'Ton aus'}</span>
        </div>
        <input
          className={styles.laut}
          type="range"
          min={0}
          max={100}
          value={lautstaerke}
          aria-label="Lautstärke"
          disabled={!soLaeuft.ton}
          onChange={(e) => steuerung.setLautstaerke(Number(e.target.value))}
        />
      </>,
    );
  }

  return (
    <WerkzeugFenster key="start" className={styles.tempoMenu} onClose={onClose}>
      <div className={styles.radZeile}>
        <button className={styles.rund} onClick={() => schritt(-1)} aria-label="Tempo verringern">
          <Icon name="minus" size={20} stroke={2.2} />
        </button>
        <Drehrad
          label="Tempo-Drehrad"
          wert={gilt ?? START_OHNE_TEMPO}
          min={MIN_BPM}
          max={MAX_BPM}
          onWert={setzen}
        >
          <input
            className={styles.zahl}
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
          <button
            className={styles.tippen}
            onClick={antippen}
            aria-label="Tippen – das Tempo im Takt antippen"
          >
            Tippen
          </button>
        </Drehrad>
        <button className={styles.rund} onClick={() => schritt(1)} aria-label="Tempo erhöhen">
          <Icon name="plus" size={20} stroke={2.2} />
        </button>
      </div>
      <div className={styles.meldung} aria-live="polite">
        {unterDemRad}
      </div>
      <button className={styles.start} onClick={startStopp} disabled={!spielbar && !laeuft}>
        <Icon name={laeuft ? 'pause' : 'play'} size={16} stroke={2} />
        {laeuft ? 'Stoppen' : startText(soLaeuft)}
      </button>

      <div className={styles.zeilen}>
        <KlickZeile onClick={() => setSeite('einzaehlen')}>
          <span>Einzählen</span>
          <span className={styles.wert}>{einzaehlKurz(soLaeuft)}</span>
        </KlickZeile>
        <div className={styles.signale} role="group" aria-label="Signal">
          <span>Signal</span>
          {SIGNAL_ZEICHEN.map(({ id, name, bild }) => (
            <button
              key={id}
              className={styles.signal}
              aria-pressed={soLaeuft[id]}
              onClick={() => setSoLaeuft(signalUmschalten(soLaeuft, id))}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {bild}
              </svg>
              {name}
            </button>
          ))}
        </div>
        <SchalterKnopf
          an={soLaeuft.auto}
          onClick={() => setSoLaeuft({ ...soLaeuft, auto: !soLaeuft.auto })}
        >
          Beim Weiterblättern starten
        </SchalterKnopf>
        <SchalterKnopf
          an={steuerung.nurDiesesLied}
          onClick={() => steuerung.setNurDiesesLied(!steuerung.nurDiesesLied)}
        >
          Nur für dieses Lied
        </SchalterKnopf>
        <KlickZeile onClick={() => setSeite('takt')}>
          <span>Takt & Klang</span>
          <span className={styles.wert}>{steuerung.schlaegeProTakt} Schläge</span>
        </KlickZeile>
      </div>

      {abweichend && (
        <div className={styles.speichern}>
          <div className={fehler ? styles.fehler : styles.satz} role={fehler ? 'alert' : undefined}>
            {fehler ??
              (darfSpeichern
                ? 'Speichern gilt für alle, die dieses Lied öffnen.'
                : 'Zum Speichern in ChurchTools fehlt dir die Berechtigung – das Tempo gilt nur hier.')}
          </div>
          <div className={styles.speicherZeile}>
            <TextKnopf onClick={zuruecksetzen} titel="Zurück auf das Tempo aus ChurchTools">
              Zurücksetzen
            </TextKnopf>
            {darfSpeichern && (
              <TextKnopf onClick={() => void speichern()} disabled={speichert}>
                {speichert ? 'Speichern…' : `${gilt} in ChurchTools speichern`}
              </TextKnopf>
            )}
          </div>
        </div>
      )}
    </WerkzeugFenster>
  );
}
