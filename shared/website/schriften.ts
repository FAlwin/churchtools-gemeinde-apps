/**
 * **Die feste Schriftauswahl der Website** (Bauplan Website, E-W14).
 *
 * Gemeinden wählen im Builder aus dieser Liste freier Schriften oder laden eigene Dateien hoch. Die Schriften stehen unter
 * der SIL Open Font License 1.1, **Roboto Slab unter Apache 2.0** – beides erlaubt Einbetten und Weitergeben, wenn der
 * Lizenztext mitgeliefert wird. Die Dateien liegen in `shared/website/schriften/` (je Paket mit Lizenztext, Herkunft in
 * `QUELLEN.md`; ein Wächter-Test hält Liste und Dateien zusammen). Sie werden **lokal** ausgeliefert, nie von einem fremden
 * Dienst (DSGVO): in der Vorschau als `data:`-Adresse aus dem Erweiterungs-Bündel (`website/src/schriftLader.ts`), später
 * vom Bau-Dienst (W5) als Dateien neben der Seite. `datei` ist der Dateiname; die Adresse im fertigen Stylesheet bildet der
 * Kontext (`schriftAdresse`), der Renderer erfindet keine.
 *
 * Alle Einträge sind **variable Schriften** (eine Datei deckt den ganzen Gewichtsbereich ab, `gewichte` = Bereich für
 * `font-weight`), sonst bräuchte eine Schrift mehrere Dateien. Lato (nur in festen Schnitten erhältlich) fehlt
 * deshalb, dafür steht Raleway in der Liste. Ausnahme: Caveat Brush gibt es nur in einem Schnitt.
 */

export type SchriftKategorie = 'serifenlos' | 'serif' | 'hand' | 'display';

export type Schrift = {
  /** Name im Builder – zugleich der Schlüssel, den die Einstellungen speichern. */
  name: string;
  /** CSS-Name (`font-family`). */
  familie: string;
  kategorie: SchriftKategorie;
  /** Dateiname der WOFF2-Datei im Bau-Paket. */
  datei: string;
  /** Bereich für `font-weight`: `'300 700'`, bei nur einem Schnitt `'400'`. */
  gewichte: string;
  /** Ersatz-Schriften, solange die Datei lädt (und falls sie fehlt). Enthält die generische Familie am Ende. */
  ersatz: string;
};

const SANS = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const HAND = "'Segoe Print', 'Comic Sans MS', cursive";

export const SCHRIFTEN: readonly Schrift[] = [
  {
    name: 'Quicksand',
    familie: 'Quicksand',
    kategorie: 'serifenlos',
    datei: 'quicksand-var.woff2',
    gewichte: '300 700',
    ersatz: SANS,
  },
  {
    name: 'Noto Sans',
    familie: 'Noto Sans',
    kategorie: 'serifenlos',
    datei: 'noto-sans-var.woff2',
    gewichte: '100 900',
    ersatz: SANS,
  },
  {
    name: 'Montserrat',
    familie: 'Montserrat',
    kategorie: 'serifenlos',
    datei: 'montserrat-var.woff2',
    gewichte: '100 900',
    ersatz: SANS,
  },
  {
    name: 'Open Sans',
    familie: 'Open Sans',
    kategorie: 'serifenlos',
    datei: 'open-sans-var.woff2',
    gewichte: '300 800',
    ersatz: SANS,
  },
  {
    name: 'Source Sans 3',
    familie: 'Source Sans 3',
    kategorie: 'serifenlos',
    datei: 'source-sans-3-var.woff2',
    gewichte: '200 900',
    ersatz: SANS,
  },
  {
    name: 'Nunito',
    familie: 'Nunito',
    kategorie: 'serifenlos',
    datei: 'nunito-var.woff2',
    gewichte: '200 900',
    ersatz: SANS,
  },
  {
    name: 'Inter',
    familie: 'Inter',
    kategorie: 'serifenlos',
    datei: 'inter-var.woff2',
    gewichte: '100 900',
    ersatz: SANS,
  },
  {
    name: 'Raleway',
    familie: 'Raleway',
    kategorie: 'serifenlos',
    datei: 'raleway-var.woff2',
    gewichte: '100 900',
    ersatz: SANS,
  },
  {
    name: 'Roboto Slab',
    familie: 'Roboto Slab',
    kategorie: 'serif',
    datei: 'roboto-slab-var.woff2',
    gewichte: '100 900',
    ersatz: SERIF,
  },
  {
    name: 'Merriweather',
    familie: 'Merriweather',
    kategorie: 'serif',
    datei: 'merriweather-var.woff2',
    gewichte: '300 900',
    ersatz: SERIF,
  },
  {
    name: 'Lora',
    familie: 'Lora',
    kategorie: 'serif',
    datei: 'lora-var.woff2',
    gewichte: '400 700',
    ersatz: SERIF,
  },
  {
    name: 'Playfair Display',
    familie: 'Playfair Display',
    kategorie: 'display',
    datei: 'playfair-display-var.woff2',
    gewichte: '400 900',
    ersatz: SERIF,
  },
  {
    name: 'Caveat',
    familie: 'Caveat',
    kategorie: 'hand',
    datei: 'caveat-var.woff2',
    gewichte: '400 700',
    ersatz: HAND,
  },
  {
    name: 'Caveat Brush',
    familie: 'Caveat Brush',
    kategorie: 'hand',
    datei: 'caveat-brush.woff2',
    gewichte: '400',
    ersatz: HAND,
  },
];

