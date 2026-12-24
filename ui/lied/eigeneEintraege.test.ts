// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { jsPDF } from 'jspdf';
import type { SetlistSong } from '@shared/types/index';
import {
  generateChordPdf,
  generateSetlistPdfWithOwners,
  lageStempel,
  satzplaene,
  type ChordPdfOptions,
} from './chordPdf';
import { a4NachRolle, ankerZuText, pedalHalte, streifen, textZuAnker } from './rollenAbbildung';
import { MARGIN, PAGE_H, PAGE_W } from './blattMasse';

/**
 * **Eigene Einträge im Ablauf** (24.12.2026): „Zwischenspiel“ steht im Kopfband, auf Wunsch als schmale Zeile im Blatt.
 * Geprüft wird gegen ECHTE Sätze: ohne den Schalter rührt sich unter dem Kopf nichts, mit ihm rückt nur, was rücken
 * muss – Teile, Vorkommen, Halte-Stellen und Anker bleiben dieselben.
 */
function lied(flow: string, zeilen = 4): SetlistSong {
  const teil = (name: string) =>
    `{comment: ${name}}\n${Array(zeilen).fill('[C]Zeile mit [G]etwas Text').join('\n')}`;
  return {
    id: 1,
    arrangementId: 1,
    arrangementName: 'Standard',
    arrangementCount: 1,
    title: 'T',
    author: 'A',
    originalKey: 'C',
    targetKey: 'C',
    bpm: null,
    timeSig: null,
    ccli: '123',
    versions: [],
    documents: [],
    chordpro: [`{flow: ${flow}}`, teil('Vers 1'), teil('Chorus'), teil('Vers 2')].join('\n'),
  };
}

const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const GESUNGEN: ChordPdfOptions = { eigenerAblauf: 'gesungen' };
const AN: ChordPdfOptions = { ...GESUNGEN, eigeneImBlatt: true };

interface Wort {
  text: string;
  x: number;
  y: number;
  seite: number;
  stil: string;
  pt: number;
}

/** Alles Geschriebene mit Stelle und Schriftstil – auf A4 oder auf einer langen Seite (Rolle). */
function geschrieben(song: SetlistSong, opts: ChordPdfOptions): Wort[] {
  const doc = opts.rolle
    ? new jsPDF({ unit: 'mm', format: [PAGE_W, 2000] })
    : new jsPDF({ unit: 'mm', format: 'a4' });
  const out: Wort[] = [];
  const echt = doc.text.bind(doc);
  doc.text = ((t: string, x: number, y: number, o?: object) => {
    out.push({
      text: t,
      x,
      y,
      seite: doc.getNumberOfPages() - 1,
      stil: doc.getFont().fontStyle,
      pt: doc.getFontSize(),
    });
    return echt(t, x, y, o);
  }) as typeof doc.text;
  generateChordPdf(song, opts, doc);
  return out;
}

/** Die schmalen Zeilen im Blatt: schräg, unter dem Kopf. */
function schmaleZeilen(song: SetlistSong, opts: ChordPdfOptions, name: string): Wort[] {
  const ab = satzplaene(song, opts)[opts.rolle ? 'rolle' : 'a4'].kopfEnde;
  return geschrieben(song, opts).filter((w) => w.text === name && (w.seite > 0 || w.y > ab));
}

