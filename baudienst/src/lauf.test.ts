import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZEIT_MS, ctVerbindung } from '@shared/ct/ctVerbindung';
import { BASIS, TOKEN, attrappe } from '@shared/ct/ctVerbindung.testutil';
import { bauStand } from '@shared/website/bau/bauStand';
import {
  JUGEND,
  JUGEND_ONLINE,
  ONLINE,
  fakeFreigabeSpeicher,
  kategorienAus,
  websiteGrund,
} from '@shared/website/bau/bau.testutil';
import { terminPfad } from '@shared/ct/kalenderTermine';
import { websiteBauen } from '@shared/website/bau/websiteBauen';
import { VERFASSER, ctBeitrag, ctTermin } from '@shared/website/beitraegeTermine.testutil';
import { einheitSpeichern, seiteSpeichern } from '@shared/website/speicher';
import type { Seite } from '@shared/website/modell';
import { baustein, seite, seiteMit } from '@shared/website/website.testdaten';
import {
  STANDARD_ZEITZONE,
  lauf,
  nurLesend,
  standardQuellen,
  veroeffentlichtKategorien,
  type LaufErgebnis,
} from './lauf';

const T1 = new Date('2026-11-10T10:00:00Z');
const T3 = new Date('2026-11-12T10:00:00Z');
const MODUL = 7;
const GRUPPE = 344;
const HASH = 'abcdef0123456789abcdef0123456789';
const bildRef = (nr: number) => ({ id: `${nr}/${HASH}`, breite: 1600, hoehe: 900 });
const CSS = 'body{color:#111}';
const SKRIPT = 'void 0;';
const KATEGORIEN = [
  { id: 1, shorty: 'entwuerfe-g344' },
  { id: ONLINE, shorty: 'veroeffentlicht-g344' },
  { id: JUGEND_ONLINE, shorty: 'veroeffentlicht-g347' },
];

const RIFF = new TextEncoder().encode('RIFFxxxxWEBPdaten');
const WOFF2 = new TextEncoder().encode('wOF2daten-der-schrift');
const antwort = (daten: Uint8Array | string, typ: string, status = 200) =>
  new Response(daten, { status, headers: { 'content-type': typ } });

const startseite = () => seite({ id: 'start', titel: 'Startseite', pfad: 'start' });
const normal = (id: string, extra: Partial<Seite> = {}) =>
  seiteMit([baustein('text', { id: `t-${id}`, markdown: `Text ${id}` })], {
    id,
    titel: `Seite ${id}`,
    pfad: id,
    startseite: undefined,
    ...extra,
  });
const mitBildern = (id: string, nummern: number[]) =>
  seiteMit(
    nummern.map((n) => baustein('bild', { id: `bi-${n}`, bild: bildRef(n) })),
    {
      id,
      titel: `Seite ${id}`,
      pfad: id,
      startseite: undefined,
    },
  );

/** Alle Dateien eines Ordners als „relativer Pfad → Inhalt“ – zum byte-genauen Vergleichen. */
async function abzug(ordner: string): Promise<Record<string, string>> {
  const aus: Record<string, string> = {};
  async function geh(d: string): Promise<void> {
    for (const e of await readdir(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) {
        aus[`${relative(ordner, p)}/`] = '';
        await geh(p);
      } else
        aus[relative(ordner, p)] = createHash('sha256')
          .update(await readFile(p))
          .digest('hex');
    }
  }
  await geh(ordner);
  return aus;
}
const namen = (ordner: string) => readdir(ordner);

interface Welt {
  s: ReturnType<typeof fakeFreigabeSpeicher>;
  t: ReturnType<typeof attrappe>;
  ziel: string;
  /** Die anonymen Bild-Anfragen. */
  bildAufrufe: { url: string; init?: RequestInit }[];
  /** Hakt sich vor die Antworten von ChurchTools (API und Dateien). */
  ctUeberschreibe: { f: ((url: string) => Response | null) | null };
  /** Die Antworten auf die Abrufe OHNE Anmeldung (`/posts`, `/calendars/appointments`) – Rohdaten aus `beitraegeTermine.testutil`. */
  inhalte: {
    posts: (nr: number) => unknown;
    termine: (kalender: number, von: string, bis: string) => unknown;
  };
  /** Greift vor ChurchTools in den Netzweg (Fehler, Hängen) – für alle Abrufe der Verbindung; `null` = durchreichen. */
  netz: { f: ((url: string, init: RequestInit) => Promise<Response> | null) | null };
  bildUeberschreibe: { f: ((url: string) => Response | Promise<Response | null> | null) | null };
  laufen: (o?: { noindex?: boolean; erzwingen?: boolean }) => Promise<LaufErgebnis>;
}

let aufraeumen: string[] = [];
afterEach(async () => {
  for (const d of aufraeumen) await rm(d, { recursive: true, force: true });
  aufraeumen = [];
});

