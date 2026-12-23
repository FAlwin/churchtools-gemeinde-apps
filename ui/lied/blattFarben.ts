/**
 * **Farben auf dem Liedblatt** (Bühne/OnSong, Kasten Punkt 4): sieben feste Farben und bis zu sieben eigene aus dem
 * Farbwähler. Zuerst für den Akkord ohne Kapo (OS5), danach für alle Farben des Blatts (OS4) – deshalb hier und nicht in
 * `ohneKapo.ts`.
 *
 * Feste Farben haben je einen Ton für das helle und das dunkle Blatt (OS3). Eine eigene Farbe gilt auf dem Blatt, auf dem
 * sie gewählt wurde, genau so; auf dem anderen wird sie nur so weit heller bzw. dunkler, dass sie lesbar bleibt
 * (Kontrast 4,5 gegen das Papier – dunkel `PAPIER_DUNKEL`, `papier.ts`). Das gilt auch für Teilen und Drucken – die sind immer hell.
 *
 * Nur Regeln, kein Speicher: Die Liste der eigenen Farben hält die App (Musik-App: `client/src/utils/eigeneFarben.ts`).
 */

import { PAPIER_DUNKEL_RGB } from './papier';

export type Rgb = [number, number, number];

/** Die festen Farben (Entwurf 4). */
export type FesteFarbe = 'Schrift' | 'Grau' | 'Blau' | 'Rot' | 'Grün' | 'Orange' | 'Violett';

/** Eine eigene Farbe aus dem Farbwähler – `dunkel`: auf dem dunklen Blatt gewählt. */
export interface EigeneFarbe {
  id: string;
  /** `#rrggbb`, klein geschrieben. */
  hex: string;
  dunkel: boolean;
}

/** Eine Farbe, wie das Blatt sie braucht: der Name einer festen oder die eigene samt Ton. */
export type BlattFarbe = FesteFarbe | EigeneFarbe;

/** Höchstens so viele eigene Farben (Kasten Punkt 4: „bis zu sieben“). */
export const EIGENE_FARBEN_MAX = 7;

/** Je feste Farbe der Ton auf hellem und auf dunklem Blatt – auf Schwarz braucht es hellere Töne. */
export const FESTE_FARBEN: Record<FesteFarbe, { hell: Rgb; dunkel: Rgb }> = {
  Schrift: { hell: [20, 17, 15], dunkel: [255, 255, 255] },
  Grau: { hell: [69, 85, 108], dunkel: [202, 213, 226] },
  Blau: { hell: [21, 93, 252], dunkel: [102, 156, 255] },
  Rot: { hell: [231, 0, 11], dunkel: [255, 100, 103] },
  Grün: { hell: [0, 166, 62], dunkel: [5, 223, 114] },
  Orange: { hell: [180, 83, 9], dunkel: [251, 191, 36] },
  Violett: { hell: [124, 58, 237], dunkel: [167, 139, 250] },
};

/** Die Reihenfolge der festen Farben in der Auswahl. */
export const FESTE_FARBEN_REIHE = Object.keys(FESTE_FARBEN) as FesteFarbe[];

/** Mindestkontrast einer eigenen Farbe auf dem anderen Blatt (WCAG AA für Text). */
export const LESBAR_KONTRAST = 4.5;

const HEX = /^#[0-9a-f]{6}$/i;

/** Ist `wert` der Name einer festen Farbe? (`Object.hasOwn`, nicht `in` – sonst gälte „toString“ als Farbe.) */
export function istFesteFarbe(wert: unknown): wert is FesteFarbe {
  return typeof wert === 'string' && Object.hasOwn(FESTE_FARBEN, wert);
}

/** Was gespeichert wird, um eine Farbe zu wählen: der Name oder die `id` der eigenen. */
export function farbKennung(f: BlattFarbe): string {
  return typeof f === 'string' ? f : f.id;
}

/** Name oder `id` → die Farbe; unbekannt (etwa eine entfernte eigene) → `null`, der Aufrufer nimmt seine Vorgabe. */
export function farbeAus(
  kennung: string | null | undefined,
  eigene: readonly EigeneFarbe[],
): BlattFarbe | null {
  if (istFesteFarbe(kennung)) return kennung;
  return eigene.find((e) => e.id === kennung) ?? null;
}

/** Zwei Farben gleich? (Für Zwischenspeicher, die nur bei einer echten Änderung neu bauen sollen.) */
export function gleicheFarbe(a: BlattFarbe, b: BlattFarbe): boolean {
  if (typeof a === 'string' || typeof b === 'string') return a === b;
  return a.id === b.id && a.hex === b.hex && a.dunkel === b.dunkel;
}

