import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fetchChordProText,
  getSongSelectLyrics,
  getSongSelectSong,
  searchSongSelect,
} from './ctSongSelect.js';
import { __resetSessionMemosForTests } from './ctSessionMemos.js';

/**
 * #322: CCLI SongSelect über ChurchTools.
 *
 * **Die Vorlagen hier sind ECHTE Antworten** aus Alwins Messung vom 11.08.2026 (gekürzt auf die
 * Felder, die wir lesen). Erfundene Testdaten wären hier besonders wertlos: Die Form dieser Antwort
 * ist der ganze Grund, warum es diese Datei gibt – doppelt verpackt, `defaultKey` als Liste, und
 * `exists`/`isAuthorized` getrennt.
 *
 * **Seit #1239 laufen Suche und Liedangaben über `GET /api/ccli/songs…`** – deren Vorlagen sind in der Form
 * gemessen, die CT 3.139.1 am 02.12.2026 lieferte (Nummer als Text, `keys`, leere `copyrights` in der Suche,
 * `meta.pagination` nur für die eine Seite). Liedtext und ChordPro bleiben auf der alten Schnittstelle.
 *
 * Geprüft wird vor allem, was **nicht** passieren darf: etwas anbieten, das die Lizenz nicht
 * abdeckt, und Interna der Gemeinde nach außen geben.
 */
const COOKIE = 'ChurchTools_sid=abc';

