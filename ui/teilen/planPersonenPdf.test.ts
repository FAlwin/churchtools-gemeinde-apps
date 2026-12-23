/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PlanBlatt } from '@shared/dienstplan/planBlatt';
import type {
  PersonenBelegung,
  PersonenSeite,
  PersonenZeile,
} from '@shared/dienstplan/planPersonen';
import { ANZAHL_FARBEN } from '../../dienstplaner/src/personenFarben';
import { planBlattPdf } from './planBlattPdf';
import { DIENST_FARBEN } from './planPersonenPdf';

/** „Personen“ als PDF (E8-5): Monatsseiten, Blöcke, nie eine Zeile geteilt, Legende. Alle Namen erfunden. */
const zelle = (
  ...x:
    | [...[dienst: string, zustand: 'zugesagt' | 'angefragt'][], boolean]
    | [string, 'zugesagt' | 'angefragt'][]
): PersonenBelegung => ({
  schilder: x
    .filter((e) => typeof e !== 'boolean')
    .map((e) => ({
      dienst: (e as string[])[0],
      farbe: 2,
      zustand: (e as string[])[1] as 'zugesagt',
    })),
  abwesend: x.includes(true),
});
const zeile = (name: string, x: Partial<PersonenZeile> = {}): PersonenZeile => ({
  name,
  tags: '',
  gast: false,
  einsaetze: 1,
  zellen: [zelle(['Ton', 'zugesagt']), zelle(['Ton', 'angefragt'], true)],
  ...x,
});
const seite = (
  bloecke: [dienst: string, personen: number][],
  x: Partial<PersonenSeite> = {},
): PersonenSeite => ({
  monat: 'Januar 2027',
  teil: null,
  termine: [
    { datum: 'So, 03.01.', uhrzeit: '10:00', titel: 'Gottesdienst' },
    { datum: 'So, 10.01.', uhrzeit: '10:00', titel: 'Abendmahl' },
  ],
  bloecke: bloecke.map(([dienst, n], k) => ({
    dienst,
    farbe: k,
    personen: n,
    hinweis: null,
    zeilen: Array.from({ length: n }, (_, i) => zeile(`${dienst}${i + 1}`)),
  })),
  ...x,
});
const blatt = (personen: PersonenSeite[], x: Partial<PlanBlatt> = {}): PlanBlatt => ({
  titel: 'Dienstplan Musik',
  untertitel: '3. Januar – 7. Februar 2027',
  gemeinde: 'Beispielgemeinde',
  app: 'Dienstplaner',
  stand: 'Stand 23.12.2026, 10:00',
  quer: true,
  abschnitte: [],
  personen,
  mitAbwesenheiten: true,
  leer: null,
  dateiname: 'Dienstplan Musik Personen',
  ...x,
});
const pdf = (b: PlanBlatt) => planBlattPdf(b, 'helvetica');
const seitenText = async (b: PlanBlatt) =>
  ((await pdf(b)).internal.pages as unknown as string[][]).slice(1).map((s) => s.join('\n'));