async function welt(): Promise<Welt> {
  const s = fakeFreigabeSpeicher();
  const t = attrappe();
  const ziel = await mkdtemp(join(tmpdir(), 'baudienst-test-'));
  aufraeumen.push(ziel);
  const ctUeberschreibe: Welt['ctUeberschreibe'] = { f: null };
  const inhalte: Welt['inhalte'] = { posts: () => [], termine: () => [] };
  const netz: Welt['netz'] = { f: null };
  let postNr = 0;
  const bildUeberschreibe: Welt['bildUeberschreibe'] = { f: null };
  const bildAufrufe: Welt['bildAufrufe'] = [];
  t.setzeAntwort((a, sitzung) => {
    const pfad = a.url.slice(BASIS.length);
    // Beiträge und Termine holt der Dienst OHNE Anmeldung – diese Aufrufe beantwortet die Attrappe selbst.
    if (!sitzung && pfad.startsWith('/api/posts')) {
      const data = inhalte.posts(++postNr);
      return t.json(200, { data, meta: { count: Array.isArray(data) ? data.length : 0 } });
    }
    const kal =
      /^\/api\/calendars\/appointments\?calendar_ids\[\]=(\d+)&from=([\d-]+)&to=([\d-]+)$/.exec(
        pfad,
      );
    if (!sitzung && kal)
      return t.json(200, { data: inhalte.termine(Number(kal[1]), kal[2], kal[3]) });
    if (pfad.startsWith('/api/whoami') || !sitzung) return null;
    const eigen = ctUeberschreibe.f?.(a.url);
    if (eigen) return eigen;
    if (pfad === '/api/custommodules')
      return t.json(200, { data: [{ id: MODUL, shorty: 'website' }] });
    if (pfad === `/api/custommodules/${MODUL}/customdatacategories`)
      return t.json(200, { data: KATEGORIEN });
    const w = /\/customdatacategories\/(\d+)\/customdatavalues$/.exec(pfad);
    if (w) return t.json(200, { data: s.werte[Number(w[1])] ?? [] });
    if (pfad === '/api/config') return t.json(200, { timezone: 'Europe/Berlin' });
    if (pfad === '/api/files/2563/meta')
      return t.json(200, {
        data: { fileUrl: `${BASIS}/files/2563/schrift.woff2`, domainType: 'wiki_10' },
      });
    if (pfad === '/files/2563/schrift.woff2') return antwort(WOFF2, 'font/woff2');
    return null;
  });
  const holen = (async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    bildAufrufe.push({ url: u, init });
    return (await bildUeberschreibe.f?.(u)) ?? antwort(RIFF, 'image/webp');
  }) as typeof fetch;
  const netzHolen = ((url: string | URL, init: RequestInit = {}) =>
    netz.f?.(String(url), init) ?? t.holen(url, init)) as typeof fetch;
  const ct = ctVerbindung({ basis: BASIS, token: TOKEN, fetch: netzHolen, jetzt: t.jetzt });
  const quellen = await standardQuellen();
  return {
    s,
    t,
    ziel,
    bildAufrufe,
    ctUeberschreibe,
    inhalte,
    netz,
    bildUeberschreibe,
    laufen: (o = {}) =>
      lauf({
        einstellungen: {
          basis: BASIS,
          gruppe: GRUPPE,
          zielOrdner: ziel,
          noindex: o.noindex ?? false,
        },
        ct,
        ...quellen,
        cssText: CSS,
        skriptText: SKRIPT,
        holen,
        jetzt: t.jetzt,
        ...(o.erzwingen ? { erzwingen: true } : {}),
      }),
  };
}

/** Der Normalfall: Website mit Startseite, eine Seite mit Bild und eigener Schrift, dazu eine Seite der Untergruppe. */
async function grundstand(w: Welt, o: { bilder?: number[] } = {}): Promise<void> {
  await websiteGrund(w.s, {
    einstellungen: {
      schriften: {
        text: { art: 'auswahl', name: 'Quicksand' },
        ueberschrift: { art: 'eigene', name: 'Meine Schrift', datei: '2563', gewichte: '400 700' },
      },
    },
  });
  await seiteSpeichern(w.s.onlineOrt, startseite(), T1);
  await seiteSpeichern(w.s.onlineOrt, mitBildern('bilder', o.bilder ?? [77]), T1);
  await seiteSpeichern(w.s.jugendOrt, normal('jugend', { bereich: JUGEND }), T1);
}

/** Etwas ändern, damit sich der Fingerabdruck ändert – der nächste Lauf muss dann wirklich schreiben. */
const aendern = (w: Welt) => seiteSpeichern(w.s.onlineOrt, normal('neu-dazu'), T3);

describe('lauf – der Normalfall', () => {
  it('baut aus zwei Kategorien genau die Dateien, die der Bau-Kern nennt – samt Bildern, Schriften, Lizenzen', async () => {
    const w = await welt();
    await grundstand(w);
    const r = await w.laufen();
    expect(r).toMatchObject({ ergebnis: 'gebaut', seiten: 3 });

    // Erwartet: dasselbe, was der Kern aus denselben (echt geschriebenen) Werten baut.
    const stand = bauStand(kategorienAus(w.s));
    if (!stand.ok) throw new Error(stand.meldung);
    const bau = websiteBauen(stand, {
      cssText: CSS,
      skriptText: SKRIPT,
      zeitzone: 'Europe/Berlin',
    });
    const erwartet = [
      ...bau.dateien.map((d) => d.pfad),
      ...bau.bilder.map((b) => b.pfad),
      ...bau.schriften.map((x) => x.pfad),
    ].sort();
    const aktuell = join(w.ziel, 'aktuell');
    const da = Object.keys(await abzug(aktuell))
      .filter((p) => !p.endsWith('/'))
      .sort();
    expect(da).toEqual(erwartet);
    for (const d of bau.dateien)
      expect(await readFile(join(aktuell, d.pfad), 'utf8'), d.pfad).toBe(d.inhalt);
    expect(r.bilder).toBe(bau.bilder.length);
    expect(bau.bilder.length).toBeGreaterThan(1); // eine Bildbreite je Größenstufe
    expect(bau.schriften.map((x) => x.art).sort()).toEqual(['auswahl', 'eigene', 'lizenz']);
    expect(await readFile(join(aktuell, 'schriften/eigen-2563.woff2'))).toEqual(Buffer.from(WOFF2));
    expect(await readFile(join(aktuell, bau.bilder[0].pfad))).toEqual(Buffer.from(RIFF));

    // Stand-Datei und keine Reste.
    expect(JSON.parse(await readFile(join(w.ziel, '.baudienst.json'), 'utf8'))).toMatchObject({
      fingerabdruck: bau.fingerabdruck,
    });
    expect((await namen(w.ziel)).sort()).toEqual(['.baudienst.json', 'aktuell']);
  });

  it('liest nur lesend und nur Veröffentlicht – nie die Entwürfe, nie ein Schreibaufruf', async () => {
    const w = await welt();
    await grundstand(w);
    await w.laufen();
    expect(w.t.aufrufe.filter((a) => a.init.method && a.init.method !== 'GET')).toEqual([]);
    expect(w.t.aufrufe.some((a) => a.url.includes('/customdatacategories/1/'))).toBe(false);
  });

  it('meldet die jüngste Freigabe (Kopf-Zeit der Veröffentlicht-Kategorien) – auch bei „unverändert“ und bei einem Abbruch NACH dem Lesen; vor dem Lesen gibt es keine', async () => {
    const w = await welt();
    await grundstand(w);
    await aendern(w); // schreibt eine Seite mit Zeit T3
    const r = await w.laufen();
    expect(r.freigabeZeit).toBe(T3.toISOString());
    expect((await w.laufen()).freigabeZeit).toBe(T3.toISOString()); // unverändert
    void w.s.lege(ONLINE, 'Unfug'); // blockiert, aber gelesen
    const b = await w.laufen();
    expect(b.ergebnis).toBe('abgebrochen');
    expect(b.freigabeZeit).toBe(T3.toISOString());
    const v = await welt();
    v.ctUeberschreibe.f = (url) =>
      url.endsWith('/api/custommodules') ? v.t.json(503, { message: 'weg' }) : null;
    const vor = await v.laufen();
    expect(vor.ergebnis).toBe('abgebrochen');
    expect(vor.freigabeZeit).toBeUndefined();
  });

  it('der Schlüssel steht in keiner Adresse außer der Anmeldung, nie in einer Bild-Anfrage', async () => {
    const w = await welt();
    await grundstand(w);
    const r = await w.laufen();
    expect(
      w.t.aufrufe.filter((a) => a.url.includes(TOKEN)).map((a) => a.url.split('?')[0]),
    ).toEqual([`${BASIS}/api/whoami`]);
    expect(w.bildAufrufe).toHaveLength(r.bilder);
    for (const a of w.bildAufrufe) {
      expect(a.url).not.toContain(TOKEN);
      expect(JSON.stringify(a.init?.headers ?? {})).not.toMatch(/cookie|authorization/i);
    }
  });

  it('NOINDEX erzwingt Disallow in robots.txt (Einstellungen der Website erlauben Suchmaschinen)', async () => {
    const w = await welt();
    await grundstand(w);
    await w.laufen({ noindex: true });
    expect(await readFile(join(w.ziel, 'aktuell/robots.txt'), 'utf8')).toBe(
      'User-agent: *\nDisallow: /\n',
    );
  });

  it('nur Hinweise (dieselbe Seite in zwei Bereichen) blockieren nicht: gebaut, mit Hinweis', async () => {
    const w = await welt();
    await grundstand(w);
    await seiteSpeichern(w.s.jugendOrt, normal('bilder', { bereich: JUGEND }), T3);
    const r = await w.laufen();
    expect(r.ergebnis).toBe('gebaut');
    expect(r.hinweise.join('\n')).toMatch(/mehreren Bereichen/);
  });
});

