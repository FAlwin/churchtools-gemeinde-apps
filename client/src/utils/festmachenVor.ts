import { parseChordPro } from '@shared/lieder/chordpro';

/**
 * **Erst festmachen, dann ändern** (OSN): Bevor sich der Satz des Blatts verschiebt, bekommen die eigenen Notizen und
 * Striche ihren Teil-Anker – an der Stelle, an der sie gerade stehen. Die Regeln dafür, EINMAL; wie festgemacht wird,
 * steht in `PageDeck`/`ScrollDeck` (`festmachenRef`).
 */

/**
 * **Vor dem Überschreiben eines Liedtexts:** Lohnt sich das Festmachen? Ein Anker nennt seinen Teil nach der Stelle im
 * Text. Sind nach dem Speichern dieselben Teile in derselben Folge da, folgt die Notiz ihrem Teil. Wurde ein Teil
 * eingefügt, entfernt oder umgestellt, zeigte ein frischer Anker auf einen anderen Teil – dann bleibt die Notiz, wie sie
 * ist (an ihrer Stelle auf der Seite).
 */
export function vorTextFestmachen(alt: string, neu: string): boolean {
  if (alt === neu) return false;
  const teile = (t: string) => JSON.stringify(parseChordPro(t ?? '').map((s) => s.label));
  return teile(alt) === teile(neu);
}

/** Die Lieder, deren Satz sich ändert: bei Werten für alle jedes Lied des offenen Hefts, sonst das gewählte. */
export function festmachenVorStil(
  festmachen: ((songId: number) => void) | null,
  lieder: readonly { id: number }[],
  gewaehlt: number,
  fuerAlle: boolean,
): void {
  if (!festmachen) return;
  new Set(fuerAlle ? lieder.map((l) => l.id) : [gewaehlt]).forEach((id) => festmachen(id));
}

/** Ändert `patch` an den Einstellungen etwas? Derselbe Wert noch einmal angetippt verschiebt nichts. */
export function aendertSich<T extends object>(alt: T | undefined, patch: Partial<T>): boolean {
  if (!alt) return true;
  return (Object.keys(patch) as (keyof T)[]).some(
    (k) => JSON.stringify(alt[k]) !== JSON.stringify(patch[k]),
  );
}
