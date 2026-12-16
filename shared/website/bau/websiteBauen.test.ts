import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seiteSchema, type Baustein, type Seite } from '../modell';
import { seiteSpeichern } from '../speicher';
import { schriftDateien } from '../schriften';
import { baustein, menue, seite, seiteMit, YT_ID } from '../website.testdaten';
import { bauStand, type BauStandOk, type BauWarnung } from './bauStand';
import { hinweisSeite, websiteBauen, type BauKontext } from './websiteBauen';
import { fakeFreigabeSpeicher, kategorienAus, websiteGrund } from './bau.testutil';

const T1 = new Date('2026-11-10T10:00:00Z');
const hier = (...p: string[]) => join(__dirname, '..', ...p);
const CSS = readFileSync(hier('website.css'), 'utf8');
const SKRIPT = readFileSync(hier('website.js'), 'utf8');

const kontext = (o: Partial<BauKontext> = {}): BauKontext => ({
  cssText: CSS,
  skriptText: SKRIPT,
  zeitzone: 'Europe/Berlin',
  ...o,
});

const HASH = 'abcdef0123456789abcdef0123456789';
const ctBild = (nr: number, breite = 1600) => ({ id: `${nr}/${HASH}`, breite, hoehe: 900 });

const startseite = (o: Partial<Seite> = {}) =>
  seite({ id: 'start', titel: 'Startseite', pfad: 'start', ...o });
const weitere = (
  id: string,
  bausteine: Baustein[] = [baustein('text', { id: `t-${id}` })],
  o: Partial<Seite> = {},
) => seiteMit(bausteine, { id, titel: `Seite ${id}`, pfad: id, startseite: undefined, ...o });

/** Baut aus echten Erzeugern: schreibt in „Veröffentlicht“ und liest zurück (`bauStand`). */
async function stand(
  seiten: Seite[],
  o: Parameters<typeof websiteGrund>[1] = {},
): Promise<BauStandOk> {
  const s = fakeFreigabeSpeicher();
  await websiteGrund(s, o);
  for (const x of seiten) await seiteSpeichern(s.onlineOrt, x, T1);
  const r = bauStand(kategorienAus(s));
  if (!r.ok) throw new Error(r.meldung);
  return r;
}
const bauen = async (seiten: Seite[], o: Parameters<typeof websiteBauen>[1] = kontext(), g = {}) =>
  websiteBauen(await stand(seiten, g), o);
const datei = (r: ReturnType<typeof websiteBauen>, pfad: string) =>
  r.dateien.find((d) => d.pfad === pfad)?.inhalt;
const urls = (html: string, attr: string) =>
  [...html.matchAll(new RegExp(`${attr}="([^"]*)"`, 'g'))].flatMap((m) => m[1].split(', '));

const texte = (w: readonly BauWarnung[]): string[] => w.map((x) => x.text);

afterEach(() => vi.useRealTimers());