describe('lauf – unverändert und Ersetzen', () => {
  it('gleicher Fingerabdruck: „unverändert“, nichts geschrieben, keine Bild- und Schrift-Anfrage', async () => {
    const w = await welt();
    await grundstand(w);
    const erster = await w.laufen();
    const vorher = await abzug(w.ziel);
    const bilder = w.bildAufrufe.length;
    const schrift = w.t.aufrufe.filter((a) => a.url.includes('/files/')).length;
    expect(bilder).toBe(erster.bilder);
    expect(schrift).toBe(2); // meta + Datei
    const r = await w.laufen();
    expect(r.ergebnis).toBe('unveraendert');
    expect(w.bildAufrufe).toHaveLength(bilder);
    expect(w.t.aufrufe.filter((a) => a.url.includes('/files/'))).toHaveLength(schrift);
    expect(await abzug(w.ziel)).toEqual(vorher);
  });

  it('erzwungener Neubau (W5-4b-1): gleicher Fingerabdruck, trotzdem neu gebaut – Bilder und Schriften werden neu geholt; danach wieder unverändert', async () => {
    const w = await welt();
    await grundstand(w);
    const erster = await w.laufen();
    const vorher = await abzug(w.ziel);
    const bilder = w.bildAufrufe.length;
    const r = await w.laufen({ erzwingen: true });
    expect(r.ergebnis).toBe('gebaut');
    expect(r.fingerabdruck).toBe(erster.fingerabdruck);
    expect(w.bildAufrufe.length).toBe(bilder * 2);
    expect(await abzug(w.ziel)).toEqual(vorher); // gleicher Inhalt, nur frisch geholt
    expect((await namen(w.ziel)).sort()).toEqual(['.baudienst.json', 'aktuell']);
    expect((await w.laufen()).ergebnis).toBe('unveraendert');
  });

  it('das Ergebnis nennt die Zeitzone der Gemeinde (der Takt rechnet damit „täglich 03:00“); ohne Angabe der Rückfall; bei Abbruch vorher keine', async () => {
    const w = await welt();
    await grundstand(w);
    w.ctUeberschreibe.f = (url) =>
      url.endsWith('/api/config') ? w.t.json(200, { timezone: 'America/New_York' }) : null;
    expect((await w.laufen()).zeitzone).toBe('America/New_York');
    w.ctUeberschreibe.f = (url) => (url.endsWith('/api/config') ? w.t.json(200, {}) : null);
    expect((await w.laufen()).zeitzone).toBe(STANDARD_ZEITZONE);
    w.ctUeberschreibe.f = (url) => (url.endsWith('/api/custommodules') ? w.t.json(500, {}) : null);
    const abbruch = await w.laufen();
    expect(abbruch.ergebnis).toBe('abgebrochen');
    expect(abbruch.zeitzone).toBeUndefined();
  });

  it('fehlt aktuell, wird trotz gleichem Fingerabdruck neu gebaut (sonst bliebe die Website leer)', async () => {
    const w = await welt();
    await grundstand(w);
    await w.laufen();
    await rm(join(w.ziel, 'aktuell'), { recursive: true });
    expect((await w.laufen()).ergebnis).toBe('gebaut');
    expect((await stat(join(w.ziel, 'aktuell/index.html'))).isFile()).toBe(true);
  });

  it('geänderter Stand ersetzt aktuell ganz; .neu und .alt sind danach weg', async () => {
    const w = await welt();
    await grundstand(w);
    await w.laufen();
    await aendern(w);
    const r = await w.laufen();
    expect(r.ergebnis).toBe('gebaut');
    expect((await stat(join(w.ziel, 'aktuell/neu-dazu/index.html'))).isFile()).toBe(true);
    expect((await namen(w.ziel)).sort()).toEqual(['.baudienst.json', 'aktuell']);
  });

  it('Reste eines abgebrochenen Laufs (.neu-…) werden weggeräumt', async () => {
    const w = await welt();
    await grundstand(w);
    await mkdir(join(w.ziel, '.neu-123/x'), { recursive: true });
    await w.laufen();
    expect((await namen(w.ziel)).sort()).toEqual(['.baudienst.json', 'aktuell']);
  });
});

/** Ein Stand liegt schon da; dann ändert sich etwas, und der Lauf scheitert – `aktuell` muss byte-gleich bleiben, kein `.neu-*`. */
async function scheitern(
  vorbereiten: (w: Welt) => Promise<void> | void,
  meldung: RegExp,
  o: { aendern?: boolean; bilder?: number[]; grund?: (w: Welt) => Promise<void> } = {},
): Promise<{ w: Welt; r: LaufErgebnis }> {
  const w = await welt();
  await (o.grund ?? ((x: Welt) => grundstand(x, { bilder: o.bilder })))(w);
  expect((await w.laufen()).ergebnis).toBe('gebaut');
  const vorher = await abzug(w.ziel);
  if (o.aendern !== false) await aendern(w);
  await vorbereiten(w);
  const r = await w.laufen();
  expect(r.ergebnis).toBe('abgebrochen');
  expect(r.meldung).toMatch(meldung);
  expect(r.meldung).not.toContain(TOKEN);
  expect(await abzug(w.ziel)).toEqual(vorher);
  expect(
    (await namen(w.ziel)).filter((n) => n.startsWith('.neu-') || n.startsWith('.alt-')),
  ).toEqual([]);
  return { w, r };
}

