import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { einrichtungAusfuehren, einrichtungPruefen, type Punkt } from './einrichtung';
import { FalschesCt } from './gruppenart.testutil';
import {
  Angehalten,
  LAENGSTE_PAUSE_MS,
  laufMitWarten,
  MAX_BREMSEN,
  type Hindernis,
  type Pause,
} from './lauf';

/** Fehler, wie die Verbindung im Browser sie unterscheidet – hier am Status (429 = Bremse, 5xx = Störung). */
const fehler = (status: number, restMs = 0) =>
  Object.assign(new Error(`${status}`), { status, restMs });
const einordnen = (e: unknown): Hindernis | null => {
  const { status, restMs } = e as { status?: number; restMs: number };
  if (status === 429) return { art: 'bremse', restMs };
  return status !== undefined && [502, 503, 504].includes(status) ? { art: 'stoerung' } : null;
};

let halt: AbortController;
let rest: number;
let pausen: (Pause | null)[];
let fortschritt: [number, number][];
const lauf = () =>
  laufMitWarten({
    signal: halt.signal,
    einordnen,
    bremsRest: () => rest,
    onPause: (p) => pausen.push(p),
    onFortschritt: (n, von) => fortschritt.push([n, von]),
  });
/** Ergebnis festhalten, ohne dass eine Ablehnung unbehandelt bleibt. */
const verfolge = (p: Promise<unknown>) => {
  const e: { wert?: unknown; fehler?: unknown; fertig: boolean } = { fertig: false };
  p.then(
    (wert) => Object.assign(e, { wert, fertig: true }),
    (f: unknown) => Object.assign(e, { fehler: f, fertig: true }),
  );
  return e;
};

beforeEach(() => {
  vi.useFakeTimers();
  halt = new AbortController();
  rest = 0;
  pausen = [];
  fortschritt = [];
});
afterEach(() => vi.useRealTimers());

