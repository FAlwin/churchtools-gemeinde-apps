/**
 * **Akkord ohne Kapo** (OS5, Bühne/OnSong, Entwurf 4): Mit Kapo steht auf dem Blatt der GEGRIFFENE Akkord. Wer mit
 * einer Band ohne Kapo spielt, will dazu sehen, was klingt – als zweiten Akkord dahinter oder davor, wahlweise in
 * Klammern, kleiner und in eigener Farbe. Gilt für alle Lieder (eine Wahl je Konto); der Kapo selbst gilt je Lied.
 *
 * Hier stehen nur die Regeln, ohne Speicher: welche Teile ein Akkord hat und in welcher Reihenfolge, und die Farben.
 * EINE Regel für das Blatt (`chordPdf`, auch Teilen und Drucken) und die Vorschau auf der Kapo-Seite – sonst sähe die
 * Vorschau anders aus als das Blatt.
 */

/** Wo der klingende Akkord steht – `aus` = gar nicht (nur der gegriffene). */
export type KapoStelle = 'aus' | 'dahinter' | 'davor';

/** Die feste Farbauswahl für den klingenden Akkord (Entwurf 4; eigene Farben kommen mit OS4). */
export type KlingFarbe = 'Schrift' | 'Grau' | 'Blau' | 'Rot' | 'Grün' | 'Orange' | 'Violett';

/** Wie der klingende Akkord aussieht – die Konto-Einstellung (`client/src/utils/ohneKapo.ts`). */
export interface OhneKapo {
  stelle: KapoStelle;
  /** „F (G)“ statt „F G“. */
  klammer: boolean;
  /** Kleiner als der gegriffene Akkord. */
  klein: boolean;
  farbe: KlingFarbe;
}

/**
 * **Die Vorgabe, an EINER Stelle**: Wer nichts gewählt hat, bekommt sie; gespeichert wird nur, was davon abweicht.
 * Ändert sich die Vorgabe, ändert sich nur diese Zeile.
 */
export const OHNE_KAPO_VORGABE: OhneKapo = {
  stelle: 'aus',
  klammer: false,
  klein: false,
  farbe: 'Blau',
};

type Rgb = [number, number, number];

/** Je Farbe der Ton auf hellem und auf dunklem Blatt (OS3) – auf Schwarz braucht es hellere Töne. */
export const KLING_FARBEN: Record<KlingFarbe, { hell: Rgb; dunkel: Rgb }> = {
  Schrift: { hell: [20, 17, 15], dunkel: [255, 255, 255] },
  Grau: { hell: [69, 85, 108], dunkel: [202, 213, 226] },
  Blau: { hell: [21, 93, 252], dunkel: [102, 156, 255] },
  Rot: { hell: [231, 0, 11], dunkel: [255, 100, 103] },
  Grün: { hell: [0, 166, 62], dunkel: [5, 223, 114] },
  Orange: { hell: [180, 83, 9], dunkel: [251, 191, 36] },
  Violett: { hell: [124, 58, 237], dunkel: [167, 139, 250] },
};

/** Die Reihenfolge der Farben in der Auswahl. */
export const KLING_FARBEN_REIHE = Object.keys(KLING_FARBEN) as KlingFarbe[];

/** Größe des klingenden Akkords bei „Kleiner“, als Anteil des gegriffenen (Entwurf: `.72em`). */
export const KLEIN_ANTEIL = 0.72;

/** Ein Stück der Akkord-Gruppe: der gegriffene Akkord (`kling: false`) oder der klingende. */
export interface AkkordTeil {
  text: string;
  kling: boolean;
}

/**
 * Die Teile eines Akkords in ihrer Reihenfolge. Ohne Kapo, bei „Nicht zeigen“ oder wenn beide gleich wären, steht nur
 * der gegriffene da.
 */
export function akkordTeile(
  griff: string,
  kling: string | null | undefined,
  o: OhneKapo | null | undefined,
): AkkordTeil[] {
  const g: AkkordTeil = { text: griff, kling: false };
  if (!o || o.stelle === 'aus' || !kling || kling === griff) return [g];
  const k: AkkordTeil = { text: o.klammer ? `(${kling})` : kling, kling: true };
  return o.stelle === 'dahinter' ? [g, k] : [k, g];
}

/** Die Farbe als CSS-Wert – für die Vorschau und die Farbknöpfe (Laufzeitwert, kein Token). */
export function klingCss(farbe: KlingFarbe, dunkel = false): string {
  const [r, g, b] = KLING_FARBEN[farbe][dunkel ? 'dunkel' : 'hell'];
  return `rgb(${r}, ${g}, ${b})`;
}
