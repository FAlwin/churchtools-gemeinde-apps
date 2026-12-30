/**
 * Transponier-Logik für Akkorde und Tonarten.
 * Reine Funktionen, keine React-Abhängigkeit. Übernommen aus dem Design-Prototyp
 * und um Typen/Doku ergänzt.
 */

const CHROM = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/** Die zweiten Namen eines Halbtons (Db = C#, E# = F, Cb = B …) – zusammen mit `CHROM` jeder Ton `[A-G][#b]?`. */
const ZWEITNAMEN: Record<string, number> = {
  'E#': 5,
  'B#': 0,
  Db: 1,
  Eb: 3,
  Fb: 4,
  Gb: 6,
  Ab: 8,
  Bb: 10,
  Cb: 11,
};

/** Halbtöne, die bei b-Darstellung als b geschrieben werden. */
const FLATSET = new Set([1, 3, 6, 8, 10]);

/** Notenname → Halbton-Index (0–11). -1, wenn unbekannt. */
function noteToIndex(note: string): number {
  const i = CHROM.indexOf(note as (typeof CHROM)[number]);
  return i !== -1 ? i : (ZWEITNAMEN[note] ?? -1);
}

/** Halbton-Index → Notenname. `flat` wählt b-Schreibweise. */
function indexToNote(index: number, flat: boolean): string {
  const n = ((index % 12) + 12) % 12;
  if (flat && FLATSET.has(n)) {
    return { 1: 'Db', 3: 'Eb', 6: 'Gb', 8: 'Ab', 10: 'Bb' }[n] as string;
  }
  return CHROM[n];
}

/**
 * Transponiert einen einzelnen Akkord um `semitones` Halbtöne.
 * Erhält Suffixe (m7, sus4 …) und Bass-Töne (E/G# → beide transponiert).
 */
export function transposeChord(chord: string, semitones: number, flat = false): string {
  if (!chord || !chord.trim()) return chord;
  // Optionale Akkorde in Klammern (SongSelect-Dialekt): (E) → Inneres transponieren
  const paren = chord.match(/^\((.+)\)$/);
  if (paren) return '(' + transposeChord(paren[1], semitones, flat) + ')';
  if (semitones === 0) return chord;
  const t = akkordTeile(chord);
  if (!t) return chord;
  const rootIndex = noteToIndex(t.grund);
  if (rootIndex === -1) return chord;
  let bass = '';
  if (t.bass) {
    // Reine Absicherung: Ein Bass ohne Halbton bliebe stehen – mit -1 gerechnet würde er still zu C.
    const bassIndex = noteToIndex(t.bass);
    bass = '/' + (bassIndex === -1 ? t.bass : indexToNote(bassIndex + semitones, flat));
  }
  return indexToNote(rootIndex + semitones, flat) + t.art + bass;
}

/**
 * **Die Teile eines Akkords:** Grundton, Art (`m7`, `sus4` …) und Bass nach dem Schrägstrich. EINE Regel für das
 * Transponieren und den Akkord-Baukasten im Editor (L5). `null`, wenn es kein Akkord ist.
 */
