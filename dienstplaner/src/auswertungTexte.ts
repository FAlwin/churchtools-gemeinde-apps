import type { AuswertungPerson, Zahlen } from '@shared/dienstplan/auswertung';

/** Ja/Vielleicht/Nein/offen – oder nur, wie oft jemand abwesend ist (`zusagen: false`). */
export function verfuegbarText(z: Zahlen, zusagen: boolean): string {
  if (!zusagen) return z.nein > 0 ? `${z.nein}× abwesend` : 'nie abwesend';
  if (z.ja + z.vielleicht + z.nein === 0) return 'keine Antwort';
  const teile: [number, string][] = [
    [z.ja, 'Ja'],
    [z.vielleicht, 'Vielleicht'],
    [z.nein, 'Nein'],
    [z.offen, 'offen'],
  ];
  return teile
    .filter(([n]) => n > 0)
    .map(([n, text]) => `${n} ${text}`)
    .join(' · ');
}

/** „+ 2 Technik“ – was jemand in Diensten macht, die hier nicht gezeigt werden. */
// Geschütztes Leerzeichen: „+“ und Zahl bleiben in einer Zeile.
export const woandersText = (p: AuswertungPerson): string =>
  p.woanders.map((w) => `+\u00a0${w.anzahl} ${w.gruppe}`).join(', ');
