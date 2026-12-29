import type { ListenStand } from './PlanTeilenFenster';
import type { EntwuerfeZustand } from './useEntwuerfe';

/**
 * Ob die Personenlisten für „Plan teilen“ da sind. Ohne Entwurfs-Anschluss gibt es keine (Nur-Lesende). Scheitert eine
 * Schublade vorübergehend, wüsste das Blatt nichts von ihrer Pause – dann lieber „Erneut versuchen“.
 */
export function listenStand(
  mitAnschluss: boolean,
  ew: EntwuerfeZustand,
  nochmal: () => void,
): ListenStand {
  if (!mitAnschluss) return { art: 'da' };
  if (ew.art === 'laedt') return { art: 'laedt' };
  const text =
    ew.art === 'fehler'
      ? ew.text
      : [...ew.daten.schubladen.values()].some((s) => s.fehler === 'voruebergehend')
        ? 'Die Personenlisten konnten nicht geladen werden.'
        : null;
  return text === null
    ? { art: 'da' }
    : { art: 'fehler', fehler: { text, nochmal: true }, nochmal };
}
