import {
  farbeAus,
  farbKennung,
  type BlattFarbe,
  type EigeneFarbe,
  type FesteFarbe,
} from './blattFarben';

/**
 * **Größen und Farben je Textart** (OS4, Bühne/OnSong, Entwurf `os4-groessen-farben-v1`, Variante A): Titel, Angaben,
 * Teil-Überschrift, Akkorde und Liedtext bekommen eigene Werte – „Dieses Lied“ oder „Alle Lieder“.
 *
 * Nur Regeln, kein Speicher (Musik-App: `client/src/utils/blattStil.ts`). Gespeichert wird nur, was von der Vorgabe
 * abweicht; ohne jeden Wert entsteht genau das heutige Blatt. Ein eigener Wert des Lieds gilt vor „Alle Lieder“ (Alwin,
 * 22.12.2026: „Alle Lieder“ lässt eigene Werte eines Lieds stehen).
 */

/** Die Textarten des Blatts, in der Reihenfolge des Fensters. */
export type TextArt = 'titel' | 'angaben' | 'teil' | 'akkorde' | 'text';

export const TEXT_ARTEN: readonly { art: TextArt; name: string; hinweis?: string }[] = [
  { art: 'titel', name: 'Titel' },
  { art: 'angaben', name: 'Angaben', hinweis: 'Autor, Tonart, Takt, Tempo' },
  { art: 'teil', name: 'Teil-Überschrift' },
  { art: 'akkorde', name: 'Akkorde' },
  { art: 'text', name: 'Text' },
];

/**
 * Die Farbe, die das Fenster zeigt, solange nichts gewählt ist – sie ergibt das heutige Blatt. Die Angaben sind heute
 * gemischt (Autor gedämpft, Tonart · Takt · Tempo kräftig); „Grau“ steht für genau diese Mischung. Wer eine Vorgabe
 * wieder wählt, entfernt seinen Wert.
 */
export const FARB_VORGABE: Record<TextArt, FesteFarbe> = {
  titel: 'Schrift',
  angaben: 'Grau',
  teil: 'Schrift',
  akkorde: 'Schrift',
  text: 'Schrift',
};

/** Textarten mit eigener Größe neben dem Text (der Text selbst ist A−/A+, `fontSize`). */
export type GroessenArt = Exclude<TextArt, 'text'>;
/** Textarten mit Auge (die Akkorde haben „Nur Text“ – eigener Wert, kein Stil). */
export type AugenArt = 'angaben' | 'teil';

/** Größen in der Einheit von A−/A+ (Text 20 = heute), wie im Entwurf. */
export const GROESSE_MIN = 10;
export const GROESSE_MAX = 60; // der Titel steht bei Text 40 schon heute auf 50
export const GROESSE_SCHRITT = 2;

/**
 * Was gespeichert wird.
 *
 *  - `farben`: je Textart die Kennung einer Farbe (`farbKennung`).
 *  - `groessen`: je Textart der ABSTAND zum Text in A−/A+-Einheiten – so macht A−/A+ weiter alles zusammen größer oder
 *    kleiner. Ohne Wert gilt die heutige Formel des Satzes (nicht ganz linear: `max`/`round` in `satzPt`).
 *  - `zeigen`: Angaben bzw. Teil-Überschrift aus (`false`). Im Lied auch ausdrücklich `true` (gegen „Alle Lieder“).
 *  - `text`: nur in „Alle Lieder“ – die Schriftgröße des Texts für Lieder ohne eigene (`fs`).
 *
 * Im Lied wird immer ausdrücklich gespeichert, auch die Vorgabe – sonst fiele ein Lied, das „Schrift“ statt der
 * orangen Farbe für alle will, auf Orange zurück. Entfernt wird dort nur über „Eigene Werte dieses Lieds entfernen“.
 */
export interface StilWerte {
  farben?: Partial<Record<TextArt, string>>;
  groessen?: Partial<Record<GroessenArt, number>>;
  zeigen?: Partial<Record<AugenArt, boolean>>;
  text?: number;
}

/** Die wirksamen Farben fürs Blatt (`ChordPdfOptions.farben`) – nur Textarten mit eigenem Wert. */
export type StilFarben = Partial<Record<TextArt, BlattFarbe>>;

/** Schriftgrößen in pt fürs Blatt (`ChordPdfOptions.groessen`) – nur Textarten mit eigenem Wert. */
export type StilGroessen = Partial<Record<GroessenArt, number>>;

