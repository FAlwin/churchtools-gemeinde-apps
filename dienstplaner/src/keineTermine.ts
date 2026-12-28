/**
 * **Was dasteht, wenn kein Termin zu zeigen ist** – eine Stelle für Start, Dienste und Planen (ER-3).
 *
 * ChurchTools liefert auch Termine, an denen man keinen Dienst sehen darf; die App zeigt sie nicht (`ohneLeereTermine`). Dann
 * wäre „keine Termine“ falsch: Es gibt welche. Ob an ihnen gar kein Dienst hängt oder nur keiner, den man sehen darf, sagt
 * ChurchTools nicht – der Satz behauptet darum keins von beidem.
 */
export function keineTermineText(
  /** „In den nächsten 8 Wochen“, „Im Dezember 2026“ … */
  wann: string,
  /** Tage verborgener Termine in genau diesem Zeitraum. */
  verborgen: readonly string[] | undefined,
  vorbei = false,
): string {
  if (verborgen?.length)
    return `${wann} ${vorbei ? 'gab' : 'gibt'} es Termine, aber keinen mit Diensten, die du sehen darfst. Fehlt dir etwas, frag die Leitung deiner Dienstgruppe.`;
  return vorbei ? `${wann} gab es keine Termine.` : `${wann} stehen keine Termine an.`;
}
