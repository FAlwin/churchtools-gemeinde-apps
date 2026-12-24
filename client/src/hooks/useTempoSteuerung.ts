import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { MutableRefObject } from 'react';
import type { SetlistSong } from '@shared/types/index';
import type { SongSettings } from '../utils/chartSettings';
import { isPulsable } from '../utils/bpmPulse';
import { betonungenFuer, taktRaster } from '../utils/metronome';
import {
  getKlickLauf,
  getKlickLaut,
  KLICK_LAUT_VORGABE,
  klickLaufAbonnieren,
  klickLaufFuer,
  setKlickLauf,
  setKlickLaufEigen,
  setKlickLaut,
} from '../utils/devicePrefs';
import { laeuftWeiter, nachLiedwechsel, type KlickLauf } from '../utils/klickLauf';
import { tonSchliessen, tonVorlaufMs, tonWecken } from '../utils/klickTon';
import { schlagMelden } from '../utils/schlagAnzeige';
import { useLatestRef } from './useLatestRef';
import { einzaehlEndeMs, useMetronome, type MetronomLauf } from './useMetronome';

/** So lange muss das Tempo still stehen, bis der laufende Takt es übernimmt (beim Drehen am Rad). */
export const TEMPO_RUHE_MS = 200;
/** So lange muss nach dem Blättern Ruhe sein, bis das neue Lied einzählt – wer durchblättert, hört nichts. */
export const LIED_RUHE_MS = 250;

/** Diese Gesten lassen auf iOS Ton zu; `touchend` und `pointerup` kommen auch nach dem Wischen. */
const WECKER = ['touchend', 'pointerup', 'click', 'keydown'] as const;

/** Wo im Ablauf das gewählte Lied steht und wie es dahin kam. */
export interface LiedStelle {
  /** Index im Ablauf; `null`, solange die Seiten noch nicht aufgebaut sind. */
  stelle: number | null;
  /** Zählt, wie oft der Mensch geblättert hat (`useChartNavigation`). */
  zug: number;
  /** Beim Malen und im Editor startet nichts von selbst. */
  gesperrtRef: MutableRefObject<boolean>;
}

/** `vorbei`: gehörte zum vorigen Lied. Er bleibt bis nach der Ruhe stehen, damit der Ton-Ausgang offen bleibt. */
type Lauf = MetronomLauf & { stelle: number; vorbei?: true };

/** Läuft der Takt schon dauerhaft, ist das Einzählen also vorbei? */
const laeuftDauerhaft = (l: MetronomLauf) =>
  l.weiter && (l.einzaehlTakte === 0 || performance.now() >= einzaehlEndeMs(l));

/**
 * **Tempo und Klick des Liedblatts** (#145, Entwurf 4 vom 24.12.2026).
 *
 * Es gibt EINEN Lauf; Ton, Puls, Rand und Zahl sind nur seine Signale. Wie er abläuft, steht je Gerät in
 * `devicePrefs` (Regeln: `klickLauf.ts`). Beim Öffnen des Liederhefts läuft nichts – im Gottesdienst soll nichts
 * unerwartet blinken oder klicken.
 *
 * Ein Lauf gehört zu EINER Stelle im Ablauf und trägt sein Tempo selbst: Schon im ersten Durchlauf nach dem
 * Liedwechsel gilt er nicht mehr – ein neues Lied klickt nie im alten Tempo.
 */