describe('ohne den Schalter bleibt das Blatt unter dem Kopf, wie es war', () => {
  // Verschieden lange Abläufe: Irgendwo dazwischen bräche die ausgeschriebene Zeile durch die eigenen Einträge um.
  const teile = (n: number) =>
    Array.from({ length: n }, (_, i) => ['Vers 1', 'Chorus', 'Vers 2'][i % 3]);
  const mitEigenen = (namen: string[]) =>
    ['Vorspiel', ...namen.flatMap((n, i) => (i % 2 ? [n, 'Zwischenspiel'] : [n])), 'Stille'].join(
      ', ',
    );
  const OPTIONEN: Record<string, ChordPdfOptions> = {
    gesungen: GESUNGEN,
    hinweis: { eigenerAblauf: 'hinweis' },
    'hinweis groß mit Logo': { eigenerAblauf: 'hinweis', fontPt: 18, logo: LOGO },
    'zwei Spalten': { ...GESUNGEN, cols: 2, fontPt: 9 },
  };
  for (const [name, opts] of Object.entries(OPTIONEN))
    it(`${name}: jede Ablauf-Länge, alle drei Darstellungen`, () => {
      for (let n = 2; n <= 16; n += 2)
        for (const ablaufSchrift of ['dezent', 'kuerzel', 'gross'] as const) {
          const o = { ...opts, ablaufSchrift };
          expect(satzplaene(lied(mitEigenen(teile(n))), o)).toEqual(
            satzplaene(lied(teile(n).join(', ')), o),
          );
        }
    });

  it('der Schalter allein tut nichts, solange nicht „Wie gesungen“ gilt', () => {
    const song = lied('Vers 1, Zwischenspiel, Chorus');
    for (const eigenerAblauf of ['text', 'hinweis'] as const)
      expect(satzplaene(song, { eigenerAblauf, eigeneImBlatt: true })).toEqual(
        satzplaene(song, { eigenerAblauf }),
      );
  });
});

describe('Kopfband: eigene Einträge an ihrer Stelle, schräg', () => {
  const song = lied('Vers 1, Chorus, Zwischenspiel, Vers 2');
  const kopf = (ablaufSchrift: 'dezent' | 'kuerzel' | 'gross', s = song) => {
    const ende = satzplaene(s, { eigenerAblauf: 'hinweis' }).a4.kopfEnde;
    return geschrieben(s, { eigenerAblauf: 'hinweis', ablaufSchrift }).filter(
      (w) => w.seite === 0 && w.y < ende,
    );
  };

  it('Dezent: ausgeschrieben in der Reihenfolge des Ablaufs, nur der eigene Eintrag schräg', () => {
    const w = kopf('dezent');
    const text = w.map((x) => x.text).join(' ');
    expect(text).toContain('Vers 1 – Chorus – Zwischenspiel – Vers 2');
    expect(w.filter((x) => x.stil === 'italic').map((x) => x.text)).toEqual(['Zwischenspiel –']);
  });

  it('Kürzel und Groß: dasselbe als Kürzel', () => {
    for (const schrift of ['kuerzel', 'gross'] as const) {
      const w = kopf(schrift);
      expect(w.filter((x) => x.stil.startsWith('bold')).map((x) => x.text)).toEqual(
        expect.arrayContaining(['V1', 'C', 'It', 'V2']),
      );
      expect(w.filter((x) => x.stil === 'bolditalic').map((x) => x.text)).toEqual(['It']);
    }
  });

  it('zu viele oder zu lange Namen laufen nie über das Band hinaus – am Ende steht „…“', () => {
    const lang = lied(
      `Vers 1, ${Array.from({ length: 12 }, (_, i) => `Gemeinsame Gebetszeit Nummer ${i + 1}`).join(', ')}, Chorus`,
    );
    for (const schrift of ['dezent', 'kuerzel', 'gross'] as const) {
      const w = kopf(schrift, lang);
      const d = new jsPDF({ unit: 'mm', format: 'a4' });
      for (const x of w) {
        d.setFont('helvetica', x.stil);
        d.setFontSize(x.pt);
        expect(x.x + d.getTextWidth(x.text)).toBeLessThanOrEqual(PAGE_W - MARGIN + 0.5);
      }
      expect(w.some((x) => x.text.endsWith('…'))).toBe(true);
    }
  });
});

