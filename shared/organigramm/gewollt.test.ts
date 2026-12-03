import { describe, expect, it, vi } from 'vitest';
import type { Versioniert } from '../ct/versionierterWert';
import {
  aendereGewollt,
  gewolltAus,
  gewolltEntfernen,
  gewolltSetzen,
  istGewollt,
  NICHTS_GEWOLLT,
  type Gewolltes,
  type GewolltSpeichern,
} from './gewollt';

const v = (version: number, inhalt: Gewolltes, name = 'Ich'): Versioniert<Gewolltes> => ({
  version,
  zeit: `2026-12-03T10:0${version}:00Z`,
  von: { personId: 1, name },
  inhalt,
});

describe('gewolltAus – das Format', () => {
  it('liest IDs, sortiert und ohne Doppelte in den Obergruppen', () => {
    expect(
      gewolltAus({
        gruppen: [
          { gruppeId: 12, obergruppen: [47, 7, 7] },
          { gruppeId: 3, obergruppen: [1, 2] },
        ],
      }),
    ).toEqual({
      gruppen: [
        { gruppeId: 3, obergruppen: [1, 2] },
        { gruppeId: 12, obergruppen: [7, 47] },
      ],
    });
    expect(gewolltAus({ gruppen: [] })).toEqual({ gruppen: [] });
  });

  it('alles andere ist unlesbar (null)', () => {
    for (const roh of [
      null,
      'x',
      [],
      {},
      { gruppen: 'x' },
      { gruppen: [null] },
      { gruppen: [{ gruppeId: 0, obergruppen: [1] }] },
      { gruppen: [{ gruppeId: 1.5, obergruppen: [1] }] },
      { gruppen: [{ gruppeId: '1', obergruppen: [1] }] },
      { gruppen: [{ gruppeId: 1, obergruppen: [] }] },
      { gruppen: [{ gruppeId: 1, obergruppen: ['2'] }] },
      { gruppen: [{ gruppeId: 1 }] },
      {
        gruppen: [
          { gruppeId: 1, obergruppen: [2] },
          { gruppeId: 1, obergruppen: [3] },
        ],
      },
    ])
      expect(gewolltAus(roh)).toBeNull();
  });
});

describe('istGewollt / gewolltSetzen / gewolltEntfernen', () => {
  it('abgehakt gilt nur, solange die Obergruppen dieselben sind', () => {
    const g = gewolltSetzen(null, 12, [47, 7]);
    expect(istGewollt(g, 12, [7, 47])).toBe(true);
    expect(istGewollt(g, 12, [7])).toBe(false); // eine Obergruppe weg
    expect(istGewollt(g, 12, [7, 47, 99])).toBe(false); // eine dazu
    expect(istGewollt(g, 12, [7, 48])).toBe(false); // eine getauscht
    expect(istGewollt(g, 13, [7, 47])).toBe(false);
    expect(istGewollt(null, 12, [7, 47])).toBe(false);
  });

  it('ein neuer Haken ersetzt den veralteten Eintrag derselben Gruppe', () => {
    const alt = gewolltSetzen(null, 12, [7, 47]);
    const neu = gewolltSetzen(alt, 12, [7, 47, 99]);
    expect(neu.gruppen).toEqual([{ gruppeId: 12, obergruppen: [7, 47, 99] }]);
  });

  it('Entfernen nimmt nur diese Gruppe heraus', () => {
    const g = gewolltSetzen(gewolltSetzen(null, 12, [7, 47]), 3, [1, 2]);
    expect(gewolltEntfernen(g, 12).gruppen).toEqual([{ gruppeId: 3, obergruppen: [1, 2] }]);
    expect(gewolltEntfernen(null, 12)).toEqual(NICHTS_GEWOLLT);
  });
});

