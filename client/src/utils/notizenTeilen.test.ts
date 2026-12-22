// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { AnnotationText, SetlistSong } from '@shared/types/index';
import { ANNO_DRAW_NS, songPageKey } from '@shared/keys/index';
import { satzplaene, type ChordPdfOptions } from '@ui/lied/chordPdf';
import { textZuAnker, type Satzplan, type Stueck } from '@ui/lied/rollenAbbildung';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import { textSchluessel } from './annotationKeys';
import { texteDerSeite } from './anmerkungsEbene';
import { fremdeTexte } from './teilQuellen';
import type { StreamOwner } from './streamCompose';
import { VIEW_NS } from '../services/teamNotes';

/**
 * **Notizen am Teil beim Teilen und bei Team-Notizen** (OSN N6) – gegen ECHTE Sätze. Jeder Fall „am Teil“ hat seine
 * Gegenprobe: ohne Anker stünde die Notiz woanders.
 */
function lied(chordpro: string): SetlistSong {
  return {
    id: 1,
    arrangementId: 7,
    arrangementName: 'Standard',
    arrangementCount: 1,
    title: 'T',
    author: '',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    timeSig: null,
    ccli: null,
    versions: [],
    documents: [],
    chordpro,
  };
}
const teil = (name: string, zeilen: number) =>
  `{comment: ${name}}\n${Array.from({ length: zeilen }, (_, i) => `[C]Zeile ${i + 1} mit [G]etwas Text dazu`).join('\n')}`;
const SECHS = lied(Array.from({ length: 6 }, (_, n) => teil(`Vers ${n + 1}`, 8)).join('\n'));
const MIT_ABLAUF = lied(
  [
    '{flow: Vers 1, Chorus, Vers 2, Chorus, Bridge, Chorus}',
    teil('Vers 1', 3),
    teil('Chorus', 3),
    teil('Vers 2', 3),
    teil('Bridge', 3),
  ].join('\n'),
);
const a4 = (song: SetlistSong, opts: ChordPdfOptions = {}) => satzplaene(song, opts).a4;
const stelleIn = (s: Stueck) => ({
  seite: s.seite,
  fx: (s.x + 20) / PAGE_W,
  fy: (s.y0 + 0.5 * (s.y1 - s.y0)) / PAGE_H,
});
function notiz(
  id: number,
  plan: Satzplan,
  st: { seite: number; fx: number; fy: number },
  lage: string | null,
): AnnotationText {
  const t: AnnotationText = { id, fx: st.fx, fy: st.fy, text: `N${id}`, color: '#f00', sizeCqh: 2 };
  return lage === null ? t : { ...t, anker: textZuAnker(plan, st.seite, st.fx, st.fy, lage)! };
}

/** Eine Akkord-Seite des geteilten PDFs (wie `ablaufPdf` sie baut). */
const seite = (satz: Satzplan, lage: string, localPage: number): StreamOwner => ({
  songIdx: 0,
  songId: 1,
  localPage,
  kind: 'chord',
  versionKey: 'original',
  arrangementId: 7,
  satz,
  lage,
});
const eigenKey = (p: number, lyr = false) => ANNO_DRAW_NS + songPageKey(1, 'original', lyr, p, 7);
const fremdKey = (p: number) => VIEW_NS + songPageKey(1, 'original', false, p, 7);
const ablegen = (key: string, texte: AnnotationText[]) =>
  localStorage.setItem(textSchluessel(key), JSON.stringify(texte));
const ids = (l: AnnotationText[]) => l.map((t) => t.id);

afterEach(() => localStorage.clear());

// Ein Teil, der auf Seite 1 stand und mit größerer Schrift auf eine spätere Seite rutscht.
const alt = a4(SECHS);
const gross = a4(SECHS, { fontPt: 16 });
const wandert = alt.stuecke.find(
  (s) => s.seite === 0 && gross.stuecke.find((g) => g.original === s.original)!.seite > 0,
)!;
const st = stelleIn(wandert);
const neuSeite = gross.stuecke.find((s) => s.original === wandert.original)!.seite;

