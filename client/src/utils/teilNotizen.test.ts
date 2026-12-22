// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import type { AnnotationText, SetlistSong } from '@shared/types/index';
import { satzplaene, type ChordPdfOptions } from '@ui/lied/chordPdf';
import { textZuAnker, type Satzplan, type Stueck } from '@ui/lied/rollenAbbildung';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import { parseChordPro } from '@shared/lieder/chordpro';
import {
  aenderungen,
  beiJedem,
  festmachen,
  verteilen,
  verteilenAufRolle,
  wiederholungFuer,
  type Seitenlage,
  type TextQuelle,
} from './teilNotizen';

/**
 * Notizen am Teil beim Blättern (OSN N3) – gegen ECHTE Sätze. Jeder Fall „bleibt am Teil“ hat seine Gegenprobe: ohne
 * Anker (oder mit gleichem Stempel) stünde die Notiz woanders.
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
const stelleIn = (s: Stueck, anteil = 0.5) => ({
  seite: s.seite,
  fx: (s.x + 20) / PAGE_W,
  fy: (s.y0 + anteil * (s.y1 - s.y0)) / PAGE_H,
});
const key = (seite: number, lyr = false) => `song1${lyr ? '_lyr' : ''}_${seite}`;

/** Eine Notiz an einer Stelle, verankert mit `lage` (oder ohne Anker). */
function notiz(
  id: number,
  plan: Satzplan,
  st: { seite: number; fx: number; fy: number },
  lage: string | null,
): AnnotationText {
  const t: AnnotationText = { id, fx: st.fx, fy: st.fy, text: `N${id}`, color: '#f00', sizeCqh: 2 };
  if (lage === null) return t;
  return { ...t, anker: textZuAnker(plan, st.seite, st.fx, st.fy, lage)! };
}
const quelle = (seite: number, texte: AnnotationText[], eigeneEbene = true): TextQuelle => ({
  key: key(seite, !eigeneEbene),
  seite,
  eigeneEbene,
  texte,
});
const anwenden = (
  m: Map<string, (l: AnnotationText[]) => AnnotationText[]>,
  k: string,
  l: AnnotationText[],
) => (m.get(k) ?? ((x) => x))(l);
const lageVon = (satz: Satzplan, lage: string, seite: number): Seitenlage => ({
  satz,
  lage,
  seite,
});