describe('websiteBauen – Dateien und Adressen', () => {
  it('Startseite, weitere Seiten, 404, Stylesheet, Skript und robots – sortiert, ohne Doppelte', async () => {
    const r = await bauen([startseite(), weitere('ueber-uns'), weitere('gruppen')]);
    const pfade = r.dateien.map((d) => d.pfad);
    expect(pfade).toEqual([...pfade].sort());
    expect(new Set(pfade).size).toBe(pfade.length);
    expect(pfade.filter((p) => !p.startsWith('assets/'))).toEqual([
      '404.html',
      'gruppen/index.html',
      'index.html',
      'robots.txt',
      'ueber-uns/index.html',
    ]);
    // Die Reihenfolge der beiden Hash-Namen hängt vom Inhalt ab – hier zählt nur, dass es genau eine .css und eine .js gibt.
    expect(
      pfade
        .filter((p) => p.startsWith('assets/'))
        .sort((a, b) => (a.split('.').pop()! < b.split('.').pop()! ? -1 : 1)),
    ).toEqual([
      expect.stringMatching(/^assets\/website-[0-9a-f]{8}\.css$/),
      expect.stringMatching(/^assets\/website-[0-9a-f]{8}\.js$/),
    ]);
  });

  it('Stylesheet und Skript tragen den Text von außen, die Seiten zeigen genau auf sie', async () => {
    const r = await bauen([startseite(), weitere('a')]);
    const css = r.dateien.find((d) => d.pfad.endsWith('.css'))!;
    const js = r.dateien.find((d) => d.pfad.endsWith('.js'))!;
    expect(css.inhalt).toBe(CSS);
    expect(js.inhalt).toBe(SKRIPT);
    for (const p of ['index.html', 'a/index.html', '404.html']) {
      const html = datei(r, p)!;
      expect(html).toContain(`<link rel="stylesheet" href="/${css.pfad}">`);
      expect(html).toContain(`<script src="/${js.pfad}" defer></script>`);
    }
  });

  it('der Hash im Namen folgt dem Inhalt (anderer Text, anderer Name – gleicher Text, gleicher Name)', async () => {
    const s = await stand([startseite()]);
    const name = (k: BauKontext, art: string) =>
      websiteBauen(s, k).dateien.find((d) => d.pfad.endsWith(art))!.pfad;
    expect(name(kontext(), '.css')).toBe(name(kontext(), '.css'));
    expect(name(kontext({ cssText: `${CSS}\n/* neu */` }), '.css')).not.toBe(
      name(kontext(), '.css'),
    );
    expect(name(kontext({ skriptText: `${SKRIPT}\n//neu` }), '.js')).not.toBe(
      name(kontext(), '.js'),
    );
  });

  it('Adressen der Seiten wie im Renderer (standardAdresse): Startseite „/“, sonst „/<pfad>/“ – im Menü', async () => {
    const r = await bauen([startseite(), weitere('ueber-uns')], kontext(), {
      menue: menue([
        { titel: 'Start', ziel: { art: 'seite', seiteId: 'start' } },
        { titel: 'Über', ziel: { art: 'seite', seiteId: 'ueber-uns' } },
      ]),
    });
    const html = datei(r, 'index.html')!;
    expect(html).toContain('<a href="/" aria-current="page">Start</a>');
    expect(html).toContain('<a href="/ueber-uns/">Über</a>');
  });

  it('robots.txt: bei noindex alles gesperrt, sonst erlaubt', async () => {
    const aus = await bauen([startseite()], kontext(), { einstellungen: { noindex: true } });
    const an = await bauen([startseite()], kontext(), { einstellungen: { noindex: false } });
    expect(datei(aus, 'robots.txt')).toBe('User-agent: *\nDisallow: /\n');
    expect(datei(an, 'robots.txt')).toBe('User-agent: *\nAllow: /\n');
  });

  it('noindex im Kontext erzwingt den Schutz – in robots.txt UND im Meta-Tag, auch wenn die Einstellungen es erlauben', async () => {
    const erlaubt = { einstellungen: { noindex: false } };
    const aus = await bauen([startseite()], kontext({ noindex: true }), erlaubt);
    const an = await bauen([startseite()], kontext(), erlaubt);
    expect(datei(aus, 'robots.txt')).toBe('User-agent: *\nDisallow: /\n');
    expect(datei(aus, 'index.html')).toContain('<meta name="robots" content="noindex">');
    expect(datei(an, 'index.html')).not.toContain('noindex');
    expect(aus.fingerabdruck).not.toBe(an.fingerabdruck);
  });

  it('Warnungen tragen eine Art: bei fehlender Startseite „startseite“, bei Bild ohne CT-Kennung „bild“', async () => {
    const r = await bauen([
      weitere('a', [
        baustein('bild', { id: 'bi', bild: { id: 'platzhalter', breite: 10, hoehe: 10 } }),
      ]),
    ]);
    const arten = r.warnungen.map((w) => w.art);
    expect(arten).toContain('startseite');
    expect(arten).toContain('bild');
  });

  it('die Daten der dynamischen Bausteine kommen im Ergebnis an', async () => {
    const r = await bauen(
      [startseite({ abschnitte: seiteMit([baustein('termine')]).abschnitte })],
      kontext({
        termine: [
          {
            titel: 'Gebetsabend',
            beginn: '2026-12-12T18:00:00Z',
            ende: '2026-12-12T19:00:00Z',
            ganztaegig: false,
            kalenderId: 1,
          },
        ],
      }),
    );
    expect(datei(r, 'index.html')).toContain('Gebetsabend');
  });
});

