/**
 * Die Rechnung hinter dem hörbaren Klick (#145 Folge-Wunsch).
 *
 * Getrennt vom Ton selbst, weil hier die Entscheidungen liegen, die man prüfen kann und muss:
 * **wie viele Schläge ein Takt hat**, **wann eingezählt fertig ist** und **welcher Schlag betont
 * wird**. Der Ton selbst ist nur Ausgabe.
 *
 * Die Taktart kommt aus ChurchTools (`{time:}` im ChordPro oder `beat` am Arrangement) und ist
 * damit alles andere als verlässlich – sie kann fehlen, „4/4", „4 / 4" oder Unsinn sein. Deshalb
 * fällt jede Ableitung hier auf etwas Brauchbares zurück, statt den Klick ausfallen zu lassen.
 */

/** Ohne brauchbare Angabe wird im Viervierteltakt gezählt – die mit Abstand häufigste Taktart. */
export const DEFAULT_BEATS_PER_BAR = 4;

/** Wählbare Längen des Vorzählers in Takten; 0 = „Aus“. */
export const VORZAEHLER_TAKTE = [0, 1, 2] as const;
/** Vorgabe: zwei Takte sind die gängige Ansage („und eins, zwei, drei, vier"). */
export const VORZAEHLER_VORGABE = 2;

/** Leise Zwischenklicks zwischen den gezählten Schlägen (K2). */
export const UNTERTEILUNGEN = ['schlag', 'achtel', 'triolen', 'sechzehntel'] as const;
export type Unterteilung = (typeof UNTERTEILUNGEN)[number];

/**
 * Taktart-Angabe in Zähler und Nenner zerlegen; `null`, wenn sie fehlt oder Unsinn ist.
 *
 * Genommen wird für die Schläge je Takt (`beatsPerBar`) der Zähler: „3/4" → 3. Zusammengesetzte
 * Taktarten wie „6/8" ergeben damit 6 GRUNDSCHLÄGE (Achtel) je Takt – gefühlt sind es 2 (zwei
 * punktierte Viertel), und genau so wird sie per Vorschlag (`autoZaehlweise`) auch geklickt.
 */
export function taktartTeile(
  timeSig: string | null | undefined,
): { zaehler: number; nenner: number } | null {
  if (!timeSig) return null;
  const m = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(timeSig);
  if (!m) return null;
  const zaehler = Number(m[1]);
  const nenner = Number(m[2]);
  if (zaehler < 1 || zaehler > 16) return null;
  return { zaehler, nenner };
}

export function beatsPerBar(timeSig: string | null | undefined): number {
  return taktartTeile(timeSig)?.zaehler ?? DEFAULT_BEATS_PER_BAR;
}

/**
 * Wie viele Grundschläge werden zu EINEM gezählten Schlag zusammengefasst? (#145)
 *
 * Der Grund: Ein 6/8-Stück zählt man in Zweiern (zwei punktierte Viertel), nicht als sechs Achtel;
 * ein schnelles 4/4 zählt man in Halben. Beides ist dieselbe Frage, und sie hat genau eine Zahl als
 * Antwort. Aus ihr folgt alles Weitere: das Klick-Tempo (Grundtempo geteilt durch sie) und die
 * Länge des Takts in gezählten Schlägen – und damit, wo die Eins sitzt.
 *
 * Mehr als 3 gibt es bewusst nicht: Alles darüber ist keine Zählweise mehr, sondern ein anderes
 * Stück.
 */
export const ZAEHLWEISEN = [1, 2, 3] as const;

/**
 * Vorschlag aus der Taktart.
 *
 * **Nur zusammengesetzte Achteltaktarten** (6/8, 9/8, 12/8) bekommen Dreiergruppen – dort ist es
 * die Regel und nicht die Ausnahme. Alles andere bleibt bei Einzelschlägen.
 *
 * Bewusst NICHT nach dem Tempo entschieden („schnelles 4/4 in Halben"): Das wäre eine Automatik,
 * die beim Verstellen des Tempos plötzlich die Zählweise umwirft. Für diesen Fall gibt es den
 * Umschalter – eine Vermutung, die man nicht kommen sieht, ist schlimmer als eine Einstellung.
 */
export function autoZaehlweise(timeSig: string | null | undefined): number {
  return istZusammengesetzt(timeSig) ? 3 : 1;
}

/**
 * Zusammengesetzte Achteltaktart (6/8, 9/8, 12/8)? Nenner 8, Zähler über 3 und durch 3 teilbar.
 *
 * **Hier liegt die EINE Regel, die dem gespeicherten Tempo seine Bedeutung gibt** (siehe
 * `grundschlaegeJeSchlag`) – `autoZaehlweise` und die Tempo-Umrechnung hängen beide an ihr.
 */