describe('verteilen', () => {
  const alt = a4(SECHS);
  const gross = a4(SECHS, { fontPt: 16 });
  const vers3 = alt.stuecke.find((s) => s.original === 2)!;
  const stelle = stelleIn(vers3);

  it('gleicher Stempel: fx/fy unverändert, bitgleich – auch wenn der Anker etwas anderes sagte', () => {
    const t = { ...notiz(1, alt, stelle, 'L1'), fx: stelle.fx + 0.013 };
    const [a] = verteilen([quelle(stelle.seite, [t])], lageVon(alt, 'L1', stelle.seite), null);
    expect(a.fx).toBe(t.fx);
    expect(a.fy).toBe(t.fy);
    // Gegenprobe: mit anderem Stempel gilt der Anker, nicht fx
    const [b] = verteilen([quelle(stelle.seite, [t])], lageVon(alt, 'L2', stelle.seite), null);
    expect(b.fx).not.toBe(t.fx);
  });

  it('größere Schrift: die Notiz steht auf der Seite, auf der ihr Teil jetzt steht', () => {
    // Ein Teil, der auf Seite 1 stand und mit größerer Schrift auf eine spätere Seite rutscht.
    const v5 = alt.stuecke.find(
      (s) => s.seite === 0 && gross.stuecke.find((g) => g.original === s.original)!.seite > 0,
    )!;
    const st = stelleIn(v5);
    const t = notiz(1, alt, st, 'L1');
    const neuSeite = gross.stuecke.find((s) => s.original === v5.original)!.seite;
    expect(neuSeite).not.toBe(st.seite); // sonst bewiese der Fall nichts
    const qs = [quelle(st.seite, [t])];
    expect(verteilen(qs, lageVon(gross, 'L2', neuSeite), null)).toHaveLength(1);
    expect(verteilen(qs, lageVon(gross, 'L2', st.seite), null)).toHaveLength(0);
    // Gegenprobe: ohne Anker bliebe sie auf ihrer Seite
    const ohne = [quelle(st.seite, [notiz(2, alt, st, null)])];
    expect(verteilen(ohne, lageVon(gross, 'L2', st.seite), null)).toHaveLength(1);
    expect(verteilen(ohne, lageVon(gross, 'L2', neuSeite), null)).toHaveLength(0);
  });

  it('ein geschrumpftes Lied findet Notizen auch unter einer Seite, die es nicht mehr gibt', () => {
    const letzte = alt.stuecke[alt.stuecke.length - 1];
    expect(letzte.seite).toBeGreaterThan(0);
    const t = notiz(1, alt, stelleIn(letzte), 'L1');
    const klein = a4(SECHS, { fontPt: 7, cols: 2 });
    expect(klein.seiten).toBeLessThanOrEqual(letzte.seite);
    const hier = klein.stuecke.find((s) => s.original === letzte.original)!.seite;
    expect(verteilen([quelle(letzte.seite, [t])], lageVon(klein, 'L2', hier), null)).toHaveLength(
      1,
    );
  });

  it('„bei jeder Wiederholung“: an jedem Vorkommen, mit eigener id; sonst nur einmal', () => {
    const plan = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const ch2 = plan.stuecke.find((s) => s.original === 1 && s.vorkommen === 1)!;
    const t = notiz(5, plan, stelleIn(ch2), 'L1');
    const alleSeiten = (tt: AnnotationText) =>
      [...Array(plan.seiten).keys()].flatMap((p) =>
        verteilen([quelle(ch2.seite, [tt])], lageVon(plan, 'L1', p), null),
      );
    expect(alleSeiten(t)).toHaveLength(1);
    const jede = { ...t, anker: { ...t.anker!, jedeWiederholung: true } };
    const drei = alleSeiten(jede);
    expect(drei).toHaveLength(3);
    expect(new Set(drei.map((a) => a.id)).size).toBe(3);
    expect(drei.filter((a) => !a.kopie)).toHaveLength(1);
    // Das gespeicherte Vorkommen steht an fx/fy (Stempel gleich)
    expect(drei.find((a) => !a.kopie)!.fx).toBe(t.fx);
  });

  it('Teil gibt es nicht mehr: bleibt auf der Herkunftsseite – aber nur in der eigenen Ebene', () => {
    const t = {
      ...notiz(1, alt, stelle, 'L1'),
      anker: { ...notiz(1, alt, stelle, 'L1').anker!, teil: 99 },
    };
    expect(
      verteilen([quelle(stelle.seite, [t])], lageVon(alt, 'L2', stelle.seite), null),
    ).toHaveLength(1);
    expect(
      verteilen([quelle(stelle.seite, [t], false)], lageVon(alt, 'L2', stelle.seite), null),
    ).toHaveLength(0);
  });

  it('andere Darstellung: nur mit Anker zu sehen (Entscheidung 3 + 8)', () => {
    const nurText = a4(SECHS, { lyricsOnly: true });
    const mit = notiz(1, alt, stelle, 'L1');
    const ohne = notiz(2, alt, stelle, null);
    const ziel = nurText.stuecke.find((s) => s.original === 2)!.seite;
    const out = verteilen(
      [quelle(stelle.seite, [mit, ohne], false)],
      lageVon(nurText, 'L9', ziel),
      null,
    );
    expect(out.map((a) => a.quelle.id)).toEqual([1]);
  });

  it('ohne Lage (Dokument): genau die Texte des eigenen Schlüssels, wie bisher', () => {
    const t = notiz(1, alt, stelle, null);
    expect(
      verteilen([quelle(0, [t]), quelle(1, [{ ...t, id: 2 }])], null, key(0)).map((a) => a.id),
    ).toEqual([1]);
  });

  it('liest nur – die Quellen bleiben unverändert', () => {
    const qs = [quelle(stelle.seite, [notiz(1, alt, stelle, 'L1')])];
    const vorher = JSON.stringify(qs);
    verteilen(qs, lageVon(gross, 'L2', 0), null);
    expect(JSON.stringify(qs)).toBe(vorher);
  });
});