export function useTempoSteuerung(
  song: SetlistSong,
  set: SongSettings,
  lieder: readonly { id: number }[],
  { stelle, zug, gesperrtRef }: LiedStelle,
) {
  // ── Tempo ──
  // Im Klick-Fenster eingestelltes Tempo, `null` = „wie im Lied“. Es liegt HIER, weil der Klick ihm folgen muss: Wer
  // ein Tempo antippt, soll es erst hören und dann speichern. Beim Liedwechsel gilt es sofort nicht mehr.
  const [eingestellt, setEingestellt] = useState<{ lied: number; wert: number | null } | null>(
    null,
  );
  const setTempoWert = (wert: number | null) => setEingestellt({ lied: song.id, wert });
  const tempoWert = eingestellt?.lied === song.id ? eingestellt.wert : null;
  const liedZuvor = useRef(song.id);
  useEffect(() => {
    if (liedZuvor.current === song.id) return;
    liedZuvor.current = song.id;
    // Aufräumen: Wer zum vorigen Lied zurückblättert, findet wieder dessen Tempo.
    setEingestellt(null);
  }, [song.id]);

  /** Wirksames Tempo: das eingestellte, sonst das aus ChurchTools – EINMAL hier, für Kopf, Klick und Fenster. */
  const wirksamesTempo = tempoWert ?? song.bpm;
  // Die gespeicherte Zahl meint den gefühlten Schlag; geklickt wird im gezählten Tempo (`taktRaster`).
  const { klickTempo, schlaegeProTakt, unterteilung, klicksProSchlag } = taktRaster(
    wirksamesTempo,
    song.timeSig,
    set.zaehlweise,
    set.unterteilung,
  );
  const spielbar = isPulsable(klickTempo);
  // Gemerkt je Lied-Version (`set`); passt die Länge nicht zur Zählweise, gilt die Vorgabe.
  const betonungen = betonungenFuer(set.betonung, schlaegeProTakt);

  // ── So läuft es ──
  const stand = useSyncExternalStore(klickLaufAbonnieren, getKlickLauf);
  const soLaeuft = klickLaufFuer(stand, song.id);
  const nurDiesesLied = song.id in stand.lied;
  const [lautstaerke, setLautRoh] = useState(getKlickLaut);

  // ── Der Lauf ──
  const [lauf, setLauf] = useState<Lauf | null>(null);
  // Schon beim Zeichnen: Ein Lauf des vorigen Lieds gilt nicht mehr.
  const aktiv = lauf && !lauf.vorbei && (stelle === null || lauf.stelle === stelle) ? lauf : null;

  // Liedwechsel, siehe unten: das Lied, bei dem zuletzt Ruhe war, und ein Wechsel, der noch auf Ruhe wartet.
  const ruhe = useRef<{ stelle: number; zug: number } | null>(null);
  const wechsel = useRef<{
    von: number;
    zuletzt: number;
    lief: boolean;
    vonHand: boolean;
    zug: number;
  } | null>(null);
  /** Wer selbst startet oder stoppt, hat entschieden – ein wartender Wechsel ändert daran nichts mehr. */
  const ruheJetzt = () => {
    wechsel.current = null;
    if (stelle !== null) ruhe.current = { stelle, zug };
  };

  const aktuell = useLatestRef({ klickTempo, schlaegeProTakt, soLaeuft, stelle });
  /** Neuer Lauf im Tempo des gewählten Lieds. `ohneEinzaehlen`: ein laufender Takt geht im neuen Tempo weiter. */
  const beginnen = useCallback(
    (ohneEinzaehlen = false) => {
      const a = aktuell.current;
      if (!isPulsable(a.klickTempo)) return setLauf(null);
      setLauf({
        stelle: a.stelle ?? 0,
        startMs: performance.now() + (a.soLaeuft.ton ? tonVorlaufMs() : 0),
        bpm: a.klickTempo,
        schlaegeProTakt: a.schlaegeProTakt,
        einzaehlTakte: ohneEinzaehlen ? 0 : a.soLaeuft.takte,
        weiter: ohneEinzaehlen || laeuftWeiter(a.soLaeuft),
      });
    },
    [aktuell],
  );
  const stoppen = () => {
    ruheJetzt();
    setLauf(null);
  };
  const starten = () => {
    ruheJetzt();
    if (soLaeuft.ton) tonWecken(); // hier ist die Berührung
    beginnen();
  };

  // Tempo oder Taktlänge im Lauf geändert: neu auf der Eins. Beim Drehen erst, wenn das Rad kurz stillsteht – sonst
  // baute jede Raste den Takt neu auf und es ratterte.
  useEffect(() => {
    if (!aktiv || stelle === null) return;
    const anderTakt = aktiv.schlaegeProTakt !== schlaegeProTakt;
    if (!anderTakt && aktiv.bpm === klickTempo) return;
    const neu = () => beginnen(laeuftDauerhaft(aktiv));
    if (anderTakt) return neu();
    const t = window.setTimeout(neu, TEMPO_RUHE_MS);
    return () => window.clearTimeout(t);
  }, [aktiv, stelle, klickTempo, schlaegeProTakt, beginnen]);

  // ── Liedwechsel ──
  // Sofort still, dann kurz Ruhe abwarten und mit dem letzten Lied vergleichen, bei dem Ruhe war. Verglichen wird die
  // STELLE im Ablauf, nicht das Lied: Dasselbe kann zweimal vorkommen.
  const laufRef = useLatestRef(lauf);
  useEffect(() => {
    if (stelle === null) return;
    if (ruhe.current === null) {
      ruhe.current = { stelle, zug }; // Öffnen
      return;
    }
    const w = wechsel.current;
    if (stelle === (w?.zuletzt ?? ruhe.current.stelle)) {
      // Nur geblättert, dasselbe Lied: Dieser Zug ist verbraucht.
      if (w) w.zug = zug;
      else ruhe.current.zug = zug;
      return;
    }
    const alt = laufRef.current;
    const vonHand = w?.vonHand || zug !== (w?.zug ?? ruhe.current.zug);
    wechsel.current = {
      // Hat niemand geblättert (Öffnen, Neuaufbau), ist die neue Stelle einfach der neue Ausgangspunkt.
      von: vonHand ? (w?.von ?? ruhe.current.stelle) : stelle,
      zuletzt: stelle,
      // Ein laufendes Einzählen endet mit dem Lied, ein dauerhafter Takt geht nach der Ruhe weiter.
      lief: w ? w.lief : alt !== null && laeuftDauerhaft(alt),
      vonHand,
      zug,
    };
    setLauf((l) => l && { ...l, vorbei: true });
  }, [stelle, zug, laufRef]);
  useEffect(() => {
    if (!wechsel.current) return;
    const t = window.setTimeout(() => {
      const w = wechsel.current;
      const a = aktuell.current;
      if (!w || a.stelle === null) return;
      ruhe.current = { stelle: a.stelle, zug: w.zug };
      wechsel.current = null;
      const was = nachLiedwechsel({
        von: w.von,
        nach: a.stelle,
        vonHand: w.vonHand,
        gesperrt: gesperrtRef.current,
        lief: w.lief,
        auto: a.soLaeuft.auto,
        spielbar: isPulsable(a.klickTempo),
      });
      if (was === 'aus') setLauf(null);
      else beginnen(was === 'weiter');
    }, LIED_RUHE_MS);
    return () => window.clearTimeout(t);
  }, [stelle, aktuell, gesperrtRef, beginnen]);

  // ── Ton bereithalten ──
  // Startet das nächste Lied von selbst oder läuft gerade ein Takt, weckt jede Geste den Ausgang – der Start selbst
  // kommt erst nach der Ruhe, und dann ließe iOS keinen Ton mehr zu. Sonst bleibt er zu (Strom).
  const tonNoetig = lieder.some((l) => {
    const e = klickLaufFuer(stand, l.id);
    return e.ton && (e.auto || lauf !== null);
  });
  useEffect(() => {
    if (!tonNoetig) return;
    for (const g of WECKER) window.addEventListener(g, tonWecken, { capture: true, passive: true });
    return () => {
      for (const g of WECKER) window.removeEventListener(g, tonWecken, { capture: true });
      tonSchliessen();
    };
  }, [tonNoetig]);

  useMetronome({
    lauf: aktiv,
    ton: soLaeuft.ton,
    pegel: lautstaerke / KLICK_LAUT_VORGABE,
    klicksProSchlag,
    betonungen,
    onSchlag: schlagMelden,
    onEnde: stoppen,
  });

  return {
    tempoWert,
    setTempoWert,
    wirksamesTempo,
    klickTempo,
    spielbar,
    schlaegeProTakt,
    betonungen,
    /** Die geltende Unterteilung – „schlag“, wenn die gewählte hier nicht aufgeht. */
    unterteilung,
    laeuft: aktiv !== null,
    starten,
    stoppen,
    soLaeuft,
    /** Ändert „So läuft es“. Länge und „danach“ gelten erst für den nächsten Lauf – der jetzige endet. */
    setSoLaeuft: (neu: KlickLauf) => {
      if (neu.takte !== soLaeuft.takte || neu.danach !== soLaeuft.danach) stoppen();
      if (neu.ton && !soLaeuft.ton && aktiv) tonWecken();
      setKlickLauf(song.id, neu);
    },
    nurDiesesLied,
    setNurDiesesLied: (an: boolean) => {
      stoppen();
      setKlickLaufEigen(song.id, an);
    },
    lautstaerke,
    setLautstaerke: (prozent: number) => {
      setLautRoh(prozent);
      setKlickLaut(prozent);
    },
  };
}

export type TempoSteuerung = ReturnType<typeof useTempoSteuerung>;
