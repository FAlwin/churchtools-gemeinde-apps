import { describe, expect, it } from 'vitest';
import { parseChordPro, parseMetadata } from '@shared/lieder/chordpro';
import { ablaufChips, bereicheInPx, sprungZiel } from './teilFuerTeil';

/** Ein Lied mit eigenem Ablauf: Chorus wiederholt, Vers 2 nach dem ersten Chorus. */
const MIT_FLOW = `{title: Test}
{flow: Vers 1, Chorus, Vers 2, Chorus, Chorus}
{comment: Vers 1}
[G]Eins
{comment: Chorus}
[C]Refrain
{comment: Vers 2}
[D]Zwei
`;

/** Ohne Ablauf, der Chorus steht zweimal im Text. */
const OHNE_FLOW = `{comment: Vers 1}
[G]Eins
{comment: Chorus}
[C]Refrain
{comment: Vers 2}
[D]Zwei
{comment: Chorus}
[C]Refrain
`;

/** Wie das Blatt: Teile aus dem Parser, Ablauf aus den Metadaten – keine handgeschriebenen Listen. */
function chips(text: string, anzeige: 'text' | 'hinweis' | 'gesungen') {
  return ablaufChips(parseChordPro(text), parseMetadata(text).flow, anzeige);
}

describe('ablaufChips – die Ablauf-Leiste im Lied-Menü (OS5)', () => {
  it('mit eigenem Ablauf: je Eintrag ein Kürzel, Wiederholungen so oft wie gesungen', () => {
    const r = chips(MIT_FLOW, 'text');
    expect(r.eigener).toBe(true);
    expect(r.chips.map((c) => c.text)).toEqual(['V1', 'C', 'V2', 'C', 'C']);
    expect(r.chips.map((c) => c.name)).toEqual(['Vers 1', 'Chorus', 'Vers 2', 'Chorus', 'Chorus']);
  });

  it('„Wie gesungen“: die Rolle zeigt jeden Eintrag – ein Tipp springt zur Stelle im Ablauf', () => {
    expect(chips(MIT_FLOW, 'gesungen').chips.map((c) => c.teil)).toEqual([0, 1, 2, 3, 4]);
  });

  it('„Wie im Text“ und „Mit Ablaufhinweis“: die Rolle zeigt jeden Teil einmal – ein Tipp springt zum Teil im Original', () => {
    expect(chips(MIT_FLOW, 'text').chips.map((c) => c.teil)).toEqual([0, 1, 2, 1, 1]);
    expect(chips(MIT_FLOW, 'hinweis').chips.map((c) => c.teil)).toEqual([0, 1, 2, 1, 1]);
  });

  it('ohne eigenen Ablauf: die Teile wie im Text, jeder Name einmal – gleich, was gewählt ist', () => {
    for (const anzeige of ['text', 'hinweis', 'gesungen'] as const) {
      const r = chips(OHNE_FLOW, anzeige);
      expect(r.eigener).toBe(false);
      expect(r.chips.map((c) => [c.text, c.teil])).toEqual([
        ['V1', 0],
        ['C', 1],
        ['V2', 2],
      ]);
    }
  });

  it('ein vertippter Ablauf zählt nicht – wie auf dem Blatt (teileImFlow)', () => {
    const r = chips(
      MIT_FLOW.replace('{flow: Vers 1, Chorus, Vers 2, Chorus, Chorus}', '{flow: Xyz}'),
      'gesungen',
    );
    expect(r.eigener).toBe(false);
    expect(r.chips.map((c) => c.teil)).toEqual([0, 1, 2]);
  });
});

describe('sprungZiel – wohin ein Kürzel springt', () => {
  const BEREICHE = bereicheInPx([
    {
      oben: 0,
      pxProMm: 2,
      teile: [
        { teil: -1, name: '', fort: false, y0: 0, y1: 40 },
        { teil: 0, name: 'Vers 1', fort: false, y0: 40, y1: 100 },
        { teil: 0, name: 'Vers 1', fort: true, y0: 100, y1: 150 },
        { teil: 1, name: 'Chorus', fort: false, y0: 150, y1: 220 },
      ],
    },
    {
      oben: 1000,
      pxProMm: 2,
      teile: [
        { teil: -1, name: '', fort: false, y0: 0, y1: 30 },
        { teil: 1, name: 'Chorus', fort: false, y0: 30, y1: 90 },
      ],
    },
  ]);

  it('an den Anfang des Teils – nie an ein Stück hinter einem ----', () => {
    expect(sprungZiel(BEREICHE, 0, 0)).toBe(80);
    expect(sprungZiel(BEREICHE, 0, 1)).toBe(300);
  });

  it('nur auf der Seite des Lieds – derselbe Teil eines anderen Lieds zählt nicht', () => {
    expect(sprungZiel(BEREICHE, 1, 1)).toBe(1060);
  });

  it('gibt es den Teil dort nicht (Dokument, noch im Bau): kein Ziel', () => {
    expect(sprungZiel(BEREICHE, 0, 5)).toBeNull();
    expect(sprungZiel(BEREICHE, 2, 0)).toBeNull();
  });
});

describe('eigene Einträge in der Ablauf-Leiste (24.12.2026)', () => {
  const TEXT = MIT_FLOW.replace(
    '{flow: Vers 1, Chorus, Vers 2, Chorus, Chorus}',
    '{flow: Vers 1, Zwischenspiel, Chorus, Gebet, Vers 2}',
  );

  it('stehen an ihrer Stelle, haben kein Ziel – und verschieben die Ziele dahinter nicht', () => {
    const r = chips(TEXT, 'gesungen');
    expect(r.chips.map((c) => [c.text, c.name, c.teil])).toEqual([
      ['V1', 'Vers 1', 0],
      ['Zw', 'Zwischenspiel', null],
      ['C', 'Chorus', 1],
      ['Gebet', 'Gebet', null],
      ['V2', 'Vers 2', 2],
    ]);
    expect(chips(TEXT, 'text').chips.map((c) => c.teil)).toEqual([0, null, 1, null, 2]);
  });
});
