import { describe, expect, it } from 'vitest';
import {
  aendern,
  arbeitBeginnen,
  aufFrischen,
  bloeckeOrdnen,
  blockVon,
  offene,
  ohneFehlende,
  rueckgaengig,
  verwerfen,
  wunschSchluessel,
  zusammenfuehren,
  type EinteilungsGruppe,
  type EinteilungsStand,
} from './einteilung';

const g = (key: string, name = key, farbe = 0): EinteilungsGruppe => ({
  key,
  name,
  farbe,
  fuer: 'alle',
});
const s = (teile: Partial<EinteilungsStand> = {}): EinteilungsStand => ({
  gruppen: [g('1'), g('2'), g('3')],
  zu: {},
  leiter: [],
  zusammen: [],
  wuensche: {},
  regeln: { wer: 'tn', gross: 'stehen' },
  personen: { mitarbeiter: null, wunschFelder: [], angaben: ['alter'] },
  ...teile,
});
const keys = (x: EinteilungsStand) => x.gruppen.map((y) => y.key);

describe('Blöcke', () => {
  it('ordnet: Überschneidende zusammen, Doppelte und Einzelne weg, sortiert', () => {
    const roh = [[9, 8], [3], [5, 4, 4], [8, 7], [4, 5]];
    expect(bloeckeOrdnen(roh)).toEqual([
      [4, 5],
      [7, 8, 9],
    ]);
    expect(roh[0]).toEqual([9, 8]);
    expect(blockVon(s({ zusammen: [[1, 2]] }), 2)).toEqual([1, 2]);
    expect(blockVon(s(), 2)).toBeNull();
  });
});

describe('Arbeit', () => {
  it('ändern, rückgängig, verwerfen; gleicher Inhalt = dieselbe Arbeit', () => {
    const a = arbeitBeginnen(s({ zu: { 1: '1', 2: '2' } }));
    expect(aendern(a, s({ zu: { 2: '2', 1: '1' } }))).toBe(a);
    const b = aendern(a, s({ zu: { 1: '2' } }));
    const c = aendern(b, s({ zu: { 1: '3' } }));
    expect(rueckgaengig(c).jetzt).toBe(b.jetzt);
    expect(rueckgaengig(rueckgaengig(c)).jetzt).toBe(a.jetzt);
    expect(rueckgaengig(a)).toBe(a);
    expect(verwerfen(c)).toEqual(a);
  });

  it('zählt die offenen Änderungen', () => {
    const basis = s({
      zu: { 1: '1', 2: '3' },
      leiter: [1],
      zusammen: [[1, 2]],
      wuensche: { a: 1, b: 2 },
    });
    const jetzt = s({
      // 3 gelöscht (Person 2 verliert sie), 1 umbenannt, neue Gruppe, 2 vor 1
      gruppen: [g('2'), g('1', 'Blau'), g('neu-1')],
      zu: { 1: '1' },
      leiter: [2],
      zusammen: [
        [1, 3],
        [4, 5],
      ],
      wuensche: { a: 0 },
      regeln: { wer: 'ma', gross: 'alle' },
      personen: { mitarbeiter: null, wunschFelder: [4], angaben: [] },
    });
    expect(offene({ basis, jetzt, verlauf: [] })).toEqual({
      personen: [2],
      gruppen: ['1', 'neu-1'],
      geloescht: ['3'],
      reihenfolge: true,
      bloecke: 2,
      sonst: 2 + 2 + 1 + 1,
      anzahl: 1 + 2 + 1 + 1 + 2 + 6,
    });
    expect(offene(arbeitBeginnen(basis)).anzahl).toBe(0);
    // Eine neue Gruppe hinten ist kein Umsortieren.
    const hinten = s({ gruppen: [...basis.gruppen, g('neu-1')] });
    expect(offene({ basis: s(), jetzt: hinten, verlauf: [] }).reihenfolge).toBe(false);
  });
});

describe('zusammenfuehren: Personen', () => {
  const b = s({ zu: { 1: '1', 2: '1', 3: '1', 4: '1' } });
  it('nur ich / nur andere / beide gleich / beide verschieden', () => {
    const m = s({ zu: { 1: '2', 2: '1', 3: '2', 4: '2' } });
    const f = s({ zu: { 1: '1', 2: '3', 3: '2', 4: '3' } });
    const r = zusammenfuehren(b, m, f);
    expect(r.stand.zu).toEqual({ 1: '2', 2: '3', 3: '2', 4: '3' });
    expect(r.personenStoesse).toEqual([{ personId: 4, gesehen: '1', ihre: '3', meine: '2' }]);
  });

  it('andere haben herausgenommen, ich verschoben → Stoß mit null', () => {
    const r = zusammenfuehren(s({ zu: { 1: '1' } }), s({ zu: { 1: '2' } }), s());
    expect(r.personenStoesse).toEqual([{ personId: 1, gesehen: '1', ihre: null, meine: '2' }]);
    expect(r.stand.zu).toEqual({});
  });

  it('meine Zielgruppe haben andere gelöscht → frischer Wert, kein Stoß', () => {
    const f = s({ gruppen: [g('1'), g('3')], zu: { 1: '3' } });
    const r = zusammenfuehren(s({ zu: { 1: '1' } }), s({ zu: { 1: '2' } }), f);
    expect(r.stand.zu).toEqual({ 1: '3' });
    expect(r.personenStoesse).toEqual([]);
  });
});