describe('aenderungen', () => {
  const alt = a4(SECHS);
  const gross = a4(SECHS, { fontPt: 16 });
  /** Eine Notiz, die durch größere Schrift von ihrer Herkunftsseite gewandert ist. */
  function gewandert() {
    const v = alt.stuecke.find((s) => s.original === 4)!;
    const st = stelleIn(v);
    const t = notiz(1, alt, st, 'L1');
    const hier = gross.stuecke.find((s) => s.original === 4)!.seite;
    const ziel = lageVon(gross, 'L2', hier);
    const [a] = verteilen([quelle(st.seite, [t])], ziel, null);
    return { t, a, ziel, herkunft: st.seite };
  }

  it('gewanderte Notiz verschoben: neuer Anker mit leerem Stempel, fx/fy der Herkunft bleiben, Schlüssel = Herkunft', () => {
    const { t, a, ziel, herkunft } = gewandert();
    expect(ziel.seite).not.toBe(herkunft);
    const m = aenderungen([a], [{ ...a, fy: a.fy + 0.02 }], ziel, key(ziel.seite));
    expect([...m.keys()]).toEqual([key(herkunft)]);
    const [neu] = anwenden(m, key(herkunft), [t]);
    expect(neu.fx).toBe(t.fx);
    expect(neu.fy).toBe(t.fy);
    expect(neu.anker!.lage).toBe('');
    expect(neu.anker!.dy).not.toBeCloseTo(t.anker!.dy, 4);
    // …und steht danach dort, wo sie hingeschoben wurde
    const [b] = verteilen([quelle(herkunft, [neu])], ziel, null);
    expect(b.fy).toBeCloseTo(a.fy + 0.02, 4);
  });

  it('auf der Herkunftsseite verschoben: fx/fy neu, Stempel = jetzige Lage', () => {
    const st = stelleIn(alt.stuecke[1]);
    const t = notiz(1, alt, st, 'L1');
    const ziel = lageVon(alt, 'L1', st.seite);
    const [a] = verteilen([quelle(st.seite, [t])], ziel, null);
    const m = aenderungen([a], [{ ...a, fx: a.fx + 0.05 }], ziel, key(st.seite));
    const [neu] = anwenden(m, key(st.seite), [t]);
    expect(neu.fx).toBeCloseTo(t.fx + 0.05, 10);
    expect(neu.anker!.lage).toBe('L1');
  });

  it('nur Text geändert: Anker und Stelle bleiben', () => {
    const { t, a, ziel, herkunft } = gewandert();
    const [neu] = anwenden(aenderungen([a], [{ ...a, text: 'leise' }], ziel, 'x'), key(herkunft), [
      t,
    ]);
    expect(neu).toEqual({ ...t, text: 'leise' });
  });

  it('Notiz ohne Anker angefasst: bekommt einen (beim Ändern verankern)', () => {
    const st = stelleIn(alt.stuecke[0]);
    const t = notiz(1, alt, st, null);
    const ziel = lageVon(alt, 'L1', st.seite);
    const [a] = verteilen([quelle(st.seite, [t])], ziel, null);
    const [neu] = anwenden(
      aenderungen([a], [{ ...a, color: '#00f' }], ziel, key(st.seite)),
      key(st.seite),
      [t],
    );
    expect(neu.anker?.lage).toBe('L1');
    expect(neu.fx).toBe(t.fx);
  });

  it('verschoben behält „bei jeder Wiederholung“; eine verschobene Wiederholung behält das Vorkommen', () => {
    const plan = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const ch1 = plan.stuecke.find((s) => s.original === 1 && s.vorkommen === 0)!;
    const t0 = notiz(5, plan, stelleIn(ch1), 'L1');
    const t = { ...t0, anker: { ...t0.anker!, jedeWiederholung: true } };
    const ziel3 = plan.stuecke.find((s) => s.original === 1 && s.vorkommen === 2)!;
    const ziel = lageVon(plan, 'L1', ziel3.seite);
    const anzeige = verteilen([quelle(ch1.seite, [t])], ziel, null);
    const kopie = anzeige.find((a) => a.kopie)!;
    const m = aenderungen(
      anzeige,
      anzeige.map((a) => (a === kopie ? { ...a, fx: a.fx + 0.03 } : a)),
      ziel,
      'x',
    );
    const [neu] = anwenden(m, key(ch1.seite), [t]);
    expect(neu.anker!.jedeWiederholung).toBe(true);
    expect(neu.anker!.vorkommen).toBe(0);
    expect(neu.anker!.dx).toBeGreaterThan(t.anker.dx);
  });

  it('neuer Text: unter den eigenen Schlüssel, gleich mit Anker', () => {
    const st = stelleIn(alt.stuecke[2]);
    const ziel = lageVon(alt, 'L1', st.seite);
    const t = notiz(7, alt, st, null);
    const m = aenderungen([], [t], ziel, key(st.seite));
    const [neu] = anwenden(m, key(st.seite), []);
    expect(neu.anker?.teil).toBe(alt.stuecke[2].original);
    // Gegenprobe ohne Lage: kein Anker
    const [ohne] = anwenden(aenderungen([], [t], null, key(st.seite)), key(st.seite), []);
    expect(ohne.anker).toBeUndefined();
  });

  it('eine Wiederholung gelöscht: die Notiz ist weg (sie ist dieselbe)', () => {
    const plan = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const ch1 = plan.stuecke.find((s) => s.original === 1 && s.vorkommen === 0)!;
    const t0 = notiz(5, plan, stelleIn(ch1), 'L1');
    const t = { ...t0, anker: { ...t0.anker!, jedeWiederholung: true } };
    const ziel = lageVon(plan, 'L1', ch1.seite);
    const anzeige = verteilen([quelle(ch1.seite, [t])], ziel, null);
    expect(anzeige.length).toBeGreaterThan(1);
    const m = aenderungen(
      anzeige,
      anzeige.filter((a) => !a.kopie),
      ziel,
      'x',
    );
    expect(anwenden(m, key(ch1.seite), [t])).toEqual([]);
  });

  it('Rückgängig nach Löschen: der gespeicherte Text kommt genau so zurück', () => {
    const { t, a, ziel, herkunft } = gewandert();
    const geloescht = anwenden(aenderungen([a], [], ziel, 'x'), key(herkunft), [t]);
    expect(geloescht).toEqual([]);
    const m = aenderungen([], [a], ziel, key(ziel.seite));
    expect([...m.keys()]).toEqual([key(herkunft)]);
    expect(anwenden(m, key(herkunft), geloescht)).toEqual([t]);
  });
});