export function akkordTeile(chord: string): { grund: string; art: string; bass: string } | null {
  const m = chord.match(/^([A-G][#b]?)(.*?)(?:\/([A-G][#b]?))?$/);
  return m ? { grund: m[1], art: m[2], bass: m[3] ?? '' } : null;
}

/** Ein Grundton, wie man ihn tippt: Großbuchstabe, deutsches H = B. */
function grundton(eingabe: string): string {
  const g = eingabe[0].toUpperCase() + eingabe.slice(1);
  return g[0] === 'H' ? 'B' + g.slice(1) : g;
}

/**
 * **Ein eingetippter Akkord** (L5, „Anderer Akkord“): `em7` → `Em7`, `d/f#` → `D/F#`, `Hm` → `Bm`. Die Art bleibt,
 * wie sie getippt wurde (`7sus4`, `add9`, `m(maj7)` …). `null`, wenn es kein Akkord ist – dann fügt der Editor
 * nichts ein.
 */
export function akkordLesen(eingabe: string): string | null {
  const m = eingabe.trim().match(/^([A-Ha-h][#b]?)([A-Za-z0-9#+()°ø-]*?)(?:\/([A-Ha-h][#b]?))?$/);
  if (!m) return null;
  const grund = grundton(m[1]);
  if (noteToIndex(grund) === -1) return null;
  const bass = m[3] ? grundton(m[3]) : '';
  if (bass && noteToIndex(bass) === -1) return null;
  return grund + m[2] + (bass ? '/' + bass : '');
}

/** Dur-Tonarten, die man mit b schreibt (F, Bb, Eb, Ab, Db). */
const B_DUR = new Set([5, 10, 3, 8, 1]);

/**
 * **Schreibt man in dieser Tonart mit b?** F, Bb, Eb, Ab, Db und ihre Moll-Parallelen ja, die übrigen mit Kreuz. Ein
 * Vorzeichen in der Tonart selbst entscheidet: Gb/Ebm mit b, F#/D#m mit Kreuz. EINE Regel für Blatt, Teilen, Editor
 * und Akkord-Leiste – wer Akkorde in eine Tonart schreibt, fragt hier.
 */
export function mitB(key: string): boolean {
  const k = key.trim();
  const grund = k.replace(/m$/, '');
  const i = noteToIndex(grund);
  if (i === -1) return false;
  return (
    grund.includes('b') || (!grund.includes('#') && B_DUR.has((i + (k.endsWith('m') ? 3 : 0)) % 12))
  );
}

/** Die gängigen Tonarten in der Reihenfolge der Tonleiter – die Auswahl beim Transponieren und bei SongSelect. */
export const GAENGIG_DUR = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
] as const;
export const GAENGIG_MOLL = [
  'Cm',
  'C#m',
  'Dm',
  'D#m',
  'Em',
  'Fm',
  'F#m',
  'Gm',
  'G#m',
  'Am',
  'Bbm',
  'Bm',
] as const;

/** Tonarten, die es mit Kreuz nicht gibt (acht und mehr Kreuze, A#m sieben) – so bot sie das Raster früher an. */
const UMBENANNT: Record<string, string> = { 'D#': 'Eb', 'G#': 'Ab', 'A#': 'Bb', 'A#m': 'Bbm' };

/**
 * **Wie das Blatt seine Tonart nennt:** D# → Eb, G# → Ab, A# → Bb, A#m → Bbm; alles andere bleibt, wie es geschrieben
 * ist (F#, Gb, C# …). Steht der Text schon genau so da (`notiert`), bleibt auch D# – seine Akkorde werden dann nicht
 * angefasst, und Kopf und Akkorde sollen gleich heißen. Nur Anzeige: Gespeichert wird der Wert nicht umgeschrieben.
 */
export function tonartFuersBlatt(ziel: string, notiert?: string | null): string {
  if (notiert?.trim() === ziel.trim()) return ziel;
  return UMBENANNT[ziel.trim()] ?? ziel;
}

/**
 * **Die Akkorde einer Tonart** (L5: die Leiste „Tonart E“) – die Stufen, mit denen die meisten Lieder auskommen:
 * in Dur I ii iii IV V vi (E → E F#m G#m A B C#m), in Moll i III iv v VI VII. Schreibweise wie die Tonart:
 * F → Bb, E → G#, Dm → Bb. Leer, wenn die Tonart nicht lesbar ist.
 */
export function tonartAkkorde(key: string): string[] {
  const moll = /^[A-G][#b]?m$/.test(key.trim());
  const grund = key.trim().replace(/m$/, '');
  const i = noteToIndex(grund);
  if (i === -1) return [];
  const flat = mitB(key);
  const stufen: [number, string][] = moll
    ? [
        [0, 'm'],
        [3, ''],
        [5, 'm'],
        [7, 'm'],
        [8, ''],
        [10, ''],
      ]
    : [
        [0, ''],
        [2, 'm'],
        [4, 'm'],
        [5, ''],
        [7, ''],
        [9, 'm'],
      ];
  return stufen.map(([s, art]) => indexToNote(i + s, flat) + art);
}

/** Halbton-Differenz von Ausgangs- zu Zieltonart (0–11). */
export function getSemitoneOffset(fromKey: string, toKey: string): number {
  const a = noteToIndex(fromKey.replace('m', ''));
  const b = noteToIndex(toKey.replace('m', ''));
  return a === -1 || b === -1 ? 0 : (b - a + 12) % 12;
}

/** Halbton und Geschlecht einer Tonart – `null`, wenn sie nicht lesbar ist. */
function tonartTeile(key: string): { index: number; moll: boolean } | null {
  const index = noteToIndex(key.trim().replace(/m$/, ''));
  return index === -1 ? null : { index, moll: key.trim().endsWith('m') };
}

/**
 * Verschiebt eine Tonart (inkl. Dur/Moll-Erhalt) um `semitones` und nennt sie gängig (Eb, nicht D#). F# und D#m gibt
 * es mit beiden Vorzeichen: Von einer b-Tonart aus werden sie Gb und Ebm. Bei 0 bleibt die Schreibweise stehen.
 */
export function shiftKey(key: string, semitones: number): string {
  const t = tonartTeile(key);
  if (!t || semitones % 12 === 0) return key;
  const n = (((t.index + semitones) % 12) + 12) % 12;
  const name = (t.moll ? GAENGIG_MOLL : GAENGIG_DUR)[n];
  if (!mitB(key)) return name;
  return name === 'F#' ? 'Gb' : name === 'D#m' ? 'Ebm' : name;
}

/**
 * Gleiche Tonart, egal ob mit # oder b geschrieben (Bb = A#, Ebm = D#m) – für die Markierung im Fenster „Tonart wählen“
 * (`ui/lied/TonartFenster`). Eine unlesbare Angabe ist nur sich selbst gleich.
 */
export function gleicheTonart(a: string, b: string): boolean {
  if (!a || !b) return false;
  const [x, y] = [tonartTeile(a), tonartTeile(b)];
  if (!x || !y) return a.trim() === b.trim();
  return x.index === y.index && x.moll === y.moll;
}

export const ALL_KEYS_MAJOR = [...CHROM];
export const ALL_KEYS_MINOR = CHROM.map((k) => k + 'm');

/**
 * Transponiert einen **ganzen ChordPro-Text** um `semitones` Halbtöne (#398).
 *
 * Bis #398 gab es das nicht: Transponiert wurde nur bei der **Anzeige** (`ChordLine`, `chordPdf`),
 * der Text selbst blieb immer in seiner Tonart. Der Editor braucht es jetzt, weil er den Text in der
 * Tonart des Blatts zeigen soll – und speichert, was er zeigt.
 *
 * Zwei Dinge werden angefasst, sonst nichts:
 *  - **Akkorde in eckigen Klammern** auf Text-Zeilen – über dieselbe `transposeChord`-Regel wie die
 *    Anzeige, damit Editor und Blatt nie auseinanderlaufen (Bass-Töne, Klammer-Akkorde, Suffixe).
 *  - **Die `{key: …}`-Zeile**, falls es eine gibt. Ein Text, dessen Akkorde in D stehen und dessen
 *    Kopf „G" sagt, wäre genau die Lüge, die dieses Feature beseitigen soll.
 *
 * Direktiven-Zeilen (`{…}`) bleiben sonst unberührt: In einem `{comment: …}` steht kein Akkord.
 * Bei 0 Halbtönen kommt der Text **unverändert** zurück – kein Umschreiben von Schreibweisen.
 */
export function transposeChordpro(text: string, semitones: number, flat = false): string {
  if (semitones === 0) return text;
  return text
    .split('\n')
    .map((line) => {
      const ln = line.trim();
      if (ln.startsWith('{')) {
        // Nur die Tonart-Zeile mitziehen; alle anderen Direktiven sind kein Notentext.
        return line.replace(
          /^(\s*\{key\s*:\s*)([^}]*?)(\s*\})/i,
          (_m, vor: string, key: string, nach: string) =>
            key.trim() ? `${vor}${shiftKey(key.trim(), semitones)}${nach}` : _m,
        );
      }
      // Dieselbe Grammatik wie `parseLine`: alles in eckigen Klammern ist ein Akkord.
      return line.replace(/\[([^\]]*)\]/g, (_m, chord: string) => {
        return `[${transposeChord(chord, semitones, flat)}]`;
      });
    })
    .join('\n');
}

/**
 * Setzt die `{key: …}`-Zeile eines ChordPro-Texts – ersetzt eine vorhandene, ergänzt sonst eine.
 *
 * Gebraucht, damit eine gespeicherte Version **ihre Tonart selbst nennt** (#398): Ohne die Zeile
 * nimmt die App die Tonart des Originals an, und eine in D geschriebene Fassung eines G-Liedes würde
 * von G aus transponiert. Eingefügt wird hinter dem Kopfblock (die führenden Direktiven-Zeilen) –
 * dort, wo ChordPro Kopfangaben erwartet und wo ein Mensch sie sucht.
 */
export function mitTonart(text: string, key: string): string {
  const lines = text.split('\n');
  const idx = lines.findIndex((l) => /^\s*\{key\s*:/i.test(l));
  if (idx >= 0) {
    lines[idx] = lines[idx].replace(/^(\s*\{key\s*:\s*)[^}]*(\})/i, `$1${key}$2`);
    return lines.join('\n');
  }
  // Hinter die führenden Direktiven ({title}, {artist} …); ganz oben, wenn es keine gibt.
  let ende = 0;
  while (ende < lines.length && /^\s*\{.*\}\s*$/.test(lines[ende])) ende++;
  lines.splice(ende, 0, `{key: ${key}}`);
  return lines.join('\n');
}

/** Ist das eine Tonart, mit der sich rechnen lässt („E“, „F#m“, „Bb“)? Leere oder freie Eingaben („?“) nicht. */
export function istTonart(key: string | null | undefined): boolean {
  const k = key?.trim() ?? '';
  return k !== '' && noteToIndex(k.replace(/m$/, '')) !== -1;
}

/**
 * **Den Text in eine andere Tonart umschreiben** (#1235, Alwin 02.12.2026: „wenn ich im Editor die Tonart ändere, soll
 * sofort bei Akkorde und Text die Tonart angepasst werden … weil ich dann in dieser Tonart arbeiten möchte“): alle
 * Akkorde um den Abstand von `von` nach `nach` verschoben, die Zeile `{key}` auf `nach` gesetzt (angelegt, wenn sie
 * fehlt). `null`, wenn es nichts umzuschreiben gibt – eine der beiden Tonarten ist unbekannt oder der Abstand ist 0.
 * Dieselben Bausteine wie der Start-Text des Editors (`useChartEditor.startText`).
 */
export function inTonartUmschreiben(
  text: string,
  von: string | null | undefined,
  nach: string,
): string | null {
  if (!istTonart(von) || !istTonart(nach)) return null;
  const ziel = nach.trim();
  const halbtoene = getSemitoneOffset(von!.trim(), ziel);
  if (halbtoene === 0) return null;
  // Vorzeichen wie die Tonart selbst: F-Dur schreibt „Bb“, nicht „A#“ – dieselbe Schreibweise wie die Akkord-Leiste
  // des Editors (`tonartAkkorde`), sonst stünden im Text andere Namen als darüber.
  return mitTonart(transposeChordpro(text, halbtoene, mitB(ziel)), ziel);
}
