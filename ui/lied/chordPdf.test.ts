// @vitest-environment jsdom
import { PAPIER_DUNKEL_RGB } from './papier';
import { describe, it, expect, vi } from 'vitest';
import { jsPDF } from 'jspdf';
import {
  chartHead,
  generateChordPdf,
  generateSetlistPdfWithOwners,
  kopfAngaben,
  lizenzHinweis,
  rollenBereiche,
  rollenHoehe,
  satzplaene,
  lageStempel,
  TITEL_MIN_ANTEIL,
  titelEinpassen,
} from './chordPdf';
import { balkenHoehe } from './rollenAbbildung';
import type { SetlistSong } from '@shared/types/index';
import { TEIL_LUFT_OBEN, TEIL_LUFT_UNTEN, TRENNBALKEN } from './blattMasse';
import { farbeRgb } from './blattFarben';

/**
 * #192: `chordPdf.ts` ist der Kern der App (ChordPro → A4-Seiten) und war bei 0 % Abdeckung – ein
 * Fehler hier zerstört jedes Chart im Gottesdienst.
 *
 * Getestet wird bewusst der **Vertrag**, nicht das PDF-Binary: Wie viele Seiten entstehen, und
 * welche Seite gehört zu welchem Lied (`owners[]`). Genau das nutzt `useSetlistPages` für den
 * durchgehenden Seitenstrom – stimmt die Zuordnung nicht, landen Anmerkungen auf der falschen Seite.
 */
function song(over: Partial<SetlistSong> & { chordpro: string }): SetlistSong {
  return {
    id: 1,
    arrangementId: 1,
    arrangementName: 'Standard',
    arrangementCount: 1,
    title: 'Testlied',
    author: 'Autor',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    timeSig: null,
    ccli: null,
    versions: [],
    documents: [],
    ...over,
  };
}

/** ChordPro mit `n` Textzeilen in einem Vers – zum Erzwingen von Umbrüchen. */
function longSong(lines: number, title = 'Langes Lied'): SetlistSong {
  const body = Array.from({ length: lines }, (_, i) => `[C]Zeile ${i} mit [G]Text`).join('\n');
  return song({
    title,
    chordpro: `{title: ${title}}\n{start_of_verse}\n${body}\n{end_of_verse}\n`,
  });
}

const SHORT = song({
  chordpro:
    '{title: Kurz}\n{start_of_verse}\n[C]Hallo [G]Welt\n[Am]Zweite [F]Zeile\n{end_of_verse}\n',
});

describe('generateChordPdf – Seitenaufteilung', () => {
  it('ein kurzes Lied passt auf eine Seite', () => {
    expect(generateChordPdf(SHORT).getNumberOfPages()).toBe(1);
  });

  it('ein sehr langes Lied bricht auf mehrere Seiten um', () => {
    expect(generateChordPdf(longSong(400)).getNumberOfPages()).toBeGreaterThan(1);
  });

  it('zwei Spalten brauchen weniger Seiten als eine', () => {
    const lang = longSong(120);
    const eine = generateChordPdf(lang, { cols: 1 }).getNumberOfPages();
    const zwei = generateChordPdf(lang, { cols: 2 }).getNumberOfPages();
    expect(zwei).toBeLessThan(eine);
  });

  it('größere Schrift braucht mehr (nie weniger) Seiten', () => {
    const lang = longSong(120);
    const klein = generateChordPdf(lang, { fontPt: 9 }).getNumberOfPages();
    const gross = generateChordPdf(lang, { fontPt: 16 }).getNumberOfPages();
    expect(gross).toBeGreaterThanOrEqual(klein);
  });

  it('„Nur Text" braucht nie mehr Seiten als mit Akkorden (Akkordzeilen entfallen)', () => {
    const lang = longSong(120);
    const mit = generateChordPdf(lang, { lyricsOnly: false }).getNumberOfPages();
    const ohne = generateChordPdf(lang, { lyricsOnly: true }).getNumberOfPages();
    expect(ohne).toBeLessThanOrEqual(mit);
  });

  it('leeres ChordPro erzeugt trotzdem eine gültige Seite (kein Absturz)', () => {
    expect(generateChordPdf(song({ chordpro: '' })).getNumberOfPages()).toBe(1);
  });

  it('SongSelect-Dialekt (comment-Abschnitte, optionale/Bass-Akkorde) läuft durch', () => {
    const s = song({
      chordpro:
        '{comment: Vers 1}\n[(E)]Optional [E/G#]Bass [C]normal\n{comment: Refrain}\n[G]Zeile\n',
    });
    expect(generateChordPdf(s).getNumberOfPages()).toBe(1);
  });

  it('in ein vorhandenes Dokument schreiben hängt an, statt neu zu beginnen', () => {
    const doc = generateChordPdf(SHORT);
    const vorher = doc.getNumberOfPages();
    generateChordPdf(longSong(400), {}, doc);
    expect(doc.getNumberOfPages()).toBeGreaterThan(vorher);
  });
});

/** Der erste Besitzer einer Liste. */
const o0 = <T>(liste: T[]): T => liste[0];

describe('generateSetlistPdfWithOwners – Seiten-Zuordnung', () => {
  it('liefert für JEDE Seite genau einen Besitzer', () => {
    const { doc, owners } = generateSetlistPdfWithOwners(
      [
        { ...longSong(400), id: 10 },
        { ...SHORT, id: 20 },
      ],
      () => ({}),
    );
    expect(owners).toHaveLength(doc.getNumberOfPages());
  });

  it('ordnet die Seiten dem richtigen Lied zu und zählt die Lied-Seite mit', () => {
    const lang = { ...longSong(400), id: 10 };
    const kurz = { ...SHORT, id: 20 };
    const { owners } = generateSetlistPdfWithOwners([lang, kurz], () => ({}));

    const erste = owners.filter((o) => o.songId === 10);
    const zweite = owners.filter((o) => o.songId === 20);
    expect(erste.length).toBeGreaterThan(1); // langes Lied belegt mehrere Seiten
    expect(zweite).toHaveLength(1);
    // localPage zählt innerhalb des Lieds bei 0 los und lückenlos hoch.
    expect(erste.map((o) => o.localPage)).toEqual(erste.map((_, i) => i));
    expect(zweite[0].localPage).toBe(0);
    // Die Seiten des zweiten Lieds kommen NACH denen des ersten.
    expect(owners.findIndex((o) => o.songId === 20)).toBe(erste.length);
  });

  it('Blättern: jede Seite trägt den A4-Satzplan ihres Lieds, genau wie ihn `satzplaene` setzt (OSN N2)', () => {
    const lang = { ...longSong(400), id: 10 };
    const kurz = { ...SHORT, id: 20 };
    const opts = { fontPt: 13, cols: 2 as const };
    const { owners } = generateSetlistPdfWithOwners([lang, kurz], () => opts);
    for (const [lied, id] of [
      [lang, 10],
      [kurz, 20],
    ] as const) {
      const seiten = owners.filter((o) => o.songId === id);
      const erwartet = satzplaene(lied, opts).a4;
      expect(erwartet.stuecke.length).toBeGreaterThan(0);
      for (const o of seiten) expect(o.satz).toEqual(erwartet);
      // Die Seitenzählung des Plans passt zu `localPage`.
      expect(erwartet.seiten).toBe(seiten.length);
      expect(o0(seiten).abbildung).toBeUndefined();
    }
  });

  it('Lage-Stempel je Seite nur mit Liedinhalt – genau `lageStempel(opts, inhalt)` (OSN N3)', () => {
    const opts = { fontPt: 13, cols: 2 as const };
    const lied = { ...SHORT, id: 20 };
    const ohne = generateSetlistPdfWithOwners([lied], () => opts).owners;
    expect(ohne.every((o) => o.lage === undefined)).toBe(true);
    const mit = generateSetlistPdfWithOwners(
      [lied],
      () => opts,
      (s) => `inhalt-${s.id}`,
    ).owners;
    expect(mit.every((o) => o.lage === lageStempel(opts, 'inhalt-20'))).toBe(true);
    // Gegenprobe: eine satzwirksame Option ändert ihn
    const groesser = generateSetlistPdfWithOwners(
      [lied],
      () => ({ ...opts, fontPt: 14 }),
      (s) => `inhalt-${s.id}`,
    );
    expect(groesser.owners[0].lage).not.toBe(mit[0].lage);
  });

  it('Rolle und Blättern tragen denselben Stempel – auch mit 2 Spalten und dunklem Blatt (OSN N4)', () => {
    const lied = { ...SHORT, id: 20 };
    const inhalt = (x: { id: number }) => `inhalt-${x.id}`;
    const opts = { fontPt: 13, cols: 2 as const };
    const blatt = generateSetlistPdfWithOwners([lied], () => opts, inhalt).owners;
    const rolle = generateSetlistPdfWithOwners(
      [lied],
      () => ({ ...opts, rolle: true, dunkel: true }),
      inhalt,
    ).owners;
    expect(rolle[0].lage).toBeDefined();
    expect(rolle[0].lage).toBe(blatt[0].lage);
    // Der Satz der Rolle ist der des Blätterns – auf ihn verweist der Stempel.
    expect(rolle[0].abbildung!.a4).toEqual(blatt[0].satz);
  });

  it('Rolle: der Satzplan ist der A4-Teil der Abbildung (OSN N2)', () => {
    const { owners } = generateSetlistPdfWithOwners([{ ...SHORT, id: 20 }], () => ({
      rolle: true,
    }));
    expect(owners[0].satz).toBe(owners[0].abbildung!.a4);
  });

  it('übernimmt den Versions-Schlüssel (steuert die versionsbezogenen Anmerkungen)', () => {
    const { owners } = generateSetlistPdfWithOwners(
      [
        { ...SHORT, id: 1, versionKey: 'akustik' },
        { ...SHORT, id: 2 }, // ohne Angabe → 'original'
      ],
      () => ({}),
    );
    expect(owners.find((o) => o.songId === 1)?.versionKey).toBe('akustik');
    expect(owners.find((o) => o.songId === 2)?.versionKey).toBe('original');
  });

  it('songIdx zeigt auf die Position im Ablauf', () => {
    const { owners } = generateSetlistPdfWithOwners(
      [
        { ...SHORT, id: 7 },
        { ...SHORT, id: 8 },
        { ...SHORT, id: 9 },
      ],
      () => ({}),
    );
    expect(owners.map((o) => o.songIdx)).toEqual([0, 1, 2]);
  });

  it('leere Liste ergibt keine Besitzer', () => {
    expect(generateSetlistPdfWithOwners([], () => ({})).owners).toEqual([]);
  });
});