export function istZusammengesetzt(timeSig: string | null | undefined): boolean {
  const t = taktartTeile(timeSig);
  return t !== null && t.nenner === 8 && t.zaehler > 3 && t.zaehler % 3 === 0;
}

/**
 * Wie viele Grundschläge (Taktart-Zählzeiten, bei 6/8 also Achtel) hat EIN gespeicherter Schlag?
 *
 * Die gespeicherte Tempo-Zahl meint den **gefühlten Schlag**, so wie CCLI/SongSelect ihn angibt:
 * bei 6/8, 9/8, 12/8 das punktierte Viertel (= 3 Achtel), sonst die notierte Zählzeit (= 1).
 * Ein „6/8, 56 BPM" sind also 56 punktierte Viertel = 168 Achtel je Minute. Entschieden von Alwin
 * am 27.11.2026 nach „klickt 19 ×/min" bei „Gewagte Liebe" (6/8, 56): Als Achtel gelesen wären es
 * 56 Achtel gewesen, in Dreiergruppen 19 – zu langsam zum Klicken, alles gesperrt.
 *
 * Die Zählweise ist weiterhin persönlich und steht nicht in ChurchTools – der Faktor hängt nur an
 * der Taktart, nie an ihr.
 */
export function grundschlaegeJeSchlag(timeSig: string | null | undefined): number {
  return istZusammengesetzt(timeSig) ? 3 : 1;
}

/**
 * Die Zählweise, die WIRKLICH gilt: die gewählte, sonst der Vorschlag aus der Taktart.
 *
 * Steht hier und nicht an den zwei Stellen, die sie brauchen (Liederheft und Tempo-Menü). Als
 * `gewaehlt ?? autoZaehlweise(timeSig)` war sie schon einmal doppelt ausgeschrieben – und genau bei
 * solchen Paaren wird später eines nachgezogen und das andere nicht. Dann zeigte das Menü eine
 * andere Zählweise an, als geklickt wird.
 */
export function wirksameZaehlweise(
  gewaehlt: number | null,
  timeSig: string | null | undefined,
): number {
  return gewaehlt ?? autoZaehlweise(timeSig);
}

/**
 * Welche Zählweisen ergeben in dieser Taktart überhaupt einen Takt?
 *
 * Nur Teiler der Schläge je Takt: 4/4 lässt sich in Einzelnen und Zweiern zählen, aber nicht in
 * Dreiern – daraus folgte ein Takt von 1⅓ gezählten Schlägen, und die Eins säße irgendwo. Was
 * keinen Takt ergibt, wird gar nicht erst angeboten.
 */
export function moeglicheZaehlweisen(timeSig: string | null | undefined): number[] {
  const proTakt = beatsPerBar(timeSig);
  return ZAEHLWEISEN.filter((z) => proTakt % z === 0);
}

/** Länge des Takts in GEZÄHLTEN Schlägen. Bei einer unmöglichen Zählweise bleibt es beim Grundtakt. */
export function gezaehlteSchlaegeProTakt(
  timeSig: string | null | undefined,
  zaehlweise: number,
): number {
  const proTakt = beatsPerBar(timeSig);
  if (zaehlweise < 1 || proTakt % zaehlweise !== 0) return proTakt;
  return proTakt / zaehlweise;
}

/**
 * Das Tempo, in dem geklickt und gepulst wird (Schläge je Minute).
 *
 * Die gespeicherte Zahl meint den gefühlten Schlag (`grundschlaegeJeSchlag`) – sie bedeutet damit
 * für jeden dasselbe, unabhängig davon, wie er zählt. Die Zählweise ist eine persönliche Sache und
 * steht nicht in ChurchTools; hinge die gespeicherte Zahl an ihr, hätte dasselbe Lied für zwei
 * Leute unterschiedliche Tempi. Erst werden die Grundschläge je Minute gerechnet, dann durch die
 * Zählweise geteilt: 6/8, 56 → 168 Achtel; in Dreiergruppen 56, in Paaren 84, einzeln 168.
 */
export function gezaehltesTempo(
  bpm: number | null,
  zaehlweise: number,
  timeSig: string | null | undefined,
): number | null {
  if (bpm === null || zaehlweise < 1) return bpm;
  return (bpm * grundschlaegeJeSchlag(timeSig)) / zaehlweise;
}

/**
 * Umkehrung von `gezaehltesTempo`: aus dem gezählten Tempo (z. B. mitgetippt) die Zahl, die
 * gespeichert wird. **Die einzige Stelle**, die das zurückrechnet – das Tempo-Menü ruft sie auf,
 * statt selbst mit der Zählweise zu multiplizieren.
 */