describe('lauf – jeder Abbruchgrund lässt aktuell unberührt', () => {
  it('eine Seite ist nicht lesbar (probleme): nichts geschrieben', async () => {
    await scheitern(
      (w) => void w.s.lege(ONLINE, 'das ist kein Wert der Erweiterung'),
      /nicht lesbar|beschädigt/,
    );
  });

  it('auch bei gleichem Fingerabdruck blockiert ein unlesbarer Wert (kein „unverändert“ über Unlesbares hinweg)', async () => {
    await scheitern((w) => void w.s.lege(ONLINE, 'Unfug'), /nichts geschrieben/, {
      aendern: false,
    });
  });

  it('die jüngste Kopie einer Seite ist nicht lesbar: kein Rückfall auf die ältere', async () => {
    await scheitern(
      (w) =>
        einheitSpeichern(
          w.s.jugendOrt,
          'seite',
          'bilder',
          'website:v1:{kaputt',
          new Date('2026-12-01T00:00:00Z'),
        ),
      /nicht lesbar/,
    );
  });

  it('ChurchTools antwortet beim Lesen mit 503', async () => {
    await scheitern((w) => {
      w.ctUeberschreibe.f = (url) =>
        url.includes('/customdatavalues') ? new Response('{}', { status: 503 }) : null;
    }, /ChurchTools/);
  });

  it('Einstellungen der Website nicht veröffentlicht (bauStand ok: false)', async () => {
    await scheitern(
      (w) => {
        w.s.werte[ONLINE].length = 0;
      },
      /nicht veröffentlicht/,
      { aendern: false },
    );
  });

  it.each([
    ['Inhaltstyp text/html statt Bild', () => antwort(RIFF, 'text/html')],
    [
      'kein RIFF am Anfang',
      () => antwort(new TextEncoder().encode('<html>Anmeldung'), 'image/webp'),
    ],
    ['HTTP 503', () => antwort('', 'image/webp', 503)],
  ])('Bild: %s', async (_name, antw) => {
    await scheitern((w) => {
      w.bildUeberschreibe.f = () => antw();
    }, /Bild .* nicht geladen/);
  });

  it('Bild: ChurchTools nicht erreichbar (fetch wirft)', async () => {
    await scheitern((w) => {
      w.bildUeberschreibe.f = () => Promise.reject(new TypeError(`fetch failed ${TOKEN}`));
    }, /nicht erreichbar/);
  });

  it.each([
    ['HTML (Anmeldeseite) mit 200', () => antwort('<html>Anmelden</html>', 'text/html')],
    [
      'richtiger Typ, aber kein wOF2',
      () => antwort(new TextEncoder().encode('nope-nope'), 'font/woff2'),
    ],
    ['HTTP 404', () => antwort('', 'font/woff2', 404)],
  ])('Schrift: %s', async (_name, antw) => {
    await scheitern((w) => {
      w.ctUeberschreibe.f = (url) => (url.endsWith('/schrift.woff2') ? antw() : null);
    }, /Schrift 2563 nicht geladen/);
  });

  it('Schrift: die fileUrl gehört einem fremden Host – die Sitzung geht nirgendwohin', async () => {
    const { w } = await scheitern((w) => {
      w.ctUeberschreibe.f = (url) =>
        url.endsWith('/api/files/2563/meta')
          ? w.t.json(200, { data: { fileUrl: 'https://fremd.example/files/2563/s.woff2' } })
          : null;
    }, /Schrift 2563 nicht geladen/);
    expect(w.t.aufrufe.some((a) => a.url.includes('fremd.example'))).toBe(false);
  });

  it('Schrift: Metadaten ohne fileUrl', async () => {
    await scheitern((w) => {
      w.ctUeberschreibe.f = (url) =>
        url.endsWith('/api/files/2563/meta') ? w.t.json(200, { data: {} }) : null;
    }, /Schrift 2563 nicht geladen/);
  });

  it('Fremdes im Ziel: sofort Schluss – ohne eine einzige Anfrage, nichts angefasst', async () => {
    const w = await welt();
    await grundstand(w);
    await w.laufen();
    await writeFile(join(w.ziel, 'wp-config.php'), '<?php // fremd');
    await mkdir(join(w.ziel, '.neu-1'), { recursive: true }); // Eigenes bleibt ebenfalls liegen, es wird nicht „aufgeräumt“
    const vorher = await abzug(w.ziel);
    const aufrufe = w.t.aufrufe.length;
    const r = await w.laufen();
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/Ziel enthält fremde Dateien – nichts geschrieben/);
    expect(r.meldung).toContain('wp-config.php');
    expect(w.t.aufrufe).toHaveLength(aufrufe);
    expect(await abzug(w.ziel)).toEqual(vorher);
  });

  it('legt jemand während des Baus Fremdes ins Ziel, wird nicht getauscht – aktuell bleibt, .neu ist weg', async () => {
    const w = await welt();
    await grundstand(w);
    await w.laufen();
    const aktuellVorher = await abzug(join(w.ziel, 'aktuell'));
    await aendern(w);
    w.bildUeberschreibe.f = async () => {
      await writeFile(join(w.ziel, 'wp-login.php'), 'fremd');
      return null;
    };
    const r = await w.laufen();
    expect(r.ergebnis).toBe('abgebrochen');
    expect(r.meldung).toMatch(/Ziel enthält fremde Dateien/);
    expect(await abzug(join(w.ziel, 'aktuell'))).toEqual(aktuellVorher);
    expect((await namen(w.ziel)).sort()).toEqual(['.baudienst.json', 'aktuell', 'wp-login.php']);
  });

  it('Fremdes im Ziel auch beim allerersten Lauf (noch kein aktuell): nichts wird angelegt', async () => {
    const w = await welt();
    await grundstand(w);
    await writeFile(join(w.ziel, 'index.php'), 'fremd');
    const r = await w.laufen();
    expect(r.ergebnis).toBe('abgebrochen');
    expect(await namen(w.ziel)).toEqual(['index.php']);
  });

  it('ein fehlender Zielordner ist in Ordnung – er wird angelegt', async () => {
    const w = await welt();
    await grundstand(w);
    const neu = join(w.ziel, 'gibt-es-noch-nicht');
    const r = await lauf({
      einstellungen: { basis: BASIS, gruppe: GRUPPE, zielOrdner: neu, noindex: false },
      ct: ctVerbindung({ basis: BASIS, token: TOKEN, fetch: w.t.holen, jetzt: w.t.jetzt }),
      ...(await standardQuellen()),
      cssText: CSS,
      skriptText: SKRIPT,
      holen: () => Promise.resolve(antwort(RIFF, 'image/webp')),
    });
    expect(r.ergebnis).toBe('gebaut');
    expect((await stat(join(neu, 'aktuell/index.html'))).isFile()).toBe(true);
  });

  it('scheitert ein Bild, während andere noch laufen, bleibt trotzdem kein .neu liegen – und keiner holt danach noch etwas', async () => {
    const nr = Array.from({ length: 12 }, (_, i) => 100 + i);
    let vorher = 0;
    const { w } = await scheitern(
      (w) => {
        vorher = w.bildAufrufe.length;
        let n = 0;
        // Der erste Abruf scheitert sofort, die drei anderen, die schon unterwegs sind, brauchen länger.
        w.bildUeberschreibe.f = async () => {
          if (++n === 1) return antwort('', 'image/webp', 503);
          await new Promise((r) => setTimeout(r, 30));
          return null;
        };
      },
      /Bild .* nicht geladen/,
      { bilder: nr },
    );
    // 12 Bilder × mehrere Breiten wären sonst alle geholt worden; nach dem Fehler holt höchstens noch, was schon unterwegs war.
    expect(vorher).toBeGreaterThanOrEqual(48);
    expect(w.bildAufrufe.length - vorher).toBeLessThan(3 + 4 + 1);
    // Auch später taucht nichts mehr auf (ein zu früh aufgeräumter Ordner würde von den noch laufenden Abrufen neu angelegt).
    await new Promise((r) => setTimeout(r, 100));
    expect((await namen(w.ziel)).filter((n) => n.startsWith('.neu-'))).toEqual([]);
  });

  it('höchstens vier Bilder gleichzeitig', async () => {
    const w = await welt();
    await grundstand(w, { bilder: Array.from({ length: 12 }, (_, i) => 100 + i) });
    let laeuft = 0;
    let spitze = 0;
    w.bildUeberschreibe.f = async () => {
      spitze = Math.max(spitze, ++laeuft);
      await new Promise((r) => setTimeout(r, 3));
      laeuft--;
      return null;
    };
    const r = await w.laufen();
    expect(r.ergebnis).toBe('gebaut');
    expect(w.bildAufrufe).toHaveLength(r.bilder);
    expect(r.bilder).toBeGreaterThanOrEqual(12);
    expect(spitze).toBeLessThanOrEqual(4);
    expect(spitze).toBeGreaterThan(1);
  });
});

