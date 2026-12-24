import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { SetlistSong } from '@shared/types/index';
import type { SongSettings } from '../utils/chartSettings';
import { betonungenFuer, taktRaster } from '../utils/metronome';
import {
  getKlickLaut,
  getKlickTon,
  KLICK_LAUT_VORGABE,
  setKlickLaut,
  setKlickTon,
} from '../utils/devicePrefs';
import { schlagMelden } from '../utils/schlagAnzeige';
import { vorzaehlerAbonnieren, vorzaehlTakte } from '../utils/vorzaehler';
import { useMetronome, type KlickModus } from './useMetronome';

/** So lange muss das Tempo still stehen, bis Puls und Klick es übernehmen (beim Drehen am Rad). */
export const TEMPO_RUHE_MS = 200;

/** `wert` erst nach kurzer Ruhe weitergeben; ändert sich `sofort` (Lied, Zählweise), gilt er gleich. */
function useRuhig<T>(wert: T, sofort: string, warten: boolean): T {
  const [ruhig, setRuhig] = useState({ wert, sofort });
  const gleich = !warten || ruhig.sofort !== sofort;
  useEffect(() => {
    if (gleich) {
      setRuhig((b) => (b.wert === wert && b.sofort === sofort ? b : { wert, sofort }));
      return;
    }
    const t = window.setTimeout(() => setRuhig({ wert, sofort }), TEMPO_RUHE_MS);
    return () => window.clearTimeout(t);
  }, [wert, sofort, gleich]);
  return gleich ? wert : ruhig.wert;
}

/**
 * Tempo, Puls und Klick des Liedblatts (#145) – aus `ChordChart.tsx` herausgelöst (#465), unverändert.
 *
 * Puls und Klick sind bewusst NICHT gemerkt: Beim Öffnen des Liederhefts ist beides aus, damit im
 * Gottesdienst nichts unerwartet blinkt oder losklickt.
 */
