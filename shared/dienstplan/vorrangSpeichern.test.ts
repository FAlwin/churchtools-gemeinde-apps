import { describe, expect, it, vi } from 'vitest';
import type { SpeicherErgebnis, Versioniert } from '../ct/versionierterWert';
import { vorrangAendern, type VorrangAnschluss } from './vorrangSpeichern';
import { vorrangStufe } from './vorrang';
import { standardRegeln, type ZauberRegeln } from './zauberRegeln';
import type { ZauberRegelnStand } from './zauberRegelnSpeicher';

/** Merken einer Wahl aus dem Zauberstab-Fenster (Z1-3): frisch lesen, nur den einen Termin ändern, Konflikt einmal auflösen. */
const T = { id: 7, name: 'Gottesdienst', tag: '2026-12-24' };
const HEUTE = '2026-12-16';
const ICH = { personId: 1, name: 'Alwin' };

const regeln = (mehr: Partial<ZauberRegeln> = {}): ZauberRegeln => ({
  ...standardRegeln(),
  ...mehr,
});
const ver = (inhalt: ZauberRegeln, version: number): Versioniert<ZauberRegeln> => ({
  version,
  zeit: 'z',
  von: ICH,
  inhalt,
});
const stand = (inhalt: ZauberRegeln, version: number | null): ZauberRegelnStand => ({
  inhalt,
  gespeichert: version === null ? null : ver(inhalt, version),
  unlesbar: false,
  fehler: null,
});

