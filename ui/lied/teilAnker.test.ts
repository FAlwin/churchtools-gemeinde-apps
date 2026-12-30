// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { lageStempel, satzplaene, type ChordPdfOptions } from './chordPdf';
import { ankerZuText, textZuAnker, type Satzplan, type Stueck } from './rollenAbbildung';
import { PAGE_H, PAGE_W } from './blattMasse';
import { OHNE_KAPO_VORGABE } from './ohneKapo';
import type { SetlistSong } from '@shared/types/index';

/**
 * Teil-Anker (OSN – „Notizen am Teil“): gerechnet wird gegen ECHTE Sätze (`satzplaene` aus dem Blatt), nicht gegen
 * ausgedachte Zahlen. Jeder Fall, in dem die Notiz am Teil bleiben soll, hat eine Gegenprobe: Mit `fx`/`fy` allein
 * stünde sie im neuen Satz an einem anderen Teil – sonst bewiese der Fall nichts.
 */
function lied(chordpro: string): SetlistSong {
  return {
    id: 1,
    arrangementId: 1,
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

/** Sechs Teile à acht Zeilen – passt nicht auf eine Seite. */
const SECHS = lied(Array.from({ length: 6 }, (_, n) => teil(`Vers ${n + 1}`, 8)).join('\n'));

/** Ein Lied mit Ablauf, in dem der Chorus (Original-Index 1) dreimal vorkommt. */
const MIT_ABLAUF = lied(
  [
    '{flow: Vers 1, Chorus, Vers 2, Chorus, Bridge, Chorus}',
    teil('Vers 1', 4),
    teil('Chorus', 4),
    teil('Vers 2', 4),
    teil('Bridge', 4),
  ].join('\n'),
);

/** Das Stück, in dem eine Stelle einer Seite liegt (oder `undefined` in einer Lücke). */
function stueckBei(a4: Satzplan, seite: number, fx: number, fy: number): Stueck | undefined {
  const x = fx * PAGE_W;
  const y = fy * PAGE_H;
  return a4.stuecke.find(
    (s) => s.seite === seite && y >= s.y0 && y < s.y1 && x >= s.x - 4 && x < s.x + 90,
  );
}

/** Eine Stelle mitten in einem Stück: `anteil` seiner Höhe, 20 mm rechts vom Spaltenrand. */
function stelleIn(s: Stueck, anteil = 0.5) {
  return { seite: s.seite, fx: (s.x + 20) / PAGE_W, fy: (s.y0 + anteil * (s.y1 - s.y0)) / PAGE_H };
}

const a4 = (song: SetlistSong, opts: ChordPdfOptions = {}) => satzplaene(song, opts).a4;

describe('Satzplan: Teil im Original und Vorkommen je Stück', () => {
  it('ohne Ablauf: original = Stelle im Text, jedes Vorkommen 0', () => {
    const plan = a4(SECHS);
    expect(new Set(plan.stuecke.map((s) => s.original))).toEqual(new Set([0, 1, 2, 3, 4, 5]));
    expect(plan.stuecke.every((s) => s.vorkommen === 0 && s.original === s.teil)).toBe(true);
  });

  it('„gesungen“: der Chorus zählt seine Vorkommen 0, 1, 2 und behält seinen Original-Index', () => {
    const plan = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const chorus = plan.stuecke.filter((s) => s.original === 1);
    expect([...new Set(chorus.map((s) => s.vorkommen))]).toEqual([0, 1, 2]);
    // Gegenprobe: die Flow-Stelle ist eine andere als der Original-Index
    expect(new Set(chorus.map((s) => s.teil))).toEqual(new Set([1, 3, 5]));
  });
});

describe('textZuAnker / ankerZuText – derselbe Satz', () => {
  it('hin und zurück steht jede Stelle in jedem Teil wieder genau da (1 und 2 Spalten)', () => {
    for (const cols of [1, 2] as const) {
      const plan = a4(SECHS, { cols });
      for (const s of plan.stuecke) {
        const p = stelleIn(s, 0.3);
        const anker = textZuAnker(plan, p.seite, p.fx, p.fy, 'x')!;
        expect(anker.teil).toBe(s.original);
        const [zurueck] = ankerZuText(plan, anker);
        expect(zurueck.seite).toBe(p.seite);
        expect(zurueck.fx).toBeCloseTo(p.fx, 6);
        expect(zurueck.fy).toBeCloseTo(p.fy, 6);
      }
    }
  });

  it('Titelkopf: teil −1, bleibt oben auf Seite 1', () => {
    const plan = a4(SECHS);
    const fy = (plan.kopfEnde * 0.5) / PAGE_H;
    const anker = textZuAnker(plan, 0, 0.8, fy, 'x')!;
    expect(anker.teil).toBe(-1);
    const groesser = a4(SECHS, { fontPt: 18 });
    const [st] = ankerZuText(groesser, anker);
    expect(st.seite).toBe(0);
    expect(st.fx).toBeCloseTo(0.8, 6);
    expect(st.fy * PAGE_H).toBeLessThan(groesser.kopfEnde);
  });

  it('Lücke unter einem Teil gehört zu seinem Ende (dy > 1) und steht wieder darunter', () => {
    const plan = a4(SECHS);
    // Unter dem letzten Stück der ersten Seite bis zum Seitenende ist Platz.
    const letztes = plan.stuecke.filter((s) => s.seite === 0).at(-1)!;
    const fy = (letztes.y1 + 4) / PAGE_H;
    const anker = textZuAnker(plan, 0, 0.3, fy, 'x')!;
    expect(anker.teil).toBe(letztes.original);
    expect(anker.dy).toBeGreaterThan(1);
  });

  it('oberer Rand ab Seite 2: hin und zurück auf derselben Seite an derselben Stelle', () => {
    const plan = a4(SECHS);
    expect(plan.seiten).toBeGreaterThan(1);
    const p = { seite: 1, fx: 0.4, fy: 5 / PAGE_H }; // über dem ersten Teil von Seite 2
    expect(stueckBei(plan, p.seite, p.fx, p.fy)).toBeUndefined();
    const anker = textZuAnker(plan, p.seite, p.fx, p.fy, 'x')!;
    // gehört ans Ende des letzten Teils von Seite 1
    expect(anker.teil).toBe(plan.stuecke.filter((s) => s.seite === 0).at(-1)!.original);
    expect(anker.dy).toBeGreaterThan(1);
    const [z] = ankerZuText(plan, anker);
    expect(z.seite).toBe(1);
    expect(z.fx).toBeCloseTo(p.fx, 6);
    expect(z.fy).toBeCloseTo(p.fy, 6);
  });

  it('leere Spalte: hin und zurück in derselben Spalte an derselben Stelle', () => {
    // Zwei kurze Teile in zwei Spalten: die rechte Spalte bleibt leer.
    const kurz = lied([teil('Vers 1', 3), teil('Chorus', 3)].join('\n'));
    const plan = a4(kurz, { cols: 2 });
    expect(plan.stuecke.every((s) => s.spalte === 0)).toBe(true);
    const p = { seite: 0, fx: 0.75, fy: 0.5 };
    const anker = textZuAnker(plan, p.seite, p.fx, p.fy, 'x')!;
    expect(anker).toMatchObject({ teil: 1 });
    expect(anker.dy).toBeGreaterThan(1);
    const [z] = ankerZuText(plan, anker);
    expect(z.seite).toBe(0);
    expect(z.fx).toBeCloseTo(p.fx, 6);
    expect(z.fy).toBeCloseTo(p.fy, 6);
  });

  it('Lücke in einem anderen Satz: die Notiz steht hinter dem Ende ihres Teils, nicht in ihm', () => {
    const alt = a4(SECHS, { fontPt: 10 });
    const neu = a4(SECHS, { fontPt: 14 });
    const p = { seite: 1, fx: 0.4, fy: 5 / PAGE_H };
    const anker = textZuAnker(alt, p.seite, p.fx, p.fy, 'x')!;
    const [z] = ankerZuText(neu, anker);
    const ende = neu.stuecke.filter((s) => s.original === anker.teil).at(-1)!;
    const dahinter =
      z.seite > ende.seite || (z.seite === ende.seite && z.fy * PAGE_H >= ende.y1 - 1e-6);
    expect(dahinter).toBe(true);
    expect(stueckBei(neu, z.seite, z.fx, z.fy)?.original).not.toBe(anker.teil);
  });

  it('einen Teil, den es nicht mehr gibt, findet der Satz nicht: keine Stelle (dann gilt fx/fy)', () => {
    const plan = a4(SECHS);
    expect(ankerZuText(plan, { teil: 42, vorkommen: 0, dy: 0.5, dx: 0.1, lage: '' })).toEqual([]);
  });

  it('leeres Lied: kein Anker unterhalb des Kopfs', () => {
    const plan = a4(lied(''));
    expect(textZuAnker(plan, 0, 0.5, 0.9, 'x')).toBeNull();
  });
});

describe('ein anderer Satz – die Notiz bleibt am Teil', () => {
  /**
   * Notiz in einem Teil des Satzes `vorher` setzen, im Satz `nachher` auflösen: Sie muss im selben Teil stehen. Die
   * Gegenprobe zeigt, dass `fx`/`fy` allein im neuen Satz woanders hinzeigen würden.
   */
  function bleibtAmTeil(
    song: SetlistSong,
    vorher: ChordPdfOptions,
    nachher: ChordPdfOptions,
    original: number,
  ) {
    const alt = a4(song, vorher);
    const neu = a4(song, nachher);
    const s = alt.stuecke.find((x) => x.original === original)!;
    const p = stelleIn(s, 0.5);
    const anker = textZuAnker(alt, p.seite, p.fx, p.fy, 'alt')!;
    const [st] = ankerZuText(neu, anker);
    expect(stueckBei(neu, st.seite, st.fx, st.fy)?.original).toBe(original);
    // Gegenprobe: ohne Anker
    expect(stueckBei(neu, p.seite, p.fx, p.fy)?.original).not.toBe(original);
  }

  it('Schriftgröße', () => bleibtAmTeil(SECHS, { fontPt: 10 }, { fontPt: 16 }, 3));
  it('1 → 2 Spalten', () => bleibtAmTeil(SECHS, { cols: 1 }, { cols: 2 }, 4));
  it('2 → 1 Spalte', () => bleibtAmTeil(SECHS, { cols: 2 }, { cols: 1 }, 5));

  it('Ablauf „wie im Text“ → „gesungen“: Bridge (Original 3) bleibt die Bridge', () =>
    bleibtAmTeil(
      MIT_ABLAUF,
      { eigenerAblauf: 'text', fontPt: 16 },
      { eigenerAblauf: 'gesungen', fontPt: 16 },
      3,
    ));

  it('„Akkorde & Text“ → „Nur Text“ (gemeinsame Notizen, Alwin 18.12.)', () =>
    bleibtAmTeil(SECHS, { lyricsOnly: false }, { lyricsOnly: true }, 4));

  it('Höhe im Teil: die Hälfte des Teils bleibt die Hälfte, auch bei größerer Schrift', () => {
    /** Wie weit eine Stelle im Teil steht, als Anteil seiner Höhe – direkt aus den Stücken gemessen. */
    const anteil = (plan: Satzplan, seite: number, fy: number) => {
      const st = stueckBei(plan, seite, 0.2, fy)!;
      const eigene = plan.stuecke.filter((x) => x.teil === st.teil);
      const hoehe = Math.max(...eigene.map((x) => x.imTeil + x.y1 - x.y0));
      return (st.imTeil + fy * PAGE_H - st.y0) / hoehe;
    };
    const alt = a4(SECHS, { fontPt: 10 });
    const neu = a4(SECHS, { fontPt: 16 });
    const s = alt.stuecke.find((x) => x.original === 1)!;
    const p = stelleIn(s, 0.5);
    const [st] = ankerZuText(neu, textZuAnker(alt, p.seite, p.fx, p.fy, 'alt')!);
    expect(anteil(neu, st.seite, st.fy)).toBeCloseTo(anteil(alt, p.seite, p.fy), 6);
    // Gegenprobe: die Teile sind wirklich verschieden hoch, ein Abstand in mm stünde woanders
    const hoeheVon = (plan: Satzplan) =>
      Math.max(...plan.stuecke.filter((x) => x.original === 1).map((x) => x.imTeil + x.y1 - x.y0));
    expect(hoeheVon(neu)).toBeGreaterThan(hoeheVon(alt) * 1.2);
  });
});

describe('wiederholte Teile', () => {
  // In jedem Test neu (nicht beim Sammeln): Bricht das Rechnen, fällt der benannte Test statt der ganzen Datei.
  function amZweitenChorus() {
    const gesungen = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const zweiterChorus = gesungen.stuecke.find((s) => s.original === 1 && s.vorkommen === 1);
    expect(zweiterChorus).toBeDefined();
    const p = stelleIn(zweiterChorus!);
    return { gesungen, anker: textZuAnker(gesungen, p.seite, p.fx, p.fy, 'x')! };
  }

  it('am 2. Chorus: Original-Index und Vorkommen 1', () => {
    const { anker } = amZweitenChorus();
    expect(anker).toMatchObject({ teil: 1, vorkommen: 1 });
  });

  it('„nur hier“: genau eine Stelle, am 2. Chorus', () => {
    const { gesungen, anker } = amZweitenChorus();
    const st = ankerZuText(gesungen, anker);
    expect(st).toHaveLength(1);
    expect(stueckBei(gesungen, st[0].seite, st[0].fx, st[0].fy)).toMatchObject({
      original: 1,
      vorkommen: 1,
    });
  });

  it('„bei jeder Wiederholung“: an allen drei Chorus-Vorkommen', () => {
    const { gesungen, anker } = amZweitenChorus();
    const st = ankerZuText(gesungen, { ...anker, jedeWiederholung: true });
    expect(st.map((s) => stueckBei(gesungen, s.seite, s.fx, s.fy)?.vorkommen)).toEqual([0, 1, 2]);
  });

  it('„wie im Text“ zeigt den Chorus nur einmal: dann am ersten', () => {
    const { anker } = amZweitenChorus();
    const text = a4(MIT_ABLAUF, { eigenerAblauf: 'text' });
    const st = ankerZuText(text, anker);
    expect(st).toHaveLength(1);
    expect(stueckBei(text, st[0].seite, st[0].fx, st[0].fy)?.original).toBe(1);
  });
});

describe('lageStempel', () => {
  const inhalt = 'sig';
  const basis: ChordPdfOptions = { fontPt: 12, cols: 1, semitones: 0 };

  it('gleiche Eingaben, gleicher Stempel', () => {
    expect(lageStempel({ ...basis }, inhalt)).toBe(lageStempel({ ...basis }, inhalt));
  });

  it('was den Satz ändert, ändert den Stempel', () => {
    const s = lageStempel(basis, inhalt);
    const aendert: ChordPdfOptions[] = [
      { fontPt: 13 },
      { cols: 2 },
      { semitones: 2 },
      { lyricsOnly: true },
      { mitB: { griff: [0] } },
      { sectionSemitones: { 1: 2 } },
      { eigenerAblauf: 'gesungen' },
      { kapo: 2 },
      { ohneKapo: { ...OHNE_KAPO_VORGABE, stelle: 'dahinter' } },
    ];
    for (const o of aendert)
      expect(lageStempel({ ...basis, ...o }, inhalt), JSON.stringify(o)).not.toBe(s);
    expect(lageStempel(basis, 'anderer Inhalt')).not.toBe(s);
  });

  it('was nur Farbe, Logo oder Kopftext ist, ändert ihn nicht', () => {
    const s = lageStempel(basis, inhalt);
    expect(
      lageStempel(
        { ...basis, dunkel: true, logo: 'data:x', displayKey: 'D', ablaufSchrift: 'gross' },
        inhalt,
      ),
    ).toBe(s);
    const kapo = { ...basis, ohneKapo: OHNE_KAPO_VORGABE };
    expect(lageStempel({ ...kapo, ohneKapo: { ...OHNE_KAPO_VORGABE, farbe: 'Rot' } }, inhalt)).toBe(
      lageStempel(kapo, inhalt),
    );
  });

  it.each([0, 3])(
    'was nicht im Stempel steht, ändert den Satz wirklich nicht (%i Halbtöne)',
    (semitones) => {
      const satz = (o: ChordPdfOptions) =>
        JSON.stringify(satzplaene(MIT_ABLAUF, { ...basis, semitones, ...o }).a4);
      const ohne = satz({});
      for (const o of [
        { dunkel: true },
        { logo: 'data:x' },
        { displayKey: 'F#m' },
        { displayKey: 'Eb' },
        { ablaufSchrift: 'gross' as const, eigenerAblauf: 'hinweis' as const },
      ] satisfies ChordPdfOptions[]) {
        const vergleich = o.eigenerAblauf ? satz({ eigenerAblauf: o.eigenerAblauf }) : ohne;
        expect(satz(o), JSON.stringify(o)).toBe(vergleich);
      }
    },
  );

  it('Abschnitts-Transponierung: Reihenfolge und Nullen zählen nicht', () => {
    expect(lageStempel({ ...basis, sectionSemitones: { 2: 1, 0: -1, 3: 0 } }, inhalt)).toBe(
      lageStempel({ ...basis, sectionSemitones: { 0: -1, 2: 1 } }, inhalt),
    );
    expect(lageStempel({ ...basis, sectionSemitones: {} }, inhalt)).toBe(
      lageStempel(basis, inhalt),
    );
  });
});
