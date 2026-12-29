/**
 * **Erst festmachen, dann ändern** (OSN): Bevor sich der Satz des Blatts verschiebt, bekommen die eigenen Notizen und
 * Striche ihren Teil-Anker – an der Stelle, an der sie gerade stehen. Die Regeln dafür, EINMAL; wie festgemacht wird,
 * steht in `PageDeck`/`ScrollDeck` (`festmachenRef`).
 */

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
