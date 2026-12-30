// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SetlistSong } from '@shared/types/index';
import { DEFAULT_SETTINGS } from '../utils/chartSettings';
import { blattSignatur } from '../utils/blattSignatur';
import { punkteDerSeiten } from '../utils/liveBlatt';

/**
 * Der Ablauf ändert sich beim Spielen: Zu jedem Zeitpunkt muss der Punkt einer Seite zu dem Lied gehören, das auf ihr STEHT.
 * Das nachgebaute PDF trägt je Seite die Lied-ID als Leinwand – daran wird gemessen, nicht an `owners`.
 */
interface Seite {
  songIdx: number;
  songId: number;
  localPage: number;
}
/** Lied 9 zeigt sein hochgeladenes Notenblatt; auf dessen Seite steht 90 statt der 9 seiner Akkorde. */
const NOTENBLATT = 90;
let gesetzt: Seite[] = [];
let zeichnen: (() => void)[] = [];
vi.mock('@ui/lied/chordPdf', () => ({
  generateSetlistPdfWithOwners: (lieder: SetlistSong[]) => {
    const owners = lieder.map((s, songIdx) => ({ songIdx, songId: s.id, localPage: 0 }));
    gesetzt = owners;
    const bytes = new Uint8Array(lieder.map((s) => s.id)).buffer;
    return { doc: { output: () => bytes }, owners };
  },
}));
vi.mock('@ui/teilen/pdfSeiten', () => ({
  renderPdfToCanvases: async (daten: ArrayBuffer) => {
    await new Promise<void>((r) => zeichnen.push(r));
    return [...new Uint8Array(daten)].map((id) => ({ liedId: id }));
  },
}));
vi.mock('../services/fileDownload', () => ({
  ladeDokument: () => Promise.resolve(new ArrayBuffer(1)),
}));
vi.mock('../utils/dokumentSeiten', () => ({
  dokumentSeiten: () => Promise.resolve([{ liedId: NOTENBLATT }]),
}));

const { useHeftSeiten } = await import('./useHeftSeiten');

const lied = (id: number) =>
  ({
    id,
    title: `Lied ${id}`,
    versions: [],
    documents: id === 9 ? [{ fileId: 90, type: 'pdf', name: 'Noten.pdf' }] : [],
  }) as unknown as SetlistSong;
/** Nur die Lieder, die JETZT im Ablauf stehen, haben Einstellungen – wie in der Ansicht nach einer Änderung. */
const einstellungen = (ids: number[]) =>
  Object.fromEntries(
    ids.map((id) => [id, { ...DEFAULT_SETTINGS, ...(id === 9 ? { viewSource: 90 } : {}) }]),
  );
/** Ein Ablauf als Liste `[Punkt, Lied]`. */
type Ablauf = [punkt: number, lied: number][];
const soll = (a: Ablauf) => a.map(([p, id]) => [p, id === 9 ? NOTENBLATT : id]);
const args = (a: Ablauf) => {
  const songs = a.map(([, id]) => lied(id));
  return {
    songs,
    songsSig: blattSignatur(songs),
    punkte: a.map(([p]) => p),
    settings: einstellungen(songs.map((x) => x.id)),
    logo: null,
    rolle: false,
    dunkel: false,
    onDocError: () => {},
  };
};
const schritt = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));
const fertigZeichnen = async () => {
  await schritt();
  zeichnen.splice(0).forEach((f) => f());
  await schritt();
};
/** Je Seite: welches Lied darauf steht und welchen Punkt sie nennt. */
const bild = (r: ReturnType<typeof useHeftSeiten>) => {
  const punkte = punkteDerSeiten(r.owners, r.punkteJeLied);
  return (r.pages as unknown as { liedId: number }[]).map((s, i) => [punkte[i], s.liedId]);
};

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  gesetzt = [];
  zeichnen = [];
});
afterEach(() => vi.useRealTimers());

describe('useHeftSeiten – Punkte und Seiten wechseln gemeinsam', () => {
  const VORHER: Ablauf = [
    [11, 1],
    [12, 2],
    [13, 1],
  ];
  it.each<[string, Ablauf]>([
    ['ein Lied kommt davor dazu', [[10, 3], ...VORHER]],
    ['das erste Lied fällt weg', VORHER.slice(1)],
    ['zwei Lieder tauschen', [VORHER[1], VORHER[0], VORHER[2]]],
    ['ein Lied mit eigenem Notenblatt kommt davor dazu', [[19, 9], ...VORHER]],
  ])('%s: solange die alten Seiten stehen, gelten ihre Punkte', async (_n, nachher) => {
    const { result, rerender } = renderHook((a: Ablauf) => useHeftSeiten(args(a)), {
      initialProps: VORHER,
    });
    await fertigZeichnen();
    expect(bild(result.current)).toEqual(soll(VORHER));

    rerender(nachher);
    expect(bild(result.current)).toEqual(soll(VORHER));
    // Das PDF ist noch nicht neu gesetzt, ein Zeichnen des alten kann aber schon fertig werden.
    zeichnen.splice(0).forEach((f) => f());
    await act(() => Promise.resolve());
    expect(bild(result.current)).toEqual(soll(VORHER));
    await schritt();
    expect(gesetzt).toHaveLength(nachher.length);
    expect(bild(result.current)).toEqual(soll(VORHER));
    await fertigZeichnen();
    expect(bild(result.current)).toEqual(soll(nachher));
  });

  it('ein Lied mit eigenem Notenblatt fällt weg: bis zum Neuaufbau steht sein Blatt, danach nicht mehr', async () => {
    const mitBlatt: Ablauf = [[19, 9], ...VORHER];
    const { result, rerender } = renderHook((a: Ablauf) => useHeftSeiten(args(a)), {
      initialProps: mitBlatt,
    });
    await fertigZeichnen();
    expect(bild(result.current)).toEqual(soll(mitBlatt));
    rerender(VORHER);
    for (let i = 0; i < 6; i++) {
      zeichnen.splice(0).forEach((f) => f());
      await act(() => Promise.resolve());
      expect([soll(mitBlatt), soll(VORHER)]).toContainEqual(bild(result.current));
    }
    await fertigZeichnen();
    await fertigZeichnen();
    expect(bild(result.current)).toEqual(soll(VORHER));
  });

  it('der Ablauf wird leer: Seiten und Punkte verschwinden', async () => {
    const { result, rerender } = renderHook((a: Ablauf) => useHeftSeiten(args(a)), {
      initialProps: VORHER,
    });
    await fertigZeichnen();
    rerender([]);
    await fertigZeichnen();
    await fertigZeichnen();
    expect(bild(result.current)).toEqual([]);
  });

  it('neue Punkt-IDs bei denselben Liedern gelten sofort – neue Seiten entstehen dafür nicht', async () => {
    const { result, rerender } = renderHook((a: Ablauf) => useHeftSeiten(args(a)), {
      initialProps: VORHER,
    });
    await fertigZeichnen();
    const neu: Ablauf = [[21, 1], VORHER[1], VORHER[2]];
    rerender(neu);
    expect(bild(result.current)).toEqual(soll(neu));
  });
});
