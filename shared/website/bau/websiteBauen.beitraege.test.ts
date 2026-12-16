import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { beitraegeAusCt, bildreihenfolgeFestigen, termineAusCt } from '../beitraegeTermine';
import { VERFASSER, ctBeitrag, ctTermin } from '../beitraegeTermine.testutil';
import { BAU_ORDNER, istReservierterPfad, type Baustein, type Seite } from '../modell';
import { BEITRAG_BREITEN, type Beitrag } from '../render';
import { seiteSpeichern } from '../speicher';
import { baustein, seiteMit } from '../website.testdaten';
import { bauStand, type BauStandOk } from './bauStand';
import { fakeFreigabeSpeicher, kategorienAus, websiteGrund } from './bau.testutil';
import { websiteBauen, type BauErgebnis, type BauKontext } from './websiteBauen';

/**
 * **Beiträge, Termine und Bildansichten im Bau** (W5-5-2): Die Daten kommen aus den Erzeugern (`ctBeitrag`, `ctTermin` →
 * `beitraegeAusCt`, `termineAusCt`), der Stand aus den echten Speicher-Erzeugern – nie als handgeschriebene Endform.
 */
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

const liste = (): Baustein[] => [baustein('beitraege', { id: 'b-liste', anzahl: 10 })];
const startseite = (bausteine: Baustein[] = liste(), o: Partial<Seite> = {}) =>
  seiteMit(bausteine, { id: 'start', titel: 'Startseite', pfad: 'start', ...o });
const weitere = (id: string, bausteine: Baustein[] = liste(), o: Partial<Seite> = {}) =>
  seiteMit(bausteine, { id, titel: `Seite ${id}`, pfad: id, startseite: undefined, ...o });

async function stand(
  seiten: Seite[],
  g: Parameters<typeof websiteGrund>[1] = {},
): Promise<BauStandOk> {
  const s = fakeFreigabeSpeicher();
  await websiteGrund(s, g);
  for (const x of seiten) await seiteSpeichern(s.onlineOrt, x, T1);
  const r = bauStand(kategorienAus(s));
  if (!r.ok) throw new Error(r.meldung);
  return r;
}
const bauen = async (seiten: Seite[], beitraege: Beitrag[], k: Partial<BauKontext> = {}, g = {}) =>
  websiteBauen(await stand(seiten, g), kontext({ beitraege, ...k }));
const datei = (r: BauErgebnis, pfad: string) => r.dateien.find((d) => d.pfad === pfad)?.inhalt;
const pfade = (r: BauErgebnis) => r.dateien.map((d) => d.pfad);

const beitrag = (id: number, bilder: number[], o: Parameters<typeof ctBeitrag>[0] = {}) =>
  beitraegeAusCt([ctBeitrag({ id, bilder, ...o })])[0];
const ansichten = (r: BauErgebnis) => pfade(r).filter((p) => p.startsWith('beitraege/'));
/** Das Ziel von „×“ in einer Bildansicht. */
const zurueck = (r: BauErgebnis, pfad: string) =>
  /class="w-ba-zu" href="([^"]*)"/.exec(datei(r, pfad)!)?.[1];

