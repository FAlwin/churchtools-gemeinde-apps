import { useCallback, useEffect, useRef } from 'react';
import { isPulsable } from '../utils/bpmPulse';
import {
  beatTimeSec,
  countInBeats,
  countInDone,
  einzaehlStart,
  erstesSchlagAb,
  isAccent,
  type Betonung,
} from '../utils/metronome';
import type { Schlag } from '../utils/schlagAnzeige';

/**
 * Der hörbare Klick (#145 Folge-Wunsch) – geplant auf der **Audio-Uhr**, nicht auf dem Bildtakt.
 *
 * **Warum nicht wie der sichtbare Puls:** Der läuft über `requestAnimationFrame`. Ein um zehn
 * Millisekunden verspäteter Frame fällt dem Auge nicht auf – dem Ohr sofort. Deshalb werden die
 * Klicks im Voraus auf der Uhr des Audio-Systems eingeplant („lookahead scheduling"): Alle 25 ms
 * schaut ein Timer nach, welche Schläge in den nächsten 100 ms fallen, und meldet sie an. Ob der
 * Timer dabei mal 40 ms zu spät kommt, ist gleichgültig – die Klänge liegen schon fest.
 *
 * **Der Klang** entsteht aus einem kurzen Sinus mit schnellem Ausklang, die betonte Eins eine
 * Oktave höher und etwas lauter. Kein Nachladen einer Datei: Das funktioniert offline und braucht
 * keine Zusatzdatei im Bündel.
 *
 * **iOS:** Ton startet erst nach einer Berührung – der Tipp auf den Schalter liefert sie. Der
 * physische Stummschalter des Geräts kann Web-Audio trotzdem stummschalten; das ist eine Eigenheit
 * von iOS und lässt sich aus der App heraus nicht umgehen.
 *
 * **Gemeinsames Raster mit dem sichtbaren Puls.** Beide hatten ihre eigene Uhr – der Puls
 * `performance.now()`, der Klick die Audio-Uhr, die beim Erzeugen des Kontexts bei null anfängt.
 * Wer sie nacheinander einschaltete, bekam zwei Nullpunkte und damit zwei Takte; gemeldet nach dem
 * Staging-Test. Jetzt bekommt der Klick den Nullpunkt des Rasters (`taktStartMs`, in
 * `performance.now()`-Zeit) und rechnet ihn auf seine eigene Uhr um.
 */

/** Wie weit im Voraus geplant wird. Großzügig genug, um einen verschluckten Timer zu überbrücken. */
const VORLAUF_S = 0.1;
/** Wie oft nachgesehen wird, ob etwas einzuplanen ist. */
const PRUEF_MS = 25;
/** Dauer eines Klicks. Kurz – es soll ticken, nicht piepen. */
const KLICK_S = 0.03;
/**
 * So jung darf ein Raster sein, damit es noch als „gerade erst gestartet“ gilt. Puls und Klick teilen sich den
 * Nullpunkt, und `useTempoSteuerung` setzt ihn erst im Durchlauf NACH dem Antippen – Schlag 0 liegt dann schon ein
 * paar Millisekunden zurück. Ohne diese Frist fiele er weg: Das Einzählen begänne einen ganzen Takt zu spät.
 */
const FRISCH_S = 0.2;

export type KlickModus = 'aus' | 'einzaehlen' | 'dauerhaft';

interface UseMetronomeArgs {
  /** GEZÄHLTES Tempo – bei Dreiergruppen also ein Drittel des gespeicherten (#145). */
  bpm: number | null;
  /** Länge des Takts in GEZÄHLTEN Schlägen. Entscheidet, wo die betonte Eins liegt. */
  schlaegeProTakt: number;
  modus: KlickModus;
  /** Takte des Vorzählers (0 = aus). Bei „dauerhaft“ wird einmal eingezählt, dann geht es weiter. */
  vorzaehlTakte: number;
  /** Klicks je gezähltem Schlag (K2, 1 = keine Zwischenklicks). Gilt ab dem Ende des Vorzählers. */
  klicksProSchlag: number;
  /**
   * Nullpunkt des gemeinsamen Takt-Rasters in `performance.now()`-Millisekunden. `null` heißt „noch
   * keins" – dann beginnt der Klick bei sich selbst.
   */
  taktStartMs: number | null;
  /** Betonung je Schlag (K3) – gilt ab dem Ende des Vorzählers. `null` = Vorgabe. */
  betonungen?: readonly Betonung[] | null;
  /** Lautstärke als Faktor auf die eingebauten Pegel (1 = wie bisher). */
  pegel?: number;
  /** Meldet jeden Schlag, wenn er erklingt (für die Anzeigen), und `null`, wenn der Klick endet. */
  onSchlag?: (schlag: Omit<Schlag, 'blitz'> | null, bpm: number) => void;
  /** Wird gerufen, wenn der Klick von selbst endet (Einzählen fertig) – die Anzeige zieht nach. */
  onEnde?: () => void;
}

