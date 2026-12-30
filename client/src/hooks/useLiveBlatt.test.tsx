// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRef } from 'react';
import { LiveGegenstelle, PUNKT, T0, TERMIN } from '@shared/live/gegenstelle.testutil';
import { laeufeAus } from '@shared/ct/liveVerlauf';
import { _bremseLoesen, _vergissCsrf } from '../services/ctRuntime';
import { liveSchalten, liveStand, liveTermin } from '../services/liveMitschalten';
import { liveSteuerungVergessen, type LiveDienst } from '../utils/liveSteuerung';

/**
 * **Abnahme: Blättern im Liedblatt = Klicken in der Live-Ansicht** (Bauplan LK, „Fertig, wenn“). Echte Navigation, echter Hook,
 * echter Kern, nachgebautes ChurchTools – nichts dazwischen ist nachgestellt.
 */
vi.mock('../services/modus', async (original) => ({
  ...(await original<typeof import('../services/modus')>()),
  istExtension: true,
  erweiterungsKuerzel: () => 'musik-app',
}));
const landscape = vi.fn(() => false);
vi.mock('./useLandscape', () => ({ useLandscape: () => landscape() }));

const { useChartNavigation } = await import('./useChartNavigation');
const { useLiveBlatt } = await import('./useLiveBlatt');

const PUNKTE = [PUNKT.liedA, PUNKT.liedB, PUNKT.liedC];
const OWNERS = [0, 1, 2].map((songIdx) => ({ songIdx, localPage: 0 }));
/** Die Seiten je Lied nach einem Neuaufbau, z. B. `[2, 1, 1]` = das erste Lied hat jetzt zwei. */
const aufbau = (...seiten: number[]) =>
  seiten.flatMap((n, songIdx) =>
    Array.from({ length: n }, (_, localPage) => ({ songIdx, localPage })),
  );

let ct: LiveGegenstelle;
/** Eigenes Objekt je Gerät: Jedes hat dann seine eigene Steuerung. */
const geraet = (): LiveDienst => ({ liveTermin, liveStand, liveSchalten });

