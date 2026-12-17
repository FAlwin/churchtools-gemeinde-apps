import { describe, expect, it } from 'vitest';
import { MAX_ZEICHEN } from '../ct/modulDaten';
import type { VersionPort } from '../ct/versionierterWert';
import { Fehler } from './einteilen.testutil';
import { KAT, MODUL, speicher } from './entwuerfe.testutil';
import {
  EINSTELLUNGEN_ART,
  EINSTELLUNGEN_KATEGORIE,
  einstellungenLesen,
} from './liveEinstellungen';
import { standardRegeln, type ZauberRegeln } from './zauberRegeln';
import { zauberRegelnArt, zauberRegelnLesen, zauberRegelnSpeichern } from './zauberRegelnSpeicher';

const ALEX = { personId: 1, name: 'Alex' };
const BEA = { personId: 2, name: 'Bea' };
const MUSIK = 4;
const modul = () => Promise.resolve(MODUL);

const REGELN: ZauberRegeln = {
  ziel: {
    an: true,
    monate: 3,
    zaehlen: 'dienst',
    min: 1,
    max: 3,
    personen: { '12345': [0, 1], '12346': [null, 5] },
  },
  folge: { an: true, max: 3 },
  vorrang: standardRegeln().vorrang,
  sperren: standardRegeln().sperren,
};

/** Wie bei `abfragenSpeicher.test.ts`: nachgebauter Speicher samt Kategorien-Liste. */
function aufbau(mitKategorie = true) {
  const { s, port } = speicher();
  const kategorien = mitKategorie
    ? [{ id: KAT, shorty: EINSTELLUNGEN_KATEGORIE.kuerzel, name: EINSTELLUNGEN_KATEGORIE.name }]
    : [];
  const k = { kategorien, lesenWirft: null as Fehler | null, anlegenWirft: null as Fehler | null };
  const p: VersionPort = {
    ...port,
    daten: <T>(pfad: string) => {
      if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
        return k.lesenWirft
          ? Promise.reject(k.lesenWirft)
          : Promise.resolve(structuredClone(k.kategorien) as T);
      }
      return port.daten<T>(pfad);
    },
    schreibe: (pfad, a) => {
      if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
        if (k.anlegenWirft) return Promise.reject(k.anlegenWirft);
        k.kategorien.push({
          id: KAT,
          shorty: (a.json as { shorty: string }).shorty,
          name: (a.json as { name: string }).name,
        });
        return Promise.resolve();
      }
      return port.schreibe(pfad, a);
    },
  };
  const wert = (dienstgruppe: number, inhalt: unknown, version: number, von = ALEX) =>
    JSON.stringify({ ...zauberRegelnArt(dienstgruppe), version, zeit: 'z', von, inhalt });
  return { s, k, p, wert };
}

const lesen = (p: VersionPort, g = MUSIK) => zauberRegelnLesen(p, modul, g);
const speichern = (p: VersionPort, erwartet: number | null, inhalt = REGELN, g = MUSIK) =>
  zauberRegelnSpeichern(p, modul, g, inhalt, ALEX, erwartet);