describe('aenderungen: Rückgängig über Wiederholungen hinweg', () => {
  it('Stand ohne „jede Wiederholung“ zurückgeholt: die Wiederholungen von jetzt löschen ihn nicht', () => {
    const plan = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
    const ch1 = plan.stuecke.find((s) => s.original === 1 && s.vorkommen === 0)!;
    const t = notiz(5, plan, stelleIn(ch1), 'L1');
    const jede = { ...t, anker: { ...t.anker!, jedeWiederholung: true } };
    const ziel = lageVon(plan, 'L1', ch1.seite);
    const vorher = verteilen([quelle(ch1.seite, [t])], ziel, null);
    const jetzt = verteilen([quelle(ch1.seite, [jede])], ziel, null);
    expect(jetzt.length).toBeGreaterThan(vorher.length);
    const m = aenderungen(jetzt, vorher, ziel, 'x');
    expect(m.get(key(ch1.seite))!([jede])).toEqual([t]);
  });
});

describe('festmachen', () => {
  it('verankert nur Texte ohne Anker, mit der gezeigten Lage; nichts zu tun = null', () => {
    const plan = a4(SECHS);
    const st = stelleIn(plan.stuecke[1]);
    const ohne = notiz(1, plan, st, null);
    const mit = notiz(2, plan, st, 'ALT');
    const out = festmachen([ohne, mit], lageVon(plan, 'L1', st.seite))!;
    expect(out[0].anker!.lage).toBe('L1');
    expect(out[1]).toBe(mit);
    expect(festmachen([mit], lageVon(plan, 'L1', st.seite))).toBeNull();
  });
});

