import type { BlattFarbe } from './blattFarben';

/**
 * **Akkord ohne Kapo** (OS5, Bühne/OnSong, Entwurf 4): Mit Kapo steht auf dem Blatt der GEGRIFFENE Akkord. Wer mit
 * einer Band ohne Kapo spielt, will dazu sehen, was klingt – als zweiten Akkord dahinter oder davor, wahlweise in
 * Klammern, kleiner und in eigener Farbe. Gilt für alle Lieder (eine Wahl je Konto); der Kapo selbst gilt je Lied.
 *
 * Hier stehen nur die Regeln, ohne Speicher: welche Teile ein Akkord hat und in welcher Reihenfolge. Die Farben stehen
 * in `blattFarben.ts` (fest + eigene, auch für OS4).
 * EINE Regel für das Blatt (`chordPdf`, auch Teilen und Drucken) und die Vorschau auf der Kapo-Seite – sonst sähe die
 * Vorschau anders aus als das Blatt.
 */

/** Wo der klingende Akkord steht – `aus` = gar nicht (nur der gegriffene). */
export type KapoStelle = 'aus' | 'dahinter' | 'davor';

/** Wie der klingende Akkord aussieht – die Konto-Einstellung (`client/src/utils/ohneKapo.ts`). */
export interface OhneKapo {
  stelle: KapoStelle;
  /** „F (G)“ statt „F G“. */
  klammer: boolean;
  /** Kleiner als der gegriffene Akkord. */
  klein: boolean;
  /** Fest oder eigene (`blattFarben.ts`); eine entfernte eigene liest der Speicher schon als Vorgabe. */
  farbe: BlattFarbe;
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