describe('zusammenfuehren: Gruppen und der Rest', () => {
  it('je Feld einzeln; neue von beiden; gelöschte bleiben weg', () => {
    const b = s();
    const m = s({ gruppen: [g('1', 'Blau'), g('2'), g('neu-1')] });
    const f = s({ gruppen: [g('1', '1', 5), g('3'), g('9')] });
    const r = zusammenfuehren(b, m, f);
    // 1: mein Name, deren Farbe; 2: andere gelöscht; 3: ich gelöscht; 9: fremd neu; neu-1: meine, hinten
    expect(r.stand.gruppen).toEqual([g('1', 'Blau', 5), g('9'), g('neu-1')]);
  });

  it('von anderen gelöscht bleibt weg, auch wenn ich sie umbenannt habe', () => {
    const m = s({ gruppen: [g('1'), g('2', 'Neu'), g('3')] });
    expect(keys(zusammenfuehren(s(), m, s({ gruppen: [g('1'), g('3')] })).stand)).toEqual([
      '1',
      '3',
    ]);
  });

  it('Reihenfolge: meine, wenn ich umsortiert habe, sonst die frische', () => {
    const f = s({ gruppen: [g('3'), g('9'), g('1'), g('2')] });
    const neu = s({ gruppen: [...s().gruppen, g('neu-1')] });
    expect(keys(zusammenfuehren(s(), neu, f).stand)).toEqual(['3', '9', '1', '2', 'neu-1']);
    const um = s({ gruppen: [g('2'), g('1'), g('3')] });
    expect(keys(zusammenfuehren(s(), um, f).stand)).toEqual(['2', '1', '3', '9']);
  });

  it('eine neue Gruppe in der Mitte bleibt dort', () => {
    const m = s({ gruppen: [g('1'), g('neu-1'), g('2'), g('3')] });
    expect(zusammenfuehren(s(), m, s()).stand).toEqual(m);
  });

  it('von mir gelöscht, andere haben jemanden hineingesetzt → Gruppe und Person bleiben', () => {
    const m = s({ gruppen: [g('1'), g('2')] });
    const r = zusammenfuehren(s(), m, s({ zu: { 1: '3' } }));
    expect(keys(r.stand)).toEqual(['1', '2', '3']);
    expect(r.stand.zu).toEqual({ 1: '3' });
  });

  it('Leitung und Wünsche je Eintrag, Regeln je Feld, Personen-Wahl je Teil', () => {
    const b = s({ leiter: [1, 2], wuensche: { a: 1, b: 2, c: 3 } });
    const m = s({
      leiter: [2, 5],
      wuensche: { a: 4, b: 2 },
      regeln: { wer: 'ma', gross: 'stehen' },
      personen: { mitarbeiter: null, wunschFelder: [1], angaben: ['alter'] },
    });
    const f = s({
      leiter: [1, 2, 6],
      wuensche: { a: 5, b: 7, c: 3, d: 1 },
      regeln: { wer: 'tn', gross: 'alle' },
      personen: {
        mitarbeiter: { feld: 3, antworten: ['x'] },
        wunschFelder: [],
        angaben: ['geschlecht'],
      },
    });
    const { stand } = zusammenfuehren(b, m, f);
    expect(stand.leiter).toEqual([2, 5, 6]);
    expect(stand.wuensche).toEqual({ a: 4, b: 7, d: 1 });
    expect(stand.regeln).toEqual({ wer: 'ma', gross: 'alle' });
    expect(stand.personen).toEqual({
      mitarbeiter: { feld: 3, antworten: ['x'] },
      wunschFelder: [1],
      angaben: ['geschlecht'],
    });
  });
});