// ── Beiträge und Termine (W5-5-3) ─────────────────────────────────────────────────────────────────────────────────

/** Eine Seite mit Beiträgen UND Terminen. */
const aktuelles = (kalender: number[] = [7]) =>
  seiteMit([baustein('beitraege', { id: 'a-b' }), baustein('termine', { id: 'a-t', kalender })], {
    id: 'aktuelles',
    titel: 'Aktuelles',
    pfad: 'aktuelles',
    startseite: undefined,
  });
async function inhalteGrund(w: Welt, kalender?: number[]): Promise<void> {
  await grundstand(w);
  await seiteSpeichern(w.s.onlineOrt, aktuelles(kalender), T1);
}
const abrufe = (w: Welt, muster: RegExp) => w.t.aufrufe.filter((a) => muster.test(a.url));
const ANONYM = /\/api\/(posts|calendars\/)/;
const aktuellesHtml = (w: Welt) => readFile(join(w.ziel, 'aktuell/aktuelles/index.html'), 'utf8');
const bei = (id: number, titel = 'Gartentag im Advent', bilder: number[] = []) =>
  ctBeitrag({ id, titel, bilder });
/** Die Dateinummer in der Adresse eines Bildes (`/images/<Nummer>/<Prüfsumme>`). */
const dateiNr = (u: string) => /\/images\/(\d+)\//.exec(u)?.[1];

