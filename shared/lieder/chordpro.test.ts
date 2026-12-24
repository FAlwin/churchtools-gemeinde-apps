import { describe, it, expect } from 'vitest';
import {
  EIGENER_EINTRAG_MAX,
  ENDE_ZEILE,
  FLOW_ZEILE,
  akkordVerschieben,
  akkordeImText,
  eigenerEintrag,
  flowEinfuegen,
  flowEintraege,
  flowSetzen,
  neuerTeilName,
  parseChordPro,
  parseLine,
  parseMetadata,
  teileImFlow,
} from './chordpro';

describe('parseLine', () => {
  it('gibt reinen Text ohne Akkorde als ein Paar zurück', () => {
    expect(parseLine('nur Text')).toEqual([{ chord: null, text: 'nur Text' }]);
  });

  it('trennt führenden Text vom ersten Akkord', () => {
    expect(parseLine('Hallo [C]Welt [G]nun')).toEqual([
      { chord: null, text: 'Hallo ' },
      { chord: 'C', text: 'Welt ' },
      { chord: 'G', text: 'nun' },
    ]);
  });

  it('behandelt einen Akkord am Zeilenanfang ohne führenden Text', () => {
    expect(parseLine('[C]Start')).toEqual([{ chord: 'C', text: 'Start' }]);
  });

  it('behandelt leere Klammern als chord=null', () => {
    expect(parseLine('[]leer')).toEqual([{ chord: null, text: 'leer' }]);
  });
});

describe('parseChordPro – Standard-Dialekt', () => {
  it('liest start_of/end_of-Blöcke mit Label', () => {
    const sections = parseChordPro('{start_of_verse: Strophe 1}\nText [C]hier\n{end_of_verse}');
    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({ type: 'verse', label: 'Strophe 1' });
    expect(sections[0].lines).toEqual(['Text [C]hier']);
  });

  it('liest die Kurzform {chorus: 2}', () => {
    const sections = parseChordPro('{chorus: 2}\nRefrain-Zeile');
    expect(sections[0]).toMatchObject({ type: 'chorus', label: '2' });
  });

  it('normalisiert Bindestriche im Typ (pre-chorus -> pre_chorus)', () => {
    const sections = parseChordPro('{pre-chorus}\nZeile');
    expect(sections[0].type).toBe('pre_chorus');
  });
});

describe('parseChordPro – SongSelect-Dialekt', () => {
  it('leitet aus {comment: …} den Abschnittstyp ab', () => {
    const sections = parseChordPro('{comment: Vers 1}\nZeile');
    expect(sections[0]).toMatchObject({ type: 'verse', label: 'Vers 1' });
  });

  it('erkennt deutsche und englische Labels', () => {
    expect(parseChordPro('{comment: Refrain}\nx')[0].type).toBe('chorus');
    expect(parseChordPro('{comment: Bridge}\nx')[0].type).toBe('bridge');
    expect(parseChordPro('{comment: Pre-Chorus}\nx')[0].type).toBe('pre_chorus');
  });
});

describe('parseChordPro – Sonderfälle', () => {
  it('öffnet einen impliziten Vers ohne Abschnitts-Direktive', () => {
    const sections = parseChordPro('Einfach Text\nZweite Zeile');
    expect(sections).toHaveLength(1);
    expect(sections[0]).toMatchObject({ type: 'verse', label: '' });
    expect(sections[0].lines).toEqual(['Einfach Text', 'Zweite Zeile']);
  });

  it('überspringt Metadaten-Direktiven', () => {
    const sections = parseChordPro('{title: Lied}\n{key: G}\nInhalt');
    expect(sections).toHaveLength(1);
    expect(sections[0].lines).toEqual(['Inhalt']);
  });

  it('verwirft leere Abschnitte und entfernt nachlaufende Leerzeilen', () => {
    const sections = parseChordPro('{start_of_verse}\n{end_of_verse}\n{chorus}\nZeile\n\n');
    expect(sections).toHaveLength(1);
    expect(sections[0].type).toBe('chorus');
    expect(sections[0].lines).toEqual(['Zeile']);
  });
});