/** Die doppelte Verpackung: außen ChurchTools, innen als Zeichenkette die Antwort von CCLI. */
function ctAntwort(innen: unknown, status = 200): Response {
  return new Response(JSON.stringify({ status: 'success', data: JSON.stringify(innen) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Beantwortet das Token und lässt den eigentlichen Aufruf die Vorlage liefern. */
function mockCt(antwort: () => Response) {
  const gesendet: { url: string; body: string; csrf: boolean; xhr: boolean }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => {
    const u = String(url);
    if (u.includes('/api/csrftoken')) {
      return Promise.resolve(
        new Response(JSON.stringify({ data: 'token' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }
    const h = (init?.headers ?? {}) as Record<string, string>;
    gesendet.push({
      url: u,
      body: String(init?.body ?? ''),
      csrf: !!h['CSRF-Token'],
      xhr: h['X-Requested-With'] === 'XMLHttpRequest',
    });
    return Promise.resolve(antwort());
  });
  return gesendet;
}

/**
 * Ein Treffer von `GET /api/ccli/songs` in der **gemessenen** Form (02.12.2026, CT 3.139.1, #1239): `songNumber`
 * als TEXT, `keys` statt `defaultKey`, `copyrights` in der Suche LEER, kein `isPublicDomain`.
 */
function roh(nr: number, extra: Record<string, unknown> = {}) {
  return {
    songNumber: String(nr),
    title: `Lied ${nr}`,
    authors: ['Albert Frey'],
    copyrights: [],
    keys: ['C'],
    tempo: null,
    content: {
      lyrics: { exists: true, isAuthorized: true },
      chordSheet: { exists: true, isAuthorized: true },
      chordPro: { exists: true, isAuthorized: true },
    },
    ...extra,
  };
}

/** Eine Seite wie ChurchTools sie liefert – `pagination` zählt nur diese Seite, `lastPage` ist immer 1 (gemessen). */
function seite(treffer: unknown[]): Response {
  return jsonAntwort({
    data: treffer,
    meta: {
      count: treffer.length,
      pagination: { total: treffer.length, limit: 100, current: 1, lastPage: 1 },
    },
  });
}

function jsonAntwort(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** `n` Treffer mit fortlaufenden Nummern ab `von`. */
function treffer(von: number, n: number) {
  return Array.from({ length: n }, (_, i) => roh(von + i));
}

/**
 * Beantwortet `/api/ccli/songs…` und `/api/whoami` – alles andere gibt es nicht. Gibt die Pfade der Anfragen
 * (ohne Basis) in der Reihenfolge zurück.
 */
function mockRest(
  ccli: (pfad: string) => Response,
  whoami: () => Response = () => jsonAntwort({ data: { id: 19 } }),
) {
  const pfade: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const u = new URL(String(url));
    const pfad = u.pathname + u.search;
    pfade.push(pfad);
    if (u.pathname === '/api/whoami') return Promise.resolve(whoami());
    if (u.pathname.startsWith('/api/ccli/')) return Promise.resolve(ccli(pfad));
    return Promise.resolve(new Response('', { status: 404 }));
  });
  return pfade;
}

/** Die Seitenzahl aus dem Pfad einer Suchanfrage. */
function seitenNummer(pfad: string): number {
  return Number(new URL(`http://x${pfad}`).searchParams.get('page'));
}

beforeEach(() => __resetSessionMemosForTests());
afterEach(() => vi.restoreAllMocks());

describe('searchSongSelect – nach Titel suchen (GET /api/ccli/songs)', () => {
  it('fragt Titel, limit=100 und page=1 mit dem Cookie des Nutzers', async () => {
    const pfade = mockRest(() => seite([roh(1)]));
    await searchSongSelect(COOKIE, 'Wo ich auch stehe');
    expect(pfade).toEqual(['/api/ccli/songs?query=Wo%20ich%20auch%20stehe&limit=100&page=1']);
  });

  it('liest Titel, Autoren, Nummer (Text → Zahl) und Tonart heraus – ohne „gemeinfrei"', async () => {
    mockRest(() => seite([roh(4330228, { title: 'Wo ich auch stehe' })]));
    const { treffer: t } = await searchSongSelect(COOKIE, 'Wo');
    expect(t[0]).toEqual({
      songNumber: 4330228,
      title: 'Wo ich auch stehe',
      authors: ['Albert Frey'],
      defaultKey: 'C',
      hasLyrics: true,
      hasChordPro: true,
      hasChordSheet: true,
    });
  });

  it('wandelt die Nummer mit Number() um und verwirft ungültige Treffer', async () => {
    mockRest(() =>
      seite([roh(5), roh(6, { songNumber: 'abc' }), roh(7, { songNumber: '' }), roh(8)]),
    );
    const { treffer: t } = await searchSongSelect(COOKIE, 'Wo');
    expect(t.map((x) => x.songNumber)).toEqual([5, 8]);
    expect(typeof t[0].songNumber).toBe('number');
  });

  it('macht aus einer LEEREN `keys`-Liste null, nicht einen leeren Text', async () => {
    mockRest(() => seite([roh(1, { keys: [] })]));
    expect((await searchSongSelect(COOKIE, 'Wo')).treffer[0].defaultKey).toBeNull();
  });

  it('bietet nichts an, was es bei CCLI gar nicht gibt – oder die LIZENZ nicht abdeckt', async () => {
    // `exists` allein genügt nicht: Ein Knopf für etwas, das CCLI dann verweigert, führt ins Leere.
    mockRest(() =>
      seite([
        roh(1, {
          content: {
            lyrics: { exists: true, isAuthorized: true },
            chordSheet: { exists: false, isAuthorized: false },
            chordPro: { exists: true, isAuthorized: false },
          },
        }),
      ]),
    );
    const t = (await searchSongSelect(COOKIE, 'Wo')).treffer[0];
    expect(t).toMatchObject({ hasLyrics: true, hasChordPro: false, hasChordSheet: false });
  });

  it('gibt KEINE Interna der Gemeinde nach außen', async () => {
    mockRest(() =>
      seite([roh(1, { ccliAccountNumber: '1261926', links: { self: 'api.ccli.com' } })]),
    );
    const r = await searchSongSelect(COOKIE, 'Wo');
    expect(JSON.stringify(r)).not.toContain('1261926');
    expect(JSON.stringify(r)).not.toContain('api.ccli.com');
    expect(Object.keys(r.treffer[0]).sort()).toEqual([
      'authors',
      'defaultKey',
      'hasChordPro',
      'hasChordSheet',
      'hasLyrics',
      'songNumber',
      'title',
    ]);
  });

  it('eine Seite unter 100 Treffern: eine Anfrage, vollständig', async () => {
    const pfade = mockRest(() => seite(treffer(1, 40)));
    const r = await searchSongSelect(COOKIE, 'Treu');
    expect(pfade).toHaveLength(1);
    expect(r).toMatchObject({ gesamt: 40, vollstaendig: true });
  });

  it('100 + 49 (gemessen bei „Wo ich auch stehe"): zwei Anfragen, 149 Treffer, vollständig', async () => {
    const pfade = mockRest((p) =>
      seitenNummer(p) === 1 ? seite(treffer(1, 100)) : seite(treffer(1000, 49)),
    );
    const r = await searchSongSelect(COOKIE, 'Wo ich auch stehe');
    expect(pfade.map(seitenNummer)).toEqual([1, 2]);
    expect(r.treffer).toHaveLength(149);
    expect(r).toMatchObject({ gesamt: 149, vollstaendig: true });
  });

  it('drei volle Seiten: 300 Treffer, NICHT vollständig, keine vierte Anfrage', async () => {
    const pfade = mockRest((p) => seite(treffer(seitenNummer(p) * 1000, 100)));
    const r = await searchSongSelect(COOKIE, 'Treu');
    expect(pfade.map(seitenNummer)).toEqual([1, 2, 3]);
    expect(r.treffer).toHaveLength(300);
    expect(r).toMatchObject({ gesamt: 300, vollstaendig: false });
  });

  it('fragt bei leerem Titel gar nicht erst', async () => {
    const pfade = mockRest(() => seite([]));
    await expect(searchSongSelect(COOKIE, '   ')).rejects.toThrow(/Titel/);
    expect(pfade).toHaveLength(0);
  });
});

describe('getSongSelectSong – per CCLI-Nummer (GET /api/ccli/songs/{nr})', () => {
  const EINZEL = roh(4328979, {
    title: 'Treu',
    authors: ['Tobias Gerster'],
    keys: ['E'],
    copyrights: ['1995 Gerth Medien'],
  });

  it('liefert das Copyright mit – das braucht das Anlegen-Formular', async () => {
    const pfade = mockRest(() => jsonAntwort({ data: EINZEL }));
    const s = await getSongSelectSong(COOKIE, 4328979);
    expect(pfade).toEqual(['/api/ccli/songs/4328979']);
    expect(s.title).toBe('Treu');
    expect(s.authors).toEqual(['Tobias Gerster']);
    expect(s.defaultKey).toBe('E');
    expect(s.copyright).toBe('1995 Gerth Medien');
    expect(s.songNumber).toBe(4328979);
  });

  it('gibt KEINE Interna der Gemeinde nach außen', async () => {
    mockRest(() =>
      jsonAntwort({
        data: { ...EINZEL, id: '6d3e6ce3', links: { self: 'https://api.ccli.com/ss/v2/songs/1' } },
      }),
    );
    const s = await getSongSelectSong(COOKIE, 4328979);
    expect(JSON.stringify(s)).not.toContain('api.ccli.com');
    expect(JSON.stringify(s)).not.toContain('6d3e6ce3');
    expect(Object.keys(s).sort()).toEqual([
      'authors',
      'copyright',
      'defaultKey',
      'hasChordPro',
      'hasChordSheet',
      'hasLyrics',
      'songNumber',
      'title',
    ]);
  });

  it('meldet eine unbekannte Nummer (404 ccli.songnumber.not.found) mit der bisherigen Meldung', async () => {
    mockRest(() => jsonAntwort({ messageKey: 'ccli.songnumber.not.found' }, 404));
    await expect(getSongSelectSong(COOKIE, 999)).rejects.toMatchObject({
      status: 404,
      message: 'Zur CCLI-Nummer 999 wurde nichts gefunden.',
    });
  });
});

/**
 * **Die 401-Zweige einzeln** (#1239). Fehlt das Recht „use ccli", antwortet ChurchTools 401 – obwohl die
 * Sitzung gültig ist. `ctGet` macht aus jedem 401 „Session abgelaufen", und der Client meldet global ab
 * (#186). Deshalb entscheidet whoami.
 */
describe('401 von /api/ccli: Recht fehlt oder Sitzung weg?', () => {
  const UNAUTH = () => jsonAntwort({ messageKey: 'exception.unauthorized' }, 401);
  const SUCHEN = () => searchSongSelect(COOKIE, 'Treu');
  const LIED = () => getSongSelectSong(COOKIE, 4328979);

  for (const [name, aufruf] of [
    ['Suche', SUCHEN],
    ['Abfrage per Nummer', LIED],
  ] as const) {
    it(`${name}: 401 und jemand angemeldet → 403 mit der SongSelect-Meldung (keine Abmeldung)`, async () => {
      mockRest(UNAUTH, () => jsonAntwort({ data: { id: 19 } }));
      await expect(aufruf()).rejects.toMatchObject({
        status: 403,
        message: 'Keine Berechtigung für CCLI SongSelect in ChurchTools.',
      });
    });

    it(`${name}: 401 und niemand angemeldet (id -1) → 401, die Sitzung ist wirklich weg`, async () => {
      mockRest(UNAUTH, () => jsonAntwort({ data: { id: -1, lastName: 'Anonymous' } }));
      await expect(aufruf()).rejects.toMatchObject({ status: 401 });
    });

    it(`${name}: 401 und whoami unklar (Fehler/unlesbar) → 503, nichts abmelden`, async () => {
      mockRest(UNAUTH, () => jsonAntwort({ message: 'kaputt' }, 502));
      await expect(aufruf()).rejects.toMatchObject({ status: 503 });
      mockRest(UNAUTH, () => jsonAntwort({ data: {} }));
      await expect(aufruf()).rejects.toMatchObject({ status: 503 });
    });
  }

  it('ein 403 von ChurchTools trägt denselben Wortlaut', async () => {
    mockRest(() => jsonAntwort({ message: 'Forbidden' }, 403));
    await expect(SUCHEN()).rejects.toMatchObject({
      status: 403,
      message: 'Keine Berechtigung für CCLI SongSelect in ChurchTools.',
    });
  });

  it('andere Fehler gehen unverändert durch: 404 bleibt 404, 400 wird 502', async () => {
    mockRest(() => jsonAntwort({ messageKey: 'ccli.songnumber.not.found' }, 404));
    await expect(LIED()).rejects.toMatchObject({ status: 404 });
    mockRest(() => jsonAntwort({ messageKey: 'validation.error' }, 400));
    await expect(SUCHEN()).rejects.toMatchObject({ status: 502 });
  });
});

describe('Fehler der alten Schnittstelle werden benannt, nicht verschluckt', () => {
  const CHORDPRO = () =>
    fetchChordProText(COOKIE, {
      arrangementId: 155,
      songNumber: 4330228,
      title: 'Treu',
      tonality: 'E',
    });

  it('eine Antwort ohne „success" gibt die Meldung von ChurchTools weiter', async () => {
    mockCt(
      () =>
        new Response(JSON.stringify({ status: 'error', message: 'CCLI nicht aktiviert.' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    await expect(CHORDPRO()).rejects.toThrow(/CCLI nicht aktiviert/);
  });

  it('HTML statt JSON (abgelaufene Sitzung) wird als solches gemeldet', async () => {
    // Genau das passiert bei der alten Schnittstelle, wenn die Sitzung weg ist: eine Anmeldeseite.
    mockCt(() => new Response('<!DOCTYPE html><html>…', { status: 200 }));
    await expect(CHORDPRO()).rejects.toThrow(/keine lesbare Antwort/);
  });

  it('ein Fehlschlag von ChurchTools nennt den Statuscode', async () => {
    mockCt(() => new Response('', { status: 503 }));
    await expect(CHORDPRO()).rejects.toThrow(/503/);
  });

  it('meldet CCLI innen einen Fehler, ist das ein Fehler – keine leere Antwort', async () => {
    mockCt(() => ctAntwort({ statusCode: 503, message: 'Service Unavailable' }));
    await expect(CHORDPRO()).rejects.toMatchObject({ status: 502 });
  });
});

/**
 * **Jede der drei Funktionen einzeln** (#322, Schritt 7).
 *
 * Seit `ctAjax` ein eigenes Modul ist, kommen die SongSelect-Wortlaute aus `SS_MELDUNGEN` und werden
 * über einen kleinen Wrapper (`ssAjax`) gesetzt. Eine Funktion, die `ctAjax` direkt aufruft, bekäme
 * still die generischen Meldungen – „ChurchTools hat die Anfrage abgelehnt" statt „…die
 * SongSelect-Anfrage…". Das fällt niemandem auf, solange nur EINE Funktion geprüft wird.
 *
 * Deshalb ist es eine Tabelle: Gegenprobe ist, EINE der drei am Wrapper vorbeizuführen – dann fällt
 * genau ihr Fall. Dasselbe Muster wie beim Schreib-Helfer in #280, wo sieben Funktionen dieselbe
 * Regel teilen.
 */
describe('alle SongSelect-Aufrufe tragen die SongSelect-Wortlaute', () => {
  const AUFRUFE: [string, () => Promise<unknown>][] = [
    ['Liedtext', () => getSongSelectLyrics(COOKIE, 4330228)],
    [
      'ChordPro holen',
      () =>
        fetchChordProText(COOKIE, {
          arrangementId: 155,
          songNumber: 4330228,
          title: 'Treu',
          tonality: 'E',
        }),
    ],
  ];

  for (const [name, aufruf] of AUFRUFE) {
    it(`${name}: 503 nennt die SongSelect-Anfrage`, async () => {
      mockCt(() => new Response('', { status: 503 }));
      await expect(aufruf()).rejects.toThrow(/SongSelect-Anfrage abgelehnt/);
    });

    it(`${name}: unlesbare CCLI-Nutzlast nennt CCLI, nicht ChurchTools`, async () => {
      // Aussen sauberes ChurchTools-JSON, innen Unsinn → der Fehler muss auf CCLI zeigen.
      mockCt(
        () =>
          new Response(JSON.stringify({ status: 'success', data: '{kein json' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      );
      await expect(aufruf()).rejects.toThrow(/Antwort von CCLI/);
    });
  }
});