/** Ausgeblendete Textarten fürs Blatt (`ChordPdfOptions.ausblenden`). */
export type StilAusblenden = Partial<Record<AugenArt, true>>;

const GROESSEN_ARTEN: readonly GroessenArt[] = ['titel', 'angaben', 'teil', 'akkorde'];
const AUGEN_ARTEN: readonly AugenArt[] = ['angaben', 'teil'];

function istArt(k: string): k is TextArt {
  return TEXT_ARTEN.some((t) => t.art === k);
}

/** Kennung, wie sie gespeichert werden darf: kurz, nur Buchstaben/Ziffern/Umlaut (fest) oder eine eigene `e…`-id. */
const KENNUNG = /^[\p{L}0-9]{1,20}$/u;

const ganz = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : undefined;

/**
 * Den gespeicherten Wert lesen – er kommt über den Konto-Abgleich, also prüfen: Unbekannte Arten, kaputte Kennungen und
 * Zahlen außerhalb der Grenzen fallen weg, statt das Blatt zu stören. Ob eine Kennung (noch) eine Farbe ist, entscheidet
 * erst `wirksameFarben`.
 */
export function stilWerteLesen(roh: unknown): StilWerte {
  if (!roh || typeof roh !== 'object') return {};
  const r = roh as Record<string, unknown>;
  const aus: StilWerte = {};
  if (r.farben && typeof r.farben === 'object') {
    const farben: Partial<Record<TextArt, string>> = {};
    for (const [k, v] of Object.entries(r.farben as Record<string, unknown>))
      if (istArt(k) && typeof v === 'string' && KENNUNG.test(v)) farben[k] = v;
    if (Object.keys(farben).length) aus.farben = farben;
  }
  if (r.groessen && typeof r.groessen === 'object') {
    const g: Partial<Record<GroessenArt, number>> = {};
    const roheG = r.groessen as Record<string, unknown>;
    for (const art of GROESSEN_ARTEN) {
      // Abstand zum Text: höchstens so weit, wie die Grenzen der Größen auseinanderliegen.
      const v = ganz(roheG[art], GROESSE_MIN - GROESSE_MAX, GROESSE_MAX - GROESSE_MIN);
      if (v !== undefined) g[art] = v;
    }
    if (Object.keys(g).length) aus.groessen = g;
  }
  if (r.zeigen && typeof r.zeigen === 'object') {
    const z: Partial<Record<AugenArt, boolean>> = {};
    const roheZ = r.zeigen as Record<string, unknown>;
    for (const art of AUGEN_ARTEN) if (typeof roheZ[art] === 'boolean') z[art] = roheZ[art];
    if (Object.keys(z).length) aus.zeigen = z;
  }
  const text = ganz(r.text, GROESSE_MIN, GROESSE_MAX);
  if (text !== undefined) aus.text = text;
  return aus;
}

/** Eine JSON-Zeichenkette aus dem Speicher lesen; kaputt oder leer = keine Werte. */
export function stilWerteAusText(text: string | null): StilWerte {
  if (!text) return {};
  try {
    return stilWerteLesen(JSON.parse(text));
  } catch {
    return {};
  }
}

/** Für den Speicher: `null` = nichts gesetzt (Wert entfernen). Schlüssel in fester Reihenfolge. */
export function stilWerteAlsText(w: StilWerte): string | null {
  const sauber = stilWerteLesen(w);
  return hatWerte(sauber) ? JSON.stringify(sauber) : null;
}

/**
 * Eine Farbe setzen. `lied`: immer ausdrücklich (auch die Vorgabe, siehe `StilWerte`). „Alle Lieder“: die Vorgabe
 * entfernt den Wert.
 */
export function farbeSetzen(
  w: StilWerte,
  art: TextArt,
  kennung: string,
  bereich: 'lied' | 'alle' = 'lied',
): StilWerte {
  const farben = { ...w.farben };
  if (bereich === 'alle' && kennung === FARB_VORGABE[art]) delete farben[art];
  else farben[art] = kennung;
  return ohneLeere({ ...w, farben });
}

/** Den Abstand einer Größe zum Text setzen (`undefined` = Vorgabe, Wert weg). */
export function groesseSetzen(
  w: StilWerte,
  art: GroessenArt,
  abstand: number | undefined,
): StilWerte {
  const groessen = { ...w.groessen };
  if (abstand === undefined) delete groessen[art];
  else groessen[art] = abstand;
  return ohneLeere({ ...w, groessen });
}

