import { describe, expect, it } from 'vitest';
import { einteilungPdf, type EinteilungsBlatt } from './einteilungPdf';

const gruppe = (name: string, n: number, mitarbeiter: string[] = [], ab = 1) => ({
  name,
  farbe: 1,
  teilnehmer: Array.from({ length: n }, (_, i) => `${name}${ab + i}`),
  mitarbeiter,
});
const bauen = (art: EinteilungsBlatt['art'], gruppen: EinteilungsBlatt['gruppen']) =>
  einteilungPdf(
    {
      art,
      gruppen,
      titel: 'Sommerlager',
      untertitel: 'Zimmer',
      gemeinde: 'Testgemeinde',
      app: 'Anmeldungen',
      stand: 'Stand 01.01.2027, 10:00',
    },
    'helvetica',
  );
type Doc = Awaited<ReturnType<typeof einteilungPdf>>;
const seiten = (d: Doc) =>
  (d.internal.pages as unknown as string[][]).slice(1).map((s) => s.join('\n'));
/** Jedes gedruckte Wort mit seiner Lage (pt, von unten links). */
const worte = (seite: string) =>
  [...seite.matchAll(/([\d.]+) ([\d.]+) Td\n\((.*?)\) Tj/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
    text: m[3].replace(/\\([()])/g, '$1'),
  }));
const text = (seite: string) =>
  worte(seite)
    .map((w) => w.text.trim())
    .filter(Boolean)
    .join(' ');
const groessen = (seite: string) =>
  [...seite.matchAll(/\/F\d+ ([\d.]+) Tf/g)].map((m) => Number(m[1]));
/** Schriftgrößen der Zeilen mit Namen („Rot1“). */
const namenPt = (seite: string) =>
  [...seite.matchAll(/\/F\d+ ([\d.]+) Tf(?:(?! Tf)[\s\S])*?\((?:[A-Z][a-z]*\d+)\) Tj/g)].map((m) =>
    Number(m[1]),
  );
const alleNamen = (g: { teilnehmer: string[] }[]) => g.flatMap((x) => x.teilnehmer).sort();
const gedruckt = (d: Doc) =>
  seiten(d)
    .flatMap(worte)
    .map((w) => w.text)
    .filter((t) => /^[A-Z][a-z]*\d+$/.test(t))
    .sort();
/** Nichts ragt aus dem Blatt oder in die Fußzeile. */
function imBlatt(d: Doc) {
  const [b, h] = [d.internal.pageSize.getWidth(), d.internal.pageSize.getHeight()];
  const pt = 72 / 25.4;
  for (const s of seiten(d))
    for (const w of worte(s).filter((x) => /\d$/.test(x.text) && !x.text.includes(':'))) {
      expect(w.x).toBeGreaterThanOrEqual(14 * pt - 0.1);
      expect(w.x).toBeLessThan((b - 14) * pt);
      expect(w.y).toBeLessThan(h * pt);
      if (/^[A-Z][a-z]*\d+$/.test(w.text)) expect(w.y).toBeGreaterThan((14 + 8) * pt);
    }
}