describe('parseMetadata', () => {
  it('liest bekannte Metadaten-Felder', () => {
    const meta = parseMetadata('{title: Amazing Grace}\n{key: G}\n{ccli: 12345}');
    expect(meta).toEqual({ title: 'Amazing Grace', key: 'G', ccli: '12345' });
  });

  it('ignoriert unbekannte Direktiven', () => {
    const meta = parseMetadata('{foo: bar}\n{title: X}');
    expect(meta).toEqual({ title: 'X' });
  });
});

describe('Weiterschalt-Punkt ---- (#606)', () => {
  it('erscheint nicht als Text, die Stelle wird gemerkt', () => {
    const [vers] = parseChordPro('{comment: Vers 1}\nZeile 1\nZeile 2\n----\nZeile 3\nZeile 4');
    expect(vers.lines).toEqual(['Zeile 1', 'Zeile 2', 'Zeile 3', 'Zeile 4']);
    expect(vers.umbrueche).toEqual([2]);
  });

  it('auch mit mehr Strichen und Leerraum drumherum', () => {
    const [vers] = parseChordPro('{comment: Vers}\nA\n   ------   \nB');
    expect(vers.umbrueche).toEqual([1]);
  });

  it('am Anfang oder Ende eines Teils trennt er nichts – und fällt weg', () => {
    const [vers] = parseChordPro('{comment: Vers}\n----\nA\nB\n----\n');
    expect(vers.lines).toEqual(['A', 'B']);
    expect(vers.umbrueche).toBeUndefined();
  });

  it('drei Bindestriche sind normaler Text', () => {
    const [vers] = parseChordPro('{comment: Vers}\nA\n---\nB');
    expect(vers.lines).toEqual(['A', '---', 'B']);
  });
});