describe('zauberRegelnLesen', () => {
  it('Art je Dienstgruppe, Fassung 1', () => {
    expect(zauberRegelnArt(4)).toEqual({ art: 'dienstplaner-zauberstab-4', fassung: 1 });
  });

  it('keine Kategorie → Standard (Regel aus), kein Fehler', async () => {
    const { p } = aufbau(false);
    expect(await lesen(p)).toEqual({
      inhalt: standardRegeln(),
      gespeichert: null,
      unlesbar: false,
      fehler: null,
    });
    expect(standardRegeln().ziel.an).toBe(false);
  });

  it('Kategorie ohne Wert → Standard', async () => {
    const { p } = aufbau();
    expect(await lesen(p)).toMatchObject({ gespeichert: null, fehler: null, unlesbar: false });
  });

  it('gespeicherter Wert wird gelesen, mit Version', async () => {
    const { s, p, wert } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(MUSIK, REGELN, 3) });
    const r = await lesen(p);
    expect(r.inhalt).toEqual(REGELN);
    expect(r.gespeichert).toMatchObject({ version: 3, inhalt: REGELN });
  });

  it('ein Wert ohne `ziel` gilt als Standard, nicht als unlesbar', async () => {
    const { s, p, wert } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(MUSIK, {}, 2) });
    expect(await lesen(p)).toMatchObject({
      inhalt: standardRegeln(),
      unlesbar: false,
      gespeichert: { version: 2 },
    });
  });

  it('Wert in unbekannter Form → Standard, „unlesbar“, Version bleibt fürs Ersetzen', async () => {
    const { s, p, wert } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(MUSIK, { ziel: { an: 5 } }, 4) });
    expect(await lesen(p)).toMatchObject({
      inhalt: standardRegeln(),
      unlesbar: true,
      fehler: null,
      gespeichert: { version: 4 },
    });
  });

  it('die Regeln einer anderen Dienstgruppe werden nicht gelesen', async () => {
    const { s, p, wert } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(3, REGELN, 1) });
    expect((await lesen(p, MUSIK)).inhalt).toEqual(standardRegeln());
    expect((await lesen(p, 3)).inhalt).toEqual(REGELN);
  });

  describe('Fehlerzweige – ein Lesefehler ist nie „kein Wert“', () => {
    it.each([
      [503, 'voruebergehend'],
      [null, 'voruebergehend'],
      [401, 'abgemeldet'],
      [403, 'kein-recht'],
    ] as const)('Werte lesen scheitert mit %s → fehler „%s“', async (status, grund) => {
      const { s, p } = aufbau();
      s.lesenWirft = new Fehler(status);
      expect(await lesen(p)).toMatchObject({ fehler: grund, gespeichert: null });
      expect(s.schreibvorgaenge).toEqual([]);
    });

    it('Kategorien lesen scheitert → Fehler', async () => {
      const { k, p } = aufbau();
      k.lesenWirft = new Fehler(503);
      expect(await lesen(p)).toMatchObject({ fehler: 'voruebergehend' });
    });

    it('ein vorübergehender Fehler zerstört nichts: danach liest man den Wert wieder', async () => {
      const { s, p, wert } = aufbau();
      s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(MUSIK, REGELN, 1) });
      s.lesenWirft = new Fehler(502);
      expect((await lesen(p)).fehler).toBe('voruebergehend');
      s.lesenWirft = null;
      expect((await lesen(p)).inhalt).toEqual(REGELN);
      expect(s.schreibvorgaenge).toEqual([]);
    });
  });
});

describe('zauberRegelnSpeichern', () => {
  it('erstes Speichern legt die Kategorie an, dann den Wert – nachgelesen steht es da', async () => {
    const { s, p } = aufbau(false);
    expect(await speichern(p, null)).toMatchObject({
      ok: true,
      daten: { version: 1, inhalt: REGELN, von: ALEX },
    });
    expect(s.werte).toHaveLength(1);
    expect((await lesen(p)).inhalt).toEqual(REGELN);
  });

  it('ändern mit der gesehenen Version → Version + 1 (PUT)', async () => {
    const { s, p, wert } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(MUSIK, standardRegeln(), 1) });
    expect(await speichern(p, 1)).toMatchObject({ ok: true, daten: { version: 2 } });
    expect(s.schreibvorgaenge.map((a) => a.method)).toEqual(['PUT']);
  });

  it('ein anderer war schneller → Konflikt, nichts überschrieben', async () => {
    const { s, p, wert } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(MUSIK, REGELN, 2, BEA) });
    expect(await speichern(p, 1)).toMatchObject({ ok: false, grund: 'konflikt' });
    expect(s.schreibvorgaenge).toEqual([]);
  });

  it('Inhalt, den `zauberRegelnAus` nicht lesen würde, wird nie geschrieben', async () => {
    const { s, p } = aufbau();
    const kaputt: ZauberRegeln = { ...REGELN, ziel: { ...REGELN.ziel, min: 5, max: 2 } };
    await expect(speichern(p, null, kaputt)).rejects.toThrow();
    expect(s.schreibvorgaenge).toEqual([]);
  });

  it('kein Recht beim Schreiben (403) → kein-recht, der alte Wert bleibt', async () => {
    const { s, p, wert } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: wert(MUSIK, standardRegeln(), 1) });
    s.schreibenWirft = new Fehler(403);
    expect(await speichern(p, 1)).toMatchObject({ ok: false, grund: 'kein-recht' });
    expect((await lesen(p)).inhalt).toEqual(standardRegeln());
  });

  it('vorübergehend, nichts angekommen → voruebergehend; angekommen → Erfolg beim Nachlesen', async () => {
    const a = aufbau();
    a.s.schreibenWirft = new Fehler(503);
    expect(await speichern(a.p, null)).toMatchObject({ ok: false, grund: 'voruebergehend' });
    const b = aufbau();
    b.s.schreibenWirft = new Fehler(504);
    b.s.trotzdemSchreiben = true;
    expect(await speichern(b.p, null)).toMatchObject({ ok: true, daten: { version: 1 } });
  });

  it('ChurchTools sagt OK, schreibt aber nichts → nicht-angekommen', async () => {
    const { s, p } = aufbau();
    s.verschlucken = true;
    expect(await speichern(p, null)).toMatchObject({ ok: false, grund: 'nicht-angekommen' });
  });

  it('fremde Werte der Kategorie (Betriebsart) bleiben unberührt', async () => {
    const BETRIEB = JSON.stringify({
      ...EINSTELLUNGEN_ART,
      version: 5,
      zeit: 'z',
      von: BEA,
      inhalt: { betriebsart: 'klicken' },
    });
    const { s, p } = aufbau();
    s.werte.push({ id: 900, dataCategoryId: KAT, value: BETRIEB });
    expect(await speichern(p, null)).toMatchObject({ ok: true });
    expect(s.werte[0]).toEqual({ id: 900, dataCategoryId: KAT, value: BETRIEB });
    expect(await einstellungenLesen(p, modul)).toMatchObject({ betriebsart: 'klicken' });
  });
});

