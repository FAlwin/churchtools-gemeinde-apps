// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ANNO_DRAW_NS,
  ANNO_LAGE_NS,
  docPageKey,
  levelPrefix,
  songPageKey,
} from '@shared/keys/index';
import type { Satzplan } from '@ui/lied/rollenAbbildung';
import {
  anmerkungenKopieren,
  resetSync,
  setAnnotationsSyncErrorHandler,
  type KopierWerkzeug,
  type Umgesetzt,
} from './annotations';
import { textSchluessel } from '../utils/annotationKeys';
import { markReachable } from './reachability';
import { setSessionExpiredHandler } from './api';

/**
 * **Anmerkungen kopieren** (21.12.2026) – der EINE Kern für „Anmerkungen übernehmen“ und den Team-Import.
 * Die Leinwand-Arbeit (Einpassen, Übereinanderlegen) ist ersetzt: jsdom hat keine echte Leinwand; die Rechnung dahinter
 * prüft `anmerkungenUebernehmen.test.ts`. Schlüssel aus den Erzeugern, nie als Literal.
 */
const VON = ANNO_DRAW_NS + docPageKey(900, 0);
const NACH = ANNO_DRAW_NS + songPageKey(12, 'gottesdienst', false, 0, 45);
const BLATT = { b: 1191, h: 1684 };
const text = (id: number, fy = 0.5) => ({
  id,
  fx: 0.5,
  fy,
  text: `t${id}`,
  color: '#f00',
  sizeCqh: 4,
});
const texte = (k: string) =>
  JSON.parse(localStorage.getItem(textSchluessel(k)) ?? '[]') as ReturnType<typeof text>[];

/** Halb so hohe Quelle → Texte rücken auf halbe Höhe; Übereinanderlegen als lesbare Zeichenkette. */
const werkzeug: KopierWerkzeug = {
  einpassen: vi.fn((png: string) =>
    Promise.resolve({ bild: `eingepasst(${png})`, quelle: { b: 1191, h: 842 } }),
  ),
  zusammenlegen: vi.fn((a: string | null, b: string | null) =>
    Promise.resolve(a && b ? `${a}+${b}` : (a ?? b)),
  ),
};

function jsonResponse(status: number): Response {
  return new Response('{}', { status, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  resetSync();
  markReachable(true);
  setSessionExpiredHandler(null);
  setAnnotationsSyncErrorHandler(null);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(200)));
});

afterEach(async () => {
  await vi.advanceTimersByTimeAsync(700); // Warteschlange ist modulweit – leeren
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetSync();
});