describe('„bei jeder Wiederholung“ umschalten (N3b)', () => {
  const plan = a4(MIT_ABLAUF, { eigenerAblauf: 'gesungen' });
  const ch1 = plan.stuecke.find((s) => s.original === 1 && s.vorkommen === 0)!;
  const v1 = plan.stuecke.find((s) => s.original === 0)!;
  const ziel = lageVon(plan, 'L1', ch1.seite);
  /** Den Schalter an einer angezeigten Notiz umlegen – so wie `usePageDraw.setWiederholung`. */
  const umlegen = (t: AnnotationText, an: boolean) => {
    const anzeige = verteilen([quelle(ch1.seite, [t])], ziel, null);
    const haupt = anzeige.find((a) => !a.kopie)!;
    const m = aenderungen(
      anzeige,
      anzeige.map((a) =>
        a === haupt ? { ...a, anker: { ...(a.anker ?? t.anker!), jedeWiederholung: an } } : a,
      ),
      ziel,
      key(ch1.seite),
    );
    return anwenden(m, key(ch1.seite), [t])[0];
  };

  it('an: der Anker bekommt den Schalter, Stelle und übriger Anker bleiben', () => {
    const t = notiz(5, plan, stelleIn(ch1), 'L1');
    const neu = umlegen(t, true);
    expect(neu.anker).toEqual({ ...t.anker, jedeWiederholung: true });
    expect([neu.fx, neu.fy]).toEqual([t.fx, t.fy]);
  });

  it('aus: das Feld fällt weg – wie bei einer Notiz, die nie an war', () => {
    const t0 = notiz(5, plan, stelleIn(ch1), 'L1');
    const t = { ...t0, anker: { ...t0.anker!, jedeWiederholung: true } };
    expect(umlegen(t, false).anker).toEqual(t0.anker);
  });

  it('eine Notiz ohne Anker bekommt ihn beim Einschalten', () => {
    const t = notiz(5, plan, stelleIn(ch1), null);
    const neu = umlegen(t, true);
    expect(neu.anker?.teil).toBe(1);
    expect(neu.anker?.jedeWiederholung).toBe(true);
  });

  it('wiederholungFuer: Chorus (3×) ja, Vers 1 (1×) nein; zählt Vorkommen, nicht Stücke', () => {
    expect(wiederholungFuer(notiz(1, plan, stelleIn(ch1), 'L1'), ziel)).toEqual({
      teil: 1,
      an: false,
    });
    expect(
      wiederholungFuer(notiz(1, plan, stelleIn(v1), null), lageVon(plan, 'L1', v1.seite)),
    ).toBeNull();
    // Ein Teil über zwei Spalten/Seiten: zwei Stücke, EIN Vorkommen
    const lang = a4(lied([teil('Vers 1', 70)].join('\n')));
    const st = lang.stuecke[0];
    expect(lang.stuecke.filter((s) => s.original === 0).length).toBeGreaterThan(1);
    expect(
      wiederholungFuer(notiz(1, lang, stelleIn(st), null), lageVon(lang, 'L1', st.seite)),
    ).toBeNull();
  });

  it('beiJedem: Nummer weg, jeder/jedem nach dem Wort, ohne Namen eine neutrale Fassung', () => {
    expect(beiJedem('Chorus 2')).toBe('bei jedem Chorus');
    expect(beiJedem('Refrain')).toBe('bei jedem Refrain');
    expect(beiJedem('Bridge')).toBe('bei jeder Bridge');
    expect(beiJedem('Pre-Chorus')).toBe('bei jedem Pre-Chorus');
    expect(beiJedem('')).toBe('bei jeder Wiederholung dieses Teils');
    expect(beiJedem(null)).toBe('bei jeder Wiederholung dieses Teils');
  });

  it('der Name eines Teils: `parseChordPro(text)[original]` trifft den Teil im Satz – mit Ablauf, gesungen, Nur Text', () => {
    // ChordChart nimmt den Namen aus `sections` (parseChordPro des angezeigten Textes), der Anker zählt `original` im
    // Satz von chordPdf. Zwei Stellen, eine Zählung – hier gegen den Erzeuger festgehalten.
    const text = MIT_ABLAUF.chordpro;
    const namen = parseChordPro(text).map((x) => x.label);
    for (const opts of [
      {},
      { eigenerAblauf: 'gesungen' as const },
      { eigenerAblauf: 'gesungen' as const, lyricsOnly: true },
    ]) {
      const satz = a4(MIT_ABLAUF, opts);
      const gezeigt = satz.stuecke.map((st) => namen[st.original]);
      expect(gezeigt.every(Boolean)).toBe(true);
      if (opts.eigenerAblauf)
        expect(gezeigt).toEqual(['Vers 1', 'Chorus', 'Vers 2', 'Chorus', 'Bridge', 'Chorus']);
    }
  });
});