/**
 * Die Dateien aller gewählten Schriften in diesen Einstellungen, ohne Doppelte, in der Reihenfolge Text, Überschrift,
 * Handschrift. Das sind genau die Schlüssel, nach denen `themeCss` über `schriftAdresse` fragt (der Test vergleicht beides):
 * bei einer **Auswahl-Schrift** der Dateiname aus `SCHRIFTEN` (`inter-var.woff2`), bei einer **eigenen Schrift** ihre
 * `datei` – die ChurchTools-Dateinummer als Zeichenfolge (`"2563"`, W4-3b). Beide Arten kommen nie durcheinander: Die Dateinamen
 * der Auswahl enden auf `.woff2`, eine Dateinummer besteht nur aus Ziffern.
 */
export function schriftDateien(
  schriften:
    | { text: SchriftWahlKurz; ueberschrift: SchriftWahlKurz; akzent?: SchriftWahlKurz }
    | undefined,
): string[] {
  if (!schriften) return [];
  const dateien: string[] = [];
  for (const w of [schriften.text, schriften.ueberschrift, schriften.akzent]) {
    if (!w) continue;
    const datei = w.art === 'auswahl' ? findeSchrift(w.name)?.datei : w.datei;
    if (datei !== undefined && !dateien.includes(datei)) dateien.push(datei);
  }
  return dateien;
}

/** Nur das, was `schriftDateien` von einer Schrift-Wahl braucht (der volle Typ steht in `modell.ts`, das diese Datei nutzt). */
type SchriftWahlKurz =
  | { art: 'auswahl'; name: string }
  | { art: 'eigene'; name: string; datei: string };

/**
 * Der Dateiname des Lizenztexts einer Auswahl-Schrift (liegt neben der Schrift in `shared/website/schriften/`):
 * `caveat-var.woff2` → `caveat.LICENSE.txt`, `caveat-brush.woff2` → `caveat-brush.LICENSE.txt`. Die Lizenz muss mit der
 * Schrift weitergegeben werden – der Bau (`bau/websiteBauen.ts`) und der Wächter `schriftdateien.test.ts` nutzen diese eine Regel.
 */
export const lizenzDatei = (datei: string): string =>
  `${datei.replace(/(-var)?\.woff2$/, '')}.LICENSE.txt`;

/** Die Schrift mit diesem Namen aus der Auswahl – `undefined`, wenn es sie nicht gibt. */
export function findeSchrift(name: string): Schrift | undefined {
  return SCHRIFTEN.find((s) => s.name === name);
}

/**
 * Was ein Schriftname sein darf: Buchstaben, Ziffern, Leerzeichen und Bindestrich. Der Name steht in einer
 * `font-family`-Angabe im `<style>` der Seite – **jedes weitere Zeichen** (`;` `}` `'` `\` `<` …) könnte CSS
 * einschleusen und ist deshalb ausgeschlossen. Gilt für eigene Schriften (die Auswahl besteht den Test von selbst).
 */
export const SCHRIFTNAME_MUSTER = /^[\p{L}\p{N}][\p{L}\p{N} -]{0,59}$/u;

export function istSichererSchriftname(name: unknown): name is string {
  return typeof name === 'string' && SCHRIFTNAME_MUSTER.test(name);
}

/** Gewichts-Angabe für `font-weight`: ein Wert (`400`) oder ein Bereich (`300 700`). */
export const GEWICHTE_MUSTER = /^[1-9]00(?: [1-9]00)?$/;

// ── Eigene Schriften (W4-3b) ───────────────────────────────────────────────────────────────────────────────────────────

/**
 * Die `datei` einer eigenen Schrift: die **ChurchTools-Dateinummer als Zeichenfolge** (`"2563"`, ohne führende Null, höchstens
 * zwölf Ziffern). Genau dieser Text ist durchgehend der Schlüssel – in den Einstellungen, in `schriftDateien`, in `schriftAdresse`
 * und im Zwischenspeicher der Vorschau; nirgends wird er übersetzt.
 */
export const EIGENE_DATEI_MUSTER = /^[1-9]\d{0,11}$/;

/** Die einzige Umwandlung Dateinummer → Schlüssel (`datei` der Einstellungen). */
export const schriftSchluessel = (dateiId: number): string => String(dateiId);

/**
 * Die interne CSS-Familie einer eigenen Schrift: aus der **Datei**, nicht aus dem Namen. So überschreibt eine eigene Schrift
 * „Inter“ nicht die Auswahl-Schrift Inter, und zwei eigene Schriften gleichen Namens mit verschiedenen Dateien bleiben getrennt.
 * Nur Ziffern nach dem Vorspann – im CSS sicher. `null` bei einer `datei`, die keine Dateinummer ist.
 */
export const eigeneFamilie = (datei: string): string | null =>
  EIGENE_DATEI_MUSTER.test(datei) ? `w-eigen-${datei}` : null;

/**
 * Der vorgeschlagene Name einer hochgeladenen Schrift, aus dem Dateinamen: `.woff2` weg, `_` und `.` zu Leerzeichen,
 * Unerlaubtes weg, Leerraum zusammenfassen, höchstens 60 Zeichen. Kann leer sein (dann tippt man selbst einen Namen).
 */
export function schriftNameAusDatei(dateiname: string): string {
  const roh = dateiname
    .replace(/\.woff2$/i, '')
    .replace(/[_.]/g, ' ')
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .replace(/ {2,}/g, ' ')
    .trim()
    .slice(0, 60)
    .trim();
  // Das Muster verlangt am Anfang einen Buchstaben oder eine Ziffer (kein Bindestrich).
  return roh.replace(/^[ -]+/, '');
}