/**
 * #236: `{title: …}` im ChordPro wurde auf dem Blatt ignoriert – nur die Editor-Vorschau las es.
 * Der Kopf ist jetzt eine reine Funktion, damit die Regel prüfbar ist, ohne das PDF-Binary zu
 * zerlegen.
 */
describe('chartHead – Titel/Autor des Blatts', () => {
  it('{title} aus dem Text schlägt den ChurchTools-Liednamen', () => {
    const s = song({
      title: 'Mottosong AC26',
      chordpro: '{title: Mottosong AC26 - Auf dich will ich bauen}\n[C]Text\n',
    });
    expect(chartHead(s).title).toBe('Mottosong AC26 - Auf dich will ich bauen');
  });

  it('ohne {title} bleibt der ChurchTools-Liedname stehen', () => {
    expect(chartHead(song({ title: 'Nur CT', chordpro: '[C]Text\n' })).title).toBe('Nur CT');
  });

  it('ein leeres {title: } ersetzt den Liednamen NICHT durch nichts', () => {
    expect(chartHead(song({ title: 'Nur CT', chordpro: '{title: }\n[C]Text\n' })).title).toBe(
      'Nur CT',
    );
  });

  /**
   * Der echte Fall vom 13.08.2026 (von Alwin gemeldet): Das Original-ChordPro von CCLI trägt eine
   * **überzählige Klammer** im Titel, die App-Version nicht. Solange die Kopfzeile `song.title` nahm
   * (aus dem Original) und das Blatt `chartHead` mit dem angezeigten Text, standen zwei verschiedene
   * Überschriften übereinander. Beide gehen jetzt durch diese Funktion – gefüttert mit dem Text, der
   * gerade gezeigt wird.
   */
  it('nimmt den Titel der ANGEZEIGTEN Fassung – auch wenn das Original einen anderen trägt', () => {
    const original = '{title: Die Schöpfung singt (Grosser Gott)]}\n[B]Text\n';
    const version = '{title: Die Schöpfung singt (Grosser Gott)}\n[B]Text\n';
    expect(chartHead(song({ title: 'Die Schöpfung singt', chordpro: original })).title).toBe(
      'Die Schöpfung singt (Grosser Gott)]',
    );
    expect(chartHead(song({ title: 'Die Schöpfung singt', chordpro: version })).title).toBe(
      'Die Schöpfung singt (Grosser Gott)',
    );
  });

  it('{artist} schlägt den ChurchTools-Autor, sonst bleibt dieser', () => {
    const mit = song({ author: 'CT-Autor', chordpro: '{artist: Echter Autor}\n[C]Text\n' });
    const ohne = song({ author: 'CT-Autor', chordpro: '[C]Text\n' });
    expect(chartHead(mit).author).toBe('Echter Autor');
    expect(chartHead(ohne).author).toBe('CT-Autor');
  });

  it('eine Version mit eigenem {title} bestimmt den Kopf ihres Blatts', () => {
    // Das ist der Fall, den der Server allein NICHT abdecken kann: er leitet den Titel aus dem
    // Original ab, angezeigt wird aber der Versionstext.
    const original = song({ title: 'Lied', chordpro: '{title: Lied lang}\n[C]Text\n' });
    const version = { ...original, chordpro: '{title: Lied – Akustik}\n[C]Text\n' };
    expect(chartHead(original).title).toBe('Lied lang');
    expect(chartHead(version).title).toBe('Lied – Akustik');
  });
});

/** Was aufs Blatt geschrieben wird – in der Reihenfolge des Schreibens. */
function geschrieben(
  lied: SetlistSong,
  opts: Parameters<typeof generateChordPdf>[1] = {},
): string[] {
  const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const texte: string[] = [];
  const echt = d.text.bind(d);
  vi.spyOn(d, 'text').mockImplementation(((t: string | string[], ...rest: unknown[]) => {
    texte.push(...(Array.isArray(t) ? t : [t]));
    return (echt as (...a: unknown[]) => jsPDF)(t, ...rest);
  }) as typeof d.text);
  generateChordPdf(lied, opts, d);
  return texte;
}