describe('websiteBauen – die Seite „nicht gefunden“', () => {
  it('404.html: Titel, kurzer Text, Link zur Startseite; dieselben Einstellungen und dasselbe Menü', async () => {
    const m = menue([{ titel: 'Start', ziel: { art: 'seite', seiteId: 'start' } }]);
    const r = await bauen([startseite()], kontext(), {
      menue: m,
      einstellungen: { name: 'Gemeinde Z' },
    });
    const html = datei(r, '404.html')!;
    expect(html).toContain('<title>Seite nicht gefunden – Gemeinde Z</title>');
    expect(html).toContain('Diese Seite gibt es nicht (mehr).');
    expect(html).toContain('href="/"');
    expect(html).toContain('<nav class="w-nav" id="w-nav"');
    expect(html).toContain('>Start</a>');
  });

  it('besteht das Schema – mit und ohne Startseite', () => {
    expect(
      seiteSchema.safeParse(hinweisSeite('Seite nicht gefunden', 'Text', startseite())).success,
    ).toBe(true);
    expect(
      seiteSchema.safeParse(hinweisSeite('Seite nicht gefunden', 'Text', undefined)).success,
    ).toBe(true);
  });

  it('keine Startseite: Warnung, „/“ ist die 404 mit Hinweis – es stürzt nichts ab', async () => {
    const r = await bauen([weitere('a')]);
    expect(texte(r.warnungen)).toContain(
      'Es ist keine Startseite festgelegt – die Adresse „/“ zeigt „Seite nicht gefunden“ mit einem Hinweis.',
    );
    expect(datei(r, 'index.html')).toContain('noch keine Startseite festgelegt');
    expect(datei(r, 'index.html')).toContain('Seite nicht gefunden');
    expect(datei(r, 'a/index.html')).toBeDefined();
    expect(datei(r, '404.html')).not.toContain('keine Startseite');
  });

  it('gar keine Seite: trotzdem ein gültiger Bau', async () => {
    const r = await bauen([]);
    expect(r.dateien.map((d) => d.pfad)).toContain('index.html');
    expect(r.dateien.map((d) => d.pfad)).toContain('404.html');
  });

  it('zwei Startseiten: die erste (nach Pfad) ist es, die andere liegt unter ihrem Pfad', async () => {
    const r = await bauen([
      startseite({ pfad: 'zweite' }),
      startseite({ id: 'start-b', titel: 'Start B', pfad: 'erste' }),
    ]);
    expect(datei(r, 'index.html')).toContain('Start B');
    expect(datei(r, 'zweite/index.html')).toContain('Startseite');
    expect(texte(r.warnungen).join('\n')).toMatch(/mehr als eine Startseite/);
  });

  it('zwei Seiten mit demselben Pfad: die erste gilt, die andere wird nicht ausgeliefert', async () => {
    const r = await bauen([
      startseite(),
      weitere('a', undefined, { titel: 'Alpha' }),
      weitere('b', undefined, { titel: 'Beta', pfad: 'a' }),
    ]);
    expect(r.dateien.filter((d) => d.pfad === 'a/index.html')).toHaveLength(1);
    expect(texte(r.warnungen).join('\n')).toMatch(
      /Der Pfad „a“ wird von „Alpha“ und „Beta“ benutzt – „Beta“ wird nicht ausgeliefert/,
    );
  });
});