describe('Bildansichten im Bau', () => {
  it('ein Beitrag auf Startseite UND weiterer Seite: je Seite eine Bildansicht, „×“ führt auf die Seite, von der man kam', async () => {
    const r = await bauen([startseite(), weitere('ueber-uns')], [beitrag(22, [4010, 4011])]);
    expect(ansichten(r)).toEqual(['beitraege/22/index.html', 'beitraege/22/ueber-uns/index.html']);
    expect(zurueck(r, 'beitraege/22/index.html')).toBe('/#w-beitrag-22');
    expect(zurueck(r, 'beitraege/22/ueber-uns/index.html')).toBe('/ueber-uns/#w-beitrag-22');
    // Jede Seite verlinkt auf IHRE Bildansicht.
    expect(datei(r, 'index.html')).toContain('href="/beitraege/22/#bild-2"');
    expect(datei(r, 'index.html')).not.toContain('/beitraege/22/ueber-uns/');
    expect(datei(r, 'ueber-uns/index.html')).toContain('href="/beitraege/22/ueber-uns/#bild-2"');
    // Der Anker, auf den „×“ zeigt, steht wirklich auf der Seite.
    expect(datei(r, 'index.html')).toContain('id="w-beitrag-22"');
    expect(datei(r, 'ueber-uns/index.html')).toContain('id="w-beitrag-22"');
  });

  it('die erste Seite ist die Startseite – auch wenn sie in der Eingabe hinten steht; ohne Startseite die erste in der Reihenfolge der Seiten', async () => {
    const mitStart = await stand([weitere('a'), weitere('b'), startseite()]);
    const r = websiteBauen(
      { ...mitStart, seiten: [...mitStart.seiten].reverse() },
      kontext({ beitraege: [beitrag(22, [4010])] }),
    );
    expect(zurueck(r, 'beitraege/22/index.html')).toBe('/#w-beitrag-22');
    expect(ansichten(r)).toEqual([
      'beitraege/22/a/index.html',
      'beitraege/22/b/index.html',
      'beitraege/22/index.html',
    ]);
    const ohneStart = await bauen([weitere('b'), weitere('a')], [beitrag(22, [4010])]);
    expect(zurueck(ohneStart, 'beitraege/22/index.html')).toBe('/a/#w-beitrag-22');
    expect(ansichten(ohneStart)).toContain('beitraege/22/b/index.html');
  });

  it('ein Beitrag nur auf einer weiteren Seite: seine erste (und einzige) Bildansicht ist beitraege/<id>/index.html', async () => {
    const r = await bauen(
      [startseite([baustein('text', { id: 't' })]), weitere('news')],
      [beitrag(22, [4010])],
    );
    expect(ansichten(r)).toEqual(['beitraege/22/index.html']);
    expect(zurueck(r, 'beitraege/22/index.html')).toBe('/news/#w-beitrag-22');
  });

  it('ein Beitrag ohne Bilder hat keine Bildansicht; mehrere Beiträge haben je eine', async () => {
    const r = await bauen(
      [startseite()],
      [beitrag(1, []), beitrag(2, [4010]), beitrag(3, [4011, 4012])],
    );
    expect(ansichten(r)).toEqual(['beitraege/2/index.html', 'beitraege/3/index.html']);
  });

  it('nur was der Renderer anfragt: ein Beitrag, den keine Seite zeigt, bekommt keine Bildansicht', async () => {
    const r = await bauen([startseite([baustein('text', { id: 't' })])], [beitrag(22, [4010])]);
    expect(ansichten(r)).toEqual([]);
  });

  it('jede .html unter beitraege/ hat noindex und kein Skript – auch wenn die Einstellungen die Suche erlauben', async () => {
    const r = await bauen(
      [startseite(), weitere('a')],
      [beitrag(22, [4010, 4011]), beitrag(23, [4012])],
      {},
      {
        einstellungen: { noindex: false },
      },
    );
    const gefunden = ansichten(r).filter((p) => p.endsWith('.html'));
    expect(gefunden.length).toBe(4);
    for (const p of gefunden) {
      expect(datei(r, p), p).toContain('<meta name="robots" content="noindex">');
      expect(datei(r, p), p).not.toContain('<script');
    }
    // Die Seiten der Website bleiben bei der Einstellung.
    expect(datei(r, 'index.html')).not.toContain('noindex');
  });

  it('bei noindex (Test-Adresse) hat JEDE .html im Bau das Meta-Tag – auch die Bildansichten', async () => {
    const r = await bauen([startseite(), weitere('a')], [beitrag(22, [4010])], { noindex: true });
    const html = r.dateien.filter((d) => d.pfad.endsWith('.html'));
    expect(html.length).toBeGreaterThan(4);
    for (const d of html)
      expect(d.inhalt, d.pfad).toContain('<meta name="robots" content="noindex">');
  });

  it('eine unbrauchbare Beitrags-ID (Teil eines Dateipfads!): keine Datei, eine Warnung, die Kacheln sind keine Links', async () => {
    const boese = ['../../x', '1/../2', '12a', '', ' 7', '٣'];
    for (const id of boese) {
      const b = { ...beitrag(22, [4010]), id };
      const r = await bauen([startseite()], [b]);
      expect(ansichten(r), id).toEqual([]);
      expect(
        pfade(r).every((p) => !p.includes('..')),
        id,
      ).toBe(true);
      expect(r.warnungen.map((w) => w.text).join('\n'), id).toContain('unbrauchbare Nummer');
      expect(datei(r, 'index.html'), id).toContain('<span class="w-beitrag-kachel">');
      expect(datei(r, 'index.html'), id).not.toContain('class="w-beitrag-kachel" href');
    }
  });
});