describe('lauf – Beiträge und Termine aus ChurchTools (W5-5-3)', () => {
  it('Beitrag und Termin stehen im HTML; die Bilder kommen als Dateien; kein Verfassername, keine Bilddatei des Verfassers', async () => {
    const w = await welt();
    await inhalteGrund(w);
    w.inhalte.posts = () => [bei(22, 'Gartentag im Advent', [4010])];
    w.inhalte.termine = () => [ctTermin({ id: 301, titel: 'Gebetsabend' })];
    const r = await w.laufen();
    expect(r.ergebnis).toBe('gebaut');
    const html = await aktuellesHtml(w);
    expect(html).toContain('Gartentag im Advent');
    expect(html).toContain('Gebetsabend');
    // Bilder des Beitrags: als Datei geholt und geschrieben.
    expect(w.bildAufrufe.some((a) => dateiNr(a.url) === '4010')).toBe(true);
    const dateien = await abzug(join(w.ziel, 'aktuell'));
    expect(Object.keys(dateien).some((p) => p.startsWith('bilder/') && !p.endsWith('/'))).toBe(
      true,
    );
    // Der Verfasser: nirgends im Gebauten (Texte und Dateinamen) und nie als Bild angefragt.
    for (const p of Object.keys(dateien).filter((x) => /\.(html|css|js|txt|xml)$/.test(x)))
      expect(await readFile(join(w.ziel, 'aktuell', p), 'utf8'), p).not.toContain(VERFASSER.name);
    expect(Object.keys(dateien).join('\n')).not.toContain(String(VERFASSER.bildDatei));
    expect(w.bildAufrufe.some((a) => a.url.includes(String(VERFASSER.bildDatei)))).toBe(false);
  });

  it('die Abrufe tragen weder Cookie noch Schlüssel noch Authorization – auch wenn der Lauf sonst mit Sitzung arbeitet', async () => {
    const w = await welt();
    await inhalteGrund(w);
    w.inhalte.posts = () => [bei(22)];
    await w.laufen();
    const anonym = abrufe(w, ANONYM);
    expect(anonym).toHaveLength(3); // zweimal /posts, einmal der Kalender
    for (const a of anonym) {
      expect(JSON.stringify(a.init.headers ?? {})).not.toMatch(/cookie|authorization|csrf/i);
      expect(a.url).not.toContain(TOKEN);
    }
    // Zum Gegenbeweis: die Lese-Aufrufe desselben Laufs tragen das Cookie.
    expect(
      JSON.stringify(w.t.aufrufe.find((a) => a.url.endsWith('/api/config'))?.init.headers),
    ).toMatch(/cookie/i);
    expect(w.t.anmeldungen()).toBe(1);
  });

  it('Seiten ohne diese Bausteine: gar keine Anfrage – ein kaputtes /posts stört dann nicht', async () => {
    const w = await welt();
    await grundstand(w);
    w.netz.f = (url) =>
      ANONYM.test(url) ? Promise.reject(new TypeError('darf nicht gerufen werden')) : null;
    expect((await w.laufen()).ergebnis).toBe('gebaut');
    expect(abrufe(w, ANONYM)).toEqual([]);
  });

  it('nur Termine auf den Seiten: kein /posts, auch wenn /posts kaputt ist; nur Beiträge: kein Kalender-Abruf', async () => {
    const w = await welt();
    await grundstand(w);
    await seiteSpeichern(
      w.s.onlineOrt,
      seiteMit([baustein('termine', { id: 'n-t', kalender: [7] })], {
        id: 'nur-termine',
        titel: 'Nur Termine',
        pfad: 'nur-termine',
        startseite: undefined,
      }),
      T1,
    );
    w.netz.f = (url) => (url.includes('/api/posts') ? Promise.reject(new TypeError('weg')) : null);
    expect((await w.laufen()).ergebnis).toBe('gebaut');
    expect(abrufe(w, /\/api\/posts/)).toEqual([]);
    expect(abrufe(w, /\/api\/calendars\//)).toHaveLength(1);

    const v = await welt();
    await grundstand(v);
    await seiteSpeichern(
      v.s.onlineOrt,
      seiteMit([baustein('beitraege', { id: 'n-b' })], {
        id: 'nur-beitraege',
        titel: 'Nur Beiträge',
        pfad: 'nur-beitraege',
        startseite: undefined,
      }),
      T1,
    );
    v.netz.f = (url) =>
      url.includes('/api/calendars') ? Promise.reject(new TypeError('weg')) : null;
    expect((await v.laufen()).ergebnis).toBe('gebaut');
    expect(abrufe(v, /\/api\/calendars/)).toEqual([]);
    expect(abrufe(v, /\/api\/posts/)).toHaveLength(2);
  });

  it('Pfade: limit=50 zweimal; von heute (Zeitzone der Gemeinde: kurz nach Mitternacht in Berlin ist es in UTC noch der Vortag) bis +6 Monate; nur gewählte Kalender, jeder einmal', async () => {
    const w = await welt();
    await grundstand(w);
    await seiteSpeichern(w.s.onlineOrt, aktuelles([9, 7]), T1);
    await seiteSpeichern(
      w.s.onlineOrt,
      seiteMit([baustein('termine', { id: 'z-t', kalender: [7, 3] })], {
        id: 'zweite',
        titel: 'Zweite',
        pfad: 'zweite',
        startseite: undefined,
      }),
      T1,
    );
    // 23:30 UTC am 16.12.2026 = 00:30 Berlin am 17.12.2026.
    w.t.vor(Date.parse('2026-12-16T23:30:00Z') - w.t.jetzt());
    expect((await w.laufen()).ergebnis).toBe('gebaut');
    expect(abrufe(w, /\/api\/posts/).map((a) => a.url)).toEqual([
      `${BASIS}/api/posts?limit=50`,
      `${BASIS}/api/posts?limit=50`,
    ]);
    expect(abrufe(w, /\/api\/calendars\//).map((a) => a.url)).toEqual(
      [3, 7, 9].map((k) => `${BASIS}/api${terminPfad(k, '2026-12-17', '2027-06-17')}`),
    );
  });

  it('Tageswechsel: um Mitternacht (Gemeindezeit) rückt „heute“ weiter – der nächste Lauf baut neu, vorher nicht', async () => {
    const w = await welt();
    await inhalteGrund(w);
    // ChurchTools liefert ab `from` (hier nachgebaut) – ein Termin am 16.12. fällt am 17.12. heraus.
    const roh = ctTermin({
      id: 1,
      titel: 'Nur am Sechzehnten',
      beginn: '2026-12-16T18:00:00Z',
      ende: '2026-12-16T19:00:00Z',
    });
    w.inhalte.termine = (_k, von) => ('2026-12-16' >= von ? [roh] : []);
    w.t.vor(Date.parse('2026-12-16T21:00:00Z') - w.t.jetzt()); // 22:00 Berlin
    expect((await w.laufen()).ergebnis).toBe('gebaut');
    expect(await aktuellesHtml(w)).toContain('Nur am Sechzehnten');
    w.t.vor(Date.parse('2026-12-16T22:59:59Z') - w.t.jetzt()); // 23:59:59 Berlin
    expect((await w.laufen()).ergebnis).toBe('unveraendert');
    w.t.vor(1_000); // 00:00:00 Berlin
    expect((await w.laufen()).ergebnis).toBe('gebaut');
    expect(await aktuellesHtml(w)).not.toContain('Nur am Sechzehnten');
  });

  describe('unverändert', () => {
    async function zweiLaeufe(w: Welt, zwischen: () => void = () => undefined) {
      expect((await w.laufen()).ergebnis).toBe('gebaut');
      const vorher = await abzug(w.ziel);
      const bilder = w.bildAufrufe.length;
      zwischen();
      const r = await w.laufen();
      expect(r.ergebnis).toBe('unveraendert');
      expect(w.bildAufrufe).toHaveLength(bilder);
      expect(await abzug(w.ziel)).toEqual(vorher);
    }

    it('unveränderte Daten: der zweite Lauf ist „unverändert“, keine Bildabrufe', async () => {
      const w = await welt();
      await inhalteGrund(w);
      w.inhalte.posts = () => [bei(22, 'Gartentag', [4010, 4011])];
      w.inhalte.termine = () => [ctTermin({ id: 301, bild: 4020 })];
      await zweiLaeufe(w);
    });

    it('auch wenn die Bildreihenfolge bei JEDEM Abruf rotiert (ChurchTools hat keine feste)', async () => {
      const w = await welt();
      await inhalteGrund(w);
      const nummern = [4010, 4011, 4012];
      w.inhalte.posts = (nr) => {
        const k = nr % nummern.length;
        return [bei(22, 'Gartentag', [...nummern.slice(k), ...nummern.slice(0, k)])];
      };
      await zweiLaeufe(w);
      expect((await w.laufen()).ergebnis).toBe('unveraendert');
      expect((await w.laufen()).ergebnis).toBe('unveraendert');
    });

    it('auch wenn sich nur der Verfasser ändert', async () => {
      const w = await welt();
      await inhalteGrund(w);
      let name = VERFASSER.name;
      w.inhalte.posts = () => [
        ctBeitrag({
          id: 22,
          bilder: [4010],
          roh: {
            actor: { title: name, imageUrl: `${BASIS}/images/9991/abc`, domainIdentifier: '1' },
          },
        }),
      ];
      await zweiLaeufe(w, () => {
        name = 'Ganz Anderer Name';
      });
    });

    it('auch wenn die Reihenfolge der Einträge in der Antwort wechselt', async () => {
      const w = await welt();
      await inhalteGrund(w);
      const beitraege = [
        ctBeitrag({ id: 22, titel: 'Eins', roh: { publishedDate: '2026-12-10T10:00:00Z' } }),
        ctBeitrag({ id: 23, titel: 'Zwei', roh: { publishedDate: '2026-12-12T10:00:00Z' } }),
      ];
      const termine = [
        ctTermin({ id: 1, beginn: '2026-12-20T10:00:00Z', ende: '2026-12-20T11:00:00Z' }),
        ctTermin({ id: 2, beginn: '2026-12-21T10:00:00Z', ende: '2026-12-21T11:00:00Z' }),
      ];
      let umgekehrt = false;
      w.inhalte.posts = () => (umgekehrt ? [...beitraege].reverse() : beitraege);
      w.inhalte.termine = () => (umgekehrt ? [...termine].reverse() : termine);
      await zweiLaeufe(w, () => {
        umgekehrt = true;
      });
    });
  });

  describe('Änderungen → gebaut', () => {
    async function aenderungBaut(
      vorher: (w: Welt) => void,
      nachher: (w: Welt) => void,
      kommtVor: string,
    ) {
      const w = await welt();
      await inhalteGrund(w);
      vorher(w);
      expect((await w.laufen()).ergebnis).toBe('gebaut');
      nachher(w);
      expect((await w.laufen()).ergebnis).toBe('gebaut');
      expect(await aktuellesHtml(w)).toContain(kommtVor);
    }

    it('Titel eines Beitrags geändert', () =>
      aenderungBaut(
        (w) => (w.inhalte.posts = () => [bei(22, 'Alter Titel')]),
        (w) => (w.inhalte.posts = () => [bei(22, 'Neuer Titel')]),
        'Neuer Titel',
      ));

    it('ein Beitrag gelöscht', () =>
      aenderungBaut(
        (w) => (w.inhalte.posts = () => [bei(22, 'Bleibt'), bei(23, 'Wird gelöscht')]),
        (w) => (w.inhalte.posts = () => [bei(22, 'Bleibt')]),
        'Bleibt',
      ));

    it('ein Termin kommt dazu', () =>
      aenderungBaut(
        (w) => (w.inhalte.termine = () => [ctTermin({ id: 1, titel: 'Erster' })]),
        (w) =>
          (w.inhalte.termine = () => [
            ctTermin({ id: 1, titel: 'Erster' }),
            ctTermin({
              id: 2,
              titel: 'Zweiter',
              beginn: '2026-12-30T10:00:00Z',
              ende: '2026-12-30T11:00:00Z',
            }),
          ]),
        'Zweiter',
      ));
  });

  describe('Fehler beim Holen – nichts geschrieben, die bisherige Website bleibt', () => {
    const ziele = [
      ['/posts, erster Abruf', '/api/posts', 1],
      ['/posts, zweiter Abruf', '/api/posts', 2],
      ['/calendars', '/api/calendars/', 1],
    ] as const;
    const fehlerarten: [string, (w: Welt) => Promise<Response>, RegExp][] = [
      ['500', (w) => Promise.resolve(w.t.json(500, { message: 'Interner Fehler' })), /ChurchTools/],
      ['503', (w) => Promise.resolve(w.t.json(503, { message: 'Wartung' })), /ChurchTools/],
      ['429', (w) => Promise.resolve(w.t.json(429, {}, [['retry-after', '30']])), /bremst/],
      [
        'Netzfehler',
        () => Promise.reject(new TypeError(`fetch failed ${TOKEN}`)),
        /nicht erreichbar/,
      ],
      [
        '200 mit HTML',
        () =>
          Promise.resolve(
            new Response('<html>Anmelden</html>', {
              status: 200,
              headers: { 'content-type': 'text/html' },
            }),
          ),
        /nicht die erwartete Form/,
      ],
      ['200 ohne data', (w) => Promise.resolve(w.t.json(200, {})), /nicht die erwartete Form/],
      [
        'ein kaputter Eintrag (InhalteUnlesbar)',
        (w) => Promise.resolve(w.t.json(200, { data: [{ titel: 'ohne Nummer und Zeit' }] })),
        /kein brauchbares Feld/,
      ],
    ];

    for (const [ortName, muster, nr] of ziele)
      for (const [artName, antwort, meldung] of fehlerarten)
        it(`${ortName}: ${artName}`, async () => {
          const { r } = await scheitern(
            (w) => {
              let n = 0;
              w.netz.f = (url) => (url.includes(muster) && ++n === nr ? antwort(w) : null);
            },
            meldung,
            { grund: (w) => inhalteGrund(w) },
          );
          expect(r.meldung).not.toMatch(/Unerwarteter Fehler/);
        });

    it('InhalteUnlesbar: die Meldung ist ein ganzer Satz, nichts doppelt', async () => {
      const { r } = await scheitern(
        (w) => {
          w.inhalte.posts = () => [{ titel: 'kaputt' }];
        },
        /Beitrag Nr\. 1 aus ChurchTools hat kein brauchbares Feld „id“/,
        { grund: (w) => inhalteGrund(w) },
      );
      expect(r.meldung).toBe(
        'Beitrag Nr. 1 aus ChurchTools hat kein brauchbares Feld „id“ – die Form hat sich geändert, die bisherige Website bleibt.',
      );
    });

    it('429: danach ist gesperrt (ohne neue Anfrage), nach Retry-After läuft der nächste Lauf wieder durch', async () => {
      const { w } = await scheitern(
        (w) => {
          let erster = true;
          w.netz.f = (url) => {
            if (!url.includes('/api/posts') || !erster) return null;
            erster = false;
            return Promise.resolve(w.t.json(429, {}, [['retry-after', '30']]));
          };
        },
        /bremst/,
        { grund: (x) => inhalteGrund(x) },
      );
      const davor = w.t.aufrufe.length;
      const gesperrt = await w.laufen();
      expect(gesperrt.ergebnis).toBe('abgebrochen');
      expect(w.t.aufrufe.length).toBe(davor);
      w.t.vor(30_000);
      expect((await w.laufen()).ergebnis).toBe('gebaut');
    });

    describe('Zeitüberschreitung (Fake-Timer nur für setTimeout)', () => {
      afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
      });

      for (const [ortName, muster, nr] of ziele)
        it(`${ortName}: hängt die Antwort, bricht die Verbindung nach ZEIT_MS ab – nichts geschrieben`, async () => {
          const w = await welt();
          await inhalteGrund(w);
          expect((await w.laufen()).ergebnis).toBe('gebaut');
          const vorher = await abzug(w.ziel);
          await aendern(w);

          vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
          // `AbortSignal.timeout` hängt nicht an vitests Uhr – durch einen Abbruch über das (falsche) setTimeout ersetzen.
          vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
            const c = new AbortController();
            setTimeout(() => c.abort(new DOMException('Zeitgrenze', 'TimeoutError')), ms);
            return c.signal;
          });
          // Auf das Ereignis warten, nicht auf eine Zahl von Runden: Auf einem langsamen Rechner dauert der Weg dorthin länger.
          let melden: (signal: AbortSignal) => void = () => {};
          const haengt = new Promise<AbortSignal>((ja) => (melden = ja));
          let n = 0;
          w.netz.f = (url, init) => {
            if (!url.includes(muster) || ++n !== nr) return null;
            const signal = init.signal as AbortSignal;
            return new Promise<Response>((_ja, nein) => {
              signal.addEventListener('abort', () => nein(signal.reason as Error));
              melden(signal);
            });
          };
          let fertig = false;
          const p = w.laufen().then((r) => {
            fertig = true;
            return r;
          });
          const signal = await Promise.race([haengt, p.then(() => null)]);
          if (!signal) throw new Error('Der Lauf endete, ohne dass die Anfrage gestellt wurde.');
          await vi.advanceTimersByTimeAsync(ZEIT_MS - 1);
          await new Promise((x) => setImmediate(x));
          expect(signal.aborted).toBe(false); // vor Ablauf von ZEIT_MS hängt er noch
          expect(fertig).toBe(false);
          await vi.advanceTimersByTimeAsync(1);
          const r = await p;
          vi.useRealTimers();
          expect(r.ergebnis).toBe('abgebrochen');
          expect(r.meldung).toMatch(/antwortet nicht/);
          expect(await abzug(w.ziel)).toEqual(vorher);
          expect(
            (await namen(w.ziel)).filter((x) => x.startsWith('.neu-') || x.startsWith('.alt-')),
          ).toEqual([]);
        });
    });
  });

  describe('nicht öffentlicher Kalender', () => {
    const VERBOT = {
      message: 'Forbidden to view calendars: [1].',
      messageKey: 'error.forbidden.view',
    };

    it('403 mit ChurchTools-Rumpf: abgebrochen mit der Kalender-Meldung (Nummer + Seitentitel), nichts geschrieben, kein whoami', async () => {
      const { w, r } = await scheitern(
        (w) => {
          w.netz.f = (url) =>
            url.includes('/api/calendars/') ? Promise.resolve(w.t.json(403, VERBOT)) : null;
        },
        /Der Kalender Nr\. 7 auf der Seite „Aktuelles“ ist nicht öffentlich oder gibt es nicht mehr\./,
        { grund: (x) => inhalteGrund(x) },
      );
      expect(r.meldung).toMatch(/Bitte in ChurchTools öffentlich machen oder im Baustein/);
      expect(r.meldung).toMatch(/Die bisherige Website bleibt\.$/);
      expect(r.meldung).not.toMatch(/Unerwarteter Fehler|Nichts geändert/);
      expect(w.t.anmeldungen()).toBe(1); // keine weitere Anmeldung
    });

    it('der zweite von zwei Kalendern ist nicht öffentlich: trotzdem Abbruch, es wird nicht ohne ihn gebaut', async () => {
      await scheitern(
        (w) => {
          w.netz.f = (url) =>
            url.includes('calendar_ids[]=8') ? Promise.resolve(w.t.json(403, VERBOT)) : null;
        },
        /Der Kalender Nr\. 8 auf der Seite „Aktuelles“/,
        { grund: (x) => inhalteGrund(x, [7, 8]) },
      );
    });

    it('403 ohne ChurchTools-Rumpf (Proxy): normaler vorübergehender Abbruch, NICHT die Kalender-Meldung', async () => {
      const { r } = await scheitern(
        (w) => {
          w.netz.f = (url) =>
            url.includes('/api/calendars/')
              ? Promise.resolve(new Response('<html>403</html>', { status: 403 }))
              : null;
        },
        /^ChurchTools: .* Nichts geändert\.$/,
        { grund: (x) => inhalteGrund(x) },
      );
      expect(r.meldung).not.toMatch(/nicht öffentlich/);
    });
  });

  it('200 mit leerer Liste ist gültig: gebaut, „Zurzeit keine Beiträge.“ und „Zurzeit keine Termine.“', async () => {
    const w = await welt();
    await inhalteGrund(w);
    const r = await w.laufen(); // Standard der Attrappe: leere Listen
    expect(r.ergebnis).toBe('gebaut');
    const html = await aktuellesHtml(w);
    expect(html).toContain('Zurzeit keine Beiträge.');
    expect(html).toContain('Zurzeit keine Termine.');
  });
});