describe('anmerkungenKopieren', () => {
  it('mit Blattmaß: Striche werden eingepasst, Texte rücken mit; die Quelle bleibt unverändert', async () => {
    localStorage.setItem(VON, 'BILD');
    localStorage.setItem(textSchluessel(VON), JSON.stringify([text(1, 0.8)]));
    const r = await anmerkungenKopieren([{ von: VON, nach: NACH }], 'dazu', BLATT, werkzeug);
    expect(r.seiten).toBe(1);
    expect(localStorage.getItem(NACH)).toBe('eingepasst(BILD)');
    const [t] = texte(NACH);
    expect(t.fy).toBeCloseTo(0.8 * (842 / 1684));
    expect(t.sizeCqh).toBeCloseTo(4 * (842 / 1684));
    expect(localStorage.getItem(VON)).toBe('BILD');
    expect(texte(VON)).toEqual([text(1, 0.8)]);
  });

  it('ohne Blattmaß (Team-Import): nichts wird umgerechnet', async () => {
    localStorage.setItem(VON, 'BILD');
    localStorage.setItem(textSchluessel(VON), JSON.stringify([text(1, 0.8)]));
    await anmerkungenKopieren([{ von: VON, nach: NACH }], 'dazu', undefined, werkzeug);
    expect(localStorage.getItem(NACH)).toBe('BILD');
    expect(texte(NACH)[0].fy).toBe(0.8);
  });

  it('Teil-Anker: ohne Blattmaß (Team-Import) bleibt er, mit Blattmaß (andere Version/Datei) fällt er weg (OSN N6)', async () => {
    const anker = { teil: 2, vorkommen: 1, dy: 0.4, dx: 0.1, lage: 'L', jedeWiederholung: true };
    localStorage.setItem(textSchluessel(VON), JSON.stringify([{ ...text(1), anker }]));
    await anmerkungenKopieren([{ von: VON, nach: NACH }], 'ersetzen', undefined, werkzeug);
    expect(texte(NACH)[0]).toMatchObject({ anker });
    await anmerkungenKopieren([{ von: VON, nach: NACH }], 'ersetzen', BLATT, werkzeug);
    expect(texte(NACH)[0]).not.toHaveProperty('anker');
  });

  it('„Dazulegen“ lässt die eigenen stehen und gibt neuen Texten neue IDs', async () => {
    localStorage.setItem(VON, 'IHRE');
    localStorage.setItem(textSchluessel(VON), JSON.stringify([text(1)]));
    localStorage.setItem(NACH, 'MEINE');
    localStorage.setItem(textSchluessel(NACH), JSON.stringify([text(1)]));
    await anmerkungenKopieren([{ von: VON, nach: NACH }], 'dazu', undefined, werkzeug);
    expect(localStorage.getItem(NACH)).toBe('MEINE+IHRE');
    const ids = texte(NACH).map((t) => t.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('„Ersetzen“ leert die Seite zuerst – auch eigene Texte, wenn die Quelle keine hat', async () => {
    localStorage.setItem(VON, 'IHRE');
    localStorage.setItem(NACH, 'MEINE');
    localStorage.setItem(textSchluessel(NACH), JSON.stringify([text(1)]));
    await anmerkungenKopieren([{ von: VON, nach: NACH }], 'ersetzen', undefined, werkzeug);
    expect(localStorage.getItem(NACH)).toBe('IHRE');
    expect(localStorage.getItem(textSchluessel(NACH))).toBeNull();
  });

  it('„Rückgängig“ stellt das Blatt her, wie es vorher war', async () => {
    localStorage.setItem(VON, 'IHRE');
    localStorage.setItem(textSchluessel(VON), JSON.stringify([text(2)]));
    localStorage.setItem(NACH, 'MEINE');
    localStorage.setItem(textSchluessel(NACH), JSON.stringify([text(1)]));
    const r = await anmerkungenKopieren(
      [{ von: VON, nach: NACH }],
      'ersetzen',
      undefined,
      werkzeug,
    );
    r.zuruecknehmen();
    expect(localStorage.getItem(NACH)).toBe('MEINE');
    expect(texte(NACH)).toEqual([text(1)]);
  });

  it('„Rückgängig“ auf ein vorher leeres Blatt räumt es wieder ganz', async () => {
    localStorage.setItem(VON, 'IHRE');
    localStorage.setItem(textSchluessel(VON), JSON.stringify([text(2)]));
    const r = await anmerkungenKopieren([{ von: VON, nach: NACH }], 'dazu', undefined, werkzeug);
    r.zuruecknehmen();
    expect(localStorage.getItem(NACH)).toBeNull();
    expect(localStorage.getItem(textSchluessel(NACH))).toBeNull();
  });

  it('geht wie jeder Strich ans Konto – Lied-Seiten ja', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200));
    vi.stubGlobal('fetch', fetchMock);
    localStorage.setItem(VON, 'IHRE');
    await anmerkungenKopieren([{ von: VON, nach: NACH }], 'dazu', undefined, werkzeug);
    await vi.advanceTimersByTimeAsync(700);
    const puts = fetchMock.mock.calls.filter((c) => (c[1] as RequestInit)?.method === 'PUT');
    expect(puts).toHaveLength(1);
    expect(decodeURIComponent(String(puts[0][0]))).toContain(
      `/api/annotations/${songPageKey(12, 'gottesdienst', false, 0, 45)}`,
    );
    expect(JSON.parse(String((puts[0][1] as RequestInit).body))).toEqual({
      strokes: 'IHRE',
      // OSN N7: Kopierte Striche stehen in einem unbekannten Satz – eine alte Lage darf nicht stehen bleiben.
      strichLage: null,
      texts: [],
    });
  });

  it('nichts zu tun (Quelle leer): keine Seite, kein Hochladen', async () => {
    localStorage.setItem(NACH, 'MEINE');
    const r = await anmerkungenKopieren([{ von: VON, nach: NACH }], 'dazu', BLATT, werkzeug);
    expect(r.seiten).toBe(0);
    expect(localStorage.getItem(NACH)).toBe('MEINE');
  });
});

/**
 * „Nur Text“ ↔ „Akkorde & Text“ (OSN N7d): Die Striche sind schon in den Satz des Blatts umgesetzt
 * (`stricheAusEbene`, gerechnet gegen echte Sätze in `strichGruppen.test.ts`). Hier: was damit geschrieben wird.
 */