describe('aendereGewollt – Speichern mit einer Wiederholung bei Konflikt', () => {
  const haken = (g: Gewolltes | null) => gewolltSetzen(g, 12, [7, 47]);

  it('Erfolg: gespeichert mit der gesehenen Version (null beim ersten Mal)', async () => {
    const speichern = vi.fn<GewolltSpeichern>(async (inhalt) => ({
      ok: true,
      daten: v(1, inhalt),
    }));
    const r = await aendereGewollt(null, haken, speichern);
    expect(r).toEqual({ ok: true, daten: v(1, haken(null)) });
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(speichern).toHaveBeenCalledWith(haken(null), null);
  });

  it('Konflikt: die EIGENE Änderung wird auf den frischen Stand gelegt – der Haken der anderen bleibt', async () => {
    const andere = gewolltSetzen(null, 3, [1, 2]);
    const speichern = vi
      .fn<GewolltSpeichern>()
      .mockResolvedValueOnce({ ok: false, grund: 'konflikt', jetzt: v(2, andere, 'Bea') })
      .mockImplementationOnce(async (inhalt) => ({ ok: true, daten: v(3, inhalt) }));
    const r = await aendereGewollt(v(1, NICHTS_GEWOLLT), haken, speichern);
    expect(speichern).toHaveBeenCalledTimes(2);
    expect(speichern).toHaveBeenNthCalledWith(1, haken(NICHTS_GEWOLLT), 1);
    expect(speichern).toHaveBeenNthCalledWith(2, gewolltSetzen(andere, 12, [7, 47]), 2);
    expect(r.ok && r.daten.inhalt.gruppen.map((x) => x.gruppeId)).toEqual([3, 12]);
  });

  it('Konflikt beim ersten Mal (ein anderer hat zuerst angelegt) – dessen Version wird erwartet', async () => {
    const speichern = vi
      .fn<GewolltSpeichern>()
      .mockResolvedValueOnce({
        ok: false,
        grund: 'konflikt',
        jetzt: v(1, gewolltSetzen(null, 3, [1, 2])),
      })
      .mockImplementationOnce(async (inhalt) => ({ ok: true, daten: v(2, inhalt) }));
    await aendereGewollt(null, haken, speichern);
    expect(speichern.mock.calls[1][1]).toBe(1);
  });

  it('Konflikt, weil der Wert inzwischen weg ist: neu anlegen (erwartet null)', async () => {
    const speichern = vi
      .fn<GewolltSpeichern>()
      .mockResolvedValueOnce({ ok: false, grund: 'konflikt', jetzt: null })
      .mockImplementationOnce(async (inhalt) => ({ ok: true, daten: v(1, inhalt) }));
    const r = await aendereGewollt(v(4, NICHTS_GEWOLLT), haken, speichern);
    expect(r.ok).toBe(true);
    expect(speichern.mock.calls[1]).toEqual([haken(null), null]);
  });

  it('zweiter Konflikt: gemeldet mit dem Stand, der dasteht – nicht endlos wiederholt', async () => {
    const stand = v(5, gewolltSetzen(null, 3, [1, 2]), 'Bea');
    const speichern = vi.fn<GewolltSpeichern>(async () => ({
      ok: false,
      grund: 'konflikt',
      jetzt: stand,
    }));
    const r = await aendereGewollt(v(1, NICHTS_GEWOLLT), haken, speichern);
    expect(speichern).toHaveBeenCalledTimes(2);
    expect(r).toEqual({ ok: false, grund: 'konflikt', jetzt: stand });
  });

  it('Konflikt, und was dasteht ist unlesbar: NICHTS geschrieben, Grund „unlesbar“', async () => {
    const kaputt = { ...v(2, NICHTS_GEWOLLT), inhalt: { gruppen: 'x' } as unknown as Gewolltes };
    const speichern = vi.fn<GewolltSpeichern>(async () => ({
      ok: false,
      grund: 'konflikt',
      jetzt: kaputt,
    }));
    const r = await aendereGewollt(v(1, NICHTS_GEWOLLT), haken, speichern);
    expect(speichern).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ ok: false, grund: 'unlesbar' });
  });

  it('andere Fehler werden nicht wiederholt, sondern weitergegeben', async () => {
    for (const grund of [
      'kein-recht',
      'abgemeldet',
      'voruebergehend',
      'zu-gross',
      'nicht-angekommen',
    ] as const) {
      const speichern = vi.fn<GewolltSpeichern>(async () => ({ ok: false, grund }));
      expect(await aendereGewollt(null, haken, speichern)).toEqual({ ok: false, grund });
      expect(speichern).toHaveBeenCalledTimes(1);
    }
  });

  it('ein Erfolg ohne gelesenen Wert gilt nicht als Erfolg', async () => {
    const speichern = vi.fn<GewolltSpeichern>(async () => ({ ok: true, daten: null }));
    expect(await aendereGewollt(null, haken, speichern)).toEqual({
      ok: false,
      grund: 'nicht-angekommen',
    });
  });
});
