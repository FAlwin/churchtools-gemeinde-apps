// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createRef } from 'react';
import type { StreamOwner } from '../utils/streamCompose';

/**
 * #314: Das Blättern im durchgehenden Strom war ungetestet, obwohl es die schwierigste Rechnung der
 * Chart-Ansicht enthält – die **Querformat-Grenze**.
 *
 * Im Querformat stehen zwei Seiten nebeneinander. Die linke Seite darf deshalb höchstens die
 * vorletzte sein, sonst stünde die letzte Seite allein und rechts wäre ein Loch. Dieselbe Grenze
 * gilt beim Sprung zu einem Lied und beim SCHRUMPFEN des Stroms: Stellt jemand ein Lied auf zwei
 * Spalten und es hat plötzlich eine Seite weniger, muss das Fenster nachrutschen.
 */
const landscape = vi.fn(() => false);
vi.mock('./useLandscape', () => ({ useLandscape: () => landscape() }));

const { useChartNavigation } = await import('./useChartNavigation');

/** `n` Seiten, verteilt auf Lieder gemäß `proLied`. */
function owners(proLied: number[]): StreamOwner[] {
  const list: StreamOwner[] = [];
  proLied.forEach((seiten, songIdx) => {
    for (let p = 0; p < seiten; p++) {
      list.push({
        songIdx,
        songId: 100 + songIdx,
        localPage: p,
        arrangementId: 45,
        kind: 'chord',
        versionKey: 'original',
      });
    }
  });
  return list;
}

const blocked = () => createRef<boolean>() as { current: boolean };

function starte(o: StreamOwner[], startIndex = 0, blockedRef = { current: false }) {
  return renderHook(
    (p: { o: StreamOwner[] }) => useChartNavigation({ owners: p.o, startIndex, blockedRef }),
    { initialProps: { o } },
  );
}

beforeEach(() => {
  landscape.mockReturnValue(false);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('useChartNavigation – Blättern im Hochformat', () => {
  it('beginnt vorn und meldet das auch', () => {
    const { result } = starte(owners([2, 2]));
    expect(result.current.pageIdx).toBe(0);
    expect(result.current.atStart).toBe(true);
    expect(result.current.atEnd).toBe(false);
  });

  it('blättert um EINE Seite und nimmt die aktive Seite mit', () => {
    const { result } = starte(owners([2, 2]));
    act(() => result.current.next());
    expect(result.current.pageIdx).toBe(1);
    expect(result.current.activeIdx).toBe(1);
    act(() => result.current.prev());
    expect(result.current.pageIdx).toBe(0);
  });

  it('läuft an den Enden nicht darüber hinaus', () => {
    const { result } = starte(owners([2]));
    act(() => result.current.prev());
    expect(result.current.pageIdx).toBe(0);
    act(() => result.current.next());
    act(() => result.current.next());
    expect(result.current.pageIdx).toBe(1);
    expect(result.current.atEnd).toBe(true);
  });
});

describe('useChartNavigation – die Querformat-Grenze', () => {
  it('lässt die letzte Seite nie allein links stehen', () => {
    landscape.mockReturnValue(true);
    const { result } = starte(owners([2, 2])); // 4 Seiten → linke Seite höchstens 2
    act(() => result.current.setPage(3));
    expect(result.current.pageIdx).toBe(2);
    expect(result.current.atEnd).toBe(true);
  });

  it('rutscht aufs letzte volle Paar, wenn der Strom schrumpft', () => {
    landscape.mockReturnValue(true);
    const { result, rerender } = starte(owners([2, 2]));
    act(() => result.current.setPage(2));
    expect(result.current.pageIdx).toBe(2);
    // Ein Lied fällt von zwei auf eine Seite (z. B. auf zwei Spalten umgestellt).
    rerender({ o: owners([1, 2]) });
    expect(result.current.pageIdx).toBe(1); // 3 Seiten → höchstens 1
  });

  it('kennt im Hochformat diese Grenze nicht', () => {
    const { result } = starte(owners([2, 2]));
    act(() => result.current.setPage(3));
    expect(result.current.pageIdx).toBe(3);
  });
});

describe('useChartNavigation – Sprung zum Lied', () => {
  it('springt beim Öffnen auf das gewünschte Lied', () => {
    const { result } = starte(owners([2, 2]), 1);
    expect(result.current.activeIdx).toBe(2);
  });

  it('springt nur EINMAL – späteres Blättern wird nicht zurückgeworfen', () => {
    const { result, rerender } = starte(owners([2, 2]), 1);
    act(() => result.current.next());
    expect(result.current.pageIdx).toBe(3);
    rerender({ o: owners([2, 2, 1]) }); // Strom ändert sich, der Start-Sprung ist durch
    expect(result.current.pageIdx).toBe(3);
  });

  it('lässt das Ziel-Lied im Querformat notfalls rechts stehen', () => {
    landscape.mockReturnValue(true);
    const { result } = starte(owners([2, 1]), 1); // 3 Seiten, Ziel ist Seite 2
    expect(result.current.activeIdx).toBe(2); // aktiv ist das Ziel …
    expect(result.current.pageIdx).toBe(1); // … links steht sein Vorgänger
  });

  it('tut bei einem Lied nichts, das gar nicht im Strom steht', () => {
    const { result } = starte(owners([2]), 5);
    expect(result.current.pageIdx).toBe(0);
  });
});

describe('useChartNavigation – Tastatur', () => {
  it('blättert mit ← und →', () => {
    const { result } = starte(owners([3]));
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })));
    expect(result.current.pageIdx).toBe(1);
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })));
    expect(result.current.pageIdx).toBe(0);
  });

  it('schweigt, solange Editor oder Zeichenmodus offen sind', () => {
    const gesperrt = blocked();
    gesperrt.current = true;
    const { result } = starte(owners([3]), 0, gesperrt);
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })));
    expect(result.current.pageIdx).toBe(0);
  });

  it('lässt Pfeiltasten in Eingabefeldern in Ruhe', () => {
    const { result } = starte(owners([3]));
    const feld = document.createElement('input');
    document.body.appendChild(feld);
    act(() => {
      const e = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true });
      feld.dispatchEvent(e);
    });
    expect(result.current.pageIdx).toBe(0);
    feld.remove();
  });

  it('versteht die Pedal-Tasten: ↓/Bild↓/Leertaste weiter, ↑/Bild↑ zurück (#551)', () => {
    const { result } = starte(owners([5]));
    for (const key of ['ArrowDown', 'PageDown', ' ']) {
      act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key })));
    }
    expect(result.current.pageIdx).toBe(3);
    for (const key of ['ArrowUp', 'PageUp']) {
      act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key })));
    }
    expect(result.current.pageIdx).toBe(1);
  });

  it('übernimmt ein eigenes Pedal (Scroll-Modus), statt zu blättern', () => {
    const pedal = vi.fn();
    const { result } = renderHook(() =>
      useChartNavigation({ owners: owners([3]), startIndex: 0, blockedRef: blocked(), pedal }),
    );
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })));
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp' })));
    expect(pedal.mock.calls).toEqual([[1], [-1]]);
    expect(result.current.pageIdx).toBe(0);
  });

  it('meldet den Tastatur-Listener beim Verlassen wieder ab', () => {
    const { result, unmount } = starte(owners([3]));
    unmount();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(result.current.pageIdx).toBe(0);
  });
});