describe('Bilder und Verfasser im Bau', () => {
  it('kein Beitragsbild in der Breite 1600 – nur 480, 800 und 1200', async () => {
    const r = await bauen([startseite()], [beitrag(22, [4010, 4011, 4012, 4013, 4014])]);
    expect(r.bilder.length).toBeGreaterThan(0);
    expect(new Set(r.bilder.map((b) => b.breite))).toEqual(new Set(BEITRAG_BREITEN));
    for (const b of r.bilder) {
      expect(BEITRAG_BREITEN as readonly number[]).toContain(b.breite);
      expect(b.pfad).not.toContain('-1600.webp');
    }
    for (const d of r.dateien.filter((x) => x.pfad.endsWith('.html')))
      expect(d.inhalt, d.pfad).not.toMatch(/1600w|-1600\.webp/);
  });

  it('die Bilder laufen durch dieselbe Adresse wie alle anderen: eigene WebP-Kopien unter bilder/, ohne Doppelte, genau was gefragt wurde', async () => {
    const r = await bauen(
      [startseite(), weitere('a')],
      [beitrag(22, [4010, 4011]), beitrag(23, [4010])],
    );
    expect(new Set(r.bilder.map((b) => b.pfad)).size).toBe(r.bilder.length);
    // Zwei Beiträge, zwei Seiten, aber nur zwei verschiedene Bilder in drei Breiten.
    expect(r.bilder).toHaveLength(2 * BEITRAG_BREITEN.length);
    for (const b of r.bilder)
      expect(b.pfad).toMatch(/^bilder\/40(10|11)-abcdef012345-(480|800|1200)\.webp$/);
    const gefragt = new Set<string>();
    for (const d of r.dateien.filter((x) => x.pfad.endsWith('.html')))
      for (const m of d.inhalt.matchAll(/\/bilder\/[^\s",]+\.webp/g)) gefragt.add(m[0].slice(1));
    expect([...gefragt].sort()).toEqual(r.bilder.map((b) => b.pfad));
  });

  it('der Verfasser kommt nirgends vor: kein Name, keine Avatar-Adresse, keine Avatar-Dateinummer – in keiner Datei und keiner Liste', async () => {
    const roh = ctBeitrag({ id: 22, bilder: [4010] });
    expect(JSON.stringify(roh)).toContain(VERFASSER.name); // Gegenprobe: er steckt in den Rohdaten
    const r = await bauen([startseite(), weitere('a')], beitraegeAusCt([roh]));
    const alles = JSON.stringify(r);
    expect(alles).not.toContain(VERFASSER.name);
    expect(alles).not.toContain(`/images/${VERFASSER.bildDatei}`);
    expect(alles).not.toContain(`${VERFASSER.bildDatei}-`);
    expect(alles).not.toContain(`${VERFASSER.bildDatei}/`);
  });

  it('rotierte Abrufe (ChurchTools ohne feste Reihenfolge) ergeben nach dem Festigen denselben Fingerabdruck – ohne Festigen nicht', async () => {
    const a = beitraegeAusCt([ctBeitrag({ id: 22, bilder: [4012, 4010, 4011] })]);
    const b = beitraegeAusCt([ctBeitrag({ id: 22, bilder: [4011, 4012, 4010] })]);
    const fest = async (x: Beitrag[]) => (await bauen([startseite()], x)).fingerabdruck;
    expect(await fest(bildreihenfolgeFestigen(a, b))).toBe(
      await fest(bildreihenfolgeFestigen(b, a)),
    );
    expect(await fest(a)).not.toBe(await fest(b)); // die Gegenprobe: der Fingerabdruck sieht die Reihenfolge
  });
});

describe('der ganze Bau mit Beiträgen und Terminen', () => {
  const termine = () =>
    termineAusCt([
      ctTermin({ id: 1, beschreibung: 'Ein Text', bild: 4020, untertitel: 'Sub' }),
      ctTermin({
        id: 2,
        titel: 'Ohne alles',
        beginn: '2026-12-17T18:00:00Z',
        ende: '2026-12-17T19:00:00Z',
      }),
    ]);
  const voll = () =>
    bauen(
      [
        startseite([...liste(), baustein('termine', { id: 'b-termine', kalender: [7] })]),
        weitere('news'),
      ],
      [beitrag(22, [4010, 4011, 4012, 4013, 4014, 4015]), beitrag(23, [])],
      { termine: termine() },
      {
        einstellungen: {
          logo: { id: `4030/abcdef0123456789abcdef0123456789`, breite: 800, hoehe: 200 },
          schriften: {
            text: { art: 'auswahl', name: 'Quicksand' },
            ueberschrift: { art: 'eigene', name: 'Meine', datei: '2563', gewichte: '400 700' },
            akzent: { art: 'auswahl', name: 'Caveat Brush' },
          },
        },
      },
    );

  it('jeder interne Link und jedes Bild trifft eine Datei der Liste, jeder #-Anker darin ein id', async () => {
    const r = await voll();
    const vorhanden = new Map<string, string>([
      ...r.dateien.map((d): [string, string] => [d.pfad, d.inhalt]),
      ...r.bilder.map((b): [string, string] => [b.pfad, '']),
      ...r.schriften.map((s): [string, string] => [s.pfad, '']),
    ]);
    const ziel = (adresse: string): string => {
      const pfad = adresse.split(/[#?]/)[0].slice(1);
      return pfad === '' || pfad.endsWith('/') ? `${pfad}index.html` : pfad;
    };
    let geprueft = 0;
    for (const d of r.dateien.filter((x) => x.pfad.endsWith('.html'))) {
      const adressen = [
        ...[...d.inhalt.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map((m) => m[1]),
        ...[...d.inhalt.matchAll(/srcset="([^"]*)"/g)].flatMap((m) =>
          m[1].split(', ').map((e) => e.replace(/ \d+w$/, '')),
        ),
      ].map((a) => a.replace(/&amp;/g, '&'));
      for (const a of adressen) {
        expect(vorhanden.has(ziel(a)), `${d.pfad}: ${a}`).toBe(true);
        geprueft++;
        const anker = a.split('#')[1];
        if (anker) expect(vorhanden.get(ziel(a)), `${d.pfad}: ${a}`).toContain(`id="${anker}"`);
      }
      // Reine Anker (#bild-2, #inhalt) treffen ein id im eigenen Dokument.
      for (const [, anker] of d.inhalt.matchAll(/href="#([^"]+)"/g))
        expect(d.inhalt, `${d.pfad}: #${anker}`).toContain(`id="${anker}"`);
    }
    expect(geprueft).toBeGreaterThan(30);
  });

  it('jeder oberste Ordner, den der Bau schreibt und der keine Seite ist, ist reserviert – und jeder reservierte Ordner kommt vor', async () => {
    const r = await voll();
    const seitenPfade = new Set(['start', 'news']);
    const oben = new Set(
      [...pfade(r), ...r.bilder.map((b) => b.pfad), ...r.schriften.map((s) => s.pfad)]
        .filter((p) => p.includes('/'))
        .map((p) => p.split('/')[0])
        .filter((o) => !seitenPfade.has(o)),
    );
    for (const o of oben) expect(istReservierterPfad(o), o).toBe(true);
    // Keine tote Liste: genau diese vier Ordner schreibt ein voller Bau.
    expect([...oben].sort()).toEqual(Object.values(BAU_ORDNER).sort());
    // Und die Seitenpfade des Tests sind es nicht.
    for (const p of seitenPfade) expect(istReservierterPfad(p)).toBe(false);
  });

  it('der Bau ist deterministisch – auch mit Beiträgen, Termine und Bildansichten', async () => {
    const a = await voll();
    const b = await voll();
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('eine Seite mit reservierter Adresse: eine Warnung mit Ausweg – gebaut wird trotzdem (nichts, was online ist, verschwindet)', async () => {
    const r = await bauen([startseite(), weitere('bilder', [baustein('text', { id: 't' })])], []);
    const warnung = r.warnungen.map((w) => w.text).find((t) => t.includes('„bilder“'));
    expect(warnung).toBe(
      'Die Adresse „bilder“ der Seite „Seite bilder“ braucht die Website selbst. Bitte unter „Seite einstellen“ eine andere wählen.',
    );
    expect(pfade(r)).toContain('bilder/index.html');
  });
});