describe('Schalter an: schmale Zeile an ihrer Stelle', () => {
  const FLOW = 'Vers 1, Chorus, Zwischenspiel, Vers 2, Chorus';
  const song = lied(FLOW);

  it('steht zwischen den beiden Teilen – auf A4 und auf der Rolle', () => {
    for (const rolle of [false, true]) {
      const plan = satzplaene(song, AN)[rolle ? 'rolle' : 'a4'];
      const [z, ...mehr] = schmaleZeilen(song, { ...AN, rolle }, 'Zwischenspiel');
      expect(mehr).toEqual([]);
      const st = (teil: number) => plan.stuecke.find((s) => s.teil === teil)!;
      expect(z.y).toBeGreaterThan(st(1).y1);
      expect(z.y).toBeLessThan(st(2).y0);
      // Auf der Rolle vor dem Trennbalken des nächsten Teils.
      if (rolle) expect(z.y).toBeLessThan(satzplaene(song, AN).rolle.teile![3].y0);
    }
  });

  it('ist kein Liedteil: Teile, Vorkommen, Bereiche und Halte-Stellen zählen wie ohne', () => {
    const ohne = satzplaene(song, GESUNGEN);
    const mit = satzplaene(song, AN);
    const zahl = (p: typeof mit.a4) => p.stuecke.map((s) => [s.teil, s.original, s.vorkommen]);
    expect(zahl(mit.a4)).toEqual(zahl(ohne.a4));
    expect(mit.rolle.teile!.map((t) => [t.teil, t.name])).toEqual(
      ohne.rolle.teile!.map((t) => [t.teil, t.name]),
    );
    expect(pedalHalte(mit)).toHaveLength(pedalHalte(ohne).length);
    expect(mit.a4.strichZeilen!.length).toBe(ohne.a4.strichZeilen!.length);
    // Vor der Zeile rührt sich nichts, dahinter rückt alles gleich weit.
    expect(mit.a4.stuecke[1]).toEqual(ohne.a4.stuecke[1]);
    const um = mit.a4.stuecke[2].y0 - ohne.a4.stuecke[2].y0;
    expect(um).toBeGreaterThan(3);
    expect(mit.a4.stuecke[3].y0 - ohne.a4.stuecke[3].y0).toBeCloseTo(um, 6);
  });

  it('fürs Pedal ist sie eine ganze Zeile – es läuft nicht darüber hinweg', () => {
    const [z] = schmaleZeilen(song, { ...AN, rolle: true }, 'Zwischenspiel');
    expect(satzplaene(song, AN).rolle.zeilen!.some((l) => l.y0 < z.y && z.y < l.y1)).toBe(true);
  });

  const LAGEN: Record<string, [string, string]> = {
    mitten: [FLOW, 'Zwischenspiel'],
    'am Anfang': ['Vorspiel, Vers 1, Chorus', 'Vorspiel'],
    'am Ende': ['Vers 1, Chorus, Nachspiel', 'Nachspiel'],
  };
  for (const [wo, [flow, name]] of Object.entries(LAGEN))
    for (const cols of [1, 2] as const)
      it(`${wo}, ${cols} Spalte(n): Anmerkungen an der Zeile liegen auf A4 und Rolle an derselben Stelle`, () => {
        const s = lied(flow);
        const opts = { ...AN, cols };
        const [a] = schmaleZeilen(s, opts, name);
        const [r] = schmaleZeilen(s, { ...opts, rolle: true }, name);
        const ziel = a4NachRolle(streifen(satzplaene(s, opts)), a.seite, a.x, a.y)!;
        expect(ziel.art).toBe('kern'); // dort darf auch auf der Rolle gemalt werden
        expect(ziel.x).toBeCloseTo(r.x, 3);
        expect(ziel.y).toBeCloseTo(r.y, 3);
      });

  it('am Anfang: jede Stelle der Rolle liegt weiter in höchstens einem Kern (sonst ginge Gemaltes doppelt)', () => {
    const kerne = streifen(satzplaene(lied('Vorspiel, Vers 1, Chorus'), AN)).filter(
      (k) => k.art === 'kern' && k.quelle.h > 0,
    );
    for (let y = 0.5; y < 250; y += 1)
      expect(
        kerne.filter((k) => y >= k.ziel.y && y < k.ziel.y + k.quelle.h).length,
      ).toBeLessThanOrEqual(1);
  });

  it('am Anfang: der erste Teil bleibt auf Seite 1, auch wenn er nur ohne die Zeile ganz passte', () => {
    for (let zeilen = 15; zeilen < 30; zeilen++) {
      const s = lied('Vorspiel, Vers 1, Chorus', zeilen);
      expect(satzplaene(s, AN).a4.stuecke[0].seite).toBe(0);
    }
  });

  for (const cols of [1, 2] as const)
    it(`am Ende allein auf neuer Seite oder Spalte (${cols} Spalte(n)): nichts geht verloren`, () => {
      let allein = 0;
      for (let zeilen = 4; zeilen < 34; zeilen++) {
        const s = lied('Vers 1, Chorus, Vers 2, Stille, Gebet', zeilen);
        const opts = { ...AN, cols };
        const plan = satzplaene(s, opts);
        const [z] = schmaleZeilen(s, opts, 'Stille');
        const spalte = z.x > PAGE_W / 2 ? 1 : 0;
        // Steht dort kein einziger Teil? Genau dieser Fall soll vorkommen.
        if (plan.a4.stuecke.some((t) => t.seite === z.seite && t.spalte === spalte)) continue;
        allein += 1;
        // Notiz an der Zeile: bleibt in ihrem Satz, wo sie ist.
        const anker = textZuAnker(plan.a4, z.seite, z.x / PAGE_W, z.y / PAGE_H, 'L')!;
        const [zurueck] = ankerZuText(plan.a4, anker);
        expect(zurueck.seite).toBe(z.seite);
        expect(zurueck.fy * PAGE_H).toBeCloseTo(z.y, 3);
        expect(a4NachRolle(streifen(plan), z.seite, z.x, z.y)).not.toBeNull();
        // Auf der Rolle Gemaltes hat an beiden Zeilen genau ein Ziel auf A4.
        for (const name of ['Stille', 'Gebet']) {
          const [r] = schmaleZeilen(s, { ...opts, rolle: true }, name);
          const ziele = streifen(plan).filter(
            (k) => k.art === 'kern' && r.y >= k.ziel.y && r.y < k.ziel.y + k.quelle.h,
          );
          expect(ziele, `${name}, ${zeilen} Zeilen`).toHaveLength(1);
        }
      }
      expect(allein).toBeGreaterThan(0);
    }, 20_000);

  for (const cols of [1, 2] as const)
    it(`an jedem Umbruch (${cols} Spalte(n)): auf der Zeile Gemaltes hat genau ein Ziel – die Zeile auf A4`, () => {
      const FLOWS = [
        'Vers 1, Zwischenspiel, Chorus, Stille, Gebet, Vers 2',
        'Vorspiel, Vers 1, Chorus, Vers 2, Stille, Gebet, Segen',
      ];
      let anLuecke = 0;
      for (const flow of FLOWS)
        for (let zeilen = 3; zeilen < 34; zeilen += 2) {
          const plan = satzplaene(lied(flow, zeilen), { ...AN, cols });
          const alle = streifen(plan);
          const kerne = alle.filter((k) => k.art === 'kern' && k.quelle.h > 0);
          plan.a4.eigene!.forEach((e, n) => {
            const r = plan.rolle.eigene![n];
            const m = (r.y1 - r.y0) / 2;
            const ziele = kerne.filter(
              (k) => r.y0 + m >= k.ziel.y && r.y0 + m < k.ziel.y + k.quelle.h,
            );
            expect(ziele, `${flow}, ${zeilen} Zeilen, Eintrag ${n}`).toHaveLength(1);
            expect(ziele[0].seite).toBe(e.seite);
            expect(ziele[0].quelle.y + (r.y0 + m - ziele[0].ziel.y)).toBeCloseTo(e.y0 + m, 3);
            const davor = plan.a4.stuecke.filter((s) => s.seite === e.seite && s.y1 < e.y0);
            if (davor.length === 0 && n > 0) anLuecke += 1;
          });
          // Unter dem Lied ist Platz zum Schreiben (#626) – auch, wenn es mit eigenen Einträgen endet.
          const ende = Math.max(
            ...plan.rolle.stuecke.map((s) => s.y1),
            ...plan.rolle.eigene!.map((e) => e.y1),
          );
          expect(kerne.some((k) => ende + 3 >= k.ziel.y && ende + 3 < k.ziel.y + k.quelle.h)).toBe(
            true,
          );
          // Kerne überschneiden sich auf der Rolle nie, und jede Stelle einer A4-Seite liegt in genau einem Streifen.
          for (let y = 0.5; y < plan.rolle.hoehe; y += 2)
            expect(
              kerne.filter((k) => y >= k.ziel.y && y < k.ziel.y + k.quelle.h).length,
            ).toBeLessThanOrEqual(1);
          for (let seite = 0; seite < plan.a4.seiten; seite++)
            for (let y = 0.5; y < PAGE_H; y += 9)
              for (const x of [30, 150])
                expect(
                  alle.filter(
                    ({ seite: s, quelle: q }) =>
                      s === seite && x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h,
                  ),
                ).toHaveLength(1);
        }
      expect(anLuecke).toBeGreaterThan(0);
    }, 20_000);

  it('lange Namen werden kleiner oder gekürzt, nie breiter als die Spalte', () => {
    const name = 'Lange gemeinsame Gebetszeit mit der ganzen Gemeinde und Musik im Hintergrund';
    const s = lied(`Vers 1, ${name}, Chorus`);
    const w = geschrieben(s, { ...AN, cols: 2, fontPt: 20 }).filter(
      (x) => x.stil === 'italic' && x.text.startsWith('Lange gem'),
    );
    const d = new jsPDF({ unit: 'mm', format: 'a4' });
    d.setFont('helvetica', 'italic');
    const z = w[w.length - 1];
    d.setFontSize(z.pt);
    expect(d.getTextWidth(z.text)).toBeLessThanOrEqual(89.1);
  });

  it('Blättern, Teilen und Rolle setzen dieselbe Reihenfolge (EIN Satz)', () => {
    const { owners } = generateSetlistPdfWithOwners([song], () => AN);
    expect(owners[0].satz).toEqual(satzplaene(song, AN).a4);
  });
});

