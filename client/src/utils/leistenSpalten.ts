/**
 * #633: Wie viele Spalten braucht die Anmerken-Werkzeugleiste, damit sie in die Malfläche passt?
 *
 * Senkrecht in einer Spalte ist die Leiste gut 550 px hoch (mit „Text löschen“). Am Handy quer bleiben
 * zwischen Kopf- und Fußleiste aber nur gut 230 px – oben und unten ragten Farbe, Stift und die Aktionen
 * hinaus und waren nicht mehr zu erreichen. Reicht die Höhe nicht, legt sich die Leiste deshalb in
 * mehrere Spalten (`DrawToolbar.module.scss`, `[data-spalten]`).
 *
 * Die Grenzen sind die im Browser gemessenen Höhen der Leiste je Spaltenzahl samt 8 px Luft oben und
 * unten (14.12.2026, Demo `?demo=chart`):
 * - 1 Spalte: 507 px → ab 525. Mit „Text löschen“ (nur bei ausgewähltem Text) wären es 553 px; die
 *   paar Pixel zu viel fallen dann auf Griff und Rand oben/unten, kein Knopf geht verloren. So bleibt
 *   das iPad quer (Malfläche gut 540 px) bei der gewohnten einen Spalte und springt nicht um, sobald
 *   man einen Text antippt.
 * - 2 Spalten: 242 px, mit „Text löschen“ 288 px → ab 310 (hier mit, sonst ginge die Farbe verloren).
 * - 3 Spalten: 180 px, mit „Text löschen“ 196 px → ab 212.
 * - 4 Spalten: darunter (gut 150 px).
 */
export type LeistenSpalten = 1 | 2 | 3 | 4;

export function leistenSpalten(hoehe: number): LeistenSpalten {
  if (hoehe >= 525) return 1;
  if (hoehe >= 310) return 2;
  if (hoehe >= 212) return 3;
  return 4;
}

/**
 * Eine Spalte, aber eng: Mit „Notizen von …“ unten ist die Leiste 562 px hoch (gemessen 28.12.2026,
 * ohne den Knopf 507). Darunter rücken die Knöpfe zusammen, damit das iPad quer (Malfläche gut
 * 540 px) bei der einen Spalte bleibt.
 */
export function leisteEng(hoehe: number, mitNotizen: boolean): boolean {
  return mitNotizen && leistenSpalten(hoehe) === 1 && hoehe < 580;
}