function blatt(
  o: { scrollen?: boolean; gesperrt?: boolean; dienst?: LiveDienst; start?: number } = {},
) {
  const dienst = o.dienst ?? geraet();
  const angaben = { eventId: TERMIN, punkte: PUNKTE, ablauf: 'x', dienst };
  return renderHook(
    ({ gesperrt, owners }) => {
      const vor = useRef<((r: 1 | -1) => boolean) | null>(null);
      const nav = useChartNavigation({
        owners: owners as never,
        startIndex: o.start ?? 0,
        blockedRef: { current: false },
        vorDemBlaettern: vor,
      });
      const sichtbar = new Set([nav.pageIdx, ...(landscape() ? [nav.pageIdx + 1] : [])]);
      const live = useLiveBlatt({
        live: angaben,
        owners,
        punkteJeLied: PUNKTE,
        ...nav,
        sichtbar,
        gewaehlt: nav.activeIdx,
        scrollen: o.scrollen ?? false,
        gesperrt,
        vorDemBlaettern: vor,
      });
      return { nav, live };
    },
    { initialProps: { gesperrt: o.gesperrt ?? false, owners: OWNERS } },
  );
}
const ruhe = () => act(() => vi.advanceTimersByTimeAsync(20));
type Blatt = ReturnType<typeof blatt>['result'];
async function einschalten(r: Blatt) {
  await ruhe();
  act(() => r.current.live.umschalten());
  await ruhe();
}
async function weiter(r: Blatt, minuten = 4) {
  ct.jetzt += minuten * 60_000;
  act(() => r.current.nav.next());
  await ruhe();
}
const stellen = () => ct.geschrieben.map((g) => g.stelle);
const wo = (r: Blatt) => [r.current.nav.pageIdx, r.current.nav.activeIdx];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  landscape.mockReturnValue(false);
  _vergissCsrf();
  _bremseLoesen();
  ct = new LiveGegenstelle();
  vi.stubGlobal('fetch', ct.fetch);
  (window as unknown as { settings: object }).settings = { base_url: 'https://ct.test/' };
  ct.schalte(2);
});
afterEach(() => {
  liveSteuerungVergessen();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useLiveBlatt', () => {
  it('durch den ganzen Ablauf geblättert: dieselben Punkte und Zeiten wie mit Klicks', async () => {
    const { result } = blatt();
    await einschalten(result);
    await weiter(result); // A → B ohne Dauer: gehört zu A
    expect(stellen()).toEqual([]);
    await weiter(result); // B → C
    await weiter(result); // letztes Lied: noch ein „Weiter“
    expect(stellen()).toEqual([4, 5]);
    expect(wo(result)).toEqual([2, 2]);
    const verlauf = ct.verlauf();

    // Dasselbe mit Klicks auf „Weiter“ (der Kern, wie ihn auch der Dienstplaner nutzt).
    ct = new LiveGegenstelle();
    vi.stubGlobal('fetch', ct.fetch);
    ct.schalte(2);
    for (const [ziel, min] of [
      [PUNKT.liedC, 8],
      [PUNKT.segen, 4],
    ]) {
      ct.jetzt += min * 60_000;
      await act(() => liveSchalten(TERMIN, { ziel, erwartet: ct.erwartet(), offen: [] }));
    }
    expect(verlauf.length).toBeGreaterThan(0);
    expect(laeufeAus(verlauf)).toEqual(laeufeAus(ct.verlauf()));
  });

  it('aus: Blättern schaltet nichts, und niemand fragt nach dem Stand', async () => {
    const { result } = blatt();
    await ruhe();
    await weiter(result);
    await weiter(result);
    await weiter(result);
    expect(stellen()).toEqual([]);
    expect(result.current.live).toMatchObject({ an: false, band: null, zeigen: true });
  });

  it.each([{ gesperrt: true }, { scrollen: true }])('%o: Blättern schaltet nicht', async (o) => {
    const { result } = blatt(o);
    await einschalten(result);
    await weiter(result);
    await weiter(result);
    await weiter(result);
    expect(stellen()).toEqual([]);
  });

  it('der rote Punkt kommt erst mit dem Stand und geht ohne Verbindung wieder aus', async () => {
    let geht = true;
    const { result } = blatt({
      dienst: {
        ...geraet(),
        liveStand: (e, a) =>
          geht ? liveStand(e, a) : Promise.resolve({ ok: false, grund: 'voruebergehend' }),
      },
    });
    await ruhe();
    act(() => result.current.live.umschalten());
    expect(result.current.live).toMatchObject({ an: true, verbunden: false });
    await ruhe();
    expect(result.current.live.verbunden).toBe(true);
    geht = false;
    await act(() => vi.advanceTimersByTimeAsync(11_000));
    expect(result.current.live).toMatchObject({ an: true, verbunden: false });
  });

  it('kommt der erste Stand spät: Blättern geht schon, und danach springt das Blatt nicht weg', async () => {
    let frei = () => {};
    const { result } = blatt({
      dienst: {
        ...geraet(),
        liveStand: async (e, a) => {
          await new Promise<void>((r) => (frei = r));
          return liveStand(e, a);
        },
      },
    });
    await ruhe();
    act(() => result.current.live.umschalten());
    act(() => result.current.nav.next());
    act(() => result.current.nav.next());
    expect(wo(result)).toEqual([2, 2]);
    frei();
    await ruhe();
    expect(result.current.live.verbunden).toBe(true);
    expect(wo(result)).toEqual([2, 2]);
    expect(stellen()).toEqual([]);
  });

  it('kommt der erste Stand spät und wurden nur die Seiten neu aufgebaut: Es springt trotzdem zum laufenden Lied', async () => {
    ct.schalte(4);
    let frei = () => {};
    const hook = blatt({
      start: 1,
      dienst: {
        ...geraet(),
        liveStand: async (e, a) => {
          await new Promise<void>((r) => (frei = r));
          return liveStand(e, a);
        },
      },
    });
    const { result } = hook;
    await ruhe();
    act(() => result.current.live.umschalten());
    hook.rerender({ gesperrt: false, owners: aufbau(2, 1, 1) });
    expect(wo(result)).toEqual([2, 2]); // dasselbe Lied, neue Nummer – niemand hat geblättert
    frei();
    await ruhe();
    expect(wo(result)).toEqual([3, 3]);
  });

  it('nach einem Neuaufbau nimmt Zurückwischen Live noch mit und landet beim vorigen Lied', async () => {
    const hook = blatt();
    const { result } = hook;
    await einschalten(result);
    await weiter(result);
    await weiter(result); // B → C, Live geht mit
    expect([ct.pos, ...wo(result)]).toEqual([4, 2, 2]);
    hook.rerender({ gesperrt: false, owners: aufbau(2, 1, 1) });
    expect(wo(result)).toEqual([3, 3]);
    expect(result.current.live.zurueckNimmtMit).toBe(true);
    act(() => result.current.nav.prev());
    await ruhe();
    expect([ct.pos, ...wo(result)]).toEqual([2, 2, 2]); // Lied B, nicht die alte Seitennummer
  });

  it('nach einem Neuaufbau: „Rückgängig“ geht auf die passende Seite des vorigen Lieds', async () => {
    const hook = blatt();
    const { result } = hook;
    await einschalten(result);
    await weiter(result);
    await weiter(result);
    hook.rerender({ gesperrt: false, owners: aufbau(3, 1, 1) });
    act(() => result.current.live.zurueck());
    await ruhe();
    expect([ct.pos, ...wo(result)]).toEqual([2, 3, 3]);
  });

  it('weitergeblättert und dann neu aufgebaut: Zurückwischen nimmt den alten Schritt nicht mit', async () => {
    const hook = blatt();
    const { result } = hook;
    await einschalten(result);
    await weiter(result);
    await weiter(result);
    act(() => result.current.nav.goToSong(0));
    hook.rerender({ gesperrt: false, owners: aufbau(2, 1, 1) });
    expect(result.current.live.zurueckNimmtMit).toBe(false);
  });

  it('der Sprung beim Einschalten zählt nicht als Blättern (sonst zählte der Klick ein), Weiterblättern schon', async () => {
    ct.schalte(4);
    const { result } = blatt();
    await einschalten(result);
    expect(wo(result)).toEqual([2, 2]);
    expect(result.current.nav.zug).toBe(0);
    await weiter(result);
    act(() => result.current.nav.prev());
    expect(result.current.nav.zug).toBeGreaterThan(0);
  });

  it('nicht gestartet: Blättern startet Live nie', async () => {
    ct.schalte(0);
    const { result } = blatt();
    await einschalten(result);
    await weiter(result);
    await weiter(result);
    await weiter(result);
    expect(stellen()).toEqual([]);
    expect(result.current.live.band).toMatchObject({ art: 'nicht-gestartet' });
  });

  it('gleich zurückgeblättert nimmt Live mit zurück; später bewegt sich nur das Blatt', async () => {
    const { result } = blatt({ start: 1 });
    await einschalten(result);
    expect(wo(result)).toEqual([0, 0]); // beim Einschalten zum laufenden Lied
    await weiter(result);
    await weiter(result);
    expect(ct.pos).toBe(4);
    act(() => result.current.nav.prev());
    await ruhe();
    expect(ct.pos).toBe(2);
    expect(wo(result)).toEqual([1, 1]);

    await weiter(result);
    expect(ct.pos).toBe(4);
    await act(() => vi.advanceTimersByTimeAsync(9000));
    act(() => result.current.nav.prev());
    await ruhe();
    expect(ct.pos).toBe(4);
    expect(result.current.live.band).toMatchObject({ art: 'schaust' });
  });

  it('quer, letztes Paar: Blatt bleibt, Markierung springt; „Zurück“ nimmt beides zurück', async () => {
    landscape.mockReturnValue(true);
    const { result } = blatt();
    await einschalten(result);
    await weiter(result); // A|B → B|C, Block A+B läuft
    expect(wo(result)).toEqual([1, 1]);
    expect(result.current.nav.atEnd).toBe(true);
    expect(result.current.live.weiterAmEnde).toBe(true);
    await weiter(result);
    expect([ct.pos, ...wo(result)]).toEqual([4, 1, 2]);
    act(() => result.current.nav.prev());
    await ruhe();
    expect([ct.pos, ...wo(result)]).toEqual([2, 1, 1]);
    await weiter(result);
    await weiter(result);
    expect([ct.pos, ...wo(result)]).toEqual([5, 1, 2]);
    expect(result.current.live.weiterAmEnde).toBe(false);
  });

  /** Schalten scheitert, solange `geht` falsch ist – auf Wunsch erst, wenn der Test es freigibt. */
  const mitStoerung = () => {
    const st = { geht: false, warten: false, frei: () => {}, ziele: [] as (number | null)[] };
    const dienst: LiveDienst = {
      ...geraet(),
      liveSchalten: async (e, a) => {
        st.ziele.push(a.ziel);
        if (st.warten) await new Promise<void>((r) => (st.frei = r));
        return st.geht ? liveSchalten(e, a) : { art: 'fehler', grund: 'voruebergehend' };
      },
    };
    return { st, dienst };
  };

  it('„Nochmal“ gilt der Stelle, an der das Blatt steht: Weitergeblättert verschwindet es samt Meldung', async () => {
    const { st, dienst } = mitStoerung();
    const { result } = blatt({ dienst });
    await einschalten(result);
    await weiter(result);
    await weiter(result); // B → C scheitert
    expect(wo(result)).toEqual([2, 2]);
    expect(result.current.live.meldung).toMatchObject({ art: 'fehler', nochmal: true });
    act(() => result.current.nav.prev());
    await ruhe();
    expect(result.current.live.meldung).toBeNull();
    st.geht = true;
    act(() => result.current.live.nochmal());
    await ruhe();
    expect(st.ziele).toEqual([PUNKT.liedC]);
    expect(ct.pos).toBe(2);
  });

  it('scheitert das Schalten erst nach dem Weiterblättern, kommt die Meldung ohne „Nochmal“', async () => {
    const { st, dienst } = mitStoerung();
    const { result } = blatt({ dienst });
    await einschalten(result);
    await weiter(result);
    st.warten = true;
    await weiter(result);
    act(() => result.current.nav.goToSong(0));
    st.frei();
    await ruhe();
    expect(result.current.live.meldung).toMatchObject({ art: 'fehler', nochmal: false });
    expect(result.current.live.verbunden).toBe(true);
  });

  it('das Liedblatt geschlossen und bei einem anderen Lied geöffnet: kein „Nochmal“ von vorher', async () => {
    const { st, dienst } = mitStoerung();
    const erstes = blatt({ dienst });
    await einschalten(erstes.result);
    await weiter(erstes.result);
    await weiter(erstes.result);
    expect(erstes.result.current.live.meldung).toMatchObject({ nochmal: true });
    erstes.unmount();
    const { result } = blatt({ dienst });
    await ruhe();
    expect(result.current.live).toMatchObject({ an: true, meldung: null });
    expect(st.ziele).toHaveLength(1);
  });

  it('ohne weiteres Blättern bleibt „Nochmal“ stehen und schaltet – auch nach einem Neuaufbau', async () => {
    const { st, dienst } = mitStoerung();
    const hook = blatt({ dienst });
    const { result } = hook;
    await einschalten(result);
    await weiter(result);
    await weiter(result);
    hook.rerender({ gesperrt: false, owners: aufbau(2, 1, 1) });
    await ruhe();
    expect(result.current.live.meldung).toMatchObject({ nochmal: true });
    st.geht = true;
    act(() => result.current.live.nochmal());
    await ruhe();
    expect(ct.pos).toBe(4);
  });

  it('quer, letztes Paar, und es läuft ein Punkt ohne Blatt: „Weiter“ wählt das rechte Lied, ohne zu schalten', async () => {
    landscape.mockReturnValue(true);
    ct.schalte(1);
    const { result } = blatt({ start: 1 });
    await einschalten(result);
    act(() => result.current.nav.setPage(1));
    expect([...wo(result), result.current.live.weiterAmEnde]).toEqual([1, 1, false]);
    expect(result.current.nav.weiterRechts).toBe(true);
    await weiter(result);
    expect(wo(result)).toEqual([1, 2]);
    await weiter(result);
    expect(wo(result)).toEqual([1, 2]);
    expect(stellen()).toEqual([]);
  });

  /** Dreht das Gerät – samt `PageDeck`, das die gewählte Seite ins sichtbare Fenster holt. */
  const drehe = (hook: ReturnType<typeof blatt>, quer: boolean) => {
    landscape.mockReturnValue(quer);
    hook.rerender({ gesperrt: false, owners: OWNERS });
    const { nav } = hook.result.current;
    if (nav.activeIdx > nav.pageIdx + (quer ? 1 : 0))
      act(() => nav.setActivePage(nav.pageIdx, false));
  };

  it('hochkant geschaltet, dann quer gedreht: Zurückwischen nimmt Live mit zurück', async () => {
    const hook = blatt();
    const { result } = hook;
    await einschalten(result);
    await weiter(result);
    await weiter(result);
    expect([ct.pos, ...wo(result)]).toEqual([4, 2, 2]);
    drehe(hook, true);
    expect(wo(result)).toEqual([1, 2]);
    expect(result.current.live.zurueckNimmtMit).toBe(true);
    act(() => result.current.nav.prev());
    await ruhe();
    expect([ct.pos, ...wo(result)]).toEqual([2, 1, 1]);
  });

  it('quer war das rechte Lied gewählt: Nach dem Drehen auf hochkant führt Zurück zu ihm, nicht zum linken', async () => {
    landscape.mockReturnValue(true);
    const hook = blatt();
    const { result } = hook;
    await einschalten(result);
    act(() => result.current.nav.setActivePage(1));
    expect([ct.pos, ...wo(result)]).toEqual([2, 0, 1]);
    const c = result.current.live.punkte.find((p) => p.id === PUNKT.liedC)!;
    act(() => result.current.live.schalte(c, c.id));
    await ruhe();
    expect([ct.pos, ...wo(result)]).toEqual([4, 1, 2]);
    drehe(hook, false);
    expect(result.current.live.zurueckNimmtMit).toBe(true);
    act(() => result.current.nav.prev());
    await ruhe();
    drehe(hook, false);
    expect([ct.pos, ...wo(result)]).toEqual([2, 1, 1]);
  });

  it('quer am letzten Paar geschaltet, dann hochkant gedreht: Zurückwischen nimmt Live mit zurück', async () => {
    landscape.mockReturnValue(true);
    const hook = blatt();
    const { result } = hook;
    await einschalten(result);
    await weiter(result);
    await weiter(result);
    expect([ct.pos, ...wo(result)]).toEqual([4, 1, 2]);
    drehe(hook, false);
    expect(wo(result)).toEqual([1, 1]);
    expect(result.current.live.zurueckNimmtMit).toBe(true);
    act(() => result.current.nav.prev());
    await ruhe();
    expect([ct.pos, ...wo(result)]).toEqual([2, 1, 1]);
  });

  it.each([
    ['im selben Moment', 0],
    ['kurz nacheinander, ohne voneinander zu wissen', 1000],
  ])('zwei Geräte blättern %s: Live geht nur einen Punkt weiter', async (_n, abstand) => {
    const [a, b] = [blatt().result, blatt({ dienst: geraet() }).result];
    await einschalten(a);
    await einschalten(b);
    for (const r of [a, b]) act(() => r.current.nav.next());
    await ruhe();
    act(() => a.current.nav.next());
    if (abstand) await act(() => vi.advanceTimersByTimeAsync(abstand));
    act(() => b.current.nav.next());
    await ruhe();
    expect(ct.pos).toBe(4);
    // Im selben Moment schreiben beide – dasselbe Ziel (ChurchTools kennt keine Sperre). Danach schreibt das zweite nicht mehr.
    expect(stellen()).toEqual(abstand ? [4] : [4, 4]);
  });
});
