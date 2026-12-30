import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KAT, MODUL, speicher } from '@shared/dienstplan/entwuerfe.testutil';
import { Fehler } from '@shared/dienstplan/einteilen.testutil';
import { GEWOLLT_ART, gewolltSetzen } from '@shared/organigramm/gewollt';

// Gegen den nachgebauten Speicher; Modul und Kategorie sind gefunden bzw. fehlen – und das Anlegen der Kategorie kann scheitern.
const h = vi.hoisted(() => ({
  kategorie: null as number | null,
  port: null as object | null,
  anlegen: null as Error | null,
  modul: null as Error | null,
}));
vi.mock('@ui/ct/modulPort', () => ({
  versionPortFuer: () => new Proxy({}, { get: (_ziel, k) => Reflect.get(h.port ?? {}, k) }),
}));
vi.mock('@shared/ct/modulDaten', async (original) => ({
  ...(await original<typeof import('@shared/ct/modulDaten')>()),
  modulSuchen: () => (h.modul ? Promise.reject(h.modul) : Promise.resolve(MODUL)),
  kategorieSuchen: () => Promise.resolve(h.kategorie),
  kategorieSicherstellen: () => {
    if (h.anlegen) return Promise.reject(h.anlegen);
    h.kategorie = KAT;
    return Promise.resolve(KAT);
  },
}));
const { ladeGewollt, speichereGewollt, aendereGewolltImSpeicher } =
  await import('./gewolltSpeicher');
const { _vergissModul } = await import('./speicher');

const ALEX = { personId: 1, name: 'Alex' };
const BEA = { personId: 2, name: 'Bea' };
let sp: ReturnType<typeof speicher>;
beforeEach(() => {
  sp = speicher();
  h.port = sp.port;
  h.kategorie = null;
  h.anlegen = null;
  h.modul = null;
  _vergissModul();
});

describe('„Gewollt“-Haken im Speicher der Erweiterung (O10-3)', () => {
  it('ohne Kategorie: „keine“ – nichts abgehakt', async () => {
    expect(await ladeGewollt()).toEqual({ art: 'keine' });
  });

  it('speichern legt die Kategorie an; gelesen steht es da, mit Version und Person', async () => {
    const g = gewolltSetzen(null, 12, [7, 47]);
    expect(await speichereGewollt(g, ALEX, null)).toMatchObject({
      ok: true,
      daten: { version: 1, inhalt: g, von: ALEX },
    });
    expect(await ladeGewollt()).toMatchObject({ art: 'da', daten: { version: 1, inhalt: g } });
  });

  it('ein Wert in anderem Format ist „unlesbar“ – nicht „keine“ (sonst legte der nächste Haken einen zweiten an)', async () => {
    h.kategorie = KAT;
    sp.s.werte.push({
      id: 1,
      dataCategoryId: KAT,
      value: JSON.stringify({
        ...GEWOLLT_ART,
        version: 1,
        zeit: '',
        von: ALEX,
        inhalt: { gruppen: 'x' },
      }),
    });
    expect(await ladeGewollt()).toMatchObject({ art: 'unlesbar' });
  });

  it('Lesen: kein Recht, abgemeldet und vorübergehender Fehler bleiben getrennt', async () => {
    h.kategorie = KAT;
    for (const [status, grund] of [
      [403, 'kein-recht'],
      [401, 'abgemeldet'],
      [503, 'voruebergehend'],
    ] as const) {
      sp.s.lesenWirft = new Fehler(status);
      expect(await ladeGewollt()).toEqual({ art: 'fehler', grund });
    }
  });

  it('ein anderer war schneller → Konflikt mit dem, was dasteht', async () => {
    await speichereGewollt(gewolltSetzen(null, 3, [1, 2]), BEA, null);
    expect(await speichereGewollt(gewolltSetzen(null, 12, [7, 47]), ALEX, null)).toMatchObject({
      ok: false,
      grund: 'konflikt',
      jetzt: { version: 1, von: BEA },
    });
  });

  it('Kategorie anlegen darf die Person nicht (403): ein Grund „kein-recht“, keine Ausnahme', async () => {
    h.anlegen = new Fehler(403);
    expect(await speichereGewollt(gewolltSetzen(null, 12, [7, 47]), ALEX, null)).toEqual({
      ok: false,
      grund: 'kein-recht',
    });
    expect(sp.s.werte).toEqual([]);
  });

  it('Kategorie anlegen: abgemeldet und vorübergehend ebenso; Modul nicht erreichbar auch', async () => {
    const g = gewolltSetzen(null, 12, [7, 47]);
    h.anlegen = new Fehler(401);
    expect(await speichereGewollt(g, ALEX, null)).toEqual({ ok: false, grund: 'abgemeldet' });
    h.anlegen = new Fehler(503);
    expect(await speichereGewollt(g, ALEX, null)).toEqual({ ok: false, grund: 'voruebergehend' });
    h.anlegen = null;
    _vergissModul(); // die Modul-ID aus dem ersten Versuch ist gemerkt
    h.modul = new Fehler(503);
    expect(await speichereGewollt(g, ALEX, null)).toEqual({ ok: false, grund: 'voruebergehend' });
  });

  it('Schreibrecht fehlt am vorhandenen Wert: zurückgegeben als „kein-recht“', async () => {
    await speichereGewollt(gewolltSetzen(null, 3, [1, 2]), ALEX, null);
    sp.s.schreibenWirft = new Fehler(403);
    expect(await speichereGewollt(gewolltSetzen(null, 12, [7, 47]), BEA, 1)).toMatchObject({
      ok: false,
      grund: 'kein-recht',
    });
  });

  it('aendereGewolltImSpeicher: zwei Leitungen, verschiedene Gruppen – beide stehen danach da', async () => {
    const erste = await aendereGewolltImSpeicher(null, (g) => gewolltSetzen(g, 3, [1, 2]), BEA);
    expect(erste.ok).toBe(true);
    // Alex hat „nichts“ gesehen (null) – Bea war schneller.
    const zweite = await aendereGewolltImSpeicher(null, (g) => gewolltSetzen(g, 12, [7, 47]), ALEX);
    expect(zweite.ok && zweite.daten.inhalt.gruppen.map((x) => x.gruppeId)).toEqual([3, 12]);
    expect(await ladeGewollt()).toMatchObject({ art: 'da', daten: { version: 2 } });
  });
});