describe('useChartNavigation – wer hat geblättert? (`zug`)', () => {
  it('Öffnen, Sprung aufs Startlied und ein neuer Strom zählen nicht', () => {
    const { result, rerender } = starte(owners([2, 2, 1]), 1);
    expect(result.current.activeIdx).toBe(2);
    rerender({ o: owners([1, 1, 1]) });
    act(() => result.current.setPage(2, false));
    act(() => result.current.setActivePage(1, false));
    expect(result.current.zug).toBe(0);
  });

  it('jeder Weg des Menschen zählt: Knöpfe, Taste, Leiste, Wischen, Hälfte wählen', () => {
    const { result } = starte(owners([2, 2, 1]));
    const wege = [
      () => result.current.next(),
      () => result.current.prev(),
      () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })),
      () => result.current.goToSong(2),
      () => result.current.setPage(1),
      () => result.current.setActivePage(2),
    ];
    wege.forEach((weg, i) => {
      act(() => void weg());
      expect(result.current.zug).toBe(i + 1);
    });
  });
});

describe('useChartNavigation – ein Neuaufbau der Seiten hält das Lied (28.12.2026)', () => {
  /** Auf Seite `start` stehen, dann die Seiten neu bauen (z. B. A−). */
  function umbauen(start: number, vorher: StreamOwner[], nachher: StreamOwner[]) {
    const h = renderHook(
      (p: { o: StreamOwner[] }) =>
        useChartNavigation({ owners: p.o, startIndex: 0, blockedRef: { current: false } }),
      { initialProps: { o: vorher } },
    );
    act(() => h.result.current.setPage(start));
    const zug = h.result.current.zug;
    h.rerender({ o: nachher });
    const r = h.result.current;
    return { activeIdx: r.activeIdx, pageIdx: r.pageIdx, gezaehlt: r.zug - zug };
  }
  /** Dieselben Seiten mit anderen Lied-Nummern je Platz – so sieht ein geänderter Ablauf aus. */
  const ablauf = (ids: number[], proLied: number[]) =>
    owners(proLied).map((o) => ({ ...o, songId: ids[o.songIdx] }));

  it('wird das aktive Lied kürzer, bleibt es – ohne als Blättern zu zählen', () => {
    expect(umbauen(1, owners([2, 1]), owners([1, 1]))).toEqual({
      activeIdx: 0,
      pageIdx: 0,
      gezaehlt: 0,
    });
  });

  it('wird ein Lied davor kürzer, bleibt man auf derselben Seite des aktiven', () => {
    // Mittlere Seite des zweiten Lieds (Index 3 = seine zweite von drei).
    expect(umbauen(3, owners([2, 3, 1]), owners([1, 3, 1])).activeIdx).toBe(2);
  });

  it('wird ein Lied davor länger, ebenso', () => {
    expect(umbauen(2, owners([1, 3, 1]), owners([2, 3, 1])).activeIdx).toBe(3);
  });

  it('dasselbe Lied zweimal im Ablauf: es bleibt beim zweiten Mal', () => {
    const vorher = ablauf([7, 8, 7], [2, 1, 2]);
    expect(umbauen(3, vorher, ablauf([7, 8, 7], [1, 1, 2])).activeIdx).toBe(2);
  });

  it.each([
    ['ein Lied davor eingefügt', ablauf([99, 100, 101], [2, 1, 1])],
    ['das Lied davor entfernt', ablauf([101], [2])],
    ['die Lieder vertauscht', ablauf([101, 100], [1, 2])],
    ['das aktive Lied entfernt', ablauf([100, 102], [1, 2])],
  ])('geänderter Ablauf (%s): es bleibt bei der Seitennummer', (_was, nachher) => {
    // Aktiv ist Seite 1 = Lied 101 auf dem zweiten Platz.
    expect(umbauen(1, ablauf([100, 101], [1, 2]), nachher).activeIdx).toBe(
      Math.min(1, nachher.length - 1),
    );
  });

  it('Querformat, linke Hälfte aktiv: sie bleibt links', () => {
    landscape.mockReturnValue(true);
    expect(umbauen(3, owners([3, 1, 2]), owners([1, 1, 2]))).toMatchObject({
      activeIdx: 1,
      pageIdx: 1,
    });
  });

  it('Querformat, rechte Hälfte aktiv: sie bleibt rechts', () => {
    landscape.mockReturnValue(true);
    const h = renderHook(
      (p: { o: StreamOwner[] }) =>
        useChartNavigation({ owners: p.o, startIndex: 0, blockedRef: { current: false } }),
      { initialProps: { o: owners([2, 2, 2]) } },
    );
    // Links Seite 2, angetippt ist die rechte (3) – mitten im Ablauf, nicht am Ende geklemmt.
    act(() => h.result.current.setPage(2));
    act(() => h.result.current.setActivePage(3));
    h.rerender({ o: owners([1, 2, 2]) });
    expect([h.result.current.pageIdx, h.result.current.activeIdx]).toEqual([1, 2]);
  });
});