describe('Als PDF teilen: texteDerSeite', () => {
  it('größere Schrift: die Notiz steht im PDF auf der Seite ihres Teils', () => {
    expect(neuSeite).not.toBe(st.seite); // sonst bewiese der Fall nichts
    ablegen(eigenKey(st.seite), [notiz(1, alt, st, 'L1'), notiz(2, alt, st, null)]);
    // Die verankerte wandert mit, die ohne Anker bleibt (Gegenprobe) – wie im Liedblatt.
    expect(ids(texteDerSeite(seite(gross, 'L2', neuSeite), false))).toEqual([1]);
    expect(ids(texteDerSeite(seite(gross, 'L2', st.seite), false))).toEqual([2]);
  });

  it('gleicher Stempel: fx/fy bitgleich – das PDF zeigt, was man gezeichnet hat', () => {
    const t = { ...notiz(1, alt, st, 'L1'), fx: st.fx + 0.013 };
    ablegen(eigenKey(st.seite), [t]);
    const [a] = texteDerSeite(seite(alt, 'L1', st.seite), false);
    expect([a.fx, a.fy]).toEqual([t.fx, t.fy]);
  });

  it('eine verankerte Notiz aus „Nur Text“ steht auch im Blatt mit Akkorden; ohne Anker nicht', () => {
    ablegen(eigenKey(st.seite, true), [notiz(1, alt, st, 'L9'), notiz(2, alt, st, null)]);
    expect(ids(texteDerSeite(seite(gross, 'L2', neuSeite), false))).toEqual([1]);
    expect(ids(texteDerSeite(seite(gross, 'L2', st.seite), false))).toEqual([]);
  });

  it('„bei jedem Chorus“: im PDF an jedem Chorus', () => {
    const plan = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const choruse = plan.stuecke.filter((s) => s.original === 1);
    expect(choruse.length).toBe(3);
    const t0 = notiz(5, plan, stelleIn(choruse[1]), 'L1');
    ablegen(eigenKey(choruse[1].seite), [
      { ...t0, anker: { ...t0.anker!, jedeWiederholung: true } },
    ]);
    const alle = Array.from({ length: plan.seiten }, (_, p) =>
      texteDerSeite(seite(plan, 'L1', p), false),
    ).flat();
    expect(alle).toHaveLength(3);
    // Gegenprobe: ohne den Schalter nur einmal
    ablegen(eigenKey(choruse[1].seite), [t0]);
    expect(
      Array.from({ length: plan.seiten }, (_, p) =>
        texteDerSeite(seite(plan, 'L1', p), false),
      ).flat(),
    ).toHaveLength(1);
  });

  it('ein geschrumpftes Lied: Notizen unter einer Seite, die es nicht mehr gibt, kommen trotzdem mit', () => {
    const letzte = alt.stuecke[alt.stuecke.length - 1];
    const klein = a4(SECHS, { fontPt: 7, cols: 2 });
    expect(klein.seiten).toBeLessThanOrEqual(letzte.seite);
    ablegen(eigenKey(letzte.seite), [notiz(1, alt, stelleIn(letzte), 'L1')]);
    const hier = klein.stuecke.find((s) => s.original === letzte.original)!.seite;
    expect(ids(texteDerSeite(seite(klein, 'L2', hier), false))).toEqual([1]);
  });

  it('ohne Satzplan (Dokument-Seite): die Texte unter ihrem Schlüssel, wie bisher', () => {
    ablegen(eigenKey(0), [notiz(1, alt, st, 'L1')]);
    const { satz: _s, lage: _l, ...ohne } = seite(alt, 'L1', 0);
    expect(ids(texteDerSeite(ohne, false))).toEqual([1]);
  });
});

describe('Team-Notizen ansehen: fremdeTexte', () => {
  it('eine verankerte fremde Notiz steht an ihrem Teil, auch wenn sie auf einer anderen Seite liegt', () => {
    ablegen(fremdKey(st.seite), [notiz(1, alt, st, 'L1'), notiz(2, alt, st, null)]);
    const z = (p: number) => ({ satz: gross, lage: 'L2', seite: p });
    expect(ids(fremdeTexte(fremdKey(neuSeite), z(neuSeite)))).toEqual([1]);
    // Gegenprobe: ohne Anker an ihrer Stelle auf ihrer Seite
    expect(ids(fremdeTexte(fremdKey(st.seite), z(st.seite)))).toEqual([2]);
  });

  it('gleicher Stempel: bitgleich an fx/fy; ohne Lage roh wie bisher', () => {
    const t = { ...notiz(1, alt, st, 'L1'), fx: st.fx + 0.013 };
    ablegen(fremdKey(st.seite), [t]);
    const [a] = fremdeTexte(fremdKey(st.seite), { satz: alt, lage: 'L1', seite: st.seite });
    expect([a.fx, a.fy]).toEqual([t.fx, t.fy]);
    expect(fremdeTexte(fremdKey(st.seite), null)).toEqual([t]);
    expect(fremdeTexte(null, { satz: alt, lage: 'L1', seite: 0 })).toEqual([]);
  });

  it('die eigenen Notizen mischen sich nicht in die fremden', () => {
    ablegen(eigenKey(st.seite), [notiz(9, alt, st, 'L1')]);
    expect(fremdeTexte(fremdKey(st.seite), { satz: alt, lage: 'L1', seite: st.seite })).toEqual([]);
  });
});