/** Angaben/Teil-Überschrift zeigen oder ausblenden. „Alle Lieder“: zeigen = Vorgabe, Wert weg. */
export function zeigenSetzen(
  w: StilWerte,
  art: AugenArt,
  an: boolean,
  bereich: 'lied' | 'alle' = 'lied',
): StilWerte {
  const zeigen = { ...w.zeigen };
  if (bereich === 'alle' && an) delete zeigen[art];
  else zeigen[art] = an;
  return ohneLeere({ ...w, zeigen });
}

/** Leere Teile weglassen – `{}` heißt „nichts gesetzt“. */
function ohneLeere(w: StilWerte): StilWerte {
  const aus: StilWerte = {};
  if (w.farben && Object.keys(w.farben).length) aus.farben = w.farben;
  if (w.groessen && Object.keys(w.groessen).length) aus.groessen = w.groessen;
  if (w.zeigen && Object.keys(w.zeigen).length) aus.zeigen = w.zeigen;
  if (w.text !== undefined) aus.text = w.text;
  return aus;
}

/** Hat `w` einen eigenen Wert für diese Textart (Farbe, Größe oder Auge)? (Der blaue Punkt in „Alle Lieder“.) */
export function hatEigenenWert(w: StilWerte, art: TextArt): boolean {
  return (
    w.farben?.[art] !== undefined ||
    (art !== 'text' && w.groessen?.[art] !== undefined) ||
    ((art === 'angaben' || art === 'teil') && w.zeigen?.[art] !== undefined)
  );
}

/** Hat `w` überhaupt eigene Werte? */
export function hatWerte(w: StilWerte): boolean {
  return (
    !!(w.farben && Object.keys(w.farben).length) ||
    !!(w.groessen && Object.keys(w.groessen).length) ||
    !!(w.zeigen && Object.keys(w.zeigen).length) ||
    w.text !== undefined
  );
}

/**
 * **Was für ein Lied gilt:** je Textart und Feld der Wert des Lieds, sonst der von „Alle Lieder“. `text` (Schriftgröße
 * für alle) bleibt draußen – die Schriftgröße des Lieds ist `fontSize`, sie bekommt die Vorgabe beim Lesen.
 */
export function stilVerschmelzen(lied: StilWerte, konto: StilWerte): StilWerte {
  return ohneLeere({
    farben: { ...konto.farben, ...lied.farben },
    groessen: { ...konto.groessen, ...lied.groessen },
    zeigen: { ...konto.zeigen, ...lied.zeigen },
  });
}

/**
 * **„Für alle Lieder übernehmen“** (Alwin, 22.12.2026: erst für das Lied eingestellt, dann gemerkt, dass es für alle
 * gelten soll): die Werte des Lieds über „Alle Lieder“ legen. Was dabei die Vorgabe ist, fällt weg – „Alle Lieder“
 * speichert nur Abweichungen. `schrift` = die eigene Schriftgröße des Lieds (A−/A+), falls es eine hat.
 */
export function liedFuerAlle(lied: StilWerte, konto: StilWerte, schrift?: number): StilWerte {
  let w: StilWerte = { ...stilVerschmelzen(lied, konto), text: konto.text };
  for (const art of Object.keys(w.farben ?? {}) as TextArt[])
    w = farbeSetzen(w, art, w.farben![art]!, 'alle');
  for (const art of Object.keys(w.zeigen ?? {}) as AugenArt[])
    w = zeigenSetzen(w, art, w.zeigen![art]!, 'alle');
  if (schrift !== undefined) w = { ...w, text: schrift === 20 ? undefined : schrift };
  return ohneLeere(w);
}

/** Die Farbe, die für eine Textart gilt – `null` = Vorgabe (heutiges Blatt). Eine entfernte eigene Farbe zählt nicht. */
export function farbeFuer(
  art: TextArt,
  w: StilWerte,
  eigene: readonly EigeneFarbe[],
): BlattFarbe | null {
  return farbeAus(w.farben?.[art], eigene) ?? null;
}

/** Was das Fenster zeigt: die geltende Farbe, sonst die Vorgabe. */
export function gezeigteFarbe(
  art: TextArt,
  w: StilWerte,
  eigene: readonly EigeneFarbe[],
): BlattFarbe {
  return farbeFuer(art, w, eigene) ?? FARB_VORGABE[art];
}