describe('anmerkungenKopieren – umgesetzt am Teil', () => {
  const P = ANNO_DRAW_NS + levelPrefix(12, 'gottesdienst', false, 45);
  const L = ANNO_DRAW_NS + levelPrefix(12, 'gottesdienst', true, 45);
  const satz = { stuecke: [], kopfEnde: 0, spalten: 1, seiten: 3 } as unknown as Satzplan;
  const NEU = { satz, lage: 'NEU' };
  const lageVon = (k: string) =>
    JSON.parse(localStorage.getItem(ANNO_LAGE_NS + k.slice(ANNO_DRAW_NS.length)) ?? 'null') as {
      lage: string;
    } | null;
  const umgesetzt = (over: Partial<Umgesetzt> = {}): Umgesetzt => ({
    striche: new Map([[P + '1', 'AM_TEIL']]),
    inSatz: NEU,
    eigene: (k) => localStorage.getItem(k),
    praefix: P,
    umzug: null,
    blatt: [P + '0', P + '1', P + '2'],
    ...over,
  });

  it('schreibt die umgesetzten Striche mit der Lage des Blatts – auch auf eine Seite ohne Gegenstück', async () => {
    const r = await anmerkungenKopieren([], 'dazu', undefined, werkzeug, umgesetzt());
    expect(r.seiten).toBe(1);
    expect(localStorage.getItem(P + '1')).toBe('AM_TEIL');
    expect(lageVon(P + '1')?.lage).toBe('NEU');
  });

  it('Texte: verankerte nicht (das Blatt zeigt sie schon), freie schon', async () => {
    const frei = text(1);
    const verankert = { ...text(2), anker: { teil: 0, vorkommen: 0, fx: 0, fy: 0, lage: 'x' } };
    localStorage.setItem(textSchluessel(L + '0'), JSON.stringify([frei, verankert]));
    await anmerkungenKopieren(
      [{ von: L + '0', nach: P + '0' }],
      'dazu',
      undefined,
      werkzeug,
      umgesetzt(),
    );
    expect(texte(P + '0').map((t) => t.text)).toEqual(['t1']);
  });

  it('Dazulegen nimmt die eigenen Striche so, wie das Blatt sie zeigt (nicht roh aus dem alten Satz)', async () => {
    localStorage.setItem(P + '1', 'ROH_ALT');
    await anmerkungenKopieren(
      [],
      'dazu',
      undefined,
      werkzeug,
      umgesetzt({ eigene: () => 'EIGENE_IM_SATZ' }),
    );
    expect(localStorage.getItem(P + '1')).toBe('EIGENE_IM_SATZ+AM_TEIL');
  });

  it('zieht die eigene Ebene vorher um – und „Rückgängig“ legt ALLE berührten Seiten samt Lage zurück', async () => {
    const alteLage = JSON.stringify({ lage: 'ALT' });
    localStorage.setItem(P + '0', 'EIGEN0');
    localStorage.setItem(ANNO_LAGE_NS + (P + '0').slice(ANNO_DRAW_NS.length), alteLage);
    // Der Umzug schiebt den eigenen Strich von Seite 0 auf Seite 2.
    const umzug = [
      { key: P + '0', bild: null, lage: null },
      { key: P + '2', bild: 'EIGEN_GEWANDERT', lage: { lage: 'NEU' } as never },
    ];
    const r = await anmerkungenKopieren([], 'dazu', undefined, werkzeug, umgesetzt({ umzug }));
    expect(localStorage.getItem(P + '0')).toBeNull();
    expect(localStorage.getItem(P + '2')).toBe('EIGEN_GEWANDERT');
    expect(localStorage.getItem(P + '1')).toBe('AM_TEIL');
    r.zuruecknehmen();
    expect(localStorage.getItem(P + '0')).toBe('EIGEN0');
    expect(localStorage.getItem(ANNO_LAGE_NS + (P + '0').slice(ANNO_DRAW_NS.length))).toBe(
      alteLage,
    );
    expect(localStorage.getItem(P + '2')).toBeNull();
    expect(localStorage.getItem(P + '1')).toBeNull();
  });

  it('auch ohne Umsetzen: „Rückgängig“ legt die alte Lage zurück (sonst würde die Seite Altbestand)', async () => {
    const alteLage = JSON.stringify({ lage: 'ALT' });
    localStorage.setItem(VON, 'IHRE');
    localStorage.setItem(NACH, 'MEINE');
    localStorage.setItem(ANNO_LAGE_NS + NACH.slice(ANNO_DRAW_NS.length), alteLage);
    const r = await anmerkungenKopieren([{ von: VON, nach: NACH }], 'dazu', undefined, werkzeug);
    r.zuruecknehmen();
    expect(localStorage.getItem(ANNO_LAGE_NS + NACH.slice(ANNO_DRAW_NS.length))).toBe(alteLage);
  });

  it('Ersetzen gilt dem ganzen Blatt: eigene Striche einer Seite, auf die nichts kommt, gehen auch', async () => {
    localStorage.setItem(P + '0', 'EIGEN0');
    localStorage.setItem(P + '2', 'EIGEN2');
    await anmerkungenKopieren([], 'ersetzen', undefined, werkzeug, umgesetzt());
    expect(localStorage.getItem(P + '0')).toBeNull();
    expect(localStorage.getItem(P + '2')).toBeNull();
    expect(localStorage.getItem(P + '1')).toBe('AM_TEIL');
  });
});