describe('Hilfen', () => {
  it('nurLesend: Schreiben wirft „nur lesend“ und sendet nichts', async () => {
    const w = await welt();
    const ct = ctVerbindung({ basis: BASIS, token: TOKEN, fetch: w.t.holen, jetzt: w.t.jetzt });
    const p = nurLesend(ct.modulPort('website'));
    await expect(p.schreibe('/x', { method: 'POST', json: {}, verweigert: 'v' })).rejects.toThrow(
      /nur lesend/,
    );
    expect(w.t.aufrufe).toHaveLength(0);
  });

  it('veroeffentlichtKategorien: Website = Gruppe aus der Einstellung, andere = Bereich, Entwürfe und Fremdes ignoriert, kleinste ID gewinnt', () => {
    const liste = [
      { id: 9, shorty: 'veroeffentlicht-g344' },
      { id: 5, shorty: 'veroeffentlicht-g344' },
      { id: 3, shorty: 'entwuerfe-g344' },
      { id: 20, shorty: 'veroeffentlicht-g347' },
      { id: 21, shorty: 'irgendwas' },
      { id: 22, shorty: 'veroeffentlicht-gX' },
    ];
    expect(veroeffentlichtKategorien(liste, 344)).toEqual([
      { bereich: null, kategorie: 5 },
      { bereich: 347, kategorie: 20 },
    ]);
  });
});
