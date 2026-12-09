import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { _vergissGemeindeZeitzone, heuteImKalender, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import { plusTage } from '@shared/ct/datum';
import {
  NACHWEIS_STAND_KATEGORIE,
  nachweisNotiz,
  type NachweisEinstellungen,
} from '@shared/anmeldung/nachweise';
import { standAusWert, standWert } from '@shared/anmeldung/nachweisStandAblage';
import {
  AUSTRAGEN_PAUSE_MS,
  AUSTRAGEN_VERWEIGERT,
  nachweisWaisenAufraeumen,
  personenAustragen,
} from './nachweisAustragen';
import { nachweisBehalten } from './nachweisAngaben';
import { nachweiseSeiteLaden } from './nachweisArten';
import { FalschesNachweisCt } from './nachweisArten.testutil';

/**
 * **Austragen nach § 72a** (N5b) gegen ein nachgestelltes ChurchTools: Reihenfolge (1. Mitgliedschaft weg + nachgelesen,
 * 2. Angaben + Stand weg + nachgelesen), jeder Fehlerzweig einzeln, Waisen beim Öffnen, „Behalten“. Die Pause ist eine
 * eingespritzte Funktion – kein Test wartet wirklich.
 */
vi.mock('@ui/ct/verbindung', () => ({
  KeinSpeicherRecht: class KeinSpeicherRecht extends Error {},
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
  istUeberlastet: () => false,
}));
const ct = vi.mocked(V);
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);

let falsch: FalschesNachweisCt;
const HEUTE = heuteImKalender();
const E: NachweisEinstellungen = { gueltigJahre: 3, ab: 'ausstellung', betreff: 'B', text: 'T' };
const STAND_KAT = 900;

beforeEach(() => {
  merkeGemeindeZeitzone({ timezone: 'Europe/Berlin' });
  falsch = new FalschesNachweisCt().mitArt();
  falsch.serverHeute = HEUTE;
  ct.ctDaten.mockReset().mockImplementation((pfad: string) => falsch.holen(pfad));
  ct.ctAlleSeiten.mockReset().mockImplementation((pfad: string) => falsch.alleSeiten(pfad));
  ct.ctAnfrage.mockReset().mockImplementation(async (pfad: string, opt?: unknown) => {
    const o = (opt ?? {}) as { method?: string; body?: string };
    const kopf = o.method ?? 'GET';
    if (kopf === 'GET') return { data: await falsch.holen(pfad) };
    return await falsch.schicken(
      pfad,
      kopf,
      typeof o.body === 'string' ? JSON.parse(o.body) : undefined,
    );
  });
});
afterEach(() => _vergissGemeindeZeitzone());

/** Art mit Ben (20) und Mia (21): beide Mitglied, mit Angaben und Eintrag im Stand; Tom (22) nur als Kontrolle. */
function welt() {
  const g = falsch.gruppeAnlegen('Nachweis: Führungszeugnis', nachweisNotiz(E));
  falsch.angabenKategorieAnlegen(g.id);
  for (const p of [20, 21, 22]) {
    falsch.mitgliedSetzen(g.id, { personId: p, title: `Person ${p}` });
    falsch.angabenSetzen(g.id, { person: p, eingesehen: plusTage(HEUTE, -500) });
  }
  falsch.basis.kategorien.push({
    id: STAND_KAT,
    shorty: NACHWEIS_STAND_KATEGORIE.kuerzel,
    name: 'x',
  });
  falsch.basis.werte.push({
    id: 5000,
    dataCategoryId: STAND_KAT,
    value: standWert(
      g.id,
      new Map([
        [20, 'rot'],
        [21, 'offen'],
        [22, 'offen'],
      ]),
    ),
  });
  return g;
}
const BEN = { personId: 20, name: 'Ben Alt' };
const MIA = { personId: 21, name: 'Mia Muster' };
const mitglied = (g: number, p: number) =>
  (falsch.mitglieder.get(g) ?? []).some((m) => m.personId === p);
const stand = (g: number) =>
  falsch.basis.werte.map((w) => standAusWert(w)).find((x) => x?.gruppe === g)?.personen;
const sofort = { warte: () => Promise.resolve(), pauseMs: 0 };