describe('websiteBauen – Bilder', () => {
  it('Bildadressen /bilder/<dateiId>-<hash12>-<breite>.webp – die Liste ist genau das, was der Renderer anfragt', async () => {
    const bild = ctBild(77, 1600);
    const r = await bauen([startseite(), weitere('a', [baustein('bild', { id: 'bi', bild })])]);
    const html = datei(r, 'a/index.html')!;
    const gefragt = new Set(urls(html, 'srcset').map((u) => u.replace(/ \d+w$/, '')));
    expect(gefragt.size).toBeGreaterThan(1);
    expect(r.bilder.map((b) => `/${b.pfad}`)).toEqual([...gefragt].sort());
    expect(r.bilder.find((b) => b.breite === 480)).toEqual({
      bild,
      breite: 480,
      pfad: `bilder/77-${HASH.slice(0, 12)}-480.webp`,
    });
    expect(r.bilder.map((b) => b.breite).sort((a, b) => a - b)).toEqual([480, 800, 1200, 1600]);
  });

  it('dasselbe Bild auf mehreren Seiten und im Logo: je Breite genau ein Eintrag', async () => {
    const bild = ctBild(5);
    const r = await bauen(
      [
        startseite(),
        weitere('a', [baustein('bild', { id: 'b1', bild })]),
        weitere('b', [baustein('bild', { id: 'b2', bild })]),
      ],
      kontext(),
      { einstellungen: { logo: bild } },
    );
    expect(r.bilder).toHaveLength(4);
    expect(new Set(r.bilder.map((b) => b.pfad)).size).toBe(4);
  });

  it('kein ChurchTools-Bild (Platzhalter): Warnung, kein <img> – der Bau bricht nicht ab', async () => {
    const r = await bauen([
      startseite(),
      weitere('a', [baustein('bild', { id: 'bi', bild: { id: 'platzhalter' } })]),
    ]);
    expect(r.bilder).toEqual([]);
    expect(datei(r, 'a/index.html')).not.toContain('<img'); // kein kaputtes Bild auf der Website
    expect(texte(r.warnungen)).toContain(
      'Auf der Seite „Seite a“ steht ein Bild („platzhalter“), das kein Bild aus ChurchTools ist – es fehlt auf der Website.',
    );
    expect(texte(r.warnungen).filter((w) => w.includes('platzhalter'))).toHaveLength(1); // nicht je Breite
  });
});

describe('websiteBauen – Schriften', () => {
  it('Auswahl-Schriften samt Lizenz, eigene Schrift nach Dateinummer – genau die, die das Theme anfragt', async () => {
    const schriften = {
      text: { art: 'auswahl', name: 'Quicksand' },
      ueberschrift: { art: 'eigene', name: 'Meine Schrift', datei: '2563', gewichte: '400 700' },
      akzent: { art: 'auswahl', name: 'Caveat Brush' },
    } as const;
    const r = await bauen([startseite()], kontext(), { einstellungen: { schriften } });
    expect(r.schriften).toEqual([
      {
        art: 'lizenz',
        datei: 'caveat-brush.LICENSE.txt',
        pfad: 'schriften/caveat-brush.LICENSE.txt',
      },
      { art: 'auswahl', datei: 'caveat-brush.woff2', pfad: 'schriften/caveat-brush.woff2' },
      { art: 'eigene', datei: '2563', pfad: 'schriften/eigen-2563.woff2' },
      { art: 'auswahl', datei: 'quicksand-var.woff2', pfad: 'schriften/quicksand-var.woff2' },
      { art: 'lizenz', datei: 'quicksand.LICENSE.txt', pfad: 'schriften/quicksand.LICENSE.txt' },
    ]);
    // Gegen den Erzeuger: dieselben Dateien, die `schriftDateien` nennt.
    expect(
      r.schriften
        .filter((s) => s.art !== 'lizenz')
        .map((s) => s.datei)
        .sort(),
    ).toEqual([...schriftDateien(schriften)].sort());
    const html = datei(r, 'index.html')!;
    expect(html).toContain('url("/schriften/quicksand-var.woff2")');
    expect(html).toContain('url("/schriften/eigen-2563.woff2")');
  });

  it('ohne gewählte Schriften: nichts', async () => {
    expect((await bauen([startseite()])).schriften).toEqual([]);
  });
});