describe('generateChordPdf – Flow und Weiterschalt-Punkt (#606)', () => {
  /** Der eigene Ablauf ist seit #1216 nur auf Wunsch an – die Flow-Tests schalten ihn ein. */
  const AN = { eigenerAblauf: 'gesungen' } as const;
  const FLOW = song({
    chordpro: [
      '{flow: Intro, Vers 1, Chorus, Vers 2, Chorus}',
      '{comment: Intro}',
      '[C]Auftakt',
      '{comment: Vers 1}',
      '[C]Erster Vers',
      '----',
      '[C]Zweite Hälfte',
      '{comment: Vers 2}',
      '[C]Zweiter Vers',
      '{comment: Chorus}',
      '[C]Refrain',
      '{comment: Bridge}',
      '[C]Brücke',
    ].join('\n'),
  });

  it('setzt die Teile in Flow-Reihenfolge, Wiederholung voll, Nicht-Genanntes weg', () => {
    const labels = geschrieben(FLOW, AN).filter((t) => /^(INTRO|VERS \d|CHORUS|BRIDGE)$/.test(t));
    expect(labels).toEqual(['INTRO', 'VERS 1', 'CHORUS', 'VERS 2', 'CHORUS']);
  });

  it('der Flow steht als Wegweiser im Kopf', () => {
    expect(geschrieben(FLOW, AN)).toEqual(
      expect.arrayContaining(['Ablauf', '  Intro – Vers 1 – Chorus – Vers 2 – Chorus']),
    );
  });

  it('#1216: ohne Schalter (Standard) wie im Text – keine Umsortierung, keine Wiederholung, kein Wegweiser', () => {
    const texte = geschrieben(FLOW);
    const labels = texte.filter((t) => /^(INTRO|VERS \d|CHORUS|BRIDGE)$/.test(t));
    expect(labels).toEqual(['INTRO', 'VERS 1', 'VERS 2', 'CHORUS', 'BRIDGE']);
    expect(texte.some((t) => t === 'Ablauf')).toBe(false);
  });

  it('#1216 „Mit Ablaufhinweis“: Wegweiser im Kopf, die Teile aber wie im Text – jeder einmal', () => {
    const texte = geschrieben(FLOW, { eigenerAblauf: 'hinweis' });
    expect(texte).toEqual(
      expect.arrayContaining(['Ablauf', '  Intro – Vers 1 – Chorus – Vers 2 – Chorus']),
    );
    const labels = texte.filter((t) => /^(INTRO|VERS \d|CHORUS|BRIDGE)$/.test(t));
    expect(labels).toEqual(['INTRO', 'VERS 1', 'VERS 2', 'CHORUS', 'BRIDGE']);
  });

  it('#1221 Kürzel: „Ablauf“ und dann I · V1 · C · V2 · C statt der ausgeschriebenen Namen', () => {
    const texte = geschrieben(FLOW, { ...AN, ablaufSchrift: 'kuerzel' });
    expect(texte).toContain('Ablauf');
    const i = texte.indexOf('Ablauf');
    expect(texte.slice(i + 1, i + 10).filter((t) => t !== ' · ')).toEqual([
      'I',
      'V1',
      'C',
      'V2',
      'C',
    ]);
    expect(texte.some((t) => t.includes('Intro – Vers 1'))).toBe(false);
  });

  it('#1221 Kürzel: direkt Wiederholtes einmal, die Zahl hochgestellt daneben', () => {
    const lied = song({
      chordpro: '{flow: Vers, Chorus, Chorus}\n{comment: Vers}\na\n{comment: Chorus}\nb',
    });
    const texte = geschrieben(lied, { eigenerAblauf: 'hinweis', ablaufSchrift: 'kuerzel' });
    const i = texte.indexOf('Ablauf');
    expect(texte.slice(i + 1, i + 5)).toEqual(['V', ' · ', 'C', '2']);
  });

  it('#1221 Groß: dieselben Kürzel wie „Kürzel“, nur in größerer Schrift', () => {
    const groessen = (schrift: 'kuerzel' | 'gross') => {
      const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const bei: Record<string, number> = {};
      const echt = d.text.bind(d);
      vi.spyOn(d, 'text').mockImplementation(((t: string | string[], ...rest: unknown[]) => {
        // Nur das erste Vorkommen – die Kürzelzeile im Kopf; „C“ steht später auch als Akkord im Lied.
        if ((t === 'V' || t === 'C') && !(t in bei)) bei[t] = d.getFontSize();
        return (echt as (...a: unknown[]) => jsPDF)(t, ...rest);
      }) as typeof d.text);
      generateChordPdf(FLOW, { ...AN, ablaufSchrift: schrift }, d);
      return bei;
    };
    const k = groessen('kuerzel');
    const g = groessen('gross');
    expect(g.C).toBeGreaterThan(k.C * 1.2);
    expect(geschrieben(FLOW, { ...AN, ablaufSchrift: 'gross' })).toEqual(
      geschrieben(FLOW, { ...AN, ablaufSchrift: 'kuerzel' }),
    );
  });

  it('#1216: ein vertippter Flow (kein Name passt) gibt auch mit Hinweis keinen Wegweiser', () => {
    const vertippt = song({ chordpro: '{flow: Refrain}\n{comment: A}\na' });
    expect(geschrieben(vertippt, { eigenerAblauf: 'hinweis' }).some((t) => t === 'Ablauf')).toBe(
      false,
    );
  });

  it('#1216: ausdrücklich „Wie im Text“ ist dasselbe wie ohne Angabe', () => {
    expect(geschrieben(FLOW, { eigenerAblauf: 'text' })).toEqual(geschrieben(FLOW));
  });

  it('---- steht nirgends auf dem Blatt', () => {
    const texte = geschrieben(FLOW);
    expect(texte.some((t) => t.includes('----'))).toBe(false);
    expect(texte.join(' ')).toContain('Zweite');
  });

  it('ohne Flow: kein Wegweiser, Reihenfolge wie im Text', () => {
    const texte = geschrieben(song({ chordpro: '{comment: B}\nb\n{comment: A}\na' }));
    expect(texte.some((t) => t === 'Ablauf')).toBe(false);
    expect(texte.filter((t) => t === 'A' || t === 'B')).toEqual(['B', 'A']);
  });

  it('die Abschnitts-Transponierung folgt dem Teil – auch bei der Wiederholung', () => {
    // Chorus ist im Original Teil 3 → +2 Halbtöne: C wird D, und zwar BEIDE Male.
    const akkorde = geschrieben(FLOW, { ...AN, sectionSemitones: { 3: 2 } }).filter((t) =>
      /^[A-G]$/.test(t),
    );
    expect(akkorde).toEqual(['C', 'C', 'C', 'D', 'C', 'D']);
  });
});

/** Höhe der Seite `nr` (1-basiert) in mm. */
function hoehe(d: jsPDF, nr = 1): number {
  d.setPage(nr);
  return d.internal.pageSize.getHeight();
}

describe('generateChordPdf – Rolle für den Scroll-Modus (#607)', () => {
  it('ein langes Lied wird EINE Seite, so hoch wie sein Inhalt', () => {
    const lang = longSong(150);
    const a4 = generateChordPdf(lang);
    const rolle = generateChordPdf(lang, { rolle: true });
    expect(a4.getNumberOfPages()).toBeGreaterThan(1);
    expect(rolle.getNumberOfPages()).toBe(1);
    expect(hoehe(rolle)).toBeGreaterThan(297);
    // Kürzer als die aneinandergereihten A4-Seiten: Die Lücken am Seitenende fallen weg.
    expect(hoehe(rolle)).toBeLessThan(a4.getNumberOfPages() * 297);
    expect(hoehe(rolle)).toBe(rollenHoehe(lang));
  });

  it('ein kurzes Lied ist kein schmaler Streifen – und keine volle A4-Seite', () => {
    const h = hoehe(generateChordPdf(SHORT, { rolle: true }));
    expect(h).toBeGreaterThanOrEqual(120);
    expect(h).toBeLessThan(297);
  });

  it('zwei Spalten gibt es auf der Rolle nicht', () => {
    // Lange Zeilen: In einer halben Spalte brächen sie um, die Rolle würde höher.
    const zeile =
      '[C]Eine lange Zeile, die in einer halben Spalte [G]sicher umbricht und weiterläuft';
    const lang = song({
      chordpro: `{comment: Vers}\n${Array.from({ length: 40 }, () => zeile).join('\n')}`,
    });
    expect(rollenHoehe(lang, { cols: 2 })).toBe(rollenHoehe(lang, { cols: 1 }));
  });

  it('die CCLI-Angabe steht direkt unter dem letzten Teil – nicht am Ende einer A4-Seite', () => {
    // Lang genug, dass die Mindesthöhe der Rolle nicht greift.
    const zeilenText = Array.from({ length: 40 }, (_, i) => `[C]Zeile ${i}`).join('\n');
    const lied = song({ ccli: '123', chordpro: `{comment: Vers}\n${zeilenText}\n[C]Eine Zeile` });
    const zeilen: { text: string; y: number }[] = [];
    const d = generateChordPdf(lied, { rolle: true });
    const h = hoehe(d);
    const probe = new jsPDF({ unit: 'mm', format: [210, h] });
    vi.spyOn(probe, 'text').mockImplementation(((t: string, _x: number, y: number) => {
      zeilen.push({ text: t, y });
      return probe;
    }) as unknown as typeof probe.text);
    generateChordPdf(lied, { rolle: true }, probe);
    const ccli = zeilen.find((z) => z.text.startsWith('CCLI'));
    const text = zeilen.find((z) => z.text.startsWith('Eine'));
    expect(ccli && text).toBeTruthy();
    // UNTER der letzten Zeile, aber gleich danach – und die Seite reicht über beides hinaus.
    expect(ccli!.y).toBeGreaterThan(text!.y);
    expect(ccli!.y - text!.y).toBeLessThan(15);
    expect(h).toBeGreaterThan(ccli!.y);
    expect(h - ccli!.y).toBeLessThan(20);
  });

  it('Ablauf mit Rolle: eine Seite je Lied mit Abbildung, A4-Lieder bleiben A4 ohne', () => {
    // Das A4-Lied ist mehrseitig: Auch sein Seitenumbruch MITTEN im Lied muss A4 bleiben.
    const lieder = [longSong(60, 'A'), { ...longSong(150, 'B'), id: 2 }];
    const { doc, owners } = generateSetlistPdfWithOwners(lieder, (s) => ({ rolle: s.id !== 2 }));
    expect(owners[0]).toMatchObject({ songId: 1, localPage: 0 });
    expect(owners[0].abbildung).toBeTruthy();
    const b = owners.filter((o) => o.songId === 2);
    expect(b.length).toBeGreaterThan(1);
    expect(b.every((o) => !o.abbildung)).toBe(true);
    for (let i = 2; i <= doc.getNumberOfPages(); i++) expect(hoehe(doc, i)).toBeCloseTo(297, 0);
    // Die Abbildung kennt die A4-Seiten des Lieds – dort liegen seine Anmerkungen (#614).
    expect(owners[0].abbildung!.a4.seiten).toBe(generateChordPdf(lieder[0]).getNumberOfPages());
    expect(hoehe(doc, 1)).toBe(rollenHoehe(lieder[0]));
    // (Ohne ausdrückliches Format nähme `addPage()` das der vorigen Seite – nach der Rolle also die Rolle.)
  });
});

