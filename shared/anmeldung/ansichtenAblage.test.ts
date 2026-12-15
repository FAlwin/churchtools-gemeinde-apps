import { describe, expect, it } from 'vitest';
import { KAT, MODUL, speicher } from '../dienstplan/entwuerfe.testutil';
import { Fehler } from '../dienstplan/einteilen.testutil';
import type { VersionPort } from '../ct/versionierterWert';
import type { EigeneAnsicht } from './formular';
import {
  ANSICHTEN_KATEGORIE,
  ansichtenArt,
  ansichtenEntfernen,
  ansichtenLesen,
  ansichtenSpeichern,
  ansichtenUmziehen,
} from './ansichtenAblage';

// Gegen den nachgebauten Speicher der Erweiterung (wie gemessen) – derselbe wie bei den Dienstplaner-Entwürfen; dazu die
// Liste der Kategorien (leer = Ablage nicht eingerichtet).
function ablage(kategorien = [{ id: KAT, shorty: ANSICHTEN_KATEGORIE.kuerzel }]) {
  const { s, port } = speicher();
  const p: VersionPort = {
    ...port,
    daten: <T>(pfad: string) =>
      pfad === `/custommodules/${MODUL}/customdatacategories`
        ? s.lesenWirft
          ? Promise.reject(s.lesenWirft)
          : Promise.resolve(kategorien as T)
        : port.daten<T>(pfad),
  };
  return { s, p };
}

const A: EigeneAnsicht = {
  id: 'a1',
  name: 'Küche',
  filter: [{ spalte: 'betrag', ab: 10, bis: null }],
};
const B: EigeneAnsicht = {
  id: 'b2',
  name: 'Familie',
  filter: [{ spalte: 'name', text: 'enthaelt', suche: 'Müller' }],
};
const G = 165;

describe('ansichtenLesen', () => {
  it('keine Kategorie / kein Wert → keine', async () => {
    expect(await ansichtenLesen(ablage([]).p, MODUL, G)).toEqual({ art: 'keine' });
    expect(await ansichtenLesen(ablage().p, MODUL, G)).toEqual({ art: 'keine' });
  });

  it('ein gespeicherter Wert gilt – auch eine leere Liste; nur der eigenen Veranstaltung', async () => {
    const { p } = ablage();
    await ansichtenSpeichern(p, MODUL, G, [], 7);
    expect(await ansichtenLesen(p, MODUL, G)).toMatchObject({ art: 'gespeichert', ansichten: [] });
    expect(await ansichtenLesen(p, MODUL, G + 1)).toEqual({ art: 'keine' });
  });

  it('ein kaputter Wert gilt als leer – aber er gilt', async () => {
    const { s, p } = ablage();
    s.werte.push({
      id: 1,
      dataCategoryId: KAT,
      value: JSON.stringify({
        ...ansichtenArt(G),
        version: 3,
        zeit: 'x',
        von: { personId: 1, name: '' },
        inhalt: { ansichten: [{ kaputt: true }] },
      }),
    });
    expect(await ansichtenLesen(p, MODUL, G)).toEqual({
      art: 'gespeichert',
      ansichten: [],
      version: 3,
    });
  });

  it('kein Recht (403) → keine; vorübergehend (503, Netz) und abgemeldet (401) → wirft', async () => {
    const { s, p } = ablage();
    s.lesenWirft = new Fehler(403);
    expect(await ansichtenLesen(p, MODUL, G)).toEqual({ art: 'keine' });
    for (const status of [503, null, 401]) {
      s.lesenWirft = new Fehler(status);
      await expect(ansichtenLesen(p, MODUL, G)).rejects.toBeInstanceOf(Fehler);
    }
  });
});