describe('Plan „Personen“ als PDF', () => {
  it('Terminköpfe, Block mit Personenzahl, Namen, Tags, Einsätze, Legende', async () => {
    const s = seite([['Ton', 2]]);
    s.bloecke[0].zeilen[0].tags = 'Begleitung';
    const [t] = await seitenText(blatt([s]));
    for (const x of [
      '(Dienstplan Musik)',
      '(Januar 2027)',
      '(Name)',
      '(So, 03.01.)',
      '(10:00)',
      '(Abendmahl)',
      '(Einsätze)',
      '(Ton)',
      '(2 Personen)',
      '(Ton1)',
      '(Begleitung)',
      '(zugesagt)',
      '(angefragt)',
      '(abwesend)',
      '(Seite 1 von 1)',
    ])
      expect(t, x).toContain(x);
  });

  it('ohne „Abwesenheiten zeigen“ steht die Schraffur nicht in der Legende', async () => {
    const [t] = await seitenText(blatt([seite([['Ton', 1]])], { mitAbwesenheiten: false }));
    expect(t).not.toContain('(abwesend)');
    expect(t).toContain('(angefragt)');
  });

  it('schraffiert: eine abwesende Zelle zeichnet viele Striche mehr', async () => {
    const mit = seite([['Ton', 1]]);
    const ohne = seite([['Ton', 1]]);
    ohne.bloecke[0].zeilen[0].zellen[1].abwesend = false;
    const striche = async (s: PersonenSeite) =>
      (await seitenText(blatt([s], { mitAbwesenheiten: false })))[0].split(' l\n').length;
    expect(await striche(mit)).toBeGreaterThan((await striche(ohne)) + 10);
  });

  it('jeder Monat beginnt auf einer neuen Seite und heißt dort so; ein Teil nennt sich', async () => {
    const t = await seitenText(
      blatt([
        seite([['Ton', 2]], { teil: '1 von 2' }),
        seite([['Ton', 2]], { monat: 'Februar 2027' }),
      ]),
    );
    expect(t).toHaveLength(2);
    expect(t[0]).toContain('(Januar 2027 · Teil 1 von 2)');
    expect(t[0]).toContain('(im Monat)');
    expect(t[1]).toContain('(Februar 2027)');
    expect(t[1]).not.toContain('(im Monat)');
  });

  it('16 Personen und 12 Termine passen auf eine Seite', async () => {
    const s = seite([['Musik', 16]]);
    s.termine = Array.from({ length: 12 }, (_, i) => ({
      datum: `So, ${String(i + 1).padStart(2, '0')}.01.`,
      uhrzeit: '10:00',
      titel: 'Gottesdienst',
    }));
    for (const z of s.bloecke[0].zeilen)
      z.zellen = s.termine.map(() => zelle(['Musik', 'zugesagt']));
    expect((await pdf(blatt([s]))).getNumberOfPages()).toBe(1);
  });

  it('ein Block, der nicht mehr hierher passt, wandert ganz auf die nächste Seite – mit Terminköpfen', async () => {
    const t = await seitenText(
      blatt([
        seite([
          ['Ton', 14],
          ['Licht', 10],
        ]),
      ]),
    );
    expect(t).toHaveLength(2);
    expect(t[0]).not.toContain('(Licht');
    for (const x of ['(Licht1)', '(Licht10)', '(So, 03.01.)', '(Januar 2027)'])
      expect(t[1], x).toContain(x);
    expect(t[1]).not.toContain('(Fortsetzung)');
  });

  it('ein Block, der länger als eine Seite ist, läuft weiter – jede Person genau einmal', async () => {
    const t = await seitenText(blatt([seite([['Ton', 40]])]));
    expect(t.length).toBeGreaterThan(1);
    expect(t[1]).toContain('Fortsetzung');
    expect(t[1]).toContain('(So, 03.01.)');
    const alle = t.join('\n');
    for (let i = 1; i <= 40; i++) expect(alle.split(`(Ton${i})`).length - 1, `Ton${i}`).toBe(1);
  });

  it('ein Hinweis zu Nicht-Sichtbarem steht am Block', async () => {
    const s = seite([['Ton', 1]]);
    s.bloecke[0].hinweis = 'Abwesenheiten nicht sichtbar';
    expect((await seitenText(blatt([s])))[0]).toContain('Abwesenheiten nicht sichtbar');
  });

  it('„alle zusammen“: kein Blockkopf, mehrere Schilder untereinander machen die Zeile höher', async () => {
    const zusammen = (n: number) => {
      const s = seite([['Ton', 40]]);
      s.bloecke[0].dienst = null;
      for (const z of s.bloecke[0].zeilen)
        z.zellen[0] = zelle(
          ...Array.from({ length: n }, (_, i): [string, 'zugesagt'] => [`Dienst${i}`, 'zugesagt']),
        );
      return s;
    };
    const [einfach, dreifach] = [
      await seitenText(blatt([zusammen(1)])),
      await seitenText(blatt([zusammen(3)])),
    ];
    expect(einfach.join('\n')).not.toContain('Personen)');
    expect(einfach.join('\n')).not.toContain('Fortsetzung');
    expect(dreifach.join('\n')).toContain('(Dienst2)');
    expect(dreifach.length).toBeGreaterThan(einfach.length);
  });

  it('„alle zusammen“: der Hinweis steht über der Liste, auf jeder Seite', async () => {
    const s = seite([['Ton', 40]]);
    s.bloecke[0].dienst = null;
    s.bloecke[0].hinweis = 'Ton: Abwesenheiten nicht sichtbar';
    const t = await seitenText(blatt([s]));
    expect(t.length).toBeGreaterThan(1);
    for (const x of t) expect(x).toContain('Abwesenheiten nicht sichtbar');
  });

  it('ein langer Hinweis bricht um und steht ganz da – auch bei nur einem Termin, in beiden Listen', async () => {
    const dienste = Array.from({ length: 12 }, (_, i) => `Dienstname${i}`).join(', ');
    for (const dienst of [null, 'Ton']) {
      const s = seite([['Ton', 1]]);
      s.termine = s.termine.slice(0, 1);
      s.bloecke[0].dienst = dienst;
      s.bloecke[0].zeilen[0].zellen = [zelle(['Ton', 'zugesagt'])];
      s.bloecke[0].hinweis = `Abwesenheiten nicht sichtbar: ${dienste}`;
      const [t] = await seitenText(blatt([s]));
      expect(t).not.toContain('…');
      for (let i = 0; i < 12; i++) expect(t, `Dienstname${i}`).toContain(`Dienstname${i}`);
    }
  });

  it('nach dem Umbruch ist die erste Zeile unter den Terminköpfen nicht gefüllt', async () => {
    const s = seite([['Ton', 40]]);
    s.bloecke[0].dienst = null;
    const t = await seitenText(blatt([s]));
    expect(t.length).toBeGreaterThan(1);
    for (const x of t) {
      // Gefüllte Rechtecke in Tabellenbreite: zuerst die Terminköpfe, dann die Zebra-Zeilen (PDF: y wächst nach oben).
      const alle = [...x.matchAll(/[\d.]+ ([\d.]+) ([\d.]+) -([\d.]+) re\nf/g)].map((m) =>
        m.slice(1).map(Number),
      );
      const [kopf, ...zebra] = alle.filter(([, w]) => w === Math.max(...alle.map((r) => r[1])));
      // Zwischen Kopf-Unterkante und der ersten Füllung liegt eine ganze, ungefüllte Zeile.
      expect(kopf[0] - kopf[2] - zebra[0][0]).toBeGreaterThan(10);
    }
  });

  it('ein langer Dienstname wird umbrochen, nie gekürzt', async () => {
    const s = seite([['Ton', 1]]);
    s.termine = Array.from({ length: 12 }, () => s.termine[0]);
    s.bloecke[0].zeilen[0].zellen = s.termine.map(() => zelle(['Kinderbetreuung', 'zugesagt']));
    const [t] = await seitenText(blatt([s]));
    expect(t).not.toContain('Kinder…');
    const teile = [...t.matchAll(/\((Kinder[^)]*-)\) Tj[\s\S]*?\(([^)]*ung)\) Tj/g)][0];
    expect(teile[1].slice(0, -1) + teile[2]).toBe('Kinderbetreuung');
  });

  it('die Dienstfarben sind dieselben wie am Bildschirm (`--dienst-*` in `_farben.scss`)', () => {
    const scss = readFileSync(new URL('../design/_farben.scss', import.meta.url), 'utf8');
    const rgb = [...scss.matchAll(/--dienst-(\d): oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)/g)].map(
      ([, , L, C, H]) => {
        const h = (Number(H) * Math.PI) / 180;
        const [l, a, b] = [Number(L) / 100, Number(C) * Math.cos(h), Number(C) * Math.sin(h)];
        const x = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
        const y = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
        const z = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
        return [
          4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
          -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
          -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
        ].map((v) => {
          const c = Math.min(1, Math.max(0, v));
          return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
        });
      },
    );
    expect(rgb).toHaveLength(ANZAHL_FARBEN);
    expect(DIENST_FARBEN).toEqual(rgb);
  });
});