describe('Übersicht', () => {
  it('quer, ein Blatt: Kopf, Gruppen, Namen, Mitarbeiter, leere Gruppe', async () => {
    const d = await bauen('uebersicht', [gruppe('Rot', 3, ['Anna']), gruppe('Blau', 0)]);
    expect(d.internal.pageSize.getWidth()).toBeGreaterThan(d.internal.pageSize.getHeight());
    expect(d.getNumberOfPages()).toBe(1);
    const t = text(seiten(d)[0]);
    for (const x of [
      'Sommerlager',
      'Zimmer',
      'Testgemeinde',
      'Rot Rot1 Rot2 Rot3 Mitarbeiter: Anna',
    ])
      expect(t).toContain(x);
    expect(t).toContain('Blau Noch niemand');
    expect(t).toContain('Stand 01.01.2027, 10:00');
    expect(t).toContain('Seite 1 von 1');
  });

  it('acht Gruppen mit 80 Personen: ein Blatt, jeder Name genau einmal', async () => {
    const g = 'ABCDEFGH'.split('').map((x) => gruppe(x, 10));
    const d = await bauen('uebersicht', g);
    expect(d.getNumberOfPages()).toBe(1);
    expect(gedruckt(d)).toEqual(alleNamen(g));
    imBlatt(d);
  });

  it('wird es eng, rücken mehr Gruppen nebeneinander, statt aufs zweite Blatt zu gehen', async () => {
    const g = 'ABCDEFGH'.split('').map((x) => gruppe(x, 28));
    const d = await bauen('uebersicht', g);
    expect(d.getNumberOfPages()).toBe(1);
    const spalten = new Set(
      worte(seiten(d)[0])
        .filter((w) => /^[A-H]1$/.test(w.text))
        .map((w) => w.x),
    );
    expect(spalten.size).toBeGreaterThan(4);
    imBlatt(d);
  });

  it('wenig Namen: groß; viele: kleiner', async () => {
    const groesste = async (n: number) =>
      seiten(await bauen('uebersicht', [gruppe('Rot', n), gruppe('Blau', n)]))[0];
    expect(Math.max(...namenPt(await groesste(5)))).toBe(16);
    // Die Gruppennamen sind 2 pt größer als die Personen.
    expect(Math.max(...namenPt(await groesste(32)))).toBeLessThan(16);
  });

  it('passt nicht auf ein Blatt: geht mit „(weiter)“ weiter, niemand fehlt', async () => {
    const g = [gruppe('Rot', 90), gruppe('Blau', 20), gruppe('Gold', 1)];
    const d = await bauen('uebersicht', g);
    expect(d.getNumberOfPages()).toBeGreaterThan(1);
    expect(gedruckt(d)).toEqual(alleNamen(g));
    const zweite = text(seiten(d)[1]);
    expect(zweite).toContain('Rot (weiter)');
    // Blau ist auf dem ersten Blatt fertig – kein leerer Titel auf dem zweiten.
    expect(zweite).not.toContain('Blau');
    imBlatt(d);
  });
});

describe('Übersicht, Grenzfälle', () => {
  it('sehr langer Gruppenname: umbrochen, niemand fehlt', async () => {
    const g = [{ ...gruppe('Rot', 3), name: 'Gruppe '.repeat(35) }];
    for (const art of ['uebersicht', 'je'] as const) {
      const d = await bauen(art, g);
      expect(gedruckt(d)).toEqual(alleNamen(g));
      imBlatt(d);
    }
  });

  it('ein Name, der das ganze Blatt füllt, hält den Bau nicht an', async () => {
    const d = await bauen('uebersicht', [{ ...gruppe('Rot', 3), name: 'Gruppe '.repeat(400) }]);
    expect(d.getNumberOfPages()).toBeLessThan(10);
  });

  it('bei keiner Anzahl bleibt ein einzelner Name für ein zweites Blatt übrig', async () => {
    for (let n = 1; n <= 40; n++)
      expect(
        (await bauen('uebersicht', [gruppe('Rot', n), gruppe('Blau', 1)])).getNumberOfPages(),
      ).toBe(1);
  });
});

describe('Je Gruppe ein Blatt', () => {
  it('hoch, ein Blatt je Gruppe, groß geschrieben', async () => {
    const d = await bauen('je', [gruppe('Rot', 7, ['Anna']), gruppe('Blau', 0), gruppe('Gold', 2)]);
    expect(d.internal.pageSize.getHeight()).toBeGreaterThan(d.internal.pageSize.getWidth());
    expect(d.getNumberOfPages()).toBe(3);
    const [rot, blau, gold] = seiten(d).map(text);
    expect(rot).toContain('Rot7');
    expect(rot).toContain('Mitarbeiter: Anna');
    expect(rot).not.toContain('Gold');
    expect(blau).toContain('Noch niemand');
    expect(gold).toContain('Gold2');
    expect(groessen(seiten(d)[0])).toEqual(expect.arrayContaining([30, 24]));
  });

  it('viele Namen: mehrere Spalten auf demselben Blatt', async () => {
    const g = [gruppe('Rot', 60)];
    const d = await bauen('je', g);
    expect(d.getNumberOfPages()).toBe(1);
    expect(gedruckt(d)).toEqual(alleNamen(g));
    imBlatt(d);
  });

  it('sehr viele: zweites Blatt mit dem Namen der Gruppe, niemand fehlt', async () => {
    const g = [gruppe('Rot', 200)];
    const d = await bauen('je', g);
    expect(d.getNumberOfPages()).toBe(2);
    expect(text(seiten(d)[1])).toContain('Rot (weiter)');
    expect(gedruckt(d)).toEqual(alleNamen(g));
    imBlatt(d);
  });
});