describe('satzplaene – wo A4 und Rolle was stehen haben (#614)', () => {
  const teile = (anzahl: number, zeilen: number) =>
    song({
      chordpro: Array.from(
        { length: anzahl },
        (_, n) =>
          `{comment: Vers ${n + 1}}\n${Array.from({ length: zeilen }, () => '[C]Zeile mit [G]Text').join('\n')}`,
      ).join('\n'),
    });

  it('jeder Teil steht auf der Rolle einmal, in Reihenfolge, ohne Lücken', () => {
    const { rolle } = satzplaene(teile(4, 9));
    expect(rolle.stuecke.map((s) => s.teil)).toEqual([0, 1, 2, 3]);
    for (let i = 1; i < rolle.stuecke.length; i++) {
      // Zwischen zwei Teilen nur die Bühnen-Luft mit dem Trennbalken (OS2) – kein Seitenende.
      const abstand = rolle.stuecke[i].y0 - rolle.stuecke[i - 1].y1;
      expect(abstand).toBeCloseTo(TEIL_LUFT_UNTEN + TRENNBALKEN + TEIL_LUFT_OBEN, 6);
    }
  });

  it('OS2: die Rolle kennt ihre Bereiche – Titel, jeder Teil, jedes ---- – lückenlos von Balken zu Balken', () => {
    const { rolle, a4 } = satzplaene(
      song({
        chordpro: [
          '{comment: Vers 1}',
          '[C]Eins',
          '[C]Zwei',
          '----',
          '[C]Drei',
          '{comment: Chorus}',
          '[G]Vier',
        ].join('\n'),
      }),
    );
    const t = rolle.teile!;
    expect(t.map((b) => [b.teil, b.name, b.fort])).toEqual([
      [-1, '', false],
      [0, 'Vers 1', false],
      [0, 'Vers 1', true],
      [1, 'Chorus', false],
    ]);
    expect(t[0].y0).toBe(0);
    for (let i = 1; i < t.length; i++) expect(t[i].y0).toBeCloseTo(t[i - 1].y1, 9);
    // Unter jedem Balken die Luft, dann beginnt das Stück (Vers 1 ist am ---- geteilt).
    const st = rolle.stuecke;
    expect(st.map((s) => s.teil)).toEqual([0, 0, 1]);
    expect(st[1].imTeil).toBeCloseTo(st[0].y1 - st[0].y0, 9);
    for (let i = 1; i < t.length; i++)
      expect(st[i - 1].y0).toBeCloseTo(t[i].y0 + TRENNBALKEN + TEIL_LUFT_OBEN, 9);
    // Auf A4 wird ebenfalls geteilt, aber nichts verschoben: das zweite Stück schließt lückenlos an.
    expect(a4.stuecke.map((s) => s.teil)).toEqual([0, 0, 1]);
    expect(a4.stuecke[1].y0).toBeCloseTo(a4.stuecke[0].y1, 9);
    expect(a4.teile).toBeUndefined();
    // Zeilen: Überschrift + zwei Zeilen, dann (nach dem ----) eine, dann Überschrift + eine.
    expect(rolle.zeilen).toHaveLength(6);
    expect(a4.zeilen).toBeUndefined();
  });

  it('Editor-Vorschau (21.12.2026): rollenBereiche = die Bereiche der Rolle; ein Pedal-Halt teilt auch mit Leerzeile danach', () => {
    // So steht es im Text, wenn „Einfügen › Pedal-Halt“ mit dem Cursor am Ende von Zeile 2 kommt: `----` und eine Leerzeile.
    const s = song({
      chordpro: ['{comment: Vers 1}', '[C]Eins', '[C]Zwei', '----', '', '[C]Drei', '[C]Vier'].join(
        '\n',
      ),
    });
    const b = rollenBereiche(s);
    expect(b.map((t) => [t.teil, t.name, t.fort])).toEqual([
      [-1, '', false],
      [0, 'Vers 1', false],
      [0, 'Vers 1', true],
    ]);
    expect(b).toEqual(satzplaene(s).rolle.teile);
    // Balken über jedem Teil und jedem Stück, nie über dem Titel – dieselbe Regel wie in der Scroll-Ansicht.
    expect(b.map(balkenHoehe)).toEqual([0, TRENNBALKEN, TRENNBALKEN]);
  });

  it('A4 mit einer Spalte: dieselben Stück-Höhen wie auf der Rolle (gleiche Umbrüche)', () => {
    const { a4, rolle } = satzplaene(teile(6, 9));
    const hoehenA4 = new Map<number, number>();
    for (const s of a4.stuecke) hoehenA4.set(s.teil, (hoehenA4.get(s.teil) ?? 0) + s.y1 - s.y0);
    for (const s of rolle.stuecke) expect(hoehenA4.get(s.teil)).toBeCloseTo(s.y1 - s.y0, 5);
  });

  it('ein Teil, der nicht mehr passt, springt auf A4 auf die nächste Seite', () => {
    const { a4 } = satzplaene(teile(6, 9));
    expect(a4.seiten).toBeGreaterThan(1);
    expect(new Set(a4.stuecke.map((s) => s.seite)).size).toBe(a4.seiten);
  });

  it('ein Teil, der länger als eine Spalte ist, wird auf A4 zu mehreren Stücken mit Fortsetzung', () => {
    const { a4 } = satzplaene(longSong(80));
    const teil0 = a4.stuecke.filter((s) => s.teil === 0);
    expect(teil0.length).toBeGreaterThan(1);
    expect(teil0[0].imTeil).toBe(0);
    expect(teil0[1].imTeil).toBeCloseTo(teil0[0].y1 - teil0[0].y0, 5);
  });

  it('kennt Spalten und Seiten des A4-Satzes', () => {
    const { a4, rolle } = satzplaene(longSong(80), { cols: 2 });
    expect(a4.spalten).toBe(2);
    expect(rolle.spalten).toBe(1);
    expect(a4.stuecke.some((s) => s.spalte === 1)).toBe(true);
  });
});