describe('laufMitWarten', () => {
  it('Bremse: wartet genau die Frist, dann derselbe Schritt noch einmal', async () => {
    const tun = vi.fn().mockRejectedValueOnce(fehler(429, 105_000)).mockResolvedValue('da');
    const e = verfolge(lauf().schritt(tun));
    await vi.advanceTimersByTimeAsync(105_000);
    expect(tun).toHaveBeenCalledTimes(1);
    expect(pausen).toEqual([{ art: 'bremse', bis: expect.any(Number) as number }]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(e).toMatchObject({ wert: 'da' });
    expect(pausen.at(-1)).toBeNull();
  });

  it('Bremse ohne Ende: hört nach fünf Pausen auf; eine sehr lange beginnt gar nicht erst', async () => {
    const immer = vi.fn(() => Promise.reject(fehler(429, 0)));
    const l = lauf();
    const e = verfolge(l.schritt(immer));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(e.fehler).toMatchObject({ status: 429 });
    expect(immer).toHaveBeenCalledTimes(MAX_BREMSEN + 1);
    // Aufgebraucht bleibt aufgebraucht, auch wenn dazwischen etwas klappt.
    await l.schritt(() => Promise.resolve());
    const danach = verfolge(l.schritt(immer));
    await vi.advanceTimersByTimeAsync(0);
    expect(danach.fertig).toBe(true);

    const lang = verfolge(lauf().schritt(() => Promise.reject(fehler(429, LAENGSTE_PAUSE_MS + 1))));
    await vi.advanceTimersByTimeAsync(0);
    expect(lang.fertig).toBe(true);
  });

  it('Störung: drei wachsende Pausen, dann Schluss – und im selben Lauf keine weiteren', async () => {
    const l = lauf();
    const tun = vi.fn(() => Promise.reject(fehler(503)));
    const e = verfolge(l.schritt(tun));
    await vi.advanceTimersByTimeAsync(2_000 + 5_000);
    expect(tun).toHaveBeenCalledTimes(3);
    expect(e.fertig).toBe(false);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(tun).toHaveBeenCalledTimes(4);
    expect(e.fehler).toMatchObject({ status: 503 });

    const danach = verfolge(l.schritt(tun));
    await vi.advanceTimersByTimeAsync(0);
    expect(danach.fertig).toBe(true);
    expect(tun).toHaveBeenCalledTimes(5);

    // Auch wenn dazwischen etwas klappt: Aufgebraucht bleibt aufgebraucht.
    await l.schritt(() => Promise.resolve());
    const spaeter = verfolge(l.schritt(tun));
    await vi.advanceTimersByTimeAsync(0);
    expect(spaeter.fertig).toBe(true);
  });

  it('eine überstandene Störung zählt bei der nächsten nicht mit', async () => {
    const l = lauf();
    for (let i = 0; i < 5; i++) {
      const tun = vi.fn().mockRejectedValueOnce(fehler(504)).mockResolvedValue(i);
      const e = verfolge(l.schritt(tun));
      await vi.advanceTimersByTimeAsync(2_000);
      expect(e.wert).toBe(i);
    }
  });

  it.each([401, 403, 409, 422])('%i: sofort weitergeworfen', async (status) => {
    const tun = vi.fn(() => Promise.reject(fehler(status)));
    await expect(lauf().schritt(tun)).rejects.toMatchObject({ status });
    expect(tun).toHaveBeenCalledTimes(1);
    expect(pausen).toEqual([]);
  });

  it('Anhalten beendet das Warten sofort', async () => {
    const tun = vi.fn(() => Promise.reject(fehler(429, 60_000)));
    const e = verfolge(lauf().schritt(tun));
    await vi.advanceTimersByTimeAsync(1_000);
    halt.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(e.fehler).toBeInstanceOf(Angehalten);
    expect(pausen.at(-1)).toBeNull();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(tun).toHaveBeenCalledTimes(1);
  });

  it('Lesen: Bremst ChurchTools danach, zählt das Ergebnis nicht; ein Schreibschritt wird nicht wiederholt', async () => {
    const tun = vi.fn(() => {
      rest = tun.mock.calls.length === 1 ? 3_000 : 0;
      return Promise.resolve(tun.mock.calls.length);
    });
    const e = verfolge(lauf().lesen(tun));
    await vi.advanceTimersByTimeAsync(4_000);
    expect(e.wert).toBe(2);
    // Zu lange oder zu oft: lieber ein Fehler als ein halbes Ergebnis.
    rest = LAENGSTE_PAUSE_MS + 1;
    await expect(lauf().lesen(() => Promise.resolve('halb'))).rejects.toThrow();
    rest = 3_000;
    const einmal = vi.fn(() => Promise.resolve('fertig'));
    expect(await lauf().schritt(einmal)).toBe('fertig');
    expect(einmal).toHaveBeenCalledTimes(1);
  });
});

describe('Einrichtung mit Warten', () => {
  const ABLAGE = { kuerzel: 'daten', name: 'App: Daten', beschreibung: 'x' };
  const rechte = (id: number): Punkt => ({
    art: 'rechte',
    id: `status:${id}`,
    titel: `Status ${id}`,
    ziel: { art: 'status', id },
    rechte: [
      { recht: 'modulSehen', kategorie: null },
      { recht: 'datenSehen', kategorie: 'daten' },
    ],
  });
  const PUNKTE: Punkt[] = [
    { art: 'ablage', id: 'a', titel: 'Ablage', kategorie: ABLAGE },
    rechte(1),
    rechte(2),
  ];
  let ct: FalschesCt;
  let fertig: string[];
  beforeEach(() => {
    ct = new FalschesCt();
    fertig = [];
  });
  const los = (l = lauf()) =>
    einrichtungAusfuehren(ct.port, ct.modulPort, 13, PUNKTE, {
      verweigert: '',
      lauf: l,
      onFertig: (id) => fertig.push(id),
    });
  const pruefen = () =>
    einrichtungPruefen(ct.port, ct.modulPort, 13, PUNKTE, [], undefined, lauf());
  /** Der `n`-te Schreibaufruf scheitert – `danach`: ChurchTools hat ihn trotzdem ausgeführt. */
  const schreibenScheitert = (n: number, f: Error, danach = false) => {
    const echt = ct.schicken;
    let i = 0;
    ct.schicken = async (...a) => {
      if (++i !== n) return echt(...a);
      if (danach) await echt(...a);
      throw f;
    };
  };

  it('Bremse mitten in einem Punkt: läuft allein zu Ende, nichts doppelt', async () => {
    schreibenScheitert(3, fehler(429, 30_000));
    const e = verfolge(los());
    await vi.advanceTimersByTimeAsync(29_000);
    expect(fertig).toEqual(['a']);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(e).toEqual({ fertig: true });
    expect(fertig).toEqual(['a', 'status:1', 'status:2']);
    // Ablage + je zwei Rechte: Der gescheiterte Aufruf kam nie an, das schon Gesetzte wurde nicht wiederholt.
    expect(ct.aufrufe).toHaveLength(5);
  });

  it('Anlegen der Ablage läuft in die Zeitgrenze, war aber da: es bleibt bei einer', async () => {
    schreibenScheitert(1, fehler(504), true);
    const e = verfolge(los());
    await vi.advanceTimersByTimeAsync(3_000);
    expect(e).toEqual({ fertig: true });
    expect(ct.kategorien).toHaveLength(1);
  });

  it('Ablage angenommen, aber nicht da: hält sofort an, kein zweites Anlegen', async () => {
    ct.ignoriere = ['POST /custommodules'];
    await expect(los()).rejects.toMatchObject({ art: 'nichtUebernommen' });
    expect(ct.aufrufe).toHaveLength(1);
    expect(pausen).toEqual([]);
  });

  it('Recht angenommen, aber nicht da: hält sofort an', async () => {
    ct.ignoriere = ['PUT /permissions/status/1'];
    await expect(los()).rejects.toMatchObject({ art: 'nichtUebernommen' });
    expect(pausen).toEqual([]);
  });

  it('vor dem neuen Versuch wird frisch gelesen: Was inzwischen jemand gesetzt hat, wird nicht noch einmal geschrieben', async () => {
    schreibenScheitert(2, fehler(429, 10_000));
    const e = verfolge(los());
    await vi.advanceTimersByTimeAsync(5_000);
    ct.rechteAn.set('status:1', [
      { authId: 2020, dataId: null },
      { authId: 2025, dataId: ct.kategorien[0].id },
    ]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(e).toEqual({ fertig: true });
    expect(ct.aufrufe.filter((a) => a.pfad.endsWith('/status/1'))).toEqual([]);
  });

  it('… auch am Gruppentyp, der sonst nur einmal je Lauf gelesen wird', async () => {
    ct.gruppenRollen.set(5, [{ id: 71, groupTypeRoleId: 8 }]);
    const punkt: Punkt = {
      art: 'rechte',
      id: 'rolle',
      titel: 'Rolle',
      ziel: { art: 'group_role', id: 71 },
      gruppe: 5,
      rechte: [{ recht: 'modulSehen', kategorie: null }],
    };
    schreibenScheitert(1, fehler(429, 10_000));
    const e = verfolge(
      einrichtungAusfuehren(ct.port, ct.modulPort, 13, [punkt], { verweigert: '', lauf: lauf() }),
    );
    await vi.advanceTimersByTimeAsync(5_000);
    ct.rechte.set(8, [{ authId: 2020, dataId: null }]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(e).toEqual({ fertig: true });
    expect(ct.aufrufe).toEqual([]);
  });

  it('Anhalten mitten in einem Punkt: kein weiterer Aufruf, der Punkt bekommt keinen Haken', async () => {
    const echt = ct.schicken;
    ct.schicken = async (...a) => {
      const r = await echt(...a);
      if (ct.aufrufe.length === 2) halt.abort();
      return r;
    };
    await expect(los()).rejects.toBeInstanceOf(Angehalten);
    expect(ct.aufrufe).toHaveLength(2);
    expect(fertig).toEqual(['a']);
  });

  it('Prüfen: eine Bremse ist nie „nicht prüfbar“; der Fortschritt zählt mit', async () => {
    const echt = ct.holen;
    let gebremst = false;
    ct.holen = <T>(q: string) => {
      if (q === '/permissions/status/1' && !gebremst) {
        gebremst = true;
        return Promise.reject(fehler(429, 20_000));
      }
      return echt<T>(q);
    };
    const e = verfolge(pruefen());
    await vi.advanceTimersByTimeAsync(21_000);
    expect((e.wert as { stand: { art: string } }[]).map((b) => b.stand.art)).toEqual([
      'fehlt',
      'fehlt',
      'fehlt',
    ]);
    expect(fortschritt).toEqual([
      [0, 3],
      [1, 3],
      [2, 3],
    ]);
  });

  it('Prüfen bei einer Bremse ohne Ende: fünf Pausen insgesamt, nicht je Punkt', async () => {
    const echt = ct.holen;
    ct.holen = <T>(q: string) =>
      q.startsWith('/permissions/status/') ? Promise.reject(fehler(429, 1_000)) : echt<T>(q);
    const e = verfolge(pruefen());
    await vi.advanceTimersByTimeAsync(MAX_BREMSEN * 2_000);
    expect((e.wert as { stand: { art: string } }[]).map((b) => b.stand.art)).toEqual([
      'fehlt',
      'nichtPruefbar',
      'nichtPruefbar',
    ]);
    expect(pausen.filter(Boolean)).toHaveLength(MAX_BREMSEN);
  });

  it('Prüfen bei einem Ausfall: einmal Geduld, dann ist der Rest „nicht prüfbar“', async () => {
    const echt = ct.holen;
    ct.holen = <T>(q: string) =>
      q.startsWith('/permissions/status/') ? Promise.reject(fehler(503)) : echt<T>(q);
    const e = verfolge(pruefen());
    await vi.advanceTimersByTimeAsync(22_000);
    expect((e.wert as { stand: { art: string } }[]).map((b) => b.stand.art)).toEqual([
      'fehlt',
      'nichtPruefbar',
      'nichtPruefbar',
    ]);
  });

  it('Prüfen angehalten: wirft, statt „nicht prüfbar“ zu melden', async () => {
    // Erst beim ersten Status: Ab da fängt die Prüfung Lesefehler je Punkt ab.
    const echt = ct.holen;
    ct.holen = <T>(q: string) => {
      if (q === '/permissions/status/1') halt.abort();
      return echt<T>(q);
    };
    await expect(pruefen()).rejects.toBeInstanceOf(Angehalten);
  });
});