describe('useChartNavigation – das letzte Lied im Querformat', () => {
  beforeEach(() => {
    landscape.mockReturnValue(true);
  });
  const stelle = (r: ReturnType<typeof starte>['result']) => [
    r.current.pageIdx,
    r.current.activeIdx,
  ];

  it('beim Erscheinen bleibt links gewählt; erst ein weiteres „Weiter“ wählt das rechte', () => {
    const { result } = starte(owners([1, 1, 1]));
    act(() => result.current.next());
    expect(stelle(result)).toEqual([1, 1]);
    expect(result.current.weiterRechts).toBe(true);
    const zug = result.current.zug;
    act(() => result.current.next());
    expect(stelle(result)).toEqual([1, 2]);
    expect(result.current.zug).toBe(zug + 1);
    expect(result.current.weiterRechts).toBe(false);
  });

  it('ist rechts schon gewählt, passiert nichts – die Auswahl springt nicht zurück', () => {
    const { result } = starte(owners([1, 1]));
    act(() => result.current.next());
    const zug = result.current.zug;
    act(() => result.current.next());
    expect(stelle(result)).toEqual([0, 1]);
    expect(result.current.zug).toBe(zug);
  });

  it('dasselbe Lied links und rechts: nichts', () => {
    const { result } = starte(owners([1, 2]));
    act(() => result.current.next());
    expect(result.current.weiterRechts).toBe(false);
    const zug = result.current.zug;
    act(() => result.current.next());
    expect(stelle(result)).toEqual([1, 1]);
    expect(result.current.zug).toBe(zug);
  });

  it('nur eine Seite: nichts', () => {
    const { result } = starte(owners([1]));
    expect(result.current.weiterRechts).toBe(false);
  });

  it('das Pedal wählt das rechte Lied, „Zurück“ blättert wie immer', () => {
    const { result } = starte(owners([1, 1, 1]));
    act(() => result.current.next());
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    });
    expect(stelle(result)).toEqual([1, 2]);
    act(() => result.current.prev());
    expect(stelle(result)).toEqual([0, 0]);
  });

  it('im Hochformat gibt es das nicht', () => {
    landscape.mockReturnValue(false);
    const { result } = starte(owners([1, 1]));
    act(() => result.current.next());
    expect(result.current.weiterRechts).toBe(false);
  });
});