describe('Kopf: Infozeile (#1221, Entwurf K2)', () => {
  const T = '  ·  ';
  const lied = (over: Partial<SetlistSong> = {}) =>
    song({
      author: 'Tobias Gerster',
      originalKey: 'E',
      targetKey: 'E',
      timeSig: '2/2',
      bpm: 72,
      chordpro: '{comment: A}\na',
      ...over,
    });

  it('Autor · Tonart · Takt · Tempo stehen in EINER Zeile, keine Etiketten mehr', () => {
    const t = geschrieben(lied());
    const i = t.indexOf('Tobias Gerster');
    expect(t.slice(i, i + 7)).toEqual([
      'Tobias Gerster',
      T,
      'Tonart E',
      T,
      'Takt 2/2',
      T,
      '72 BPM',
    ]);
  });

  it('ohne Autor beginnt die Zeile mit der Tonart; ohne Tempo fehlt nur das Tempo', () => {
    const t = geschrieben(lied({ author: '', bpm: null }));
    const i = t.indexOf('Tonart E');
    expect(t.slice(i, i + 3)).toEqual(['Tonart E', T, 'Takt 2/2']);
    expect(t.some((x) => x.includes('BPM'))).toBe(false);
  });

  it('ein sehr langer Autor wird gekürzt – Tonart und Takt bleiben ganz', () => {
    const t = geschrieben(lied({ author: 'Sehr langer Name '.repeat(20) }));
    expect(t.some((x) => x.startsWith('Sehr langer Name') && x.endsWith('…'))).toBe(true);
    expect(t).toEqual(expect.arrayContaining(['Tonart E', 'Takt 2/2', '72 BPM']));
  });
});

describe('Kopf: langer Titel (21.12.2026)', () => {
  const LANG = 'Heilige Nacht, Heilige Nacht, Engel und seliges Loben';

  function messer() {
    const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    d.setFont('helvetica', 'bold');
    return d;
  }

  it('ein kurzer Titel bleibt, wie er ist', () => {
    expect(titelEinpassen(messer(), 'Treu', 150, 20)).toEqual({ text: 'Treu', pt: 20 });
  });

  it('ein langer Titel wird kleiner, bis er passt – ganz, ohne „…“', () => {
    const d = messer();
    const r = titelEinpassen(d, LANG, 150, 26);
    expect(r.text).toBe(LANG);
    expect(r.pt).toBeLessThan(26);
    expect(r.pt).toBeGreaterThanOrEqual(26 * TITEL_MIN_ANTEIL);
    d.setFontSize(r.pt);
    expect(d.getTextWidth(r.text)).toBeLessThanOrEqual(150);
  });

  it('reicht die kleinste Schrift nicht, wird mit „…“ gekürzt', () => {
    const d = messer();
    const r = titelEinpassen(d, LANG.repeat(3), 150, 26);
    expect(r.pt).toBe(26 * TITEL_MIN_ANTEIL);
    expect(r.text.endsWith('…')).toBe(true);
    d.setFontSize(r.pt);
    expect(d.getTextWidth(r.text)).toBeLessThanOrEqual(150);
  });

  it('auf dem Blatt steht der Titel ganz, und der Liedtext beginnt an derselben Stelle wie bei einem kurzen', () => {
    const text = '{comment: Vers 1}\nHeilige Nacht';
    const kurz = song({ title: 'Kurz', chordpro: text });
    const lang = song({ title: LANG, chordpro: text });
    expect(geschrieben(lang, { fontPt: 20 })).toContain(LANG);
    // Anmerkungen hängen an den Lagen der Teile – ein langer Titel darf nichts verschieben.
    expect(satzplaene(lang, { fontPt: 20 })).toEqual(satzplaene(kurz, { fontPt: 20 }));
  });
});

/**
 * **CCLI-Lizenzhinweis `{footer}`** – SongSelect-Bedingungen 5.7: Hinweise von CCLI nicht entfernen oder verdecken.
 * Bis Dezember 2026 hat das Blatt die Zeile still übersprungen. Jetzt steht sie klein unter der CCLI-Liednummer – auf
 * A4 im unteren Rand, ohne dass der Inhalt rückt (Anmerkungen hängen an A4-Lagen, #614).
 */
describe('generateChordPdf – CCLI-Lizenzhinweis {footer} (#1267)', () => {
  const HINWEIS =
    'For use solely with the SongSelect® Terms of Use. All rights reserved. www.ccli.com';
  const TEXT = '{comment: Vers}\n[C]Eine Zeile\n[G]Noch eine Zeile';
  const mitFuss = (over: Partial<SetlistSong> = {}, hinweis = HINWEIS) =>
    song({ ccli: '1234567', chordpro: `{footer: ${hinweis}}\n${TEXT}`, ...over });

  /** Jede geschriebene Zeile mit Grundlinie und Seite – über den echten Satz, nicht nachgebaut. */
  function zeilen(lied: SetlistSong, opts: Parameters<typeof generateChordPdf>[1] = {}) {
    const d = opts.rolle
      ? new jsPDF({ unit: 'mm', format: [210, rollenHoehe(lied, opts)] })
      : new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const out: { text: string; y: number; seite: number }[] = [];
    vi.spyOn(d, 'text').mockImplementation((t: string | string[], _x: number, y: number) => {
      for (const z of Array.isArray(t) ? t : [t])
        out.push({ text: z, y, seite: d.getCurrentPageInfo().pageNumber });
      return d;
    });
    generateChordPdf(lied, opts, d);
    return { out, seiten: d.getNumberOfPages() };
  }

  it('lizenzHinweis: alle {footer}-Zeilen in Dateireihenfolge, leere zählen nicht, ohne Zeile leer', () => {
    expect(lizenzHinweis('{footer: Eins}\n{title: X}\n{footer: }\n{footer: Zwei}')).toBe(
      'Eins Zwei',
    );
    expect(lizenzHinweis(TEXT)).toBe('');
    expect(lizenzHinweis(null)).toBe('');
  });

  it('A4: klein unter der CCLI-Liednummer, auf der letzten Seite, im unteren Rand', () => {
    const lied = mitFuss({ chordpro: `{footer: ${HINWEIS}}\n${longSong(150).chordpro}` });
    const { out, seiten } = zeilen(lied);
    expect(seiten).toBeGreaterThan(1);
    const nr = out.find((z) => z.text.startsWith('CCLI-Liednummer'));
    const fuss = out.find((z) => z.text === HINWEIS);
    expect(nr && fuss).toBeTruthy();
    expect(fuss!.seite).toBe(seiten);
    expect(nr!.y).toBe(297 - 8); // die Liednummer bleibt, wo sie war
    expect(fuss!.y).toBeGreaterThan(nr!.y);
    expect(fuss!.y).toBeLessThanOrEqual(297 - 4);
    // Der Inhalt endet über dem unteren Rand – der Hinweis liegt darunter, nicht im Inhalt.
    const inhalt = out.filter((z) => z.text.startsWith('Zeile'));
    expect(Math.max(...inhalt.map((z) => z.y))).toBeLessThanOrEqual(297 - 12);
  });

  it('ohne CCLI-Nummer steht der Hinweis an deren Platz', () => {
    const { out } = zeilen(mitFuss({ ccli: null }));
    expect(out.some((z) => z.text.startsWith('CCLI'))).toBe(false);
    expect(out.find((z) => z.text === HINWEIS)?.y).toBe(297 - 8);
  });

  it('bricht der Hinweis um, rückt auf A4 der ganze Fußblock hoch – nichts überdeckt sich', () => {
    const lang = `${HINWEIS} ${HINWEIS} ${HINWEIS}`;
    const { out } = zeilen(mitFuss({}, lang));
    // Alles, was nach der Liednummer geschrieben wird, ist der Hinweis.
    const i = out.findIndex((z) => z.text.startsWith('CCLI-Liednummer'));
    const nr = out[i];
    const fuss = out.slice(i + 1);
    expect(fuss).toHaveLength(2);
    expect(fuss.map((z) => z.text).join(' ')).toBe(lang);
    // Unter der Nummer mit vollem Abstand, über dem Blattrand – und die Nummer bleibt unter dem Inhalt (≤ 285).
    expect(fuss[0].y - nr.y).toBeGreaterThanOrEqual(3);
    expect(Math.max(...fuss.map((z) => z.y))).toBeLessThanOrEqual(297 - 4);
    expect(nr.y).toBeLessThan(297 - 8);
    expect(nr.y).toBeGreaterThanOrEqual(287);
  });

  it('Rolle: direkt unter der Liednummer, und die Rolle reicht über den Hinweis hinaus', () => {
    const lied = mitFuss();
    const { out } = zeilen(lied, { rolle: true });
    const nr = out.find((z) => z.text.startsWith('CCLI-Liednummer'))!;
    const fuss = out.find((z) => z.text === HINWEIS)!;
    expect(fuss.y).toBeGreaterThan(nr.y);
    expect(fuss.y - nr.y).toBeLessThan(6);
    expect(rollenHoehe(lied)).toBeGreaterThan(fuss.y);
  });

  it('die Rolle wird um den Hinweis höher – auch ohne CCLI-Nummer', () => {
    // Lang genug, dass die Mindesthöhe der Rolle nicht greift.
    const body = `{comment: Vers}\n${Array.from({ length: 40 }, (_, i) => `[C]Zeile ${i}`).join('\n')}`;
    const ohne = song({ ccli: null, chordpro: body });
    const mit = song({ ccli: null, chordpro: `{footer: ${HINWEIS}}\n${body}` });
    expect(rollenHoehe(mit)).toBeGreaterThan(rollenHoehe(ohne));
  });

  it('der Satz ändert sich nicht: dieselben Lagen auf A4 und Rolle, mit und ohne {footer} (#614)', () => {
    const body = longSong(150).chordpro;
    const ohne = song({ ccli: '1', chordpro: body });
    const mit = song({ ccli: '1', chordpro: `{footer: ${HINWEIS}}\n${body}` });
    const a = satzplaene(ohne);
    const b = satzplaene(mit);
    expect(b.a4).toEqual(a.a4);
    const { hoehe: _ha, ...rolleOhne } = a.rolle;
    const { hoehe: _hb, ...rolleMit } = b.rolle;
    expect(rolleMit).toEqual(rolleOhne);
  });

  it('ohne {footer} bleibt die CCLI-Liednummer die letzte Zeile des Blatts', () => {
    const { out } = zeilen(song({ ccli: '1234567', chordpro: TEXT }));
    expect(out[out.length - 1].text).toBe('CCLI-Liednummer 1234567');
  });
});

