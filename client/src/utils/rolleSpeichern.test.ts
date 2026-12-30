// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGE_H, PAGE_W } from '@ui/lied/blattMasse';
import type { Streifen } from '@ui/lied/rollenAbbildung';
import { stricheSchreiben } from '../services/annotations';
import { stricheZurueck } from './rolleSpeichern';

vi.mock('../services/annotations', () => ({ stricheSchreiben: vi.fn() }));

/**
 * Das Rücken aus der Luft ist eine Zugabe: Scheitert es (Speichermangel am iPad), müssen die Striche trotzdem
 * gespeichert werden. jsdom hat keine Leinwand – hier zählt nur, was woraus gezeichnet und was freigegeben wird.
 */
const BREITE = Math.round(PAGE_W);
const HOEHE = 110;
const LISTE: Streifen[] = [
  { seite: 0, quelle: { x: 0, y: 0, w: PAGE_W, h: 50 }, ziel: { x: 0, y: 0 }, art: 'kern' },
  // Zwischen 50 und 60 mm steht auf der Rolle Luft, die es auf A4 nicht gibt.
  { seite: 0, quelle: { x: 0, y: 50, w: PAGE_W, h: 50 }, ziel: { x: 0, y: 60 }, art: 'kern' },
];

type Art = 'probe' | 'kopie' | 'seite';
const artVon = (c: HTMLCanvasElement): Art =>
  c.height === Math.round((BREITE * PAGE_H) / PAGE_W)
    ? 'seite'
    : c.height === HOEHE
      ? 'kopie'
      : 'probe';

let leinwaende: Map<HTMLCanvasElement, Art>;
let quellen: unknown[];
/** Was scheitern soll, z. B. `kopie.getImageData`. */
let wirft: string;
let warnung: ReturnType<typeof vi.spyOn>;

class BildAttrappe {
  onload?: () => void;
  width = BREITE;
  height = HOEHE;
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}

beforeEach(() => {
  leinwaende = new Map();
  quellen = [];
  wirft = '';
  vi.mocked(stricheSchreiben).mockReset();
  warnung = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.stubGlobal('Image', BildAttrappe);
  const scheitert = (was: string) => {
    if (wirft === was) throw new RangeError('geheim: data:image/png');
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    const art = leinwaende.get(this) ?? artVon(this);
    leinwaende.set(this, art);
    return {
      clearRect: () => undefined,
      drawImage: (bild: unknown) => {
        scheitert(`${art}.drawImage`);
        if (art === 'seite') quellen.push(bild);
      },
      getImageData: (_x: number, _y: number, w: number, h: number) => {
        scheitert(`${art}.getImageData`);
        const data = new Uint8ClampedArray(w * h * 4);
        // Ein Strich in der Luft: in der Probe überall, in der Kopie bei 54 bis 55 mm.
        if (art === 'probe') data.fill(255);
        else data.fill(255, (54 * w + 80) * 4, (54 * w + 100) * 4);
        return { width: w, height: h, data };
      },
    } as unknown as CanvasRenderingContext2D;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => {
    scheitert('seite.toDataURL');
    return 'data:seite';
  });
});
afterEach(() => vi.unstubAllGlobals());

const speichern = () =>
  stricheZurueck('data:rolle', BREITE, HOEHE, ['s0'], LISTE, null, () => null);
/** Hilfs-Leinwände (Proben, Kopie der Rolle), die ihren Speicher noch halten. */
const belegt = () => [...leinwaende].filter(([c, art]) => art !== 'seite' && c.width > 0).length;
const arten = () => new Set(leinwaende.values());

describe('stricheZurueck: Striche aus der Luft', () => {
  it('speichert aus der gerückten Kopie und gibt sie frei', async () => {
    await speichern();
    expect(arten()).toEqual(new Set(['probe', 'kopie', 'seite']));
    expect(quellen).toHaveLength(2);
    expect(quellen.every((q) => q instanceof HTMLCanvasElement)).toBe(true);
    expect(stricheSchreiben).toHaveBeenCalledWith('s0', 'data:seite', null);
    expect(warnung).not.toHaveBeenCalled();
    expect(belegt()).toBe(0);
  });

  it.each(['probe.drawImage', 'probe.getImageData', 'kopie.drawImage', 'kopie.getImageData'])(
    'speichert die Kerne ungerückt, wenn %s wirft',
    async (was) => {
      wirft = was;
      await speichern();
      expect(quellen).toHaveLength(2);
      expect(quellen.every((q) => q instanceof BildAttrappe)).toBe(true);
      expect(stricheSchreiben).toHaveBeenCalledWith('s0', 'data:seite', null);
      expect(warnung).toHaveBeenCalledTimes(1);
      // Nur die Art des Fehlers, nie sein Text.
      expect(JSON.stringify(warnung.mock.calls)).toContain('RangeError');
      expect(JSON.stringify(warnung.mock.calls)).not.toContain('geheim');
      expect(belegt()).toBe(0);
    },
  );

  it('gibt die Kopie auch frei, wenn das Speichern danach scheitert', async () => {
    wirft = 'seite.toDataURL';
    await expect(speichern()).rejects.toThrow(RangeError);
    expect(arten()).toContain('kopie');
    expect(belegt()).toBe(0);
  });
});