export function gespeichertesTempo(
  gezaehlt: number,
  zaehlweise: number,
  timeSig: string | null | undefined,
): number {
  if (zaehlweise < 1) return gezaehlt;
  return (gezaehlt * zaehlweise) / grundschlaegeJeSchlag(timeSig);
}

/**
 * Wie viele Schläge dauert das Einzählen?
 *
 * Nimmt die GEZÄHLTEN Schläge je Takt, nicht die Taktart-Zeichenkette: Wer in Dreiergruppen zählt,
 * zählt zwei Takte à zwei ein und nicht à sechs. Die Umrechnung passiert einmal weiter oben, damit
 * sie nicht in jeder Funktion erneut stattfindet.
 */
export function countInBeats(schlaegeProTakt: number, takte: number): number {
  return takte * schlaegeProTakt;
}

/**
 * Ist dieser Schlag die betonte Eins?
 *
 * Ohne Betonung ist ein Klick nur ein Ticken – erst sie sagt, wo der Takt anfängt, und genau darum
 * geht es beim Einzählen.
 */
export function isAccent(beatIndex: number, beatsProTakt: number): boolean {
  if (beatsProTakt <= 0) return false;
  return beatIndex % beatsProTakt === 0;
}

/** Zeitpunkt eines Schlags in SEKUNDEN seit dem Start (Einheit der Audio-Uhr). */
export function beatTimeSec(beatIndex: number, bpm: number): number {
  return (beatIndex * 60) / bpm;
}

/**
 * Der erste Schlag, der NACH `verstrichenMs` im laufenden Raster liegt.
 *
 * Gebraucht, wenn der Klick zu einem bereits laufenden Puls dazukommt (#145): Er darf dann nicht
 * bei null anfangen, sondern muss ins bestehende Raster einsteigen – sonst schlagen Auge und Ohr
 * verschieden, und genau das war gemeldet.
 */
export function erstesSchlagAb(verstrichenMs: number, bpm: number): number {
  if (verstrichenMs <= 0) return 0;
  return Math.ceil(verstrichenMs / ((60 * 1000) / bpm));
}

/**
 * Ab welchem Schlag darf das EINZÄHLEN beginnen, wenn das Raster schon läuft?
 *
 * Nicht irgendwo mitten im Takt: Einzählen heißt „eins, zwei, drei, vier", und das ergibt nur ab
 * einer Eins einen Sinn. Deshalb wird auf den nächsten Taktanfang aufgerundet. Läuft noch nichts,
 * ist `abIndex` null und das Ergebnis ebenfalls – dann fängt es sofort an.
 */
export function einzaehlStart(abIndex: number, beatsProTakt: number): number {
  if (beatsProTakt <= 0) return abIndex;
  return Math.ceil(abIndex / beatsProTakt) * beatsProTakt;
}

/**
 * Ist der Klick nach diesem Schlag fertig?
 *
 * Nur im Einzähl-Betrieb; dauerhaft läuft er bis zum Abschalten. Das Ende ist bewusst hier und
 * nicht im Ton-Code: Es ist eine Regel, keine Ausgabe.
 *
 * `startIndex` ist der Schlag, bei dem DIESES Einzählen begonnen hat. Seit der Klick in ein schon
 * laufendes Raster einsteigen kann (gemeinsamer Takt mit dem Puls), ist der nicht mehr zwangsläufig
 * null – gezählt werden muss trotzdem ab dem eigenen Anfang, sonst wäre das Einzählen je nachdem,
 * wann man es drückt, zu kurz oder käme gar nicht erst zustande.
 */
export function countInDone(
  beatIndex: number,
  schlaegeProTakt: number,
  modus: 'einzaehlen' | 'dauerhaft',
  takte: number,
  startIndex = 0,
): boolean {
  return modus === 'einzaehlen' && beatIndex - startIndex >= countInBeats(schlaegeProTakt, takte);
}

/**
 * Wie viele Klicks liegen in EINEM gezählten Schlag? `null` = in dieser Taktart und Zählweise nicht möglich.
 *
 * Ein gezählter Schlag ist `zaehlweise` Grundschläge lang, ein Grundschlag ein 1/Nenner. Achtel sind also
 * `zaehlweise · 8 / Nenner` je Schlag, Sechzehntel doppelt so viele, Triolen (Achteltriolen) `zaehlweise · 12 / Nenner`.
 * Möglich ist nur eine ganze Zahl ab 2 – bei 1 klänge es wie „Schlag“, bei 1,5 fiele kein Zwischenklick auf den Schlag.
 * In zusammengesetzten Takten (6/8 & Co.) gibt es keine Triolen: Dort sind die Achtel schon die Dreiergruppe.
 */
