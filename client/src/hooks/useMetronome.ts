import { useEffect, useRef } from 'react';
import { beatTimeSec, erstesSchlagAb, isAccent, type Betonung } from '../utils/metronome';
import type { Schlag } from '../utils/schlagAnzeige';
import { tonAusgang } from '../utils/klickTon';

/**
 * **Ein Lauf des Klicks** – hörbar und sichtbar aus EINEM Raster (`startMs` + Tempo).
 *
 * **Der Takt läuft auf `performance.now()`**, nicht auf der Uhr des Ton-Ausgangs: Die steht auf iOS still, solange kein
 * Ton erlaubt ist, und „Ton“ kann ganz aus sein. Puls, Rand und Zahl müssen trotzdem laufen. Was gerade dran ist, wird
 * immer aus der verstrichenen Zeit gerechnet, nie hochgezählt – ein verspäteter Timer verschiebt nichts.
 *
 * **Die Klänge** werden dagegen im Voraus auf der Uhr des Ton-Ausgangs eingeplant („lookahead scheduling“): Alle 25 ms
 * schaut ein Timer nach, welche Schläge in den nächsten 100 ms fallen. Einem Auge entgehen zehn Millisekunden, einem
 * Ohr nicht. Beide Uhren werden beim Einsteigen einmal aufeinander gelegt. Wird der Ausgang erst mitten im Lauf wach,
 * steigt der Ton beim nächsten Schlag ein; nachgeholt wird nichts.
 *
 * Der Klang ist ein kurzer Sinus mit schnellem Ausklang – keine Datei, geht offline. Den Stummschalter des Geräts kann
 * die App nicht umgehen.
 */

/** Wie weit im Voraus geplant wird. Großzügig genug, um einen verschluckten Timer zu überbrücken. */
const VORLAUF_S = 0.1;
/** Wie oft nachgesehen wird, ob etwas einzuplanen ist. */
const PRUEF_MS = 25;
/** Dauer eines Klicks. Kurz – es soll ticken, nicht piepen. */
const KLICK_S = 0.03;
/** Laufen die Uhren weiter auseinander, stand der Ton-Ausgang zwischendurch still – dann steigt der Ton neu ein. */
const UHREN_VERSATZ_S = 0.15;
/** So spät darf ein Schlag beim Einsteigen noch klingen, statt auf den nächsten zu warten. */
const KULANZ_MS = 30;

export interface MetronomLauf {
  /** Nullpunkt des Rasters in `performance.now()`-Millisekunden: Hier liegt die erste Eins. */
  startMs: number;
  /** GEZÄHLTES Tempo – bei Dreiergruppen also ein Drittel der Grundschläge (#145). */
  bpm: number;
  /** Länge des Takts in GEZÄHLTEN Schlägen. */
  schlaegeProTakt: number;
  /** So viele Takte wird eingezählt (0 = gleich los). */
  einzaehlTakte: number;
  /** Läuft der Takt danach weiter? Sonst endet er genau am Ende des letzten Takts. */
  weiter: boolean;
}

/** Wann das Einzählen dieses Laufs vorbei ist. */
export function einzaehlEndeMs(l: MetronomLauf): number {
  return l.startMs + beatTimeSec(l.einzaehlTakte * l.schlaegeProTakt, l.bpm) * 1000;
}

interface UseMetronomeArgs {
  /** `null` = es läuft nichts. Ein neuer Gegenstand beginnt einen neuen Lauf. */
  lauf: MetronomLauf | null;
  /** Hörbar? Darf sich im Lauf ändern, ohne dass der Takt neu beginnt – ebenso die drei Angaben darunter. */
  ton: boolean;
  /** Lautstärke als Faktor auf die eingebauten Pegel. */
  pegel: number;
  /** Klicks je gezähltem Schlag (1 = keine Zwischenklicks). Gilt ab dem Ende des Einzählens. */
  klicksProSchlag: number;
  /** Betonung je Schlag – gilt ab dem Ende des Einzählens. */
  betonungen: readonly Betonung[];
  /** Meldet jeden Schlag für die Anzeigen und `null`, wenn der Lauf endet. */
  onSchlag: (schlag: Omit<Schlag, 'blitz'> | null, bpm: number) => void;
  /** Der Lauf ist von selbst zu Ende (Einzählen fertig, danach Stille). */
  onEnde: () => void;
}

/** Hängt der Ton am Raster? `null0`: Stelle des Raster-Nullpunkts auf der Uhr des Ausgangs. */
interface Anschluss {
  ctx: AudioContext;
  master: GainNode;
  null0: number;
  /** Beide Uhren beim Einsteigen – daran fällt auf, wenn der Ausgang zwischendurch steht. */
  ctxS: number;
  jetztMs: number;
  /** Nächster noch nicht eingeplanter Schlag. */
  naechster: number;
}

/**
 * Den Nullpunkt des Rasters auf die Audio-Uhr umrechnen. `getOutputTimestamp()` liefert beide Uhren im selben
 * Augenblick, samt Verzögerung bis zum Kopfhörer. Fehlt es oder stammt sein Wert noch aus der Zeit vor dem Wecken,
 * gelten die unmittelbar nacheinander gelesenen Uhren.
 */