/**
 * Den Nullpunkt des Rasters auf die Audio-Uhr umrechnen.
 *
 * `getOutputTimestamp()` liefert beide Uhren im selben Augenblick und ist damit der genaue Weg.
 * Wo es fehlt (ältere Safari-Stände), wird der Zusammenhang aus den beiden Werten gebildet, die
 * unmittelbar nacheinander gelesen werden – ein paar Millisekunden Ungenauigkeit, aber kein
 * Auseinanderdriften: Der Versatz wird EINMAL bestimmt, nicht je Schlag.
 */
function audioZeitFuer(ctx: AudioContext, perfMs: number): number {
  const stempel = ctx.getOutputTimestamp?.();
  if (stempel && typeof stempel.contextTime === 'number' && stempel.performanceTime) {
    return stempel.contextTime + (perfMs - stempel.performanceTime) / 1000;
  }
  return ctx.currentTime + (perfMs - performance.now()) / 1000;
}

export function useMetronome({
  bpm,
  schlaegeProTakt,
  modus,
  vorzaehlTakte,
  klicksProSchlag,
  taktStartMs,
  onEnde,
  betonungen = null,
  pegel = 1,
  onSchlag,
}: UseMetronomeArgs): void {
  // Der Rückruf darf sich ändern, ohne den laufenden Takt neu aufzubauen.
  const endeRef = useRef(onEnde);
  endeRef.current = onEnde;
  // Ebenfalls nur gelesen: Wer im laufenden Klick Unterteilung oder Vorzähler umstellt, soll keinen Neustart hören.
  const takteRef = useRef(vorzaehlTakte);
  takteRef.current = vorzaehlTakte;
  const teilerRef = useRef(klicksProSchlag);
  teilerRef.current = klicksProSchlag;
  const betonungRef = useRef(betonungen);
  betonungRef.current = betonungen;
  const pegelRef = useRef(pegel);
  pegelRef.current = pegel;
  const schlagRef = useRef(onSchlag);
  schlagRef.current = onSchlag;
  /** Gemeinsamer Ausgang des laufenden Klicks – die Lautstärke wirkt sofort, ohne Neustart. */
  const ausgang = useRef<GainNode | null>(null);
  useEffect(() => {
    if (ausgang.current) ausgang.current.gain.value = pegel;
  }, [pegel]);
  /** Ist in diesem Lauf schon eingezählt? Nur „aus“ und ein neuer Modus setzen es zurück. */
  const eingezaehlt = useRef(false);
  const modusZuvor = useRef<KlickModus>('aus');

  const laeuft = modus !== 'aus' && isPulsable(bpm);

  /** Einen einzelnen Klick zur Zeit `zeit` (Audio-Uhr) einplanen. */
  const klick = useCallback((ctx: AudioContext, zeit: number, art: 'eins' | 'schlag' | 'sub') => {
    if (!ausgang.current) return;
    const ton = ctx.createOscillator();
    const huelle = ctx.createGain();
    ton.frequency.value = { eins: 1600, schlag: 800, sub: 1100 }[art];
    // Sehr kurzer Ausklang statt hartem Abschalten – sonst knackt es.
    huelle.gain.setValueAtTime({ eins: 0.5, schlag: 0.3, sub: 0.1 }[art], zeit);
    huelle.gain.exponentialRampToValueAtTime(0.001, zeit + KLICK_S);
    ton.connect(huelle).connect(ausgang.current);
    ton.start(zeit);
    ton.stop(zeit + KLICK_S);
  }, []);

  // Vor dem Effekt darunter: Er liest, ob noch eingezählt werden muss.
  useEffect(() => {
    if (modus !== modusZuvor.current) eingezaehlt.current = false;
    modusZuvor.current = modus;
  }, [modus]);

  useEffect(() => {
    if (!laeuft) return;

    const Ctx =
      window.AudioContext ??
      (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return; // kein Web-Audio → stiller Betrieb, der sichtbare Puls läuft weiter
    const ctx = new Ctx();
    // iOS/Safari starten angehalten; der Tipp auf den Schalter ist die nötige Berührung.
    void ctx.resume();
    const master = ctx.createGain();
    master.gain.value = pegelRef.current;
    master.connect(ctx.destination);
    ausgang.current = master;
    /** Eingeplante Schläge, die noch nicht erklungen sind – die Anzeige folgt dem Ton, nicht der Planung. */
    const wartend: { zeit: number; schlag: Omit<Schlag, 'blitz'> }[] = [];

    const proTakt = schlaegeProTakt;

    // Nullpunkt des gemeinsamen Rasters auf der Audio-Uhr. Ohne Raster (Klick als Erstes
    // eingeschaltet) ist es der jetzige Augenblick, mit kleinem Vorlauf, damit der erste Klick nicht
    // abgeschnitten wird.
    const rasterNull =
      taktStartMs === null ? ctx.currentTime + 0.05 : audioZeitFuer(ctx, taktStartMs);

    // In ein LAUFENDES Raster einsteigen: erst der nächste noch nicht vergangene Schlag. Beim
    // Einzählen zusätzlich auf den nächsten Taktanfang – „eins, zwei, drei, vier" ergibt nur ab
    // einer Eins einen Sinn.
    const frisch = ctx.currentTime - rasterNull < FRISCH_S;
    const verstrichenMs = frisch ? 0 : (ctx.currentTime + 0.05 - rasterNull) * 1000;
    const abSchlag = erstesSchlagAb(verstrichenMs, bpm);
    const zaehltEin = modus === 'einzaehlen' || (!eingezaehlt.current && takteRef.current > 0);
    const ersterSchlag = zaehltEin ? einzaehlStart(abSchlag, proTakt) : abSchlag;
    const vorzaehlEnde = zaehltEin
      ? ersterSchlag + countInBeats(proTakt, takteRef.current)
      : ersterSchlag;

    let naechster = ersterSchlag; // Index des nächsten noch NICHT eingeplanten Schlags
    let beendet = false;

    const anzeigen = () => {
      while (wartend.length && wartend[0].zeit <= ctx.currentTime) {
        // Erst herausnehmen, dann melden: `?.()` wertet ohne Empfänger auch das Argument nicht aus (Endlosschleife).
        const { schlag } = wartend.shift()!;
        schlagRef.current?.(schlag, bpm);
      }
    };

    const planen = () => {
      if (beendet) return;
      anzeigen();
      while (rasterNull + beatTimeSec(naechster, bpm) < ctx.currentTime + VORLAUF_S) {
        if (
          countInDone(
            naechster,
            proTakt,
            modus === 'einzaehlen' ? 'einzaehlen' : 'dauerhaft',
            takteRef.current,
            ersterSchlag,
          )
        ) {
          beendet = true;
          schlagRef.current?.(null, bpm);
          endeRef.current?.();
          return;
        }
        const zeit = (schlag: number) =>
          Math.max(ctx.currentTime, rasterNull + beatTimeSec(schlag, bpm));
        const imTakt = naechster % proTakt;
        const vor = naechster < vorzaehlEnde;
        // Im Vorzähler zählt immer die Eins betont und alles hörbar; danach gilt das eigene Muster.
        const betonung = vor
          ? isAccent(naechster, proTakt)
            ? 2
            : 1
          : (betonungRef.current?.[imTakt] ?? (imTakt === 0 ? 2 : 1));
        if (betonung > 0) klick(ctx, zeit(naechster), betonung === 2 ? 'eins' : 'schlag');
        wartend.push({
          zeit: zeit(naechster),
          schlag: { nr: naechster - ersterSchlag, imTakt, schlaege: proTakt, vor },
        });
        // Zwischenklicks erst NACH dem Vorzähler – dort zählt man ganze Schläge. Aus dem Index gerechnet, nicht
        // aufsummiert: Der nächste Schlag liegt exakt im Raster, der Übergang hat keine Lücke und keinen Doppelschlag.
        if (naechster >= vorzaehlEnde) {
          eingezaehlt.current = true;
          const teile = teilerRef.current;
          for (let i = 1; betonung > 0 && i < teile; i++)
            klick(ctx, zeit(naechster + i / teile), 'sub');
        }
        naechster++;
      }
    };
    planen();
    const timer = window.setInterval(planen, PRUEF_MS);

    return () => {
      beendet = true;
      window.clearInterval(timer);
      ausgang.current = null;
      schlagRef.current?.(null, bpm);
      // Schließen statt nur anhalten: Ein offener AudioContext hält auf manchen Geräten die
      // Audio-Einheit wach und kostet Strom. Bereits eingeplante Klicks verstummen dabei.
      void ctx.close();
    };
  }, [laeuft, bpm, schlaegeProTakt, modus, taktStartMs, klick]);
}