describe('websiteBauen – Warnungen aus dem Stand und der Gesamtprüfung', () => {
  it('die Warnungen des Online-Stands kommen mit, die Hinweise der Gesamtprüfung auch (Link auf eine fehlende Seite in der Fußzeile)', async () => {
    const r = await bauen([startseite()], kontext(), {
      menue: null,
      einstellungen: {
        fusszeile: [{ titel: 'Impressum', ziel: { art: 'seite', seiteId: 'gibt-es-nicht' } }],
      },
    });
    expect(texte(r.warnungen)).toContain(
      'Das Menü ist nicht veröffentlicht – die Website wird ohne Menü gebaut.',
    );
    expect(texte(r.warnungen)).toContain(
      'Fußzeile „Impressum“ zeigt auf eine Seite, die es nicht gibt.',
    );
  });
});

describe('websiteBauen – deterministisch', () => {
  it('gleiche Eingabe, byte-gleiche Ausgabe – auch wenn zwischen den Läufen Zeit vergeht', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    const s = await stand([startseite(), weitere('a'), weitere('b')]);
    const a = websiteBauen(s, kontext());
    vi.setSystemTime(new Date('2027-03-04T15:16:17Z'));
    const b = websiteBauen(s, kontext());
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(b.fingerabdruck).toBe(a.fingerabdruck);
    expect(a.fingerabdruck).toMatch(/^[0-9a-f]{8}$/);
  });

  it('die Reihenfolge der Seiten in der Eingabe ändert nichts', async () => {
    const s = await stand([startseite(), weitere('a'), weitere('b')]);
    const gedreht: BauStandOk = { ...s, seiten: [...s.seiten].reverse() };
    expect(websiteBauen(gedreht, kontext())).toEqual(websiteBauen(s, kontext()));
  });

  it('jede Änderung am Erzeugten ändert den Fingerabdruck (Seite, Stylesheet, Skript, noindex, Bild)', async () => {
    const basis = (await bauen([startseite(), weitere('a')])).fingerabdruck;
    const anders = [
      await bauen([startseite(), weitere('a', [baustein('text', { id: 't-a', markdown: 'Neu' })])]),
      await bauen([startseite(), weitere('a')], kontext({ cssText: `${CSS} ` })),
      await bauen([startseite(), weitere('a')], kontext({ skriptText: `${SKRIPT} ` })),
      await bauen([startseite(), weitere('a')], kontext(), { einstellungen: { noindex: true } }),
      await bauen([startseite(), weitere('a', [baustein('bild', { id: 'bi', bild: ctBild(9) })])]),
    ].map((x) => x.fingerabdruck);
    expect(new Set([basis, ...anders]).size).toBe(6);
  });

  it('Seiten mit YouTube-Video: Sperre im HTML, nie ein iframe', async () => {
    const r = await bauen(
      [startseite({ abschnitte: seiteMit([baustein('livestream')]).abschnitte })],
      kontext({
        livestream: {
          aktuell: { id: 'v', titel: 'GD', datum: '2026-12-06T08:00:00Z', youtubeId: YT_ID },
          archiv: [],
        },
      }),
    );
    expect(datei(r, 'index.html')).toContain(`data-youtube="${YT_ID}"`);
    expect(datei(r, 'index.html')).not.toContain('<iframe');
  });
});
