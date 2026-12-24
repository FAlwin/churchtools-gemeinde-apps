// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { usePageCanvases } from './usePageCanvases';
import { usePageDraw } from './usePageDraw';
import { usePointerStrokes } from './usePointerStrokes';
import { leinwandBeruehrt, leinwandGespeichert } from '../utils/strichLeinwand';

/**
 * **Anmerkungen blinken nicht** (Alwins Aufnahme vom 24.12.2026): Jeder Abgleich (alle 30 s, Rückkehr ins Fenster)
 * leerte die Strich-Leinwand sofort und malte erst nach dem Dekodieren neu. Die Attrappe führt deshalb Buch, was auf
 * einer Leinwand **zu sehen** ist, und das Dekodieren wird von Hand ausgelöst.
 */
interface Sicht {
  /** Gemalte Bilder, unten zuerst. */
  bilder: string[];
  /** Jeder Zustand, den die Leinwand je hatte – ein `''` dazwischen wäre das Blinken. */
  verlauf: string[];
}

function leinwand(breite = 0, hoehe = 0) {
  const sicht: Sicht = { bilder: [], verlauf: [] };
  const merken = () => sicht.verlauf.push(sicht.bilder.join('+'));
  const ctx = {
    globalCompositeOperation: 'source-over',
    globalAlpha: 1,
    clearRect: () => {
      sicht.bilder = [];
      merken();
    },
    drawImage: (img: { src?: string }) => {
      const name = img.src ?? 'seite';
      if (ctx.globalCompositeOperation === 'destination-out') sicht.bilder = [];
      else if (ctx.globalCompositeOperation === 'destination-over') sicht.bilder.unshift(name);
      else sicht.bilder.push(name);
      merken();
    },
  };
  const el = document.createElement('canvas');
  const mass = { width: breite, height: hoehe };
  // Wie beim echten Canvas: Maße setzen leert die Fläche und stellt den Zeichen-Zustand zurück – auch beim selben Wert.
  for (const seite of ['width', 'height'] as const)
    Object.defineProperty(el, seite, {
      get: () => mass[seite],
      set: (v: number) => {
        mass[seite] = v;
        sicht.bilder = [];
        ctx.globalCompositeOperation = 'source-over';
        merken();
      },
    });
  el.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
  el.toDataURL = () => '';
  return { el, sicht, ctx };
}

let offen: { src: string; fertig: () => void; kaputt: () => void }[] = [];
/** Alle wartenden Bilder fertig dekodieren. */
function dekodieren() {
  const jetzt = offen;
  offen = [];
  jetzt.forEach((b) => b.fertig());
}

beforeEach(() => {
  localStorage.clear();
  offen = [];
  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    complete = false;
    naturalWidth = 0;
    #src = '';
    set src(v: string) {
      this.#src = v;
      offen.push({
        src: v,
        fertig: () => {
          this.complete = true;
          this.naturalWidth = 1;
          this.onload?.();
        },
        kaputt: () => this.onerror?.(),
      });
    }
    get src() {
      return this.#src;
    }
  }
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
});
afterEach(() => vi.unstubAllGlobals());

function setup() {
  const eigen = leinwand();
  const fremd = leinwand();
  const inhalt = leinwand();
  const refs = {
    contentRefs: [{ current: inhalt.el }],
    annoRefs: [{ current: eigen.el }],
    overlayRefs: [{ current: fremd.el }],
  };
  const seite = () => leinwand(1240, 1754).el;
  const pages = [seite(), seite()];
  const base = {
    pages,
    pageIndex: 0,
    perView: 1,
    loading: false,
    syncTick: 0,
    remountEpoch: 0,
    ownKeys: ['eigen_0'] as (string | null)[],
    overKeys: ['fremd_0'] as (string | null)[],
    neighbourKeys: [] as (string | null)[],
    onAfterPaint: vi.fn(),
    ...refs,
  };
  const view = renderHook((p: typeof base) => usePageCanvases(p), { initialProps: base });
  let jetzt = base;
  const weiter = (over: Partial<typeof base>) => {
    jetzt = { ...jetzt, ...over };
    act(() => view.rerender(jetzt));
  };
  /** Ein Abgleich: Zähler hoch, sonst alles wie es ist. */
  const abgleich = () => weiter({ syncTick: jetzt.syncTick + 1 });
  return { eigen, fremd, weiter, abgleich, seite, refs: jetzt };
}