describe('zusammenfuehren: Blöcke', () => {
  const lauf = (b: number[][], m: number[][], f: number[][]) => {
    const r = zusammenfuehren(s({ zusammen: b }), s({ zusammen: m }), s({ zusammen: f }));
    return { zusammen: r.stand.zusammen, stoesse: r.blockStoesse };
  };

  it('neu, erweitert, gelöst, verschmolzen – fremde an anderer Stelle bleiben', () => {
    const fremd = [8, 9];
    expect(lauf([], [[1, 2]], [fremd]).zusammen).toEqual([[1, 2], fremd]);
    expect(lauf([[1, 2]], [[1, 2, 3]], [[1, 2]]).zusammen).toEqual([[1, 2, 3]]);
    expect(lauf([[1, 2]], [], [[1, 2], fremd]).zusammen).toEqual([fremd]);
    const zwei = [
      [1, 2],
      [3, 4],
    ];
    expect(lauf(zwei, [[1, 2, 3, 4]], zwei)).toEqual({ zusammen: [[1, 2, 3, 4]], stoesse: [] });
  });

  it('beide gleich geändert → kein Stoß', () => {
    expect(lauf([], [[1, 2]], [[1, 2]])).toEqual({ zusammen: [[1, 2]], stoesse: [] });
  });

  it('gemeinsame Person fremd geändert → Stoß für den ganzen Teil, ihre bleiben', () => {
    const r = lauf(
      [[1, 2]],
      [
        [1, 2, 3],
        [5, 6],
      ],
      [
        [1, 2],
        [3, 4],
      ],
    );
    expect(r.zusammen).toEqual([
      [1, 2],
      [3, 4],
      [5, 6],
    ]);
    expect(r.stoesse).toEqual([
      {
        personen: [1, 2, 3],
        ihre: [
          [1, 2],
          [3, 4],
        ],
        meine: [[1, 2, 3]],
      },
    ]);
  });
});

describe('aufFrischen', () => {
  it('behält offene Änderungen; der gesehene Wert bleibt, wo ein Stoß droht', () => {
    const basis = s({ zu: { 1: '1', 2: '1', 3: '1' } });
    const a = aendern(arbeitBeginnen(basis), s({ zu: { 1: '2', 2: '2', 3: '1' } }));
    const frisch = s({ zu: { 1: '3', 2: '2', 3: '3' } });
    const r = aufFrischen(a, frisch);
    expect(r.basis.zu).toEqual({ 1: '1', 2: '2', 3: '3' });
    expect(r.jetzt.zu).toEqual({ 1: '2', 2: '2', 3: '3' });
    expect(offene(r).personen).toEqual([1]);
    expect(zusammenfuehren(r.basis, r.jetzt, frisch).personenStoesse).toEqual([
      { personId: 1, gesehen: '1', ihre: '3', meine: '2' },
    ]);
    // Rückgängig nimmt nur Eigenes zurück – kein fremder Wert wird zu „meiner Änderung“.
    expect(offene(rueckgaengig(r)).anzahl).toBe(0);
  });

  it('Verlauf: eigene Zwischenschritte bleiben, leere Schritte fallen weg', () => {
    let a = arbeitBeginnen(s({ zu: { 1: '1' } }));
    a = aendern(a, s({ zu: { 1: '2' } }));
    a = aendern(a, s({ zu: { 1: '2' }, leiter: [1] }));
    const r = aufFrischen(a, s({ zu: { 1: '3' } }));
    expect(r.verlauf.map((x) => x.zu[1])).toEqual(['1', '2']);
    const erledigt = aufFrischen(
      aendern(arbeitBeginnen(s()), s({ leiter: [1] })),
      s({ leiter: [1] }),
    );
    expect(offene(erledigt).anzahl).toBe(0);
    expect(erledigt.verlauf).toEqual([]);
    const gleich = aufFrischen(
      aendern(arbeitBeginnen(s()), s({ zu: { 1: '2' } })),
      s({ gruppen: [g('1'), g('3')] }),
    );
    expect(gleich.verlauf).toEqual([]);
  });

  it('Blöcke: bei Stoß gesehener Stand in basis, meiner in jetzt – niemand in zweien', () => {
    const a = aendern(arbeitBeginnen(s({ zusammen: [[1, 2]] })), s({ zusammen: [[1, 2, 3]] }));
    const frisch = s({
      zusammen: [
        [1, 2],
        [3, 4],
      ],
    });
    const r = aufFrischen(a, frisch);
    expect(r.basis.zusammen).toEqual([[1, 2]]);
    expect(r.jetzt.zusammen).toEqual([[1, 2, 3]]);
    expect(zusammenfuehren(r.basis, r.jetzt, frisch).blockStoesse).toHaveLength(1);
    expect(rueckgaengig(r).jetzt.zusammen).toEqual([[1, 2]]);
  });
});

describe('aufFrischen: Verlauf nach fremdem Löschen', () => {
  it('ein alter Schritt zeigt nie auf eine Gruppe, die es nicht mehr gibt', () => {
    const basis = s({ gruppen: [g('a'), g('b'), g('c')], zu: { 1: 'a' } });
    let a = arbeitBeginnen(basis);
    a = aendern(a, { ...basis, zu: { 1: 'b' } });
    a = aendern(a, { ...basis, zu: { 1: 'c' } });
    const neu = aufFrischen(a, s({ gruppen: [g('a'), g('c'), g('d')], zu: { 1: 'd' } }));
    for (const x of [neu.jetzt, ...neu.verlauf]) expect(keys(x)).toContain(x.zu[1]);
    expect(neu.jetzt.zu[1]).toBe('c');
  });
});

