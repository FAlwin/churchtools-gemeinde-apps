/**
 * **Aus dem Liedtext-Export von SongSelect ein ChordPro-Notenblatt ohne Akkorde** (#1262).
 *
 * Hat CCLI für ein Lied keine Akkorde (kein ChordPro), aber den Text, legt `files/ccli {type: 'lyrics'}` zwei Dateien
 * an: `<Titel>.txt` und `<Titel>.sng` (gemessen 03.12.2026, ChurchTools 3.139.1, siehe `churchtools-songselect.md`).
 * **Gelesen wird nur die `.txt`**: Nur sie trägt den Lizenzhinweis von CCLI, der mit ins Blatt MUSS – und ihre Gliederung
 * (Leerzeile zwischen den Blöcken, erste Zeile eines Blocks = Abschnittsname) genügt. Die `.sng` brauchte denselben
 * Aufwand noch einmal und liefert nichts, was hier fehlt.
 *
 * Aufbau der `.txt`:
 * ```
 * Titel
 * Authors: …
 * (eine dritte Zeile – gemessen KEINE „(c)“-Zeile; unbekannte Kopfzeilen werden übergangen)
 *
 * Verse 1
 * Zeile …
 *
 * Chorus 1
 * Zeile …
 *
 *
 * CCLI Song #123
 * (c) Jahr Verlag
 * For use solely with the SongSelect Terms of Use. …
 * CCLI License #456
 * ```
 *
 * Das Ergebnis sieht aus wie ein CCLI-ChordPro ohne Akkorde: dieselben Kopfzeilen (`title`, `artist`, `key`,
 * `ccli_license`, `ccli`, `copyright`, `footer`), Abschnitte als `{comment: …}`. Die Kopfzeilen, die ChurchTools als Felder
 * führt, verlassen das Blatt danach wie beim ChordPro-Weg (`liedinfoBeimImport`) – der Lizenzhinweis bleibt als `{footer}`.
 */

export interface LiedtextBlatt {
  /** Das fertige ChordPro. */
  chordpro: string;
  /** Wie viele Abschnitte mit Text darin stehen – 0 heißt: Es ist kein Liedtext erkannt worden. */
  abschnitte: number;
  /** Steht der Lizenzhinweis von CCLI im Blatt? Ohne ihn darf kein Blatt entstehen (Lizenzbedingung). */
  lizenzhinweis: boolean;
}

const FUSS_ANFANG = /^CCLI Song #/i;
const LIZENZ_NUMMER = /^CCLI License #\s*(\d+)/i;
const SONG_NUMMER = /^CCLI Song #\s*(\d+)/i;
const COPYRIGHT_ZEILE = /^(?:\(c\)|©)\s*/i;
/** Copyright im Kopf: „Copyright(s): …“ oder „(c) …“ – alles andere im Kopf wird übergangen. */
const COPYRIGHT_KOPF = /^(?:Copyrights?:\s*(.+)|((?:\(c\)|©).*))$/i;

/** ChordPro-Zeichen, die im Liedtext als Akkord oder Anweisung gelesen würden, werden zu Klammern. */
function bereinigen(zeile: string): string {
  return zeile.replace(/[[{]/g, '(').replace(/[\]}]/g, ')').trimEnd();
}

/** SongSelect nennt die Abschnitte englisch; „Verse“ heißt wie in CCLIs ChordPro „Vers“, der Rest bleibt. */
function abschnittsName(name: string): string {
  return name.trim().replace(/^verse\b/i, 'Vers');
}

/** Der Text in Zeilen – ohne BOM, mit einheitlichem Zeilenende. */
function zeilen(text: string): string[] {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
}

/** Blöcke = Zeilengruppen, getrennt durch eine oder mehrere Leerzeilen. */
function bloecke(alle: string[]): string[][] {
  const r: string[][] = [];
  let aktuell: string[] = [];
  for (const z of alle) {
    if (z.trim() === '') {
      if (aktuell.length) r.push(aktuell);
      aktuell = [];
    } else aktuell.push(z.trim());
  }
  if (aktuell.length) r.push(aktuell);
  return r;
}

/**
 * Wandelt die `.txt` in ein ChordPro-Notenblatt. `tonart` = die Tonart des Arrangements (`{key}`), leer = Zeile entfällt.
 * Wirft nie – ob das Ergebnis brauchbar ist, sagen `abschnitte` und `lizenzhinweis`.
 */
export function liedtextZuChordPro(txt: string, tonart?: string | null): LiedtextBlatt {
  const alle = bloecke(zeilen(txt));
  const fussAb = alle.findIndex((b) => FUSS_ANFANG.test(b[0]));
  const ende = fussAb === -1 ? alle.length : fussAb;
  const fuss = alle.slice(fussAb === -1 ? alle.length : fussAb).flat();
  const [kopf = [], ...rest] = alle.slice(0, ende);

  const titel = kopf[0] ?? '';
  let autoren = '';
  let copyright = '';
  // Nur erkannte Kopfzeilen zählen. Die dritte Zeile der gemessenen `.txt` ist KEINE „(c)“-Zeile (29 Zeichen, vier
  // Wörter, das Copyright steht dort mit 21 Zeichen nur im Fuß) – eine unbekannte Zeile darf nicht als Copyright landen.
  for (const z of kopf.slice(1)) {
    const a = /^Authors?:\s*(.*)$/i.exec(z);
    const c = COPYRIGHT_KOPF.exec(z);
    if (a) autoren = a[1].trim();
    else if (c && !copyright) copyright = (c[1] ?? c[2]).replace(COPYRIGHT_ZEILE, '').trim();
  }

  let ccli = '';
  let lizenz = '';
  const hinweis: string[] = [];
  for (const z of fuss) {
    const s = SONG_NUMMER.exec(z);
    const l = LIZENZ_NUMMER.exec(z);
    if (s) ccli = s[1];
    else if (l) lizenz = l[1];
    // Der Fuß ist die verlässliche Quelle (gemessen: „(c) Jahr Verlag“) – er geht der Kopfzeile vor.
    else if (COPYRIGHT_ZEILE.test(z)) copyright = z.replace(COPYRIGHT_ZEILE, '').trim();
    else hinweis.push(z);
  }

  const teile = rest
    .map(([name, ...text]) => ({ name: abschnittsName(name), text: text.map(bereinigen) }))
    .filter((t) => t.text.length > 0);

  const direktiven = [
    titel && `{title: ${bereinigen(titel)}}`,
    autoren && `{artist: ${bereinigen(autoren)}}`,
    tonart && `{key: ${tonart}}`,
    lizenz && `{ccli_license: ${lizenz}}`,
    ccli && `{ccli: ${ccli}}`,
    copyright && `{copyright: ${bereinigen(copyright)}}`,
    hinweis.length > 0 && `{footer: ${bereinigen(hinweis.join(' '))}}`,
  ].filter((z): z is string => Boolean(z));

  const abschnitte = teile.map((t) => `{comment: ${bereinigen(t.name)}}\n${t.text.join('\n')}`);
  return {
    chordpro: `${[direktiven.join('\n'), ...abschnitte].filter(Boolean).join('\n\n')}\n`,
    abschnitte: teile.length,
    lizenzhinweis: hinweis.length > 0,
  };
}