export function useTempoSteuerung(song: SetlistSong, set: SongSettings) {
  const [bpmPulse, setBpmPulse] = useState(false);
  const [klickModus, setKlickModusRoh] = useState<KlickModus>('aus');
  /**
   * Im Tempo-Menü eingestelltes Tempo. `null` heißt „wie im Lied".
   *
   * Der Wert liegt HIER und nicht im Menü, weil Puls und Klick ihm folgen müssen: Wer ein Tempo
   * antippt, soll es erst hören und dann speichern. Läge er im Menü, klänge der Klick weiter im
   * alten Tempo, während das Menü ein neues anzeigt.
   */
  const [eingestellt, setEingestellt] = useState<{ lied: number; wert: number | null } | null>(
    null,
  );
  const setTempoRoh = (wert: number | null) => setEingestellt({ lied: song.id, wert });
  /**
   * „Tempo je Lied“ (K4): an = beim Liedwechsel gilt das Tempo des neuen Lieds. Bewusst nicht gemerkt – ein
   * vergessenes „Aus“ ließe am nächsten Sonntag still im falschen Tempo klicken.
   */
  const [folgt, setFolgtRoh] = useState(true);
  const [blitz, setBlitz] = useState(false);
  const [lautstaerke, setLautRoh] = useState(getKlickLaut);
  const [ton, setTonRoh] = useState(getKlickTon);

  /** Ohne Ton muss man den Klick sehen: Puls und Blitz an. Danach sind beide einzeln abschaltbar. */
  const sichtbarMachen = () => {
    setBpmPulse(true);
    setBlitz(true);
  };
  const setTon = (an: boolean) => {
    setTonRoh(an);
    setKlickTon(an);
    if (!an) sichtbarMachen();
  };
  // „Ton aus“ ist gemerkt, Puls und Blitz sind es nicht – ein Start darf trotzdem nicht unbemerkt bleiben.
  const setKlickModus = (modus: KlickModus) => {
    if (modus !== 'aus' && !ton && !bpmPulse && !blitz) sichtbarMachen();
    setKlickModusRoh(modus);
  };

  // Schon im ersten Durchlauf nach dem Liedwechsel: Ein Tempo des vorigen Lieds gilt nur, wenn „Tempo je Lied“ aus ist. Erst ein Effekt
  // hätte es zu spät gelöscht – Puls und Klick liefen kurz mit dem alten Tempo los.
  const tempoWert =
    eingestellt && (!folgt || eingestellt.lied === song.id) ? eingestellt.wert : null;

  /**
   * Wirksames Tempo: das eingestellte, sonst das aus ChurchTools. Steht EINMAL hier und wird von
   * Kopfzeile, Puls, Klick und Menü gemeinsam benutzt – jede Stelle, die stattdessen selbst
   * `tempoWert ?? song.bpm` rechnete, wäre eine Kopie dieser Regel.
   */
  const wirksamesTempo = tempoWert ?? song.bpm;

  /**
   * Zählweise und was daraus folgt (#145).
   *
   * Die gespeicherte Tempo-Zahl meint IMMER die Grundschläge – gezählt wird aber unter Umständen
   * gröber (6/8 in Dreiergruppen, schnelles 4/4 in Halben). Beide Rechnungen stehen EINMAL hier;
   * Puls und Klick bekommen fertig das gezählte Tempo und die gezählte Taktlänge, statt jeder für
   * sich aus Taktart und Zählweise dasselbe abzuleiten.
   */
  const { schlaegeProTakt, unterteilung, klicksProSchlag } = taktRaster(
    wirksamesTempo,
    song.timeSig,
    set.zaehlweise,
    set.unterteilung,
  );
  /** Ändert sich das, beginnen Puls und Klick neu auf der Eins. */
  const rasterFuer = `${song.id}|${schlaegeProTakt}|${set.zaehlweise}`;
  // Gemerkt je Lied-Version (`set`); passt die Länge nicht zur Zählweise, gilt die Vorgabe.
  const betonungen = betonungenFuer(set.betonung, schlaegeProTakt);
  const vorzaehler = useSyncExternalStore(vorzaehlerAbonnieren, vorzaehlTakte);

  // Beim Liedwechsel zurück auf „wie im Lied". Ein eingestelltes Tempo gehört zu DIESEM Lied; es
  // beim Blättern mitzunehmen hieße, das nächste Lied stillschweigend im falschen Takt zu klicken.
  const liedZuvor = useRef(song.id);
  useEffect(() => {
    if (liedZuvor.current === song.id) return;
    liedZuvor.current = song.id;
    // Aufräumen: Wer zum vorigen Lied zurückblättert, findet wieder dessen Tempo.
    if (folgt) setEingestellt(null);
  }, [song.id, folgt]);

  /** „Zurücksetzen“ heißt immer „Tempo dieses Lieds“ – auch wenn gerade nicht gefolgt wird. */
  const setTempoWert = (v: number | null) => setTempoRoh(v === null && !folgt ? song.bpm : v);
  const setFolgt = (an: boolean) => {
    setFolgtRoh(an);
    setTempoRoh(an ? null : wirksamesTempo);
  };

  /**
   * Nullpunkt des gemeinsamen Takt-Rasters, in `performance.now()`-Millisekunden.
   *
   * Puls und Klick hatten je eine eigene Uhr – wer sie nacheinander einschaltete, bekam zwei
   * Nullpunkte und damit zwei Takte. Jetzt gibt es EINEN, gesetzt beim Einschalten des ersten von
   * beiden und gelöscht, wenn keiner mehr läuft. Der Zweite steigt in das laufende Raster ein,
   * statt bei sich selbst anzufangen.
   *
   * Beim TEMPOWECHSEL wird das Raster neu gesetzt: Aus einem festen Nullpunkt und einer neuen
   * Schlagdauer folgte sonst ein Sprung mitten im Takt. Ein Metronom fängt bei neuem Tempo neu an.
   */
  const [taktStart, setTaktStart] = useState<number | null>(null);
  const taktLaeuft = bpmPulse || klickModus !== 'aus';
  // Puls und Klick übernehmen ein gedrehtes Tempo erst, wenn es kurz stillsteht – sonst baute jede Raste den
  // Klick neu auf und es ratterte. Ohne laufenden Takt und beim Liedwechsel gilt es sofort.
  const ruhigesTempo = useRuhig(wirksamesTempo, rasterFuer, taktLaeuft);
  const ruhigerKlick = taktRaster(
    ruhigesTempo,
    song.timeSig,
    set.zaehlweise,
    set.unterteilung,
  ).klickTempo;
  const taktMerkmal = `${ruhigesTempo}|${rasterFuer}`;
  const taktZuvor = useRef(taktMerkmal);
  useEffect(() => {
    if (!taktLaeuft) {
      setTaktStart(null);
      return;
    }
    setTaktStart((bisher) =>
      bisher === null || taktZuvor.current !== taktMerkmal ? performance.now() : bisher,
    );
    taktZuvor.current = taktMerkmal;
  }, [taktLaeuft, taktMerkmal]);

  // Hörbarer Klick auf der Audio-Uhr. Endet er von selbst (Einzählen fertig), zieht der Modus nach –
  // sonst stünde das Menü weiter auf „Einzählen", obwohl längst nichts mehr klingt.
  useMetronome({
    bpm: ruhigerKlick,
    schlaegeProTakt,
    betonungen,
    // Stumm läuft der Klick weiter (Zählbild, Puls, Blitz) – nur der Ausgang steht auf null.
    pegel: ton ? lautstaerke / KLICK_LAUT_VORGABE : 0,
    onSchlag: schlagMelden,
    modus: klickModus,
    vorzaehlTakte: vorzaehler,
    klicksProSchlag,
    taktStartMs: taktStart,
    onEnde: () => setKlickModusRoh('aus'),
  });

  return {
    bpmPulse,
    setBpmPulse,
    klickModus,
    setKlickModus,
    tempoWert,
    setTempoWert,
    wirksamesTempo,
    klickTempo: ruhigerKlick,
    schlaegeProTakt,
    betonungen,
    folgt,
    setFolgt,
    blitz,
    setBlitz,
    ton,
    setTon,
    lautstaerke,
    setLautstaerke: (prozent: number) => {
      setLautRoh(prozent);
      setKlickLaut(prozent);
    },
    /** Die geltende Unterteilung (K2) – „schlag“, wenn die gewählte hier nicht aufgeht. */
    unterteilung,
    vorzaehler,
    taktStart,
    /** Läuft gerade Puls oder Klick? (Kopfzeile hebt das Tempo-Werkzeug dann hervor.) */
    tempoAktiv: taktLaeuft,
  };
}
