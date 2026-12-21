/**
 * **Kurze Namen für die schmale Namensspalte** (Planen › Personen am Handy, Entwurf `planen-personen-handy.html` N2, Alwin
 * 21.12.2026): nach dem waagerechten Wischen steht nur der Vorname da. Steht derselbe Vorname mehrmals in der Liste, kommt
 * vom Nachnamen so viel dazu, bis die Namen sich unterscheiden („David Pen.“ / „David Pet.“). Ganz gleiche Namen bleiben
 * voll. Vorname = erstes Wort, Nachname = der Rest (ChurchTools liefert „Vorname Nachname“).
 *
 * Gerechnet wird über die Namen EINER Liste (in „Personen“: ein Dienst-Block) – nur dort muss man sie auseinanderhalten.
 */
export function kurzNamen(namen: readonly string[]): string[] {
  const teile = namen.map((n) => {
    const w = n.trim().split(/\s+/);
    return { vor: w[0] ?? '', nach: w.slice(1).join(' ') };
  });
  return teile.map((t, i) => {
    const gleicheVornamen = teile.filter((x, j) => j !== i && x.vor === t.vor);
    if (gleicheVornamen.length === 0 || t.nach === '') return t.vor || namen[i];
    if (gleicheVornamen.some((x) => x.nach === t.nach)) return namen[i].trim();
    let l = 1;
    while (l < t.nach.length && gleicheVornamen.some((x) => x.nach.startsWith(t.nach.slice(0, l))))
      l++;
    return l >= t.nach.length ? `${t.vor} ${t.nach}` : `${t.vor} ${t.nach.slice(0, l)}.`;
  });
}