function audioZeitFuer(ctx: AudioContext, perfMs: number, jetztMs: number): number {
  const einfach = ctx.currentTime + (perfMs - jetztMs) / 1000;
  const stempel = ctx.getOutputTimestamp?.();
  if (!stempel?.performanceTime || typeof stempel.contextTime !== 'number') return einfach;
  const genau = stempel.contextTime + (perfMs - stempel.performanceTime) / 1000;
  return Math.abs(genau - einfach) < 0.5 ? genau : einfach;
}

export function useMetronome(args: UseMetronomeArgs): void {
  const { lauf, pegel } = args;
  // Nur gelesen: Wer im Lauf Ton, Lautstärke, Betonung oder Unterteilung umstellt, soll keinen Neustart hören.
  const ref = useRef(args);
  ref.current = args;
  const anschluss = useRef<Anschluss | null>(null);

  const trennen = () => {
    // Trennen statt warten: Schon eingeplante Klicks verstummen sofort.
    anschluss.current?.master.disconnect();
    anschluss.current = null;
  };

  useEffect(() => {
    if (anschluss.current) anschluss.current.master.gain.value = pegel;
  }, [pegel]);

  useEffect(() => {
    if (!lauf) return;
    const { startMs, bpm, schlaegeProTakt: proTakt } = lauf;
    const vorEnde = lauf.einzaehlTakte * proTakt;
    const ende = lauf.weiter ? Infinity : vorEnde;
    const schlagMs = (schlag: number) => startMs + beatTimeSec(schlag, bpm) * 1000;
    let gezeigt = -1;
    let timer = 0;

    const klang = (a: Anschluss, schlag: number, art: 'eins' | 'schlag' | 'sub') => {
      const zeit = Math.max(a.ctx.currentTime, a.null0 + beatTimeSec(schlag, bpm));
      const osz = a.ctx.createOscillator();
      const huelle = a.ctx.createGain();
      osz.frequency.value = { eins: 1600, schlag: 800, sub: 1100 }[art];
      // Sehr kurzer Ausklang statt hartem Abschalten – sonst knackt es.
      huelle.gain.setValueAtTime({ eins: 0.5, schlag: 0.3, sub: 0.1 }[art], zeit);
      huelle.gain.exponentialRampToValueAtTime(0.001, zeit + KLICK_S);
      osz.connect(huelle).connect(a.master);
      osz.start(zeit);
      osz.stop(zeit + KLICK_S);
    };

    /** Der Anschluss ans Raster – steigt ein, sobald der Ausgang läuft, und neu, wenn seine Uhr stand. */
    const anschliessen = (jetzt: number): Anschluss | null => {
      const ctx = ref.current.ton ? tonAusgang() : null;
      const a = anschluss.current;
      if (
        a &&
        a.ctx === ctx &&
        Math.abs(ctx.currentTime - a.ctxS - (jetzt - a.jetztMs) / 1000) < UHREN_VERSATZ_S
      )
        return a;
      trennen();
      if (!ctx) return null;
      const master = ctx.createGain();
      master.gain.value = ref.current.pegel;
      master.connect(ctx.destination);
      anschluss.current = {
        ctx,
        master,
        null0: audioZeitFuer(ctx, startMs, jetzt),
        ctxS: ctx.currentTime,
        jetztMs: jetzt,
        naechster: erstesSchlagAb(jetzt - KULANZ_MS - startMs, bpm),
      };
      return anschluss.current;
    };

    const planen = (a: Anschluss) => {
      // Auf der Uhr des Ausgangs gemessen: Mit Funk-Kopfhörern muss ein Klick deutlich früher los, um pünktlich
      // anzukommen – `null0` enthält diese Verzögerung schon.
      const bis = a.ctx.currentTime + VORLAUF_S;
      while (a.naechster < ende && a.null0 + beatTimeSec(a.naechster, bpm) < bis) {
        const n = a.naechster++;
        const vor = n < vorEnde;
        // Beim Einzählen ist immer die Eins betont und alles hörbar; danach gilt das eigene Muster.
        const betonung = vor
          ? isAccent(n, proTakt)
            ? 2
            : 1
          : (ref.current.betonungen[n % proTakt] ?? 1);
        if (betonung === 0) continue;
        klang(a, n, betonung === 2 ? 'eins' : 'schlag');
        // Zwischenklicks erst nach dem Einzählen – dort zählt man ganze Schläge.
        const teile = vor ? 1 : ref.current.klicksProSchlag;
        for (let i = 1; i < teile; i++) klang(a, n + i / teile, 'sub');
      }
    };

    const schritt = () => {
      const jetzt = performance.now();
      if (jetzt >= schlagMs(ende)) {
        window.clearInterval(timer);
        ref.current.onSchlag(null, bpm);
        ref.current.onEnde();
        return;
      }
      const a = anschliessen(jetzt);
      if (a) planen(a);
      // Nur der Schlag, der JETZT dran ist: Nach einer Pause des Timers rattern keine verpassten durch.
      const n = Math.floor((jetzt - startMs) / (60_000 / bpm) + 1e-6);
      if (n < 0 || n <= gezeigt) return;
      gezeigt = n;
      ref.current.onSchlag(
        { nr: n, imTakt: n % proTakt, schlaege: proTakt, vor: n < vorEnde },
        bpm,
      );
    };
    schritt();
    timer = window.setInterval(schritt, PRUEF_MS);

    return () => {
      window.clearInterval(timer);
      trennen();
      ref.current.onSchlag(null, bpm);
    };
  }, [lauf]);
}