describe('ohneFehlende und wunschSchluessel', () => {
  it('nimmt Fehlende überall heraus', () => {
    const stand = s({
      zu: { 1: '1', 2: '1' },
      leiter: [1, 2],
      zusammen: [
        [1, 2],
        [1, 3],
      ].slice(0, 1),
      wuensche: { '1:5:a': 0, '2:5:a': 1, '1:6:a': 2, '1:7:a': 1 },
    });
    const r = ohneFehlende(stand, new Set([1]));
    expect(r.zu).toEqual({ 1: '1' });
    expect(r.leiter).toEqual([1]);
    expect(r.zusammen).toEqual([]);
    expect(r.wuensche).toEqual({ '1:5:a': 0, '1:7:a': 1 });
    expect(stand.leiter).toEqual([1, 2]);
  });

  it('gleicht den Text an und kürzt auf 12 Bit', () => {
    const k = wunschSchluessel(7, 3, '  Mia   Muster ');
    expect(k).toBe(wunschSchluessel(7, 3, 'mia muster'));
    expect(k).toMatch(/^7:3:[0-9a-f]{1,3}$/);
    expect(k).not.toBe(wunschSchluessel(7, 3, 'Mia Meier'));
  });
});

describe('Zufallstest', () => {
  // Kleiner eigener Generator (mulberry32) mit festem Startwert – jeder Fehlschlag lässt sich wiederholen.
  let zustand = 4711;
  const zufall = (n: number) => {
    zustand = (zustand + 0x6d2b79f5) | 0;
    let t = Math.imul(zustand ^ (zustand >>> 15), 1 | zustand);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  const PERSONEN = [1, 2, 3, 4, 5, 6, 7, 8];
  const bloecke = () => {
    const je = new Map<number, number[]>();
    for (const p of PERSONEN) {
      const b = zufall(5);
      if (b < 3) je.set(b, [...(je.get(b) ?? []), p]);
    }
    return bloeckeOrdnen([...je.values()]);
  };
  const stand = (ids: string[]): EinteilungsStand => {
    const gruppen = ids.filter(() => zufall(5) > 0).map((k) => g(k, `${k}${zufall(2)}`, zufall(3)));
    if (zufall(2)) gruppen.reverse();
    const zu: Record<number, string> = {};
    for (const p of PERSONEN)
      if (gruppen.length && zufall(3)) zu[p] = gruppen[zufall(gruppen.length)].key;
    return s({
      gruppen,
      zu,
      leiter: PERSONEN.filter(() => zufall(4) === 0),
      zusammen: bloecke(),
      wuensche: zufall(2) ? { a: zufall(3) } : {},
    });
  };

  it('300 Durchläufe', () => {
    for (let i = 0; i < 300; i++) {
      const b = stand(['1', '2', '3', '4']);
      // Echte Nummern kennt, wer sie gesehen hat; ich lege `neu-1` an, andere die 9.
      const echte = b.gruppen.map((x) => x.key);
      const [m, f] = [stand([...echte, 'neu-1']), stand([...echte, '9'])];
      expect(zusammenfuehren(b, b, f).stand).toEqual(f);
      expect(zusammenfuehren(b, m, b).stand).toEqual(m);
      for (const r of [zusammenfuehren(b, m, f), zusammenfuehren(b, m, b)]) {
        const alle = r.stand.zusammen.flat();
        expect(new Set(alle).size).toBe(alle.length);
        expect(r.stand.zusammen.every((x) => x.length >= 2)).toBe(true);
      }
      // Ohne Überschneidung: Ich ändere nur Personen 1–4, andere nur 5–8 → kein Stoß, beides da.
      const teil = (von: number) => {
        const zu = { ...b.zu };
        const eigene = [von, von + 1, von + 2, von + 3];
        for (const p of eigene)
          if (b.gruppen.length) zu[p] = b.gruppen[zufall(b.gruppen.length)].key;
        const zusammen = b.zusammen.every((x) => x.every((p) => !eigene.includes(p)))
          ? [...b.zusammen, [von, von + 1]]
          : b.zusammen;
        return { ...b, zu, zusammen };
      };
      const [ich, andere] = [teil(1), teil(5)];
      const r = zusammenfuehren(b, ich, andere);
      expect([r.personenStoesse, r.blockStoesse]).toEqual([[], []]);
      for (const p of PERSONEN) expect(r.stand.zu[p]).toBe((p <= 4 ? ich : andere).zu[p]);
    }
  });
});