describe('Austragen – Reihenfolge', () => {
  it('erst die Mitgliedschaft (mit Recht-Text zu 10118), dann Angaben und Stand – alles nachgelesen weg', async () => {
    const g = welt();
    const r = await personenAustragen(g.id, [BEN], sofort);
    expect(r.allesGut).toBe(true);
    expect(r.text).toBe('Ben Alt ausgetragen.');
    expect(mitglied(g.id, 20)).toBe(false);
    expect(falsch.angabenVon(g.id, 20)).toBeNull();
    expect([...stand(g.id)!.keys()]).toEqual([21, 22]);
    // Reihenfolge: DELETE Mitglied vor DELETE Wert.
    const deletes = falsch.schreibende('DELETE').map((a) => a.pfad);
    expect(deletes[0]).toBe(`/groups/${g.id}/members/20`);
    expect(deletes.slice(1).every((p) => p.includes('/customdatavalues/'))).toBe(true);
    expect(ct.ctAnfrage).toHaveBeenCalledWith(`/groups/${g.id}/members/20`, {
      method: 'DELETE',
      verweigert: AUSTRAGEN_VERWEIGERT,
    });
    // Tom bleibt unberührt.
    expect(mitglied(g.id, 22)).toBe(true);
    expect(falsch.angabenVon(g.id, 22)).not.toBeNull();
  });

  it('mehrere: nacheinander mit Pause, „2 Personen ausgetragen.“', async () => {
    const g = welt();
    const pausen: number[] = [];
    const r = await personenAustragen(g.id, [BEN, MIA], {
      warte: (ms) => {
        pausen.push(ms);
        return Promise.resolve();
      },
    });
    expect(r.text).toBe('2 Personen ausgetragen.');
    expect(pausen).toEqual([AUSTRAGEN_PAUSE_MS]);
    expect([...stand(g.id)!.keys()]).toEqual([22]);
  });

  it('schon weg (404 beim Entfernen): gilt als ausgetragen, Angaben werden gelöscht', async () => {
    const g = welt();
    falsch.mitglieder.set(
      g.id,
      falsch.mitglieder.get(g.id)!.filter((m) => m.personId !== 20),
    );
    falsch.scheitert = [{ muster: `DELETE /groups/${g.id}/members/20`, status: 404 }];
    const r = await personenAustragen(g.id, [BEN], sofort);
    expect(r.allesGut).toBe(true);
    expect(falsch.angabenVon(g.id, 20)).toBeNull();
  });
});

describe('Austragen – die Fehlerzweige einzeln', () => {
  it('(1) scheitert (403, Recht 10118 fehlt): nichts weiter – Angaben und Stand bleiben', async () => {
    const g = welt();
    falsch.scheitert = [{ muster: `DELETE /groups/${g.id}/members/20`, status: 403 }];
    const r = await personenAustragen(g.id, [BEN], sofort);
    expect(r.allesGut).toBe(false);
    expect(r.ausgang.get(20)?.art).toBe('nicht');
    expect(r.text).toMatch(/^Ben Alt wurde nicht ausgetragen\./);
    expect(falsch.angabenVon(g.id, 20)).not.toBeNull();
    expect(stand(g.id)!.has(20)).toBe(true);
    expect(falsch.schreibende('DELETE')).toHaveLength(1);
  });

  it('(1) meldet Erfolg, nachgelesen noch Mitglied: „nicht“, nichts gelöscht', async () => {
    const g = welt();
    falsch.ignoriere = [`DELETE /groups/${g.id}/members/20`];
    const r = await personenAustragen(g.id, [BEN], sofort);
    expect(r.ausgang.get(20)?.art).toBe('nicht');
    expect(falsch.angabenVon(g.id, 20)).not.toBeNull();
    expect(stand(g.id)!.has(20)).toBe(true);
  });

  it('(1) Nachlesen unklar (Netz/503): nichts gelöscht – vorübergehend ist nicht „ausgetragen“', async () => {
    const g = welt();
    ct.ctDaten.mockImplementation((pfad: string) =>
      pfad === `/groups/${g.id}/members/20`
        ? Promise.reject(new ApiError(503, 'gerade nicht'))
        : falsch.holen(pfad),
    );
    const r = await personenAustragen(g.id, [BEN], sofort);
    expect(r.ausgang.get(20)?.art).toBe('unklar');
    expect(r.text).toMatch(/ließ sich nicht prüfen/);
    expect(falsch.angabenVon(g.id, 20)).not.toBeNull();
    expect(stand(g.id)!.has(20)).toBe(true);
  });

  it('(2) scheitert nach (1): ausgetragen, „Angaben noch nicht gelöscht – beim nächsten Öffnen erneut“', async () => {
    const g = welt();
    falsch.scheitert = [{ muster: 'DELETE /custommodules', status: 503 }];
    const r = await personenAustragen(g.id, [BEN], sofort);
    expect(mitglied(g.id, 20)).toBe(false);
    expect(r.ausgang.get(20)?.art).toBe('ohneLoeschen');
    expect(r.text).toBe(
      'Ben Alt ausgetragen, Angaben noch nicht gelöscht – beim nächsten Öffnen erneut.',
    );
    expect(r.allesGut).toBe(false);
  });

  it('(2) Stand lässt sich nicht schreiben: ebenfalls „Angaben noch nicht gelöscht“', async () => {
    const g = welt();
    falsch.scheitert = [
      { muster: `/customdatacategories/${STAND_KAT}/customdatavalues/5000`, status: 503 },
    ];
    const r = await personenAustragen(g.id, [BEN], sofort);
    expect(falsch.angabenVon(g.id, 20)).toBeNull();
    expect(r.ausgang.get(20)?.art).toBe('ohneLoeschen');
  });

  it('mehrere, einer scheitert: ehrlich „1 von 2 ausgetragen.“ samt Grund', async () => {
    const g = welt();
    falsch.scheitert = [{ muster: `DELETE /groups/${g.id}/members/21`, status: 403 }];
    const r = await personenAustragen(g.id, [BEN, MIA], sofort);
    expect(r.text).toMatch(/^1 von 2 ausgetragen\. Mia Muster nicht: /);
    expect(mitglied(g.id, 20)).toBe(false);
    expect(mitglied(g.id, 21)).toBe(true);
    expect([...stand(g.id)!.keys()]).toEqual([21, 22]);
  });

  it.each([
    ['429', () => new ApiError(429, 'zu viele')],
    // So wirft die Verbindung nach einem 429 (`ChurchToolsBremst`, Status 503) – hier nachgebaut, weil sie ersetzt ist.
    ['Sperrfrist', () => Object.assign(new ApiError(503, 'bremst'), { name: 'ChurchToolsBremst' })],
  ])('ChurchTools bremst (%s): der Rest wird nicht versucht', async (_, fehler) => {
    const g = welt();
    ct.ctAnfrage.mockImplementationOnce(() => Promise.reject(fehler()));
    const r = await personenAustragen(g.id, [BEN, MIA], sofort);
    expect(r.ausgang.get(20)?.art).toBe('nicht');
    expect(r.ausgang.get(21)?.art).toBe('ausgelassen');
    expect(mitglied(g.id, 21)).toBe(true);
    expect(r.text).toMatch(/^0 von 2 ausgetragen\..*Mia Muster: nicht versucht/);
  });
});