describe('verteilenAufRolle – die Rolle zeigt dasselbe wie das Blättern (OSN N4)', () => {
  const alt = a4(SECHS);
  const gross = a4(SECHS, { fontPt: 16 });

  it('Stempel anders: jede Seite der Rolle = verteilen beim Blättern; Gegenprobe ohne Anker bleibt an fx/fy', () => {
    const v5 = alt.stuecke.find((s) => s.original === 4)!;
    const mit = notiz(1, alt, stelleIn(v5), 'L-alt');
    const ohne = { ...notiz(2, alt, stelleIn(v5), null) };
    const quellen = [quelle(v5.seite, [mit, ohne])];
    const ziel = lageVon(gross, 'L-gross', 0);
    const rolle = verteilenAufRolle(quellen, ziel, (s) => key(s));
    expect(rolle).toHaveLength(gross.seiten);
    rolle.forEach((liste, s) =>
      expect(liste).toEqual(verteilen(quellen, { ...ziel, seite: s }, key(s))),
    );
    const neu = gross.stuecke.find((s) => s.original === 4)!;
    const n1 = rolle.flat().find((t) => t.quelle.id === 1)!;
    expect(rolle[neu.seite]).toContain(n1);
    // Gegenprobe: ohne Anker auf ihrer alten Seite an der alten Stelle
    const n2 = rolle.flat().find((t) => t.quelle.id === 2)!;
    expect(rolle[v5.seite]).toContain(n2);
    expect([n2.fx, n2.fy]).toEqual([ohne.fx, ohne.fy]);
  });

  it('eigene Ebene ausgeblendet („Notizen von …“): keine eigenen Notizen, auch keine aus der anderen Darstellung', () => {
    const v1 = alt.stuecke.find((s) => s.original === 0)!;
    const quellen = [
      quelle(v1.seite, [notiz(1, alt, stelleIn(v1), 'L')]),
      quelle(v1.seite, [notiz(2, alt, stelleIn(v1), 'L')], false),
    ];
    const ziel = lageVon(alt, 'L', 0);
    expect(verteilenAufRolle(quellen, ziel, () => null).flat()).toEqual([]);
    // Gegenprobe: mit eigener Ebene stehen beide da
    expect(verteilenAufRolle(quellen, ziel, (s) => key(s)).flat()).toHaveLength(2);
  });
});