function rgbAus(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

/** Relative Helligkeit nach WCAG. */
function helligkeit(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Kontrast zweier Farben nach WCAG (1 bis 21). */
export function kontrast(a: Rgb, b: Rgb): number {
  const x = helligkeit(a);
  const y = helligkeit(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * Eine Farbe so wenig wie nötig zu Weiß (dunkles Blatt) bzw. Schwarz (helles Blatt) hin verschieben, bis sie auf dem
 * Papier lesbar ist – in Schritten von 5 % (Entwurf 4 `anpassen`). Schon lesbar = unverändert.
 */
export function lesbarMachen(c: Rgb, dunkel: boolean): Rgb {
  const papier: Rgb = dunkel ? PAPIER_DUNKEL_RGB : [255, 255, 255];
  const ziel = dunkel ? 255 : 0;
  for (let schritt = 0; schritt <= 20; schritt++) {
    const a = schritt / 20;
    const neu = c.map((v) => Math.round(v + (ziel - v) * a)) as Rgb;
    if (kontrast(neu, papier) >= LESBAR_KONTRAST) return neu;
  }
  return dunkel ? [255, 255, 255] : [0, 0, 0];
}

/** **Der Ton einer Farbe auf dem Blatt** – EINE Regel für `chordPdf`, Vorschau und Farbpunkte. */
export function farbeRgb(f: BlattFarbe, dunkel: boolean): Rgb {
  if (typeof f === 'string') return FESTE_FARBEN[f][dunkel ? 'dunkel' : 'hell'];
  const c = rgbAus(f.hex);
  return f.dunkel === dunkel ? c : lesbarMachen(c, dunkel);
}

/** Dasselbe als CSS-Wert (Laufzeitwert, kein Token). */
export function farbeCss(f: BlattFarbe, dunkel: boolean): string {
  const [r, g, b] = farbeRgb(f, dunkel);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Die gespeicherte Liste lesen – sie kommt über den Konto-Abgleich, also jeden Eintrag prüfen: kaputte, doppelte und
 * überzählige fallen weg, statt das Blatt zu stören.
 */
export function eigeneFarbenLesen(roh: unknown): EigeneFarbe[] {
  if (!Array.isArray(roh)) return [];
  const liste: EigeneFarbe[] = [];
  for (const e of roh as unknown[]) {
    if (liste.length >= EIGENE_FARBEN_MAX) break;
    if (!e || typeof e !== 'object') continue;
    const { id, hex, dunkel } = e as Record<string, unknown>;
    if (typeof id !== 'string' || !/^e[0-9a-z]{1,16}$/.test(id) || istFesteFarbe(id)) continue;
    if (typeof hex !== 'string' || !HEX.test(hex)) continue;
    if (liste.some((x) => x.id === id)) continue;
    liste.push({ id, hex: hex.toLowerCase(), dunkel: dunkel === true });
  }
  return liste;
}

/** Eine neue `id` – kurz und eindeutig genug für sieben Farben eines Kontos. */
export function neueFarbId(jetzt = Date.now()): string {
  return 'e' + jetzt.toString(36);
}

/** Eine eigene Farbe anlegen (nicht mehr als `EIGENE_FARBEN_MAX`; dann bleibt die Liste, wie sie ist). */
export function eigeneFarbeHinzu(liste: readonly EigeneFarbe[], farbe: EigeneFarbe): EigeneFarbe[] {
  if (liste.length >= EIGENE_FARBEN_MAX || !HEX.test(farbe.hex)) return [...liste];
  return [...liste.filter((e) => e.id !== farbe.id), { ...farbe, hex: farbe.hex.toLowerCase() }];
}

/** Ton einer eigenen Farbe ändern – sie gilt dann für das Blatt, auf dem sie jetzt gewählt wurde. */
export function eigeneFarbeAendern(
  liste: readonly EigeneFarbe[],
  id: string,
  hex: string,
  dunkel: boolean,
): EigeneFarbe[] {
  if (!HEX.test(hex)) return [...liste];
  return liste.map((e) => (e.id === id ? { ...e, hex: hex.toLowerCase(), dunkel } : e));
}

/** Eine eigene Farbe entfernen. Wer sie gewählt hatte, bekommt beim Lesen seine Vorgabe (`farbeAus` → `null`). */
export function eigeneFarbeEntfernen(liste: readonly EigeneFarbe[], id: string): EigeneFarbe[] {
  return liste.filter((e) => e.id !== id);
}

/** Für den Farbwähler (`<input type="color">`): die Farbe als `#rrggbb`, auf dem gezeigten Blatt. */
export function farbeHex(f: BlattFarbe, dunkel: boolean): string {
  return (
    '#' +
    farbeRgb(f, dunkel)
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}