describe('Waisen beim Öffnen der Seite', () => {
  it('Angaben ohne Mitgliedschaft: nach Einzel-Prüfung (404) gelöscht', async () => {
    const g = welt();
    falsch.angabenSetzen(g.id, { person: 30, eingesehen: HEUTE });
    await nachweiseSeiteLaden();
    expect(falsch.angabenVon(g.id, 30)).toBeNull();
    expect(falsch.angabenVon(g.id, 20)).not.toBeNull();
  });

  it('Mitgliederliste nicht lesbar: nichts gelöscht', async () => {
    const g = welt();
    falsch.angabenSetzen(g.id, { person: 30, eingesehen: HEUTE });
    falsch.ohneMitgliederRecht.add(g.id);
    await nachweiseSeiteLaden().catch(() => undefined);
    expect(falsch.angabenVon(g.id, 30)).not.toBeNull();
    expect(falsch.schreibende('DELETE')).toEqual([]);
  });

  it('leere Mitgliederliste heißt „nichts tun“ – keine Waisen', async () => {
    const g = welt();
    falsch.mitglieder.set(g.id, []);
    await nachweiseSeiteLaden();
    expect(falsch.angabenVon(g.id, 20)).not.toBeNull();
    expect(falsch.schreibende('DELETE')).toEqual([]);
  });

  it('Einzel-Prüfung findet die Person doch (gerade eingetragen): bleibt', async () => {
    const g = welt();
    falsch.angabenSetzen(g.id, { person: 30, eingesehen: HEUTE });
    falsch.mitgliedSetzen(g.id, { personId: 30 });
    expect(await nachweisWaisenAufraeumen(g.id, [30])).toBe(0);
    expect(falsch.angabenVon(g.id, 30)).not.toBeNull();
  });

  it('Einzel-Prüfung vorübergehend gescheitert (503): bleibt, Warnung ohne Personendaten', async () => {
    const g = welt();
    falsch.angabenSetzen(g.id, { person: 30, eingesehen: HEUTE });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    ct.ctDaten.mockImplementation((pfad: string) =>
      pfad === `/groups/${g.id}/members/30`
        ? Promise.reject(new ApiError(503, 'gerade nicht'))
        : falsch.holen(pfad),
    );
    expect(await nachweisWaisenAufraeumen(g.id, [30])).toBe(0);
    expect(falsch.angabenVon(g.id, 30)).not.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('30');
    warn.mockRestore();
  });
});

describe('Behalten', () => {
  it('setzt nur „behalten“ – die übrigen Angaben bleiben', async () => {
    const g = welt();
    const vorher = falsch.angabenVon(g.id, 20)!;
    await nachweisBehalten(g.id, 20, HEUTE);
    expect(falsch.angabenVon(g.id, 20)).toEqual({ ...vorher, behalten: HEUTE });
    expect(mitglied(g.id, 20)).toBe(true);
  });
});