describe('Abgleich ohne Blinken', () => {
  beforeEach(() => {
    localStorage.setItem('eigen_0', 'alt');
    localStorage.setItem('fremd_0', 'fremd-alt');
  });

  it('ohne Änderung wird weder geleert noch neu geladen', () => {
    const { eigen, fremd, abgleich } = setup();
    dekodieren();
    eigen.sicht.verlauf.length = 0;
    fremd.sicht.verlauf.length = 0;
    abgleich();
    expect(offen).toHaveLength(0);
    expect(eigen.sicht.verlauf).toEqual([]);
    expect(fremd.sicht.verlauf).toEqual([]);
    expect(eigen.sicht.bilder).toEqual(['alt']);
    expect(fremd.sicht.bilder).toEqual(['fremd-alt']);
  });

  it('neue Seiten-Bilder gleicher Größe (Neuaufbau bei der Rückkehr ins Fenster) leeren nicht', () => {
    const { eigen, weiter, seite } = setup();
    dekodieren();
    weiter({ pages: [seite(), seite()] });
    expect(eigen.sicht.bilder).toEqual(['alt']);
  });

  it('die alten Striche bleiben stehen, bis das neue Bild da ist – eigene Ebene', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    localStorage.setItem('eigen_0', 'neu');
    abgleich();
    expect(eigen.sicht.bilder).toEqual(['alt']);
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['neu']);
  });

  it('die alten Striche bleiben stehen, bis das neue Bild da ist – fremde Ebene', () => {
    const { fremd, abgleich } = setup();
    dekodieren();
    localStorage.setItem('fremd_0', 'fremd-neu');
    abgleich();
    expect(fremd.sicht.bilder).toEqual(['fremd-alt']);
    dekodieren();
    expect(fremd.sicht.bilder).toEqual(['fremd-neu']);
  });
});

describe('Seite wechselt: nie Striche der vorigen', () => {
  beforeEach(() => {
    localStorage.setItem('eigen_0', 'alt');
    localStorage.setItem('eigen_1', 'seite-2');
  });

  it('anderer Schlüssel (Seite, Lied, Version) leert sofort – auch vor dem Dekodieren', () => {
    const { eigen, weiter } = setup();
    dekodieren();
    weiter({ ownKeys: ['eigen_1'], pageIndex: 1 });
    expect(eigen.sicht.bilder).toEqual([]);
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['seite-2']);
  });

  it('ein spät fertiges Bild eines überholten Laufs malt nichts mehr', () => {
    const { eigen, weiter } = setup();
    const alt = offen.find((b) => b.src === 'alt')!;
    offen = [];
    weiter({ ownKeys: ['eigen_1'], pageIndex: 1 });
    dekodieren();
    alt.fertig();
    expect(eigen.sicht.bilder).toEqual(['seite-2']);
  });

  it('ein überholter Abgleich malt nichts, wenn inzwischen der alte Stand zurück ist', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    localStorage.setItem('eigen_0', 'zwischen');
    abgleich();
    localStorage.setItem('eigen_0', 'alt');
    abgleich();
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['alt']);
  });

  it('anderswo gelöschte Striche verschwinden beim Abgleich', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    localStorage.removeItem('eigen_0');
    abgleich();
    expect(eigen.sicht.bilder).toEqual([]);
  });

  it('ein neues Canvas-Element (Remount, Rückkehr zur App) steht sofort bemalt da', () => {
    localStorage.setItem('fremd_0', 'fremd-alt');
    const { weiter, abgleich, refs } = setup();
    dekodieren();
    const neu = leinwand(1240, 1754);
    const neuFremd = leinwand(1240, 1754);
    refs.annoRefs[0].current = neu.el;
    refs.overlayRefs[0].current = neuFremd.el;
    weiter({ remountEpoch: 1 });
    // Ohne erneutes Dekodieren – aus dem Vorrat.
    expect(neu.sicht.bilder).toEqual(['alt']);
    expect(neuFremd.sicht.bilder).toEqual(['fremd-alt']);
    abgleich();
    expect(neu.sicht.bilder).toEqual(['alt']);
  });
});

