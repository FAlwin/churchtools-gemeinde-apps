/**
 * Welches Tempo taugt für einen Takt, und wie oft darf dabei etwas aufleuchten (#145)?
 *
 * Mehr als drei Blitze je Sekunde gelten als Auslöser für photosensitive Anfälle (WCAG 2.3.1). Bei sehr schnellen
 * Liedern blitzt deshalb nur jeder zweite Schlag – musikalisch eine übliche Art, ein schnelles Stück zu fühlen.
 */

/** Höchste Blitzrate je Sekunde (WCAG 2.3.1). */
const MAX_FLASHES_PER_SECOND = 3;

/**
 * Plausibles Tempo – re-exportiert aus `@shared/tempo`, weil auch der SERVER den Bereich braucht:
 * Er prüft ihn, bevor er ein angetipptes Tempo nach ChurchTools schreibt. Die Zahlen stehen deshalb
 * bewusst nur EINMAL, jenseits der Prozessgrenze. Der Re-Export hier bleibt, damit die bestehenden
 * Importe (`bpmPulse`, `tapTempo`) nicht umgeschrieben werden müssen.
 */
export { MAX_BPM, MIN_BPM } from '@shared/tempo/index';
import { MAX_BPM, MIN_BPM } from '@shared/tempo/index';

/** Lässt sich aus diesem Tempo überhaupt ein sinnvoller Takt bauen? */
export function isPulsable(bpm: number | null | undefined): bpm is number {
  return typeof bpm === 'number' && Number.isFinite(bpm) && bpm >= MIN_BPM && bpm <= MAX_BPM;
}

/**
 * Wie viele Schläge liegen zwischen zwei Blitzen? 1 (jeder Schlag) oder 2 (jeder zweite).
 *
 * Ab 180 bpm wären es mehr als drei Blitze je Sekunde – dann wird halbiert.
 */
export function beatsPerFlash(bpm: number): 1 | 2 {
  return bpm > MAX_FLASHES_PER_SECOND * 60 ? 2 : 1;
}
