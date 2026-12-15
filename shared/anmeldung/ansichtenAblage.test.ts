import { beforeEach, describe, expect, it } from 'vitest';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import { KAT, MODUL, speicher } from '../dienstplan/entwuerfe.testutil';
import { Fehler } from '../dienstplan/einteilen.testutil';
import type { VersionPort } from '../ct/versionierterWert';
import type { EigeneAnsicht } from './formular';
import {
  ANSICHTEN_KATEGORIE,
  ansichtenAblageSichern,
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

/**
 * **Rechte (E129)** gegen das nachgestellte ChurchTools (`FalschesCt`, wie bei den Vorlagen): die Nummern der Rechte aus den
 * Definitionen der Attrappe, nicht abgeschrieben.
 */
describe('ansichtenAblageSichern (Admin)', () => {
  const recht = (key: string) => ANMELDUNGEN_RECHTE.find((r) => r.key === key)!.authId;
  const SEHEN = recht('view');
  const VIER = [
    recht('view custom category'),
    recht('view custom data'),
    recht('create custom data'),
    recht('edit custom data'),
  ].sort();
  let ct: FalschesCt;
  beforeEach(() => {
    ct = new FalschesCt();
  });
  const sichern = () => ansichtenAblageSichern(ct.port, ct.modulPort, 'nicht eingerichtet');
  const nur = (l: { authId: number; dataId: number | null }[], k: number) =>
    l
      .filter((r) => r.dataId === k)
      .map((r) => r.authId)
      .sort();

  it('legt die Kategorie an; jeder Träger von „Anmeldungen sehen“ bekommt genau sehen, Daten sehen, anlegen, ändern', async () => {
    for (const z of ['status:2', 'group_role:91', 'person:1'])
      ct.rechteAn.set(z, [{ authId: SEHEN, dataId: null }]);
    const { kategorie } = await sichern();
    const k = ct.kategorien.find((x) => x.shorty === ANSICHTEN_KATEGORIE.kuerzel)!;
    expect(k.id).toBe(kategorie);
    expect(k.name).toBe('Ansichten der Anmeldelisten');
    for (const z of ['status:2', 'group_role:91', 'person:1'])
      expect(nur(ct.rechteAn.get(z) ?? [], kategorie), z).toEqual(VIER);
    // Löschen wird nicht vergeben (ChurchTools lässt es mit „ändern“ trotzdem zu, gemessen 14.12.2026).
    expect(VIER).not.toContain(recht('delete custom data'));
    expect(ct.schreibende('DELETE')).toEqual([]);
  });

  it('nur ergänzen: zweiter Lauf schreibt nichts, fremde Rechte bleiben, keine zweite Kategorie', async () => {
    ct.rechteAn.set('person:1', [
      { authId: SEHEN, dataId: null },
      { authId: 99, dataId: 5 },
    ]);
    await sichern();
    ct.aufrufe = [];
    await sichern();
    expect(ct.aufrufe).toEqual([]);
    expect(ct.rechteAn.get('person:1')).toContainEqual({ authId: 99, dataId: 5 });
    expect(ct.kategorien.filter((k) => k.shorty === ANSICHTEN_KATEGORIE.kuerzel)).toHaveLength(1);
  });
});