describe('ansichtenSpeichern', () => {
  it('neu → angelegt und nachgelesen; gleich → nichts geschrieben; geändert → derselbe Wert', async () => {
    const { s, p } = ablage();
    expect(await ansichtenSpeichern(p, MODUL, G, [A], 7)).toBe('gespeichert');
    expect(await ansichtenSpeichern(p, MODUL, G, [A], 7)).toBe('unveraendert');
    expect(await ansichtenSpeichern(p, MODUL, G, [A, B], 7)).toBe('gespeichert');
    expect(s.schreibvorgaenge.map((x) => x.method)).toEqual(['POST', 'PUT']);
    expect(s.werte).toHaveLength(1);
    expect(await ansichtenLesen(p, MODUL, G)).toMatchObject({ ansichten: [A, B], version: 2 });
    // Kein Name im Wert – nur die Personen-Nr.
    expect(JSON.parse(s.werte[0].value)).toMatchObject({ von: { personId: 7, name: '' } });
  });

  it('Ablage nicht eingerichtet → 403 mit der Meldung, nichts geschrieben', async () => {
    const { s, p } = ablage([]);
    await expect(
      ansichtenSpeichern(p, MODUL, G, [A], 7, 'nicht eingerichtet'),
    ).rejects.toMatchObject({
      status: 403,
      message: 'nicht eingerichtet',
    });
    expect(s.schreibvorgaenge).toEqual([]);
  });

  it('ChurchTools verschluckt (OK, nichts da) / antwortet nicht → wirft', async () => {
    const a = ablage();
    a.s.verschlucken = true;
    await expect(ansichtenSpeichern(a.p, MODUL, G, [A], 7)).rejects.toMatchObject({ status: 502 });
    const b = ablage();
    b.s.schreibenWirft = new Fehler(503);
    await expect(ansichtenSpeichern(b.p, MODUL, G, [A], 7)).rejects.toMatchObject({ status: 503 });
    const c = ablage();
    c.s.lesenWirft = new Fehler(503);
    await expect(ansichtenSpeichern(c.p, MODUL, G, [A], 7)).rejects.toBeInstanceOf(Fehler);
    expect(c.s.schreibvorgaenge).toEqual([]);
  });

  it('eine ungültige Ansicht wird nicht gespeichert', async () => {
    const { s, p } = ablage();
    await expect(ansichtenSpeichern(p, MODUL, G, [{ ...A, name: '' }], 7)).rejects.toMatchObject({
      status: 422,
    });
    expect(s.schreibvorgaenge).toEqual([]);
  });
});

describe('ansichtenUmziehen', () => {
  it('kein Wert → geschrieben und nachgelesen → true', async () => {
    const { p } = ablage();
    expect(await ansichtenUmziehen(p, MODUL, G, [B], 7)).toBe(true);
    expect(await ansichtenLesen(p, MODUL, G)).toMatchObject({ ansichten: [B] });
  });

  it('schon ein Wert da → true, NICHTS überschrieben (der gespeicherte gilt)', async () => {
    const { s, p } = ablage();
    await ansichtenSpeichern(p, MODUL, G, [], 7);
    const vorher = s.schreibvorgaenge.length;
    expect(await ansichtenUmziehen(p, MODUL, G, [B], 7)).toBe(true);
    expect(s.schreibvorgaenge).toHaveLength(vorher);
    expect(await ansichtenLesen(p, MODUL, G)).toMatchObject({ ansichten: [] });
  });

  it('nicht eingerichtet, kein Recht, vorübergehend, nicht angekommen → false, wirft nie', async () => {
    expect(await ansichtenUmziehen(ablage([]).p, MODUL, G, [B], 7)).toBe(false);
    for (const status of [403, 503, null]) {
      const { s, p } = ablage();
      s.lesenWirft = new Fehler(status);
      expect(await ansichtenUmziehen(p, MODUL, G, [B], 7)).toBe(false);
    }
    const w = ablage();
    w.s.schreibenWirft = new Fehler(503);
    expect(await ansichtenUmziehen(w.p, MODUL, G, [B], 7)).toBe(false);
    const v = ablage();
    v.s.verschlucken = true;
    expect(await ansichtenUmziehen(v.p, MODUL, G, [B], 7)).toBe(false);
  });

  it('ein anderer war beim Umzug schneller → sein Wert steht da und gilt (true)', async () => {
    const { s, p } = ablage();
    s.vorher = () => {
      s.vorher = null;
      s.werte.push({
        id: 1,
        dataCategoryId: KAT,
        value: JSON.stringify({
          ...ansichtenArt(G),
          version: 1,
          zeit: 'früher',
          von: { personId: 9, name: '' },
          inhalt: { ansichten: [A] },
        }),
      });
    };
    expect(await ansichtenUmziehen(p, MODUL, G, [B], 7)).toBe(true);
  });
});

describe('ansichtenEntfernen', () => {
  it('entfernt den Wert dieser Veranstaltung; nichts da ist kein Fehler', async () => {
    const { s, p } = ablage();
    await ansichtenSpeichern(p, MODUL, G, [A], 7);
    await ansichtenSpeichern(p, MODUL, G + 1, [B], 7);
    await ansichtenEntfernen(p, MODUL, G);
    expect(await ansichtenLesen(p, MODUL, G)).toEqual({ art: 'keine' });
    expect(await ansichtenLesen(p, MODUL, G + 1)).toMatchObject({ ansichten: [B] });
    await ansichtenEntfernen(p, MODUL, G);
    expect(s.werte).toHaveLength(1);
  });
});