describe('Größe: 300 Personen mit beiden Werten passen in einen Wert', () => {
  it('der geschriebene Text (mit Hülle) bleibt unter MAX_ZEICHEN – und wird gelesen', async () => {
    const personen: Record<string, [number, number]> = {};
    for (let i = 0; i < 300; i++) personen[String(10000 + i * 7)] = [i % 10, (i % 10) + 9];
    const gross: ZauberRegeln = { ...REGELN, ziel: { ...REGELN.ziel, personen } };
    const { s, p } = aufbau();
    expect(await speichern(p, null, gross)).toMatchObject({ ok: true });
    // Der echte Text, den ChurchTools bekam – Hülle (art, fassung, version, zeit, von) inklusive.
    const text = s.werte[0].value;
    expect(text.length).toBeLessThanOrEqual(MAX_ZEICHEN);
    expect(text.length).toBeGreaterThan(4000); // kein Scheintest: wirklich viele Zeichen
    expect((await lesen(p)).inhalt).toEqual(gross);
  });

  it('zu groß wird nicht geschrieben (zu-gross), nichts geht verloren', async () => {
    const personen: Record<string, [number, number]> = {};
    for (let i = 0; i < 900; i++) personen[String(10000 + i * 7)] = [i % 10, (i % 10) + 9];
    const { s, p } = aufbau();
    expect(
      await speichern(p, null, { ...REGELN, ziel: { ...REGELN.ziel, personen } }),
    ).toMatchObject({
      ok: false,
      grund: 'zu-gross',
    });
    expect(s.schreibvorgaenge).toEqual([]);
  });
});

describe('Größe mit „Wichtige Termine zuerst“ (Z1-3): 300 Abweichungen + 100 Termine + 20 Wörter', () => {
  it('im ungünstigsten Fall (40-Zeichen-Wörter, 7-stellige Nummern, „später“; gemessen ca. 9.700 von 10.000) bleibt der Text unter MAX_ZEICHEN', async () => {
    const personen: Record<string, [number, number]> = {};
    for (let i = 0; i < 300; i++) personen[String(1000000 + i * 7)] = [i % 10, (i % 10) + 9];
    const termine: Record<string, [string, 'spaeter']> = {};
    for (let i = 0; i < 100; i++) termine[String(1000000 + i)] = ['2026-12-24', 'spaeter'];
    const woerter = Array.from({ length: 20 }, (_, i) => `${i}`.padStart(2, '0').padEnd(40, 'x'));
    const gross: ZauberRegeln = {
      ...REGELN,
      ziel: { ...REGELN.ziel, personen },
      vorrang: { an: true, woerter, termine },
    };
    const { s, p } = aufbau();
    expect(await speichern(p, null, gross)).toMatchObject({ ok: true });
    const text = s.werte[0].value;
    // Gemessen am echten Text (Hülle inklusive).
    expect(text.length).toBeLessThanOrEqual(MAX_ZEICHEN);
    expect(text.length).toBeGreaterThan(8000); // kein Scheintest: wirklich viele Zeichen
    expect((await lesen(p)).inhalt).toEqual(gross);
  });

  it('mit realistischen Nummern (5 Stellen) bleibt deutlich Luft', async () => {
    const personen: Record<string, [number, number]> = {};
    for (let i = 0; i < 300; i++) personen[String(10000 + i * 7)] = [i % 10, (i % 10) + 9];
    const termine: Record<string, [string, 'zuerst']> = {};
    for (let i = 0; i < 100; i++) termine[String(1000 + i)] = ['2026-12-24', 'zuerst'];
    const gross: ZauberRegeln = {
      ...REGELN,
      ziel: { ...REGELN.ziel, personen },
      vorrang: { an: true, woerter: ['Weihnachten', 'Ostern'], termine },
    };
    const { s, p } = aufbau();
    expect(await speichern(p, null, gross)).toMatchObject({ ok: true });
    expect(s.werte[0].value.length).toBeLessThan(MAX_ZEICHEN - 1000);
  });
});