describe('generateChordPdf – Blatt ohne Akkorde steht eng (#1270)', () => {
  // Lang genug, dass die Rolle über ihre Mindesthöhe hinausgeht – dann misst `rollenHoehe` den Inhalt.
  const zeilen = Array.from({ length: 120 }, (_, i) => `Zeile ${i} nur mit Text`);
  const ohne = song({ chordpro: `{comment: Vers 1}\n${zeilen.join('\n')}` });
  const einAkkord = song({
    chordpro: `{comment: Vers 1}\n[C]${zeilen[0]}\n${zeilen.slice(1).join('\n')}`,
  });

  it('ganz ohne Akkorde: keine leere Akkordzeile – so hoch wie „Nur Text“', () => {
    expect(rollenHoehe(ohne)).toBe(rollenHoehe(ohne, { lyricsOnly: true }));
  });

  it('ganz ohne Akkorde: der Text steht an derselben Stelle wie bei „Nur Text“ (nicht eine Akkordzeile tiefer)', () => {
    const yVon = (opts: { lyricsOnly?: boolean }) => {
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const spion = vi.spyOn(doc, 'text');
      generateChordPdf(ohne, opts, doc);
      // Ohne „Nur Text“ zeichnet die App jede Zeile in Stücken; das Stück mit „Zeile“ steht am Zeilenanfang.
      return spion.mock.calls.filter(([t]) => String(t).includes('Zeile')).map((r) => r[2]);
    };
    const eng = yVon({});
    expect(eng.length).toBeGreaterThan(10);
    expect(eng).toEqual(yVon({ lyricsOnly: true }));
  });

  it('schon ein Akkord: die Akkordzeilen bleiben (Anmerkungen liegen in A4-Lagen, #614)', () => {
    expect(rollenHoehe(einAkkord)).toBeGreaterThan(rollenHoehe(einAkkord, { lyricsOnly: true }));
  });
});

describe('generateChordPdf – dunkles Blatt (OS3)', () => {
  const LANG = song({
    chordpro: Array.from({ length: 60 }, (_, i) => `{c: Vers ${i}}\n[C]Zeile [G]mit Text`).join(
      '\n',
    ),
  });
  /** Was das Blatt füllt und in welcher Farbe es schreibt – je Seite. */
  function mitschreiben(dunkel: boolean) {
    const d = new jsPDF({ unit: 'mm', format: 'a4' });
    const rect = vi.spyOn(d, 'rect');
    const fill = vi.spyOn(d, 'setFillColor');
    const text = vi.spyOn(d, 'setTextColor');
    generateChordPdf(LANG, { dunkel }, d);
    return { d, rect, fill, text };
  }

  it('füllt JEDE Seite mit dem Grund des dunklen Blatts und schreibt weiß', () => {
    const { d, rect, fill, text } = mitschreiben(true);
    expect(d.getNumberOfPages()).toBeGreaterThan(1);
    const ganzeSeiten = rect.mock.calls.filter((c) => c[0] === 0 && c[1] === 0 && c[4] === 'F');
    expect(ganzeSeiten).toHaveLength(d.getNumberOfPages());
    expect(fill.mock.calls).toContainEqual([...PAPIER_DUNKEL_RGB]);
    expect(fill.mock.calls).not.toContainEqual([0, 0, 0]);
    expect(text.mock.calls).toContainEqual([255, 255, 255]);
    expect(text.mock.calls).not.toContainEqual([20, 17, 15]);
  });

  it('das Kopfband hebt sich vom dunklen Blatt ab (23.12.2026: zinc-900 ist jetzt das Blatt)', () => {
    const { fill } = mitschreiben(true);
    const flaechen = fill.mock.calls.map((c) => c as unknown as [number, number, number]);
    const band = flaechen.filter((c) => c.join() !== PAPIER_DUNKEL_RGB.join());
    expect(band.length).toBeGreaterThan(0);
    for (const c of band)
      expect(
        Math.max(...c.map((v, i) => Math.abs(v - PAPIER_DUNKEL_RGB[i]))),
      ).toBeGreaterThanOrEqual(12);
  });

  it('hell (Vorgabe) bleibt wie bisher: keine Fläche, dunkle Schrift', () => {
    const { rect, text } = mitschreiben(false);
    expect(rect.mock.calls.filter((c) => c[4] === 'F')).toHaveLength(0);
    expect(text.mock.calls).toContainEqual([20, 17, 15]);
    expect(text.mock.calls).not.toContainEqual([255, 255, 255]);
  });

  it('ändert nur Farben, keinen Abstand: Satzplan und Seitenzahl wie hell', () => {
    expect(satzplaene(LANG, { dunkel: true })).toEqual(satzplaene(LANG, {}));
    expect(rollenHoehe(LANG, { dunkel: true })).toBe(rollenHoehe(LANG, {}));
    const hell = generateChordPdf(LANG, {}).getNumberOfPages();
    expect(generateChordPdf(LANG, { dunkel: true }).getNumberOfPages()).toBe(hell);
  });
});

/**
 * **Akkord ohne Kapo** (OS5): Mit Kapo stehen die GEGRIFFENEN Akkorde da; auf Wunsch zusätzlich der klingende,
 * dahinter oder davor. Der Kopf nennt den Kapo samt gegriffener Tonart.
 */