function anschluss(
  start: ZauberRegelnStand | (() => ZauberRegelnStand),
  antworten: SpeicherErgebnis<ZauberRegeln>[],
) {
  const aufrufe: { neu: ZauberRegeln; erwartet: number | null }[] = [];
  const lesen = vi.fn(() => Promise.resolve(typeof start === 'function' ? start() : start));
  const a: VorrangAnschluss = {
    lesen,
    speichern: (neu, erwartet) => {
      aufrufe.push({ neu, erwartet });
      const r = antworten.shift();
      if (!r) throw new Error('unerwartet gespeichert');
      return Promise.resolve(r);
    },
  };
  return { a, aufrufe, lesen };
}
describe('vorrangAendern', () => {
  const alt = regeln({
    ziel: { ...standardRegeln().ziel, an: true, min: 1, max: 3 },
    folge: { an: true, max: 3 },
    vorrang: { an: true, woerter: ['Ostern'], termine: { '3': ['2026-12-20', 'zuerst'] } },
  });

  it('ändert nur diesen Termin und speichert mit der frisch gelesenen Version', async () => {
    const { a, aufrufe } = anschluss(stand(alt, 4), [
      { ok: true, daten: ver(regeln(), 5) /* Inhalt wird unten durch den Aufruf ersetzt */ },
    ]);
    // Der Anschluss liefert nach dem Speichern, was er bekam – das Nachlesen aus dem Speicher.
    a.speichern = (neu, erwartet) => {
      aufrufe.push({ neu, erwartet });
      return Promise.resolve({ ok: true, daten: ver(neu, 5) });
    };
    const r = await vorrangAendern(a, T, 'spaeter', HEUTE);
    expect(aufrufe).toHaveLength(1);
    expect(aufrufe[0].erwartet).toBe(4);
    // Ziel, Folge, Wörter und die Wahl für den anderen Termin bleiben unberührt.
    expect(aufrufe[0].neu.ziel).toEqual(alt.ziel);
    expect(aufrufe[0].neu.folge).toEqual(alt.folge);
    expect(aufrufe[0].neu.vorrang.woerter).toEqual(['Ostern']);
    expect(aufrufe[0].neu.vorrang.termine).toEqual({
      '3': ['2026-12-20', 'zuerst'],
      '7': ['2026-12-24', 'spaeter'],
    });
    expect(r.ok && vorrangStufe(r.regeln.vorrang, T)).toBe('spaeter');
  });

  it('es gab noch keinen Wert: erwartet ist null', async () => {
    const { a, aufrufe } = anschluss(stand(regeln(), null), []);
    a.speichern = (neu, erwartet) => {
      aufrufe.push({ neu, erwartet });
      return Promise.resolve({ ok: true, daten: ver(neu, 1) });
    };
    // „zuerst“ ohne Stichwort ist eine Wahl, die gemerkt werden muss.
    await vorrangAendern(a, T, 'zuerst', HEUTE);
    expect(aufrufe[0].erwartet).toBeNull();
  });

  it('Lesefehler: nie schreiben, Grund wird gemeldet', async () => {
    const { a, aufrufe } = anschluss({ ...stand(regeln(), null), fehler: 'voruebergehend' }, []);
    expect(await vorrangAendern(a, T, 'zuerst', HEUTE)).toEqual({
      ok: false,
      grund: 'voruebergehend',
    });
    expect(aufrufe).toHaveLength(0);
  });

  it('unlesbarer Wert: nie überschreiben', async () => {
    const { a, aufrufe } = anschluss({ ...stand(regeln(), 3), unlesbar: true }, []);
    expect(await vorrangAendern(a, T, 'zuerst', HEUTE)).toEqual({ ok: false, grund: 'unlesbar' });
    expect(aufrufe).toHaveLength(0);
  });

  it('die Wahl gilt schon: nichts schreiben', async () => {
    const schon = regeln({
      vorrang: { an: true, woerter: [], termine: { '7': ['2026-12-24', 'zuerst'] } },
    });
    const { a, aufrufe } = anschluss(stand(schon, 2), []);
    const r = await vorrangAendern(a, T, 'zuerst', HEUTE);
    expect(r.ok).toBe(true);
    expect(aufrufe).toHaveLength(0);
  });

  it('Konflikt: eigene Änderung auf den neuen Stand legen und genau EINMAL erneut speichern', async () => {
    const fremd = regeln({
      ziel: { ...standardRegeln().ziel, an: true, min: 2, max: 4 },
      vorrang: { an: true, woerter: ['Weihnacht'], termine: { '9': ['2026-12-27', 'spaeter'] } },
    });
    const { a, aufrufe } = anschluss(stand(alt, 4), [
      { ok: false, grund: 'konflikt', jetzt: ver(fremd, 5) },
    ]);
    const zweiter = a.speichern;
    let n = 0;
    a.speichern = (neu, erwartet) => {
      if (n++ === 0) return zweiter(neu, erwartet);
      aufrufe.push({ neu, erwartet });
      return Promise.resolve({ ok: true, daten: ver(neu, 6) });
    };
    const r = await vorrangAendern(a, T, 'spaeter', HEUTE);
    expect(aufrufe).toHaveLength(2);
    expect(aufrufe[1].erwartet).toBe(5);
    // Fremde Änderungen bleiben, die eigene Wahl kommt dazu – und nichts vom alten Stand.
    expect(aufrufe[1].neu.ziel).toEqual(fremd.ziel);
    expect(aufrufe[1].neu.vorrang.woerter).toEqual(['Weihnacht']);
    expect(aufrufe[1].neu.vorrang.termine).toEqual({
      '9': ['2026-12-27', 'spaeter'],
      '7': ['2026-12-24', 'spaeter'],
    });
    expect(r.ok).toBe(true);
  });

  it('zweiter Konflikt: gemeldet, kein dritter Versuch', async () => {
    const fremd = ver(regeln(), 5);
    const { a, aufrufe } = anschluss(stand(alt, 4), [
      { ok: false, grund: 'konflikt', jetzt: fremd },
      { ok: false, grund: 'konflikt', jetzt: ver(regeln(), 6) },
    ]);
    expect(await vorrangAendern(a, T, 'spaeter', HEUTE)).toEqual({ ok: false, grund: 'konflikt' });
    expect(aufrufe).toHaveLength(2);
  });

  it('Konflikt mit unlesbarem Stand: nicht schreiben', async () => {
    const kaputt = { ...ver(regeln(), 5), inhalt: { ziel: 'x' } as unknown as ZauberRegeln };
    const { a, aufrufe } = anschluss(stand(alt, 4), [
      { ok: false, grund: 'konflikt', jetzt: kaputt },
    ]);
    expect(await vorrangAendern(a, T, 'spaeter', HEUTE)).toEqual({ ok: false, grund: 'unlesbar' });
    expect(aufrufe).toHaveLength(1);
  });

  it.each(['kein-recht', 'abgemeldet', 'voruebergehend', 'zu-gross', 'nicht-angekommen'] as const)(
    'Speichern scheitert mit %s: gemeldet, nicht wiederholt',
    async (grund) => {
      const { a, aufrufe } = anschluss(stand(alt, 4), [{ ok: false, grund }]);
      expect(await vorrangAendern(a, T, 'spaeter', HEUTE)).toEqual({ ok: false, grund });
      expect(aufrufe).toHaveLength(1);
    },
  );

  it('Erfolg ohne nachgelesenen Wert zählt nicht als Erfolg', async () => {
    const { a } = anschluss(stand(alt, 4), [{ ok: true, daten: null }]);
    expect(await vorrangAendern(a, T, 'spaeter', HEUTE)).toEqual({
      ok: false,
      grund: 'nicht-angekommen',
    });
  });
});