describe('Selbst gemalt, während abgeglichen wird', () => {
  beforeEach(() => localStorage.setItem('eigen_0', 'alt'));

  it('ein laufender Strich wird nicht übermalt – auch wenn das Gespeicherte sich ändert', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    leinwandBeruehrt(eigen.el);
    eigen.sicht.bilder.push('strich');
    localStorage.setItem('eigen_0', 'vom-server');
    abgleich();
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['alt', 'strich']);
  });

  it('ein während des Dekodierens fertig gezeichneter Strich bleibt', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    localStorage.setItem('eigen_0', 'vom-server');
    abgleich();
    leinwandBeruehrt(eigen.el);
    eigen.sicht.bilder.push('strich');
    leinwandGespeichert(eigen.el, 'alt+strich');
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['alt', 'strich']);
  });

  it('nach dem Radieren malt der Abgleich, statt zu löschen', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    eigen.ctx.globalCompositeOperation = 'destination-out';
    localStorage.setItem('eigen_0', 'vom-server');
    abgleich();
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['vom-server']);
  });

  it('nach eigenem Speichern bringt ein zurückgesetzter Stand wieder das alte Bild', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    eigen.sicht.bilder.push('strich');
    leinwandGespeichert(eigen.el, 'alt+strich');
    abgleich(); // Gespeichert steht in dieser Attrappe noch „alt“ – wie nach dem Zurücksetzen von anderswo.
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['alt']);
  });
});