describe('generateChordPdf – Kapo und Akkord ohne Kapo (OS5)', () => {
  // Klingend G, Kapo 2 → gegriffen F (pdfOptionsForSong zieht den Kapo von `semitones` ab).
  const lied = () =>
    song({ originalKey: 'G', targetKey: 'G', chordpro: '{comment: Vers}\n[G]Du bist [D]hier' });
  const KAPO = { semitones: -2, kapo: 2, displayKey: 'G' } as const;
  const AN = { stelle: 'dahinter', klammer: false, klein: false, farbe: 'Blau' } as const;

  it('der Kopf nennt „Kapo 2 (F)“ neben der klingenden Tonart', () => {
    const t = geschrieben(lied(), KAPO);
    const i = t.indexOf('Tonart G');
    expect(t.slice(i, i + 3)).toEqual(['Tonart G', '  ·  ', 'Kapo 2 (F)']);
    expect(geschrieben(lied(), { displayKey: 'G' }).some((x) => x.startsWith('Kapo'))).toBe(false);
  });

  it('„Nicht zeigen“ (und ohne Einstellung): nur die gegriffenen Akkorde', () => {
    for (const ohneKapo of [undefined, { ...AN, stelle: 'aus' as const }]) {
      const t = geschrieben(lied(), { ...KAPO, ohneKapo });
      expect(t).toContain('F');
      expect(t).not.toContain('G');
    }
  });

  it('„Dahinter“: gegriffen, dann klingend – „Davor“ umgekehrt, mit Klammern auf Wunsch', () => {
    const akk = (o: object) =>
      geschrieben(lied(), { ...KAPO, ohneKapo: { ...AN, ...o } }).filter((x) =>
        /^\(?[A-G][#b]?\)?$/.test(x),
      );
    expect(akk({})).toEqual(['F', 'G', 'C', 'D']);
    expect(akk({ stelle: 'davor' })).toEqual(['G', 'F', 'D', 'C']);
    expect(akk({ klammer: true })).toEqual(['F', '(G)', 'C', '(D)']);
  });

  it('ohne Kapo kein zweiter Akkord, auch wenn „Dahinter“ gewählt ist', () => {
    const t = geschrieben(lied(), { displayKey: 'G', ohneKapo: AN });
    expect(t.filter((x) => x === 'G' || x === 'D')).toEqual(['G', 'D']);
  });

  it('Breite aus EINER Regel: der nächste Akkord rückt um den Doppel-Akkord weiter', () => {
    const xVon = (ohneKapo?: object) => {
      const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const xs: Record<string, number> = {};
      const echt = d.text.bind(d);
      vi.spyOn(d, 'text').mockImplementation(((t: string, x: number, ...rest: unknown[]) => {
        if (t === 'C') xs.C = x;
        return (echt as (...a: unknown[]) => jsPDF)(t, x, ...rest);
      }) as typeof d.text);
      // Kurze Silbe vor dem zweiten Akkord: ohne Platz für den Doppel-Akkord stünden sie übereinander.
      generateChordPdf(
        song({ chordpro: '{comment: V}\n[G]a[D]b' }),
        { ...KAPO, ohneKapo: ohneKapo as never },
        d,
      );
      return xs.C;
    };
    expect(xVon(AN)).toBeGreaterThan(xVon());
  });

  it('der Umbruch rechnet mit derselben Breite: dichte Doppel-Akkorde brauchen mehr Zeilen', () => {
    const zeilen = (ohneKapo?: object) => {
      const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const ys = new Set<number>();
      const echt = d.text.bind(d);
      vi.spyOn(d, 'text').mockImplementation(((
        t: string,
        x: number,
        y: number,
        ...rest: unknown[]
      ) => {
        if (t === 'a ') ys.add(Math.round(y * 10));
        return (echt as (...a: unknown[]) => jsPDF)(t, x, y, ...rest);
      }) as typeof d.text);
      const zeile = Array.from({ length: 40 }, () => '[Gsus4]a ').join('');
      generateChordPdf(
        song({ chordpro: `{comment: V}\n${zeile}` }),
        { ...KAPO, ohneKapo: ohneKapo as never },
        d,
      );
      return ys.size;
    };
    expect(zeilen(AN)).toBeGreaterThan(zeilen());
  });

  it('der klingende Akkord bekommt seine Farbe, „Kleiner“ eine kleinere Schrift', () => {
    const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const farben: string[] = [];
    const groessen: number[] = [];
    vi.spyOn(d, 'setTextColor').mockImplementation(((...f: number[]) => {
      farben.push(f.join(','));
      return d;
    }) as typeof d.setTextColor);
    const echtGroesse = d.setFontSize.bind(d);
    vi.spyOn(d, 'setFontSize').mockImplementation((n: number) => {
      groessen.push(n);
      return echtGroesse(n);
    });
    generateChordPdf(lied(), { ...KAPO, fontPt: 20, ohneKapo: { ...AN, klein: true } }, d);
    expect(farben).toContain('21,93,252');
    expect(groessen.some((g) => Math.abs(g - 19 * 0.72) < 0.01)).toBe(true);
  });

  it('eine eigene Farbe: auf ihrem Blatt genau so, auf dem anderen (z. B. im hellen Teilen-PDF) lesbar gemacht', () => {
    const geschriebeneFarben = (o: Partial<Parameters<typeof generateChordPdf>[1]>) => {
      const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const farben: string[] = [];
      vi.spyOn(d, 'setTextColor').mockImplementation(((...f: number[]) => {
        farben.push(f.join(','));
        return d;
      }) as typeof d.setTextColor);
      generateChordPdf(lied(), { ...KAPO, ...o }, d);
      return farben;
    };
    const gelb = { id: 'e1', hex: '#ffd21e', dunkel: true };
    expect(geschriebeneFarben({ dunkel: true, ohneKapo: { ...AN, farbe: gelb } })).toContain(
      '255,210,30',
    );
    const hell = geschriebeneFarben({ ohneKapo: { ...AN, farbe: gelb } });
    expect(hell).not.toContain('255,210,30');
    expect(hell).toContain(farbeRgb(gelb, false).join(','));
  });
});

/**
 * **Farben je Textart** (OS4, „Größen und Farben“): Titel, Angaben, Teil-Überschrift, Akkorde und Liedtext je in ihrer
 * Farbe – und nur Farben: Satz und Lage-Stempel bleiben, Anmerkungen verrutschen nicht.
 */
describe('generateChordPdf – Farben je Textart (OS4)', () => {
  const LIED = song({
    title: 'Morgenlicht',
    author: 'Mia K.',
    targetKey: 'G',
    chordpro:
      '{comment: Vers 1}\n[G]Hier steht die [D]erste Zeile\n{comment: Chorus}\n[C]Zeile drei',
  });
  /** Welcher Text in welcher Farbe geschrieben wurde. */
  function textFarben(opts: Parameters<typeof generateChordPdf>[1]) {
    const d = new jsPDF({ unit: 'mm', format: 'a4' });
    let farbe = '';
    const paare: [string, string][] = [];
    const echtFarbe = d.setTextColor.bind(d);
    vi.spyOn(d, 'setTextColor').mockImplementation(((...f: number[]) => {
      farbe = f.join(',');
      return echtFarbe(...(f as [number, number, number]));
    }) as typeof d.setTextColor);
    const echtText = d.text.bind(d);
    vi.spyOn(d, 'text').mockImplementation(((t: string | string[], ...rest: unknown[]) => {
      paare.push([String(t).trim(), farbe]);
      return (echtText as (...a: unknown[]) => jsPDF)(t, ...rest);
    }) as typeof d.text);
    generateChordPdf(LIED, opts, d);
    return (stueck: string) => paare.filter(([t]) => t.includes(stueck)).map(([, f]) => f);
  }
  const rgb = (f: Parameters<typeof farbeRgb>[0], dunkel = false) => farbeRgb(f, dunkel).join(',');

  it('jede Textart in ihrer Farbe', () => {
    const farbeVon = textFarben({
      farben: { titel: 'Rot', angaben: 'Grün', teil: 'Violett', akkorde: 'Blau', text: 'Orange' },
    });
    expect(farbeVon('Morgenlicht')).toEqual([rgb('Rot')]);
    expect(new Set(farbeVon('Tonart G'))).toEqual(new Set([rgb('Grün')]));
    expect(new Set(farbeVon('Mia K.'))).toEqual(new Set([rgb('Grün')]));
    expect(farbeVon('VERS 1')).toEqual([rgb('Violett')]);
    expect(farbeVon('erste')).toEqual([rgb('Orange')]);
    expect(new Set(farbeVon('D'))).toContain(rgb('Blau'));
  });

  it('ohne Farbe einer Textart bleibt sie wie heute – auch auf dem dunklen Blatt', () => {
    const hell = textFarben({ farben: { akkorde: 'Blau' } });
    expect(hell('Morgenlicht')).toEqual(['20,17,15']);
    expect(hell('erste')).toEqual(['20,17,15']);
    expect(hell('Mia K.')).toEqual(['69,85,108']); // Autor gedämpft wie bisher
    const dunkel = textFarben({ dunkel: true, farben: { akkorde: 'Blau' } });
    expect(dunkel('erste')).toEqual(['255,255,255']);
    expect(new Set(dunkel('D'))).toContain(rgb('Blau', true));
  });

  it('ändert nur Farben: Satzplan, Rollenhöhe und Lage-Stempel wie ohne', () => {
    const farben = { titel: 'Rot', teil: 'Blau', akkorde: 'Grün', text: 'Grau' } as const;
    expect(satzplaene(LIED, { farben })).toEqual(satzplaene(LIED, {}));
    expect(rollenHoehe(LIED, { farben })).toBe(rollenHoehe(LIED, {}));
    expect(lageStempel({ farben }, 'x')).toBe(lageStempel({}, 'x'));
  });
});

describe('generateChordPdf – Größen und Augen je Textart (OS4)', () => {
  const LIED = song({
    title: 'Morgenlicht',
    author: 'Mia K.',
    targetKey: 'G',
    chordpro:
      '{comment: Vers 1}\n[G]Hier steht die [D]erste Zeile\n{comment: Chorus}\n[C]Zeile drei',
  });
  /** Welcher Text in welcher Größe (pt) geschrieben wurde. */
  function textGroessen(opts: Parameters<typeof generateChordPdf>[1]) {
    const d = new jsPDF({ unit: 'mm', format: 'a4' });
    const paare: [string, number][] = [];
    const echtText = d.text.bind(d);
    vi.spyOn(d, 'text').mockImplementation(((t: string | string[], ...rest: unknown[]) => {
      paare.push([String(t).trim(), d.getFontSize()]);
      return (echtText as (...a: unknown[]) => jsPDF)(t, ...rest);
    }) as typeof d.text);
    generateChordPdf(LIED, opts, d);
    return (stueck: string) => paare.filter(([t]) => t.includes(stueck)).map(([, g]) => g);
  }

  it('jede Textart in ihrer Größe, ohne eigene Werte wie heute', () => {
    const heute = textGroessen({ fontPt: 12 });
    expect(heute('Morgenlicht')).toEqual([18]);
    expect(heute('VERS 1')).toEqual([12]);
    const gross = textGroessen({
      fontPt: 12,
      groessen: { titel: 24, angaben: 14, teil: 16, akkorde: 15 },
    });
    expect(gross('Morgenlicht')).toEqual([24]);
    expect(new Set(gross('Tonart G'))).toEqual(new Set([14]));
    expect(gross('VERS 1')).toEqual([16]);
    expect(gross('erste')).toEqual([12]);
    expect(new Set(gross('D'))).toContain(15);
  });

  it('Augen: Angaben bzw. Teil-Überschrift fallen weg, der Name des Teils bleibt im Satzplan', () => {
    const ohne = textGroessen({ ausblenden: { angaben: true, teil: true } });
    expect(ohne('Tonart G')).toEqual([]);
    expect(ohne('Mia K.')).toEqual([]);
    expect(ohne('VERS 1')).toEqual([]);
    expect(ohne('erste').length).toBeGreaterThan(0);
    const plan = satzplaene(LIED, { ausblenden: { teil: true } });
    expect(JSON.stringify(plan)).toContain('Vers 1');
  });

  it('Größen und Augen verschieben den Satz – der Lage-Stempel ändert sich; ohne bleibt er gleich', () => {
    expect(lageStempel({ groessen: { titel: 24 } }, 'x')).not.toBe(lageStempel({}, 'x'));
    expect(lageStempel({ ausblenden: { teil: true } }, 'x')).not.toBe(lageStempel({}, 'x'));
    expect(lageStempel({ groessen: undefined, ausblenden: undefined }, 'x')).toBe(
      lageStempel({}, 'x'),
    );
    expect(satzplaene(LIED, { ausblenden: { teil: true } })).not.toEqual(satzplaene(LIED, {}));
    expect(satzplaene(LIED, { groessen: { akkorde: 20 } })).not.toEqual(satzplaene(LIED, {}));
  });
});

describe('Editor-Vorschau: „Tonart A (Original G)“ im Kopf', () => {
  const LANG = 'Reuben Morgan, Ben Fielding, Jason Ingram, Matt Crocker, Scott Ligertwood';
  const LIED = song({
    chordpro: '{key: G}\n[G]Zeile',
    originalKey: 'G',
    targetKey: 'G',
    author: LANG,
    bpm: 72,
    timeSig: '4/4',
  });
  const LOGO =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const VORSCHAU = { semitones: 2, displayKey: 'A', originalImKopf: 'G', logo: LOGO } as const;

  /** Die Schriftgröße beim Schreiben des Autors. */
  function autorSatz(opts: Parameters<typeof generateChordPdf>[1]): { text: string; pt: number } {
    const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    let treffer = { text: '', pt: 0 };
    const echt = d.text.bind(d);
    vi.spyOn(d, 'text').mockImplementation(((t: string, ...rest: unknown[]) => {
      if (String(t).startsWith('Reuben')) treffer = { text: t, pt: d.getFontSize() };
      return (echt as (...a: unknown[]) => jsPDF)(t, ...rest);
    }) as typeof d.text);
    generateChordPdf(LIED, opts, d);
    return treffer;
  }

  it('nennt neue Tonart und Original; ohne die Option steht nur die Tonart', () => {
    expect(kopfAngaben(LIED, { displayKey: 'A', originalImKopf: 'G' })[0]).toBe(
      'Tonart A (Original G)',
    );
    expect(kopfAngaben(LIED, { displayKey: 'A' })[0]).toBe('Tonart A');
    expect(kopfAngaben(LIED, {})[0]).toBe('Tonart G');
  });

  it('der Kapo rechnet weiter mit der reinen Tonart', () => {
    expect(kopfAngaben(LIED, { displayKey: 'A', originalImKopf: 'G', kapo: 2 })[1]).toBe(
      'Kapo 2 (G)',
    );
  });

  it('langer Autor: die Zeile wird etwas kleiner, der Autor bleibt ganz', () => {
    const mit = autorSatz(VORSCHAU);
    const ohne = autorSatz({ semitones: 2, displayKey: 'A', logo: LOGO });
    expect(ohne.text).toBe(LANG);
    expect(mit.text).toBe(LANG);
    expect(mit.pt).toBeLessThan(ohne.pt);
    expect(mit.pt).toBeGreaterThanOrEqual(ohne.pt * 0.8);
  });

  it('noch längerer Autor: nicht kleiner als 80 %, dann „…“', () => {
    const lang = song({ ...LIED, chordpro: LIED.chordpro!, author: `${LANG}, ${LANG}` });
    const d = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const texte: { t: string; pt: number }[] = [];
    const echt = d.text.bind(d);
    vi.spyOn(d, 'text').mockImplementation(((t: string, ...rest: unknown[]) => {
      texte.push({ t: String(t), pt: d.getFontSize() });
      return (echt as (...a: unknown[]) => jsPDF)(t, ...rest);
    }) as typeof d.text);
    generateChordPdf(lang, VORSCHAU, d);
    const autor = texte.find((x) => x.t.startsWith('Reuben'))!;
    expect(autor.t.endsWith('…')).toBe(true);
    expect(autor.pt).toBeCloseTo(9 * 0.8, 5);
  });

  it('die Option ändert weder Satz noch Lage-Stempel', () => {
    const ohne = { semitones: 2, displayKey: 'A', logo: LOGO };
    expect(satzplaene(LIED, VORSCHAU)).toEqual(satzplaene(LIED, ohne));
    expect(lageStempel(VORSCHAU, 'x')).toBe(lageStempel(ohne, 'x'));
  });
});