export function klicksJeSchlag(
  art: Unterteilung,
  timeSig: string | null | undefined,
  zaehlweise: number,
): number | null {
  if (art === 'schlag') return 1;
  if (art === 'triolen' && istZusammengesetzt(timeSig)) return null;
  const nenner = taktartTeile(timeSig)?.nenner || 4;
  const je = { achtel: 8, triolen: 12, sechzehntel: 16 }[art];
  // Eine Zählweise, die nicht aufgeht, rechnet wie in `gezaehlteSchlaegeProTakt`: beim Grundschlag.
  const z = zaehlweise >= 1 && beatsPerBar(timeSig) % zaehlweise === 0 ? zaehlweise : 1;
  const anzahl = (z * je) / nenner;
  return Number.isInteger(anzahl) && anzahl >= 2 ? anzahl : null;
}

/**
 * Alles, was Puls und Klick brauchen – aus dem gespeicherten Tempo (gefühlter Schlag), der Taktart und der gewählten
 * Zählweise. **Die einzige Stelle, an der diese drei Werte zusammen entstehen.**
 *
 * Vorher standen die drei Ableitungen einzeln im Liederheft. Jede für sich war richtig, aber keine
 * war geprüft – die Gegenprobe „Klick ignoriert die Zählweise" liess sich zurücknehmen, ohne dass
 * ein Test fiel. Als eine Funktion sind sie prüfbar, und es gibt nur einen Ort, an dem sie
 * auseinanderlaufen könnten: hier.
 */
export interface TaktRaster {
  /** Die wirklich geltende Zählweise (gewählt oder aus der Taktart). */
  zaehlweise: number;
  /** Tempo, in dem geklickt und gepulst wird. */
  klickTempo: number | null;
  /** Länge des Takts in gezählten Schlägen – bestimmt, wo die Eins sitzt. */
  schlaegeProTakt: number;
  /** Die geltende Unterteilung: die gewählte, außer sie geht hier nicht auf – dann „schlag“. */
  unterteilung: Unterteilung;
  /** Klicks je gezähltem Schlag (1 = ohne Zwischenklicks). */
  klicksProSchlag: number;
}

export function taktRaster(
  bpm: number | null,
  timeSig: string | null | undefined,
  gewaehlteZaehlweise: number | null,
  gewaehlteUnterteilung: Unterteilung | null = null,
): TaktRaster {
  const zaehlweise = wirksameZaehlweise(gewaehlteZaehlweise, timeSig);
  const moeglich =
    gewaehlteUnterteilung === null
      ? null
      : klicksJeSchlag(gewaehlteUnterteilung, timeSig, zaehlweise);
  return {
    unterteilung: moeglich === null ? 'schlag' : gewaehlteUnterteilung!,
    klicksProSchlag: moeglich ?? 1,
    zaehlweise,
    klickTempo: gezaehltesTempo(bpm, zaehlweise, timeSig),
    schlaegeProTakt: gezaehlteSchlaegeProTakt(timeSig, zaehlweise),
  };
}

/**
 * **Betonung je gezähltem Schlag** (K3): 2 betont, 1 normal, 0 stumm. Gemerkt je Lied-Version; passt die Länge nicht
 * zur Zählweise, gilt die Vorgabe. Der Vorzähler zählt immer hörbar durch.
 */
export type Betonung = 0 | 1 | 2;

/** Vorgabe: die Eins betont, alles andere normal. Passt das Muster nicht zur Taktlänge, gilt ebenfalls die Vorgabe. */
export function betonungenFuer(muster: readonly Betonung[] | null, schlaege: number): Betonung[] {
  if (muster && muster.length === schlaege) return [...muster];
  return Array.from({ length: schlaege }, (_, i) => (i === 0 ? 2 : 1));
}

/** Gespeicherte Form: eine Ziffer je Schlag („2110“). Die Vorgabe wird nicht gespeichert (`null`). */
export function betonungenText(muster: readonly Betonung[]): string | null {
  const text = muster.join('');
  return text === betonungenFuer(null, muster.length).join('') ? null : text;
}

export function betonungenLesen(text: string | null): Betonung[] | null {
  return text && /^[012]{1,32}$/.test(text) ? [...text].map((z) => Number(z) as Betonung) : null;
}

/** Ein Tipp auf den Schlag: betont → normal → stumm → betont. */
export function naechsteBetonung(b: Betonung): Betonung {
  return b === 2 ? 1 : b === 1 ? 0 : 2;
}