describe('teileImFlow – {flow: …} (#606)', () => {
  const TEXT = [
    '{flow: Intro, Vers 1, Chorus 1, Vers 2, Chorus 1, Outro}',
    '{comment: Intro}',
    '[C]',
    '{comment: Vers 1}',
    'V1',
    '{comment: Vers 2}',
    'V2',
    '{comment: Chorus 1}',
    'C1',
    '{comment: Bridge}',
    'B',
    '{comment: Outro}',
    'O',
  ].join('\n');

  it('liest die Flow-Zeile als Angabe', () => {
    expect(parseMetadata(TEXT).flow).toBe('Intro, Vers 1, Chorus 1, Vers 2, Chorus 1, Outro');
  });

  it('ordnet nach dem Flow, wiederholt voll, lässt Nicht-Genanntes weg', () => {
    const { teile, unbekannt } = teileImFlow(parseChordPro(TEXT), parseMetadata(TEXT).flow);
    expect(teile.map((t) => t.label)).toEqual([
      'Intro',
      'Vers 1',
      'Chorus 1',
      'Vers 2',
      'Chorus 1',
      'Outro',
    ]);
    expect(teile.map((t) => t.label)).not.toContain('Bridge');
    expect(unbekannt).toEqual([]);
  });

  it('jeder Teil behält seine Stelle im Original (daran hängt die Abschnitts-Transponierung)', () => {
    const { teile } = teileImFlow(parseChordPro(TEXT), parseMetadata(TEXT).flow);
    expect(teile.map((t) => t.index)).toEqual([0, 1, 3, 2, 3, 5]);
  });

  it('Groß-/Kleinschreibung und Leerzeichen zählen nicht', () => {
    const { teile } = teileImFlow(parseChordPro(TEXT), 'vers  1 ,CHORUS 1');
    expect(teile.map((t) => t.label)).toEqual(['Vers 1', 'Chorus 1']);
  });

  it('meldet Namen ohne Teil – einmal je Name', () => {
    const { teile, unbekannt } = teileImFlow(parseChordPro(TEXT), 'Vers 1, Refrain, Refrain, Coda');
    expect(teile.map((t) => t.label)).toEqual(['Vers 1']);
    expect(unbekannt).toEqual(['Refrain', 'Coda']);
  });

  it('passt KEIN Name, bleibt alles wie im Text – ein vertippter Flow macht das Blatt nicht leer', () => {
    const { teile, unbekannt, flow } = teileImFlow(parseChordPro(TEXT), 'Refrain');
    expect(teile).toHaveLength(6);
    expect(unbekannt).toEqual(['Refrain']);
    expect(flow).toEqual([]);
  });

  it('ohne Flow: alle Teile in Original-Reihenfolge', () => {
    const { teile, flow } = teileImFlow(parseChordPro(TEXT), undefined);
    expect(teile.map((t) => t.index)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(flow).toEqual([]);
  });
});

describe('OnSong-Flow – ohne Klammern und als Kurzform (OS1)', () => {
  // Eigener Beispieltext (kein echtes Lied): OnSong-Kopf mit `Flow:` ohne Klammern, Teile als Überschrift.
  const ONSONG = [
    'Probelied',
    'Flow: V1 C1a V2 C1a B C1a',
    '{comment: Verse 1}',
    'erste Zeile',
    '{comment: Verse 2}',
    'zweite Zeile',
    '{comment: Chorus 1a}',
    'Kehrzeile',
    '{comment: Chorus 1b}',
    'andere Kehrzeile',
    '{comment: Bridge}',
    'Brückenzeile',
  ].join('\n');

  it('`Flow:` ohne Klammern ist nie Liedtext', () => {
    const zeilen = parseChordPro(ONSONG).flatMap((t) => t.lines);
    expect(zeilen.some((z) => /flow/i.test(z))).toBe(false);
    expect(parseMetadata(ONSONG).flow).toBe('V1 C1a V2 C1a B C1a');
  });

  it('erkennt die Zeile in beiden Schreibweisen – und sonst nichts', () => {
    expect(FLOW_ZEILE.test('{flow: V1, C}')).toBe(true);
    expect(FLOW_ZEILE.test('  Flow: V1 C V2')).toBe(true);
    expect(FLOW_ZEILE.test('flow:V1')).toBe(true);
    expect(FLOW_ZEILE.test('Flowers bloom tonight')).toBe(false);
    expect(FLOW_ZEILE.test('{flower: x}')).toBe(false);
  });

  it('Kurzform mit Leerzeichen: jedes Kürzel ein Eintrag; ein einzelner Name bleibt ganz', () => {
    expect(flowEintraege('V1 C1a V2')).toEqual(['V1', 'C1a', 'V2']);
    expect(flowEintraege('Vers 1')).toEqual(['Vers 1']);
    expect(flowEintraege('Verse 1, Chorus')).toEqual(['Verse 1', 'Chorus']);
  });

  it('Kurzform wird den Teilen zugeordnet – mit Wiederholungen', () => {
    const { teile, unbekannt, flow } = teileImFlow(
      parseChordPro(ONSONG),
      parseMetadata(ONSONG).flow,
    );
    expect(teile.map((t) => t.label)).toEqual([
      'Verse 1',
      'Chorus 1a',
      'Verse 2',
      'Chorus 1a',
      'Bridge',
      'Chorus 1a',
    ]);
    expect(unbekannt).toEqual([]);
    // Fürs Kopfband „Ablauf: …“ der Name des Teils, nicht das Kürzel.
    expect(flow[0]).toBe('Verse 1');
  });

  it('Kürzel ohne Nummer: der erste passende Teil gewinnt (wie im OnSong-Handbuch)', () => {
    const { teile } = teileImFlow(parseChordPro(ONSONG), 'V C');
    expect(teile.map((t) => t.label)).toEqual(['Verse 1', 'Chorus 1a']);
  });

  it('auch mit Komma und mit unseren eigenen Kürzeln (Refrain → Rf, Pre-Chorus → Pc)', () => {
    const text = ['{comment: Pre-Chorus}', 'p', '{comment: Refrain}', 'r'].join('\n');
    expect(teileImFlow(parseChordPro(text), 'PC, Rf, R').teile.map((t) => t.label)).toEqual([
      'Pre-Chorus',
      'Refrain',
      'Refrain',
    ]);
  });

  it('der volle Name geht vor dem Kürzel – vorhandene Flow-Zeilen bleiben, wie sie sind', () => {
    // Ein Teil heißt wirklich „C“; „C“ meint ihn, nicht den Chorus.
    const text = ['{comment: Chorus}', 'x', '{comment: C}', 'y'].join('\n');
    expect(teileImFlow(parseChordPro(text), 'C').teile.map((t) => t.label)).toEqual(['C']);
    expect(teileImFlow(parseChordPro(text), 'Chorus').teile.map((t) => t.label)).toEqual([
      'Chorus',
    ]);
  });

  it('der Editor ersetzt die Zeile ohne Klammern – es bleibt genau eine Flow-Zeile', () => {
    const aenderung = flowSetzen(ONSONG, ['Verse 1', 'Bridge']);
    expect(aenderung).not.toBeNull();
    const neu = ONSONG.slice(0, aenderung!.from) + aenderung!.insert + ONSONG.slice(aenderung!.to);
    const flowZeilen = neu.split('\n').filter((z) => FLOW_ZEILE.test(z));
    expect(flowZeilen).toEqual(['{flow: Verse 1, Bridge}']);
    expect(flowEinfuegen(ONSONG)).toMatchObject({ vorhanden: true });
  });
});

describe('flowEinfuegen – wohin der Editor die Flow-Zeile setzt (#606)', () => {
  it('nach den allgemeinen Angaben, vor dem ersten Teil, vorbefüllt mit den Teilen', () => {
    const text = '{title: Treu}\n{key: E}\n\n{comment: Vers}\nA\n{comment: Chorus}\nB';
    const z = flowEinfuegen(text);
    expect(z).toEqual({
      vorhanden: false,
      pos: text.indexOf('{comment: Vers}'),
      zeile: '{flow: Vers, Chorus}',
    });
  });

  it('auch vor Standard-Abschnitten und vor Liedzeilen ohne Überschrift', () => {
    expect(flowEinfuegen('{title: X}\n{start_of_verse: V1}\nA').pos).toBe(11);
    expect(flowEinfuegen('{title: X}\nGleich Text').pos).toBe(11);
  });

  it('gibt es schon eine Flow-Zeile, wird keine zweite eingefügt', () => {
    const text = '{title: X}\n{flow: Vers}\n{comment: Vers}\nA';
    expect(flowEinfuegen(text)).toEqual({ vorhanden: true, pos: 11 });
  });
});

describe('flowSetzen – Ablauf aus den Kärtchen in den Text (Lied-Editor L2)', () => {
  /** Die Änderung anwenden – so, wie der Editor es tut. */
  function anwenden(text: string, eintraege: string[]): string {
    const a = flowSetzen(text, eintraege);
    return a ? text.slice(0, a.from) + a.insert + text.slice(a.to) : text;
  }
  const LIED = '{title: X}\n{key: G}\n\n{comment: Vers 1}\nA\n\n{comment: Refrain}\nB';

  it('ohne Flow-Zeile: kommt nach den Kopfangaben – und wirkt wie gewünscht', () => {
    const neu = anwenden(LIED, ['Refrain', 'Vers 1', 'Refrain']);
    expect(neu).toContain('{key: G}\n\n{flow: Refrain, Vers 1, Refrain}\n{comment: Vers 1}');
    expect(teileImFlow(parseChordPro(neu), parseMetadata(neu).flow).flow).toEqual([
      'Refrain',
      'Vers 1',
      'Refrain',
    ]);
  });

  it('mit Flow-Zeile: genau diese Zeile wird ersetzt, sonst nichts', () => {
    const alt = anwenden(LIED, ['Vers 1', 'Refrain']);
    const neu = anwenden(alt, ['Refrain']);
    expect(neu).toBe(alt.replace('{flow: Vers 1, Refrain}', '{flow: Refrain}'));
  });

  it('leer = „wie im Text": die Zeile fällt samt Zeilenende weg – der Text ist wie vorher', () => {
    const mit = anwenden(LIED, ['Refrain', 'Vers 1']);
    expect(anwenden(mit, [])).toBe(LIED);
  });

  it('Flow-Zeile ganz am Ende: weg ohne Leerzeile', () => {
    expect(anwenden('A\n{flow: Vers 1}', [])).toBe('A');
  });

  it('nichts zu tun: null', () => {
    expect(flowSetzen(LIED, [])).toBeNull();
    const mit = anwenden(LIED, ['Vers 1']);
    expect(flowSetzen(mit, ['Vers 1'])).toBeNull();
  });
});

describe('akkordeImText (L5)', () => {
  it('häufigste zuerst, Direktiven zählen nicht, jeder Akkord einmal', () => {
    const text =
      '{title: [X]}\n{comment: Vers}\n[G]Ein [D]Lied [G]heute\n{comment: Chorus}\n[Em7]la [G]la';
    expect(akkordeImText(text)).toEqual(['G', 'D', 'Em7']);
  });
});

describe('akkordVerschieben (L5-2)', () => {
  /** Wendet die gelieferte Änderung an – so, wie der Editor es tut. */
  function schieben(text: string, akkord: string, richtung: -1 | 1) {
    const von = text.indexOf(akkord);
    const a = akkordVerschieben(text, von, von + akkord.length, richtung);
    if (!a) return null;
    const neu = text.slice(0, a.from) + a.insert + text.slice(a.to);
    expect(neu.slice(a.neuVon, a.neuVon + akkord.length)).toBe(akkord);
    return neu;
  }
  it('tauscht mit dem Nachbarzeichen', () => {
    expect(schieben('Du [E]bleibst', '[E]', 1)).toBe('Du b[E]leibst');
    expect(schieben('Du [E]bleibst', '[E]', -1)).toBe('Du[E] bleibst');
  });
  it('springt über einen Nachbar-Akkord ganz hinweg', () => {
    expect(schieben('a[E][F#m7]b', '[E]', 1)).toBe('a[F#m7][E]b');
    expect(schieben('a[E][F#m7]b', '[F#m7]', -1)).toBe('a[F#m7][E]b');
  });
  it('nicht über den Zeilenrand', () => {
    expect(schieben('Zeile eins\n[E]zwei', '[E]', -1)).toBeNull();
    expect(schieben('eins[E]\nzwei', '[E]', 1)).toBeNull();
    expect(schieben('[E]', '[E]', 1)).toBeNull();
  });
});

describe('neuerTeilName – Menü „Einfügen“ (L6)', () => {
  it('Vers nummeriert sich immer – auch ein unnummerierter Vers, „Strophe“ und „Verse“ zählen', () => {
    expect(neuerTeilName('', 'Vers')).toBe('Vers 1');
    expect(neuerTeilName('{comment: Vers}\nText', 'Vers')).toBe('Vers 2');
    expect(neuerTeilName('{start_of_verse: Strophe 1}\nA\n{end_of_verse}', 'Vers')).toBe('Vers 2');
    expect(neuerTeilName('{comment: Verse 2}', 'Vers')).toBe('Vers 3');
  });

  it('nach der höchsten Nummer, nicht nach der Anzahl – kein zweiter „Vers 3“', () => {
    expect(neuerTeilName('{comment: Vers 1}\n{comment: Vers 3}', 'Vers')).toBe('Vers 4');
  });

  it('die übrigen Teile nur nummeriert, wenn es den Namen schon gibt', () => {
    expect(neuerTeilName('{comment: Vers 1}', 'Refrain')).toBe('Refrain');
    expect(neuerTeilName('{comment: Refrain}\nA', 'Refrain')).toBe('Refrain 2');
    expect(neuerTeilName('{start_of_bridge: Bridge 2}', 'Bridge')).toBe('Bridge 3');
    // Ein anderer Name mit gleichem Anfang zählt nicht mit.
    expect(neuerTeilName('{comment: Pre-Chorus}', 'Chorus')).toBe('Chorus');
  });

  it('der neue Name ist für das Blatt ein eigener Teil', () => {
    const text = `{comment: Vers}\nA\n{comment: ${neuerTeilName('{comment: Vers}', 'Vers')}}\nB`;
    expect(parseChordPro(text).map((t) => t.label)).toEqual(['Vers', 'Vers 2']);
  });
});

describe('ENDE_ZEILE – eine Regel für Blatt und Editor (L6)', () => {
  it('erkennt Ende-Marken, auch eingerückt, sonst nichts', () => {
    expect(ENDE_ZEILE.test('{end_of_verse}')).toBe(true);
    expect(ENDE_ZEILE.test('  {END_OF_CHORUS} ')).toBe(true);
    expect(ENDE_ZEILE.test('{end_of_verse} Text')).toBe(false);
    expect(ENDE_ZEILE.test('{start_of_verse}')).toBe(false);
  });

  it('das Blatt schließt den Teil an genau dieser Zeile', () => {
    const teile = parseChordPro('{start_of_verse: V}\nA\n  {end_of_verse}  \nB');
    expect(teile.map((t) => t.lines)).toEqual([['A'], ['B']]);
  });
});

/** Eigene Einträge („Zwischenspiel“, 24.12.2026): im Ablauf, aber kein Teil im Text. */
describe('eigene Einträge im Ablauf', () => {
  const TEXT = '{comment: Vers 1}\nA\n{comment: Chorus}\nB\n{comment: Pre-Chorus}\nC';
  const teile = parseChordPro(TEXT);

  it('stehen an ihrer Stelle in `ablauf` – Teile, Stellen im Original und `flow` bleiben wie ohne sie', () => {
    const ohne = teileImFlow(teile, 'V1, Chorus, Chorus');
    const mit = teileImFlow(teile, 'Vorspiel, V1, Chorus, Zwischenspiel, Zwischenspiel, Chorus');
    expect(mit.teile).toEqual(ohne.teile);
    expect(mit.flow).toEqual(ohne.flow);
    expect(mit.ablauf).toEqual([
      { name: 'Vorspiel', teil: null },
      { name: 'Vers 1', teil: 0 },
      { name: 'Chorus', teil: 1 },
      { name: 'Zwischenspiel', teil: null },
      { name: 'Zwischenspiel', teil: null },
      { name: 'Chorus', teil: 2 },
    ]);
  });

  it('nur eigene Einträge: der Rückfall „wie im Text“ bleibt, es gibt keinen Ablauf', () => {
    const r = teileImFlow(teile, 'Zwischenspiel, Gebet');
    expect(r.teile).toHaveLength(3);
    expect(r.ablauf).toEqual([]);
    expect(r.unbekannt).toEqual(['Zwischenspiel', 'Gebet']);
  });

  it('das Eingabefeld: Kommas, Klammern und Zeilenumbrüche werden zu Leerzeichen, höchstens die erlaubte Länge', () => {
    expect(eigenerEintrag('  Gebet, still {x} [C]\nEnde ', teile)).toEqual({
      name: 'Gebet still x C Ende',
      teil: null,
    });
    expect(eigenerEintrag('x'.repeat(80), teile).name).toHaveLength(EIGENER_EINTRAG_MAX);
    expect(eigenerEintrag(' ,, ', teile)).toEqual({ name: '', teil: null });
  });

  it('ein Name, der als Teil oder dessen Kürzel gelesen würde, wird erkannt', () => {
    for (const [name, teil] of [
      ['vers  1', 'Vers 1'],
      ['V1', 'Vers 1'],
      ['v', 'Vers 1'],
      ['C', 'Chorus'],
      ['Pc', 'Pre-Chorus'],
    ])
      expect(eigenerEintrag(name, teile).teil).toBe(teil);
    expect(eigenerEintrag('Zwischenspiel', teile).teil).toBeNull();
    // Hat das Lied selbst einen Teil, der so heißt, ist es keiner mehr.
    const mit = parseChordPro(`${TEXT}\n{comment: Zwischenspiel}\n[C]`);
    expect(eigenerEintrag('Zwischenspiel', mit).teil).toBe('Zwischenspiel');
  });

  it('ein Teil „Zwischenspiel“ wird mit „Zw“ gefunden', () => {
    const mit = parseChordPro(`${TEXT}\n{comment: Zwischenspiel 1}\n[C]`);
    for (const e of ['Zw1', 'Zw'])
      expect(teileImFlow(mit, `V1, ${e}, C`).flow).toEqual(['Vers 1', 'Zwischenspiel 1', 'Chorus']);
  });

  it('… und in schon gespeicherten Abläufen weiter mit „It“', () => {
    const mit = parseChordPro(`${TEXT}\n{comment: Zwischenspiel 1}\n[C]`);
    for (const e of ['It1', 'It'])
      expect(teileImFlow(mit, `V1, ${e}, C`).flow).toEqual(['Vers 1', 'Zwischenspiel 1', 'Chorus']);
  });

  it('hin und zurück: was `flowSetzen` schreibt, liest `flowEintraege` genauso – auch ein einzelner kurzer Name', () => {
    for (const liste of [
      ['Vers 1', 'Zwischenspiel', 'Chorus'],
      ['Key Up'],
      ['C V'],
      ['Chorus'],
      [eigenerEintrag('Gebet, still}', teile).name, 'Chorus'],
    ]) {
      const a = flowSetzen(TEXT, liste)!;
      const neu = TEXT.slice(0, a.from) + a.insert + TEXT.slice(a.to);
      expect(flowEintraege(parseMetadata(neu).flow)).toEqual(liste);
      expect(parseChordPro(neu)).toEqual(teile);
    }
  });
});
