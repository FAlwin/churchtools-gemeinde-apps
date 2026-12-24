/**
 * **Der Ablauf als Kürzel** (#1221, Alwin 30.11.2026: „Ausgeschrieben“ oder „Kürzel“, persönlich wählbar).
 *
 * Vorbild ist das Abkürzungsverzeichnis einer Gemeinde-Vorlage (Song Map wie auf Leadsheets): „Vers 1“ → V1,
 * „Chorus“ → C, „Outro“ → O. Direkt hintereinander Wiederholtes wird zusammengefasst und als Zahl hochgestellt
 * (C, C → C²). Ein Name, den das Verzeichnis nicht kennt, bleibt ausgeschrieben – lieber lang als falsch.
 *
 * Welche Teile überhaupt im Ablauf stehen, entscheidet `teileImFlow`; hier geht es nur ums Schreiben.
 */

/** Grundwort (klein, ohne Nummer) → Kürzel. Deutsch und Englisch, weil SongSelect beides liefert. */
const VERZEICHNIS: [RegExp, string][] = [
  [/^intro$/, 'I'],
  [/^(vers|verse|strophe)$/, 'V'],
  [/^(pre[- ]?chorus|pre[- ]?refrain|vorrefrain)$/, 'Pc'],
  [/^post[- ]?chorus$/, 'Po'],
  [/^chorus$/, 'C'],
  [/^refrain$/, 'Rf'],
  [/^bridge$/, 'B'],
  [/^breakdown$/, 'Bd'],
  [/^instrumental$/, 'Is'],
  [/^(interlude|zwischenspiel)$/, 'It'],
  [/^tag$/, 'Tg'],
  [/^turnaround$/, 'Ta'],
  [/^vamp$/, 'Vp'],
  [/^(ending|schluss)$/, 'E'],
  [/^outro$/, 'O'],
];

/** Ein Name als Kürzel – „Vers 2“ → „V2“; Unbekanntes bleibt, wie es ist. */
export function kuerzelFuer(name: string): string {
  const n = name.trim();
  const m = /^(.*?)\s*(\d+)?$/.exec(n);
  const grund = (m?.[1] ?? n).trim().toLowerCase();
  const nummer = m?.[2] ?? '';
  for (const [muster, kurz] of VERZEICHNIS) if (muster.test(grund)) return kurz + nummer;
  return n;
}

/** Ein Eintrag der Kürzel-Zeile: das Kürzel und wie oft es direkt hintereinander kommt (`mal` > 1 → hochgestellt). */
export interface KuerzelEintrag {
  text: string;
  mal: number;
  /** Eigener Eintrag („Zwischenspiel“), kein Teil im Liedtext – wird anders geschrieben. */
  eigen: boolean;
}

/**
 * Die Kürzel-Zeile eines Ablaufs (`teileImFlow().ablauf`): Kürzel, direkt Wiederholtes zusammengefasst. Ein eigener
 * Eintrag und ein Liedteil mit demselben Kürzel („Zwischenspiel“ und der Teil „Interlude“) bleiben zwei.
 */
export function ablaufKuerzel(
  ablauf: readonly { name: string; teil: number | null }[],
): KuerzelEintrag[] {
  const aus: KuerzelEintrag[] = [];
  for (const { name, teil } of ablauf) {
    const text = kuerzelFuer(name);
    const eigen = teil === null;
    const letzter = aus[aus.length - 1];
    if (letzter && letzter.text === text && letzter.eigen === eigen) letzter.mal += 1;
    else aus.push({ text, mal: 1, eigen });
  }
  return aus;
}
