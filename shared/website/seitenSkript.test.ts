// @vitest-environment jsdom
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { YOUTUBE_ID_MUSTER } from './modell';
import { renderSeite, type RenderKontext } from './render';
import { baustein, einstellungen, kontext, menue, seiteMit, YT_ID } from './website.testdaten';

/**
 * **Das Seiten-Skript (`website.js`)** – Handy-Menü und YouTube-Einwilligung (E-W13), W5-1. Jeder Test setzt eine mit
 * `renderSeite` gerenderte Seite in ein FRISCHES Dokument (sonst blieben die Listener des vorigen Tests am Leben) und führt
 * das Skript darin aus, mit einem Stand-in für `window` (nur `localStorage`). Die Seite kommt vom Erzeuger, kein
 * handgeschriebenes HTML.
 */
const SKRIPT = readFileSync(join(__dirname, 'website.js'), 'utf8');
const KEY = 'w-einwilligung-youtube';
const DS = { art: 'extern', url: 'https://gemeinde.beispiel.de/datenschutz' } as const;

function speicher(start: Record<string, string> = {}) {
  const daten = new Map(Object.entries(start));
  return {
    daten,
    getItem: (k: string) => daten.get(k) ?? null,
    setItem: (k: string, v: string) => void daten.set(k, v),
  };
}
type Speicher = ReturnType<typeof speicher>;

/** Die Seite mit einem Livestream (Video mit Kennung `id`) und einem Menü – wie der Bau sie ausliefert. */
function html(o: { id?: string; zweiVideos?: boolean } = {}) {
  const video = (id: string, nr: number) => ({
    id: `v${nr}`,
    titel: `Gottesdienst ${nr}`,
    datum: '2026-05-03T08:00:00Z',
    youtubeId: id,
  });
  const k: RenderKontext = kontext({
    einstellungen: einstellungen({ datenschutz: DS }),
    menue: menue([
      { titel: 'Start', ziel: { art: 'seite', seiteId: 'seite-start' } },
      { titel: 'Dort', ziel: { art: 'extern', url: 'https://beispiel.de' } },
    ]),
    livestream: {
      aktuell: video(o.id ?? YT_ID, 1),
      archiv: o.zweiVideos ? [video('abcdefghijk', 2)] : [],
    },
  });
  return renderSeite(
    seiteMit([
      baustein('livestream', { zeigen: o.zweiVideos ? 'beides' : 'stream', archivAnzahl: 3 }),
    ]),
    k,
  );
}

/** Das Skript so ausführen, dass es nur `window` und `document` sieht – hier die Stand-ins. */
function fuehreAus(fenster: unknown, doc: Document): void {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- das Skript ist eine Textdatei und läuft hier absichtlich als Text
  new Function('window', 'document', SKRIPT)(fenster, doc);
}

/** Ein frisches Dokument mit dieser Seite, das Skript darin ausgeführt. `storage`: `null` = localStorage wirft schon beim Zugriff. */
function laden(
  seitenHtml: string,
  storage: Speicher | 'wirft-beim-zugriff' | 'wirft-beim-lesen' = speicher(),
  verfaelsche?: (doc: Document) => void,
) {
  const doc = document.implementation.createHTMLDocument('');
  doc.documentElement.innerHTML = seitenHtml
    .replace(/^<!doctype html>\s*<html[^>]*>/i, '')
    .replace(/<\/html>\s*$/i, '');
  verfaelsche?.(doc);
  const fenster: { localStorage?: unknown } = {};
  if (storage === 'wirft-beim-zugriff')
    Object.defineProperty(fenster, 'localStorage', {
      get: () => {
        throw new Error('Zugriff gesperrt');
      },
    });
  else if (storage === 'wirft-beim-lesen')
    fenster.localStorage = {
      getItem: () => {
        throw new Error('kaputt');
      },
      setItem: () => {
        throw new Error('kaputt');
      },
    };
  else fenster.localStorage = storage;
  fuehreAus(fenster, doc);
  // Ein mit `createHTMLDocument` gebautes Dokument meldet `readyState` „loading“ – das Skript wartet dann auf DOMContentLoaded
  // (wie im Browser bei einem Skript im Kopf); hier kommt das Ereignis von Hand.
  doc.dispatchEvent(new Event('DOMContentLoaded'));
  return doc;
}