describe('Malen meldet sich an der Leinwand', () => {
  beforeEach(() => localStorage.setItem('eigen_0', 'alt'));

  it('Speichern (usePageDraw) merkt den Stand der Leinwand', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    eigen.el.toDataURL = () => 'gespeichert';
    const draw = renderHook(() =>
      usePageDraw('eigen_0', { current: eigen.el }, { current: null }, 0, vi.fn()),
    );
    eigen.sicht.bilder.push('strich');
    act(() => draw.result.current.saveStrokes());
    offen = [];
    abgleich(); // Gespeichert ist genau das Sichtbare.
    expect(offen).toHaveLength(0);
    expect(eigen.sicht.bilder).toEqual(['alt', 'strich']);
  });

  it('eben Gemaltes steht nach der Rückkehr zur App sofort da', () => {
    const { eigen, weiter, refs } = setup();
    dekodieren();
    eigen.el.toDataURL = () => 'gespeichert';
    const draw = renderHook(() =>
      usePageDraw('eigen_0', { current: eigen.el }, { current: null }, 0, vi.fn()),
    );
    act(() => draw.result.current.saveStrokes());
    dekodieren();
    const neu = leinwand(1240, 1754);
    refs.annoRefs[0].current = neu.el;
    weiter({ remountEpoch: 1 });
    expect(neu.sicht.bilder).toEqual(['gespeichert']);
  });

  it('„Alles löschen“ vergisst den Stand: kommt er zurück, wird er wieder gemalt', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    const draw = renderHook(() =>
      usePageDraw('eigen_0', { current: eigen.el }, { current: null }, 0, vi.fn()),
    );
    act(() => draw.result.current.clearAll());
    localStorage.setItem('eigen_0', 'alt'); // z. B. von einem anderen Gerät wiederhergestellt
    abgleich();
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['alt']);
  });

  it('Rückgängig lässt das Sichtbare stehen, bis das alte Bild dekodiert ist', () => {
    const { eigen } = setup();
    dekodieren();
    eigen.el.toDataURL = () => eigen.sicht.bilder.join('+');
    const draw = renderHook(() =>
      usePageDraw('eigen_0', { current: eigen.el }, { current: null }, 0, vi.fn()),
    );
    act(() => draw.result.current.pushHistory());
    eigen.sicht.bilder.push('strich');
    act(() => draw.result.current.undo());
    expect(eigen.sicht.bilder).toEqual(['alt', 'strich']);
    act(() => dekodieren());
    expect(eigen.sicht.bilder).toEqual(['alt']);
  });

  let draws = attrappe();
  function attrappe() {
    return {
      setSelectedId: vi.fn(),
      pushHistory: vi.fn(),
      dropHistory: vi.fn(),
      saveStrokes: vi.fn(),
    };
  }
  function stift(leinwandEl: HTMLCanvasElement) {
    // Der Schnappschuss vor dem Strich ist eine zweite Leinwand – jsdom kann nicht zeichnen.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as never);
    draws = attrappe();
    return renderHook(
      (drawMode: boolean) =>
        usePointerStrokes({
          annoRefs: [{ current: leinwandEl }],
          draws: [draws] as never,
          drawMode,
          drawTool: 'pen',
          drawColor: 'red',
          toolSizes: { pen: 2, marker: 8, eraser: 20 },
          perView: 1,
          activeSlot: 0,
          pageIndex: 0,
          onActivePage: vi.fn(),
        }),
      { initialProps: true },
    );
  }
  const finger = (pointerId: number) =>
    ({
      pointerId,
      pointerType: 'touch',
      isPrimary: pointerId === 1,
      clientX: 1,
      clientY: 1,
      stopPropagation: vi.fn(),
      currentTarget: { setPointerCapture: vi.fn() },
    }) as never;

  it('der Stift meldet den Beginn: ein Abgleich mitten im Strich malt nicht darüber', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    const { result: strich } = stift(eigen.el);
    act(() => strich.current.strokeDown(finger(1), 0));
    localStorage.setItem('eigen_0', 'vom-server');
    abgleich();
    expect(offen).toHaveLength(0);
  });

  it('ein abgebrochener Strich (zweiter Finger) gibt die Seite wieder frei', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    const { result: strich } = stift(eigen.el);
    act(() => strich.current.strokeDown(finger(1), 0));
    act(() => strich.current.strokeDown(finger(2), 0));
    localStorage.setItem('eigen_0', 'vom-server');
    abgleich();
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['vom-server']);
  });

  it('Zeichenmodus aus mitten im Strich: der Abgleich malt die Seite wieder', () => {
    const { eigen, abgleich } = setup();
    dekodieren();
    const { result: strich, rerender } = stift(eigen.el);
    act(() => strich.current.strokeDown(finger(1), 0));
    act(() => rerender(false));
    localStorage.setItem('eigen_0', 'vom-server');
    abgleich();
    dekodieren();
    expect(eigen.sicht.bilder).toEqual(['vom-server']);
  });

  it('solange die Striche der Seite laden, beginnt kein Strich', () => {
    const { eigen } = setup();
    const { result: strich } = stift(eigen.el);
    const e = finger(1) as unknown as { stopPropagation: ReturnType<typeof vi.fn> };
    act(() => strich.current.strokeDown(e as never, 0));
    expect(draws.pushHistory).not.toHaveBeenCalled();
    // Der Tipp blättert trotzdem nicht.
    expect(e.stopPropagation).toHaveBeenCalled();
    dekodieren();
    act(() => strich.current.strokeDown(finger(1), 0));
    expect(draws.pushHistory).toHaveBeenCalled();
  });

  it('ein kaputtes Bild sperrt die Seite nicht für immer', () => {
    const { eigen } = setup();
    offen.forEach((b) => b.kaputt());
    const { result: strich } = stift(eigen.el);
    act(() => strich.current.strokeDown(finger(1), 0));
    expect(draws.pushHistory).toHaveBeenCalled();
  });

  it('„Alles löschen“, während noch geladen wird: nichts kommt zurück', () => {
    const { eigen } = setup();
    eigen.el.toDataURL = () => '';
    const draw = renderHook(() =>
      usePageDraw('eigen_0', { current: eigen.el }, { current: null }, 0, vi.fn()),
    );
    act(() => draw.result.current.clearAll());
    dekodieren();
    expect(eigen.sicht.bilder).toEqual([]);
  });

  it('nach dem Radieren steht der Zeichen-Zustand wieder auf Malen (Rückgängig, Lasso)', () => {
    const { eigen } = setup();
    dekodieren();
    const { result: strich } = stift(eigen.el);
    act(() => strich.current.strokeDown(finger(1), 0));
    eigen.ctx.globalCompositeOperation = 'destination-out';
    eigen.ctx.globalAlpha = 0.3;
    act(() => strich.current.strokeUp());
    expect(eigen.ctx.globalCompositeOperation).toBe('source-over');
    expect(eigen.ctx.globalAlpha).toBe(1);
  });
});