describe('Anmerkungen wandern mit', () => {
  const song = lied('Vorspiel, Vers 1, Chorus, Zwischenspiel, Vers 2, Chorus');
  const aus = satzplaene(song, GESUNGEN).a4;
  const an = satzplaene(song, AN).a4;

  it('der Schalter ändert den Lage-Stempel; ohne ihn bleibt der Stempel, wie er war', () => {
    expect(lageStempel(AN, 'x')).not.toBe(lageStempel(GESUNGEN, 'x'));
    expect(lageStempel({ ...GESUNGEN, eigeneImBlatt: undefined }, 'x')).toBe(
      lageStempel(GESUNGEN, 'x'),
    );
  });

  it('eine Notiz an jedem Teil steht nach dem Umschalten an derselben Stelle ihres Teils – hin und zurück', () => {
    for (const [von, nach] of [
      [aus, an],
      [an, aus],
    ])
      for (const s of von.stuecke) {
        const fx = (s.x + 30) / PAGE_W;
        const fy = (s.y0 + 7) / PAGE_H;
        const [ziel] = ankerZuText(nach, textZuAnker(von, s.seite, fx, fy, 'L')!);
        const soll = nach.stuecke.find((t) => t.teil === s.teil)!;
        expect(ziel.seite).toBe(soll.seite);
        expect(ziel.fy * PAGE_H).toBeCloseTo(soll.y0 + 7, 3);
      }
  });

  it('eine Notiz neben der Zeile am Anfang hängt am ersten Teil und bleibt in ihrem Satz, wo sie ist', () => {
    const y = an.kopfEnde + 2;
    const anker = textZuAnker(an, 0, 0.4, y / PAGE_H, 'L')!;
    expect(anker.teil).toBe(0);
    expect(ankerZuText(an, anker)[0].fy * PAGE_H).toBeCloseTo(y, 3);
  });
});