const kasten = (doc: Document) => [...doc.querySelectorAll('.w-video[data-youtube]')];
const rahmen = (doc: Document) => [...doc.querySelectorAll('iframe')];
const banner = (doc: Document) => doc.querySelector('.w-banner') as HTMLElement;
const klick = (doc: Document, wahl: string) =>
  (doc.querySelector(wahl) as HTMLElement).dispatchEvent(
    new MouseEvent('click', { bubbles: true }),
  );

/**
 * Alles, was etwas laden KÖNNTE und auf YouTube zeigt. Ausgenommen ist der Link „Auf YouTube ansehen“ – ein `<a>` lädt nichts,
 * es führt nur beim Klick des Besuchers weg. Geprüft werden alle Elemente und Attribute, die der Browser von selbst abruft.
 */
function ladendeYoutubeVerweise(doc: Document): string[] {
  const treffer: string[] = [];
  for (const el of doc.querySelectorAll('*')) {
    if (el.tagName === 'A') continue;
    for (const a of ['src', 'srcset', 'href', 'data', 'poster', 'data-src', 'action', 'content'])
      if (/youtube/i.test(el.getAttribute(a) ?? '')) treffer.push(`${el.tagName}[${a}]`);
  }
  return treffer;
}

describe('ohne Zustimmung lädt nichts von YouTube', () => {
  it('nichts gespeichert: kein iframe, nichts Ladendes mit YouTube-Adresse; die Sperre und ihr Link bleiben', () => {
    const doc = laden(html());
    expect(rahmen(doc)).toEqual([]);
    expect(ladendeYoutubeVerweise(doc)).toEqual([]);
    expect(kasten(doc)).toHaveLength(1);
    expect(doc.querySelector('.w-video-sperre')).not.toBeNull();
    // Der Link ist da – er ist ein <a> und lädt nichts.
    const ansehen = [...doc.querySelectorAll('a')].find(
      (a) => a.textContent === 'Auf YouTube ansehen',
    );
    expect(ansehen?.getAttribute('href')).toBe(`https://www.youtube.com/watch?v=${YT_ID}`);
  });

  it('weder fetch noch XMLHttpRequest noch Image werden benutzt', () => {
    const fetchAttrappe = vi.fn();
    const xhr = vi.fn();
    vi.stubGlobal('fetch', fetchAttrappe);
    vi.stubGlobal('XMLHttpRequest', xhr);
    try {
      const doc = laden(html());
      klick(doc, '[data-einwilligung="nein"]');
      expect(fetchAttrappe).not.toHaveBeenCalled();
      expect(xhr).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('„Nur notwendige“: speichert „nein“, das Banner verschwindet, nichts wird geladen', () => {
    const s = speicher();
    const doc = laden(html(), s);
    expect(banner(doc).hidden).toBe(false);
    klick(doc, '[data-einwilligung="nein"]');
    expect(s.daten.get(KEY)).toBe('nein');
    expect(banner(doc).hidden).toBe(true);
    expect(rahmen(doc)).toEqual([]);
    expect(ladendeYoutubeVerweise(doc)).toEqual([]);
  });

  it('gespeichertes „nein“ beim Laden: kein Banner, nichts geladen', () => {
    const doc = laden(html(), speicher({ [KEY]: 'nein' }));
    expect(banner(doc).hidden).toBe(true);
    expect(rahmen(doc)).toEqual([]);
  });

  it('ein unbekannter gespeicherter Wert gilt als „nicht entschieden“: Banner, nichts geladen', () => {
    const doc = laden(html(), speicher({ [KEY]: 'vielleicht' }));
    expect(banner(doc).hidden).toBe(false);
    expect(rahmen(doc)).toEqual([]);
  });
});

describe('mit Zustimmung ersetzt ein iframe die Sperre', () => {
  it('„YouTube erlauben“: speichert „ja“, setzt youtube-nocookie ein, Banner weg, Sperre weg', () => {
    const s = speicher();
    const doc = laden(html(), s);
    klick(doc, '[data-einwilligung="ja"]');
    expect(s.daten.get(KEY)).toBe('ja');
    expect(banner(doc).hidden).toBe(true);
    const r = rahmen(doc);
    expect(r).toHaveLength(1);
    expect(r[0].getAttribute('src')).toBe(`https://www.youtube-nocookie.com/embed/${YT_ID}`);
    expect(r[0].getAttribute('title')).toBe('Gottesdienst 1');
    expect(r[0].getAttribute('allow')).toContain('encrypted-media');
    expect(r[0].hasAttribute('allowfullscreen')).toBe(true);
    expect(doc.querySelector('.w-video-sperre')).toBeNull();
  });

  it('gespeichertes „ja“ beim Laden: sofort ein iframe je Video, kein Banner', () => {
    const doc = laden(html({ zweiVideos: true }), speicher({ [KEY]: 'ja' }));
    expect(rahmen(doc).map((r) => r.getAttribute('src'))).toEqual([
      `https://www.youtube-nocookie.com/embed/${YT_ID}`,
      'https://www.youtube-nocookie.com/embed/abcdefghijk',
    ]);
    expect(banner(doc).hidden).toBe(true);
  });

  it('der Abspiel-Knopf der Sperre wirkt wie „ja“ – und startet das Video (autoplay)', () => {
    const s = speicher();
    const doc = laden(html({ zweiVideos: true }), s);
    klick(doc, '[data-video-start]');
    expect(s.daten.get(KEY)).toBe('ja');
    expect(banner(doc).hidden).toBe(true);
    const srcs = rahmen(doc).map((r) => r.getAttribute('src'));
    expect(srcs).toHaveLength(2);
    expect(srcs[0]).toBe(`https://www.youtube-nocookie.com/embed/${YT_ID}?autoplay=1`);
    expect(srcs[1]).toBe('https://www.youtube-nocookie.com/embed/abcdefghijk'); // das andere nur erlaubt, nicht gestartet
  });

  it('nie ein anderer Host als youtube-nocookie.com', () => {
    const doc = laden(html({ zweiVideos: true }), speicher({ [KEY]: 'ja' }));
    for (const r of rahmen(doc))
      expect(new URL(r.getAttribute('src')!).host).toBe('www.youtube-nocookie.com');
  });

  it('ungültige Kennung: kein iframe (der Renderer gibt so etwas nie aus – hier wird das Attribut nach dem Rendern verfälscht)', () => {
    for (const falsch of [
      'zu-kurz',
      'zu-lang-zu-lang',
      'ab"><script>x',
      'abc defghij',
      '',
      'abcdefghij/',
    ]) {
      const doc = laden(html(), speicher({ [KEY]: 'ja' }), (d) =>
        d.querySelector('.w-video')!.setAttribute('data-youtube', falsch),
      );
      expect(rahmen(doc), JSON.stringify(falsch)).toEqual([]);
    }
  });

  it('die Kennungs-Regel des Skripts ist die des Renderers (YOUTUBE_ID_MUSTER)', () => {
    expect(SKRIPT).toContain(YOUTUBE_ID_MUSTER.source);
  });

  it('„nein“ nach „ja“ (Einwilligung ändern): der Player ist weg, die Sperre ist zurück, nichts mehr geladen', () => {
    const s = speicher({ [KEY]: 'ja' });
    const doc = laden(html(), s);
    expect(rahmen(doc)).toHaveLength(1);
    klick(doc, '[data-einwilligung-aendern]');
    expect(banner(doc).hidden).toBe(false);
    klick(doc, '[data-einwilligung="nein"]');
    expect(s.daten.get(KEY)).toBe('nein');
    expect(rahmen(doc)).toEqual([]);
    expect(doc.querySelector('.w-video-sperre')).not.toBeNull();
    expect(ladendeYoutubeVerweise(doc)).toEqual([]);
    // …und wieder „ja“ geht weiter.
    klick(doc, '[data-einwilligung="ja"]');
    expect(rahmen(doc)).toHaveLength(1);
  });

  it('„Einwilligung ändern“ zeigt das Banner wieder', () => {
    const doc = laden(html(), speicher({ [KEY]: 'nein' }));
    expect(banner(doc).hidden).toBe(true);
    klick(doc, '[data-einwilligung-aendern]');
    expect(banner(doc).hidden).toBe(false);
  });
});

describe('das Banner', () => {
  it('erscheint nur bei einer Seite mit Video – ohne [data-youtube] bleibt es zu (und es gibt gar keins)', () => {
    const ohne = renderSeite(seiteMit([baustein('text')]), kontext());
    const doc = laden(ohne);
    expect(banner(doc)).toBeNull();
    // Auch wenn jemand ein Banner einbaute: ohne Video wird es nicht gezeigt.
    const doc2 = laden(
      renderSeite(seiteMit([baustein('text')]), kontext()).replace(
        '</body>',
        '<div class="w-banner" hidden></div></body>',
      ),
    );
    expect(banner(doc2).hidden).toBe(true);
  });

  it('erscheint bei einer Seite mit Video, solange nichts entschieden ist', () => {
    expect(banner(laden(html())).hidden).toBe(false);
  });
});

describe('Handy-Menü', () => {
  it('der Knopf schaltet aria-expanded und die Klasse w-offen an der Navigation um; „js“ steht am <html>', () => {
    const doc = laden(html());
    const knopf = doc.querySelector('.w-menue-knopf') as HTMLElement;
    const nav = doc.getElementById('w-nav') as HTMLElement;
    expect(doc.documentElement.classList.contains('js')).toBe(true);
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    expect(nav.classList.contains('w-offen')).toBe(false);
    knopf.click();
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
    expect(nav.classList.contains('w-offen')).toBe(true);
    knopf.click();
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
    expect(nav.classList.contains('w-offen')).toBe(false);
  });

  it('Escape schließt das offene Menü', () => {
    const doc = laden(html());
    const knopf = doc.querySelector('.w-menue-knopf') as HTMLElement;
    knopf.click();
    doc.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(knopf.getAttribute('aria-expanded')).toBe('false');
  });

  it('das Menü geht auch ohne localStorage und auf Seiten ohne Video', () => {
    const doc = laden(
      renderSeite(
        seiteMit([baustein('text')]),
        kontext({ menue: menue([{ titel: 'A', ziel: { art: 'extern', url: 'https://a.de' } }]) }),
      ),
      'wirft-beim-zugriff',
    );
    const knopf = doc.querySelector('.w-menue-knopf') as HTMLElement;
    knopf.click();
    expect(knopf.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('ein localStorage, der wirft, führt nicht zum Absturz', () => {
  for (const art of ['wirft-beim-zugriff', 'wirft-beim-lesen'] as const) {
    it(`${art}: Banner erscheint, nichts geladen; „ja“ gilt für diese Seite, ohne zu speichern`, () => {
      const doc = laden(html(), art);
      expect(banner(doc).hidden).toBe(false);
      expect(rahmen(doc)).toEqual([]);
      klick(doc, '[data-einwilligung="ja"]');
      expect(rahmen(doc)).toHaveLength(1);
      expect(banner(doc).hidden).toBe(true);
    });

    it(`${art}: „Nur notwendige“ lädt nichts`, () => {
      const doc = laden(html(), art);
      klick(doc, '[data-einwilligung="nein"]');
      expect(rahmen(doc)).toEqual([]);
      expect(banner(doc).hidden).toBe(true);
    });
  }
});

describe('Zeitpunkt des Starts', () => {
  it('ist das Dokument schon geladen (readyState „interactive“, wie bei defer), läuft das Skript sofort – ohne auf ein Ereignis zu warten', () => {
    const doc = document.implementation.createHTMLDocument('');
    doc.documentElement.innerHTML = html()
      .replace(/^<!doctype html>\s*<html[^>]*>/i, '')
      .replace(/<\/html>\s*$/i, '');
    Object.defineProperty(doc, 'readyState', { value: 'interactive' });
    fuehreAus({ localStorage: speicher() }, doc);
    expect(doc.documentElement.classList.contains('js')).toBe(true);
    expect((doc.querySelector('.w-banner') as HTMLElement).hidden).toBe(false);
  });
});

describe('das Skript selbst', () => {
  it('ist ein einziges Skript ohne Abhängigkeiten (kein import/export, kein require) und ohne Verweis auf YouTube außer nocookie', () => {
    expect(SKRIPT).not.toMatch(/^\s*(import|export)\s/m);
    expect(SKRIPT).not.toMatch(/\brequire\(/);
    const hosts = [...SKRIPT.matchAll(/https?:\/\/[^/'"\s]+/g)].map((m) => m[0]);
    expect(hosts).toEqual(['https://www.youtube-nocookie.com']);
  });
});
