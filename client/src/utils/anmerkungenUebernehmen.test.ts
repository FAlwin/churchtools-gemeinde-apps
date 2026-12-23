// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import type { SetlistSong } from '@shared/types/index';
import { ANNO_DRAW_NS, docPageKey, songPageKey } from '@shared/keys/index';
import {
  a4Mass,
  anmerkungsQuellen,
  einpassMass,
  seitenPaare,
  textEinpassen,
  umsetzbar,
  zielHatNotizen,
} from './anmerkungenUebernehmen';
import { textSchluessel } from './annotationKeys';

/**
 * „Anmerkungen übernehmen“ (21.12.2026): welche Quellen, welche Seite wohin, wie groß. Die Schlüssel kommen aus den
 * Erzeugern (`songPageKey`, `docPageKey`) – nie als Literal, sonst bliebe der Test bei einer Drift grün.
 */
const lied = (over: Partial<SetlistSong> = {}): SetlistSong =>
  ({
    id: 12,
    arrangementId: 45,
    versions: [{ key: 'gottesdienst', name: 'Gottesdienst', text: '' }],
    documents: [{ fileId: 900, name: 'Treu.jpg', type: 'image' }],
    ...over,
  }) as unknown as SetlistSong;

const eigen = (
  versionKey: string,
  lyr: boolean,
  seite: number,
  arr: number | null = 45,
  songId = 12,
) => ANNO_DRAW_NS + songPageKey(songId, versionKey, lyr, seite, arr);
const datei = (fileId: number, seite: number) => ANNO_DRAW_NS + docPageKey(fileId, seite);
const ziel = { versionKey: 'gottesdienst', lyr: false, arrangementId: 45 };

beforeEach(() => localStorage.clear());

describe('anmerkungsQuellen', () => {
  it('nennt andere Versionen und Darstellungen und die Dateien – nicht das Blatt selbst', () => {
    localStorage.setItem(eigen('original', false, 0), 'data:striche');
    localStorage.setItem(textSchluessel(eigen('original', true, 1)), '[{"id":1}]');
    localStorage.setItem(eigen('gottesdienst', false, 0), 'data:schon-da'); // das Ziel
    localStorage.setItem(datei(900, 0), 'data:bild');
    const q = anmerkungsQuellen(lied(), ziel);
    expect(q.map((x) => x.id)).toEqual(['v:45|original|0', 'v:45|original|1', 'd:900']);
    expect(q[1].seiten).toEqual([{ seite: 1, schluessel: eigen('original', true, 1) }]);
    expect(q[2].seiten).toEqual([{ seite: 0, schluessel: datei(900, 0) }]);
  });

  it('nur DIESES Lied – fremde Lieder liegen im selben Namensraum und ergäben sonst eine doppelte Zeile', () => {
    localStorage.setItem(eigen('original', false, 0, 45, 99), 'data:anderes-lied');
    expect(anmerkungsQuellen(lied(), ziel)).toEqual([]);
    localStorage.setItem(eigen('original', false, 0), 'data:dieses-lied');
    expect(anmerkungsQuellen(lied(), ziel).map((x) => x.id)).toEqual(['v:45|original|0']);
  });

  it('leere Seiten zählen nicht (dieselbe Regel wie der Stift-Marker)', () => {
    localStorage.setItem(textSchluessel(eigen('original', false, 0)), '[]');
    localStorage.setItem(textSchluessel(datei(900, 0)), '[]');
    expect(anmerkungsQuellen(lied(), ziel)).toEqual([]);
  });

  it('Bestand ohne Arrangement fehlt – er wurde aufs geltende Arrangement kopiert und stünde sonst doppelt', () => {
    localStorage.setItem(eigen('original', false, 0, null), 'data:alt');
    expect(anmerkungsQuellen(lied(), ziel)).toEqual([]);
  });

  it('Dateien, die nicht (mehr) zum Lied gehören, bleiben außen vor', () => {
    localStorage.setItem(datei(901, 0), 'data:fremd');
    expect(anmerkungsQuellen(lied(), ziel)).toEqual([]);
  });

  it('Reihenfolge: eigenes Arrangement zuerst, darin Original vor den Versionen, Akkorde vor Nur Text', () => {
    localStorage.setItem(eigen('gottesdienst', true, 0), 'x');
    localStorage.setItem(eigen('original', false, 0, 46), 'x');
    localStorage.setItem(eigen('original', true, 0), 'x');
    localStorage.setItem(eigen('original', false, 0), 'x');
    expect(anmerkungsQuellen(lied(), ziel).map((x) => x.id)).toEqual([
      'v:45|original|0',
      'v:45|original|1',
      'v:45|gottesdienst|1',
      'v:46|original|0',
    ]);
  });
});