/**
 * **Die Farben fürs Blatt** – `undefined`, wenn alles wie heute ist (dann bleiben Optionen und Blatt exakt gleich). Eine
 * Farbe gleich der Vorgabe fällt weg: Bei den Angaben hieße „Grau“ sonst „alles grau“ statt der heutigen Mischung.
 * `w` ist der verschmolzene Wert (`stilVerschmelzen`).
 */
export function wirksameFarben(
  w: StilWerte,
  eigene: readonly EigeneFarbe[],
): StilFarben | undefined {
  const aus: StilFarben = {};
  for (const { art } of TEXT_ARTEN) {
    const f = farbeFuer(art, w, eigene);
    if (f && farbKennung(f) !== FARB_VORGABE[art]) aus[art] = f;
  }
  return Object.keys(aus).length ? aus : undefined;
}

/** Ausgeblendete Textarten fürs Blatt – `undefined`, wenn alles gezeigt wird. */
export function wirksamesAusblenden(w: StilWerte): StilAusblenden | undefined {
  const aus: StilAusblenden = {};
  for (const art of AUGEN_ARTEN) if (w.zeigen?.[art] === false) aus[art] = true;
  return Object.keys(aus).length ? aus : undefined;
}

// ── Größen ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A−/A+-Einheit → pt des Blatts (eingespielter Faktor 0,6). */
const PT_JE_EINHEIT = 0.6;

/** Die Textgröße des Blatts in pt aus der Schriftgröße (A−/A+). Nie unter 8 pt – sonst unlesbar am Notenständer. */
export function textPt(schrift: number): number {
  return Math.max(8, Math.round(schrift * PT_JE_EINHEIT));
}

/**
 * **Die Schriftgrößen des Satzes in pt** – die EINE Stelle für `chordPdf`, die Zahlen im Fenster und die Vorschau.
 * Ohne eigenen Wert genau die bisherigen Formeln (samt `max`/`round`), sonst der Wert aus `groessen`.
 */
export function satzPt(
  fontPt: number,
  groessen?: StilGroessen,
): Record<GroessenArt | 'text', number> {
  return {
    text: fontPt,
    titel: groessen?.titel ?? fontPt + 6,
    angaben: groessen?.angaben ?? Math.max(8, fontPt - 2),
    teil: groessen?.teil ?? Math.max(10, Math.round(fontPt)),
    akkorde: groessen?.akkorde ?? Math.max(8, Math.round(fontPt * 0.95)),
  };
}

const imRahmen = (g: number) => Math.min(GROESSE_MAX, Math.max(GROESSE_MIN, g));

/**
 * Die Größen fürs Blatt in pt aus Schriftgröße und Abständen – `undefined`, wenn keine Textart einen eigenen hat. Zeigt
 * ein Abstand genau die heutige Zahl (etwa nach + und wieder −), fällt er weg: Dann gilt wieder die alte Formel – sonst
 * stünde 18 da, gesetzt würden aber 10,8 statt 11 pt, und der Lage-Stempel wäre ein anderer.
 */
export function wirksameGroessen(schrift: number, w: StilWerte): StilGroessen | undefined {
  const aus: StilGroessen = {};
  for (const art of GROESSEN_ARTEN) {
    const abstand = w.groessen?.[art];
    if (abstand === undefined) continue;
    const g = imRahmen(schrift + abstand);
    if (g === gezeigteGroesse(art, schrift, {})) continue;
    aus[art] = Math.round(g * PT_JE_EINHEIT * 10) / 10;
  }
  return Object.keys(aus).length ? aus : undefined;
}

/** Die Zahl, die das Fenster je Textart zeigt (A−/A+-Einheit): mit Abstand Text + Abstand, sonst die heutige Größe. */
export function gezeigteGroesse(art: TextArt, schrift: number, w: StilWerte): number {
  if (art === 'text') return schrift;
  const abstand = w.groessen?.[art];
  if (abstand !== undefined) return imRahmen(schrift + abstand);
  return Math.round(satzPt(textPt(schrift))[art] / PT_JE_EINHEIT);
}

/** Einen Schritt größer/kleiner: der neue Abstand zum Text, in den Grenzen. */
export function groessenSchritt(
  art: GroessenArt,
  schrift: number,
  w: StilWerte,
  richtung: 1 | -1,
): number {
  return imRahmen(gezeigteGroesse(art, schrift, w) + richtung * GROESSE_SCHRITT) - schrift;
}