describe('seitenPaare – Seite für Seite, was nicht passt, bleibt', () => {
  it('ordnet Seite n auf Seite n zu und meldet den Rest', () => {
    const quelle = { seiten: [0, 2, 3].map((seite) => ({ seite, schluessel: datei(900, seite) })) };
    const r = seitenPaare(quelle, { seiten: ['Z0', 'Z1', 'Z2'] });
    expect(r.paare).toEqual([
      { von: datei(900, 0), nach: 'Z0', seite: 0 },
      { von: datei(900, 2), nach: 'Z2', seite: 2 },
    ]);
    expect(r.uebrig).toEqual([3]);
  });

  it('zielHatNotizen sieht nur die Seiten, die übernommen würden', () => {
    localStorage.setItem(eigen('gottesdienst', false, 1), 'data:da');
    expect(zielHatNotizen([{ nach: eigen('gottesdienst', false, 0) }])).toBe(false);
    expect(zielHatNotizen([{ nach: eigen('gottesdienst', false, 1) }])).toBe(true);
  });
});

describe('einpassMass / textEinpassen – Striche und Texte passen zueinander', () => {
  const blatt = a4Mass(1191);

  it('A4 hat das Seitenverhältnis 210 × 297', () => {
    expect(blatt).toEqual({ b: 1191, h: 1684 });
  });

  it('ein Hochformat-Foto (3:4) passt sich in die Breite ein – nichts wird abgeschnitten', () => {
    const m = einpassMass({ b: 3000, h: 4000 }, blatt);
    expect(m.breite).toBeCloseTo(1191);
    expect(m.hoehe).toBeCloseTo(1588);
    expect(m.anteilB).toBeCloseTo(1);
    expect(m.anteilH).toBeCloseTo(1588 / 1684);
  });

  it('ein schmales Bild (Bildschirmfoto) passt sich in die Höhe ein', () => {
    const m = einpassMass({ b: 1000, h: 3000 }, blatt);
    expect(m.hoehe).toBeCloseTo(1684);
    expect(m.anteilH).toBeCloseTo(1);
    expect(m.anteilB).toBeLessThan(1);
  });

  it('dieselbe Größe ändert nichts', () => {
    expect(einpassMass(blatt, blatt)).toMatchObject({ faktor: 1, anteilB: 1, anteilH: 1 });
  });

  it('ein Text rückt mit: Ort und Größe (in % der Seitenhöhe) schrumpfen mit der eingepassten Quelle', () => {
    const t = { id: 1, fx: 0.5, fy: 0.8, text: 'Hi', color: '#f00', sizeCqh: 3 };
    expect(textEinpassen(t, { anteilB: 1, anteilH: 0.5 })).toEqual({ ...t, fy: 0.4, sizeCqh: 1.5 });
    expect(textEinpassen(t, null)).toEqual(t);
  });

  it('der Teil-Anker bleibt zurück – er gilt für den Satz der Quelle (OSN N3)', () => {
    const t = { id: 1, fx: 0.5, fy: 0.8, text: 'Hi', color: '#f00', sizeCqh: 3 };
    const anker = { teil: 2, vorkommen: 0, dy: 0.5, dx: 0.2, lage: 'L1' };
    expect(textEinpassen({ ...t, anker }, null)).toEqual(t);
    expect(textEinpassen({ ...t, anker }, { anteilB: 1, anteilH: 0.5 })).not.toHaveProperty(
      'anker',
    );
  });
});

describe('umsetzbar – nur „Nur Text“ ↔ „Akkorde & Text“ derselben Version (OSN N7d, Entscheidung 3)', () => {
  const satz = { stuecke: [], kopfEnde: 0, spalten: 1, seiten: 1 } as never;
  const blatt = { ...ziel, seiten: [], satz, lage: 'L', praefix: 'p_' };
  const version = (over: Partial<{ versionKey: string; lyr: boolean; arrangementId: number }>) => ({
    id: 'v',
    art: 'version' as const,
    versionKey: 'gottesdienst',
    lyr: true,
    arrangementId: 45,
    seiten: [],
    ...over,
  });
  it('andere Darstellung derselben Version und desselben Arrangements: ja', () => {
    expect(umsetzbar(version({}), blatt)).toBe(true);
  });
  it('andere Version, anderes Arrangement, gleiche Darstellung, Datei, Blatt ohne Satz: nein', () => {
    expect(umsetzbar(version({ versionKey: 'original' }), blatt)).toBe(false);
    expect(umsetzbar(version({ arrangementId: 46 }), blatt)).toBe(false);
    expect(umsetzbar(version({ lyr: false }), blatt)).toBe(false);
    expect(
      umsetzbar({ id: 'd', art: 'datei', fileId: 1, name: 'x', type: 'pdf', seiten: [] }, blatt),
    ).toBe(false);
    expect(umsetzbar(version({}), { ...blatt, satz: undefined })).toBe(false);
  });
});
