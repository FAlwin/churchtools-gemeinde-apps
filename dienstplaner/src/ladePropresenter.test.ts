import { beforeEach, describe, expect, it, vi } from 'vitest';
import { auftragText, auftragVon, PP_KATEGORIE } from '@shared/propresenter/ablage';
import type { Wert } from '@shared/ct/modulDaten';

/** Ein ChurchTools-Speicher im Speicher: Kategorien des Moduls 16, Werte je Kategorie – wie gemessen (POST/PUT/DELETE). */
const ct = vi.hoisted(() => {
  const s = {
    kategorien: [] as { id: number; shorty: string }[],
    werte: new Map<number, { id: number; dataCategoryId: number; value: string }[]>(),
    naechste: 1,
    /** Schreiben kommt nicht an (ChurchTools meldet Erfolg, nachgelesen steht nichts). */
    verschlucken: false,
    schreibAufrufe: [] as string[],
  };
  const port = {
    kuerzel: () => 'dienstplaner',
    daten: (pfad: string) => {
      if (pfad === '/custommodules/16/customdatacategories') return Promise.resolve(s.kategorien);
      const m = /customdatacategories\/(\d+)\/customdatavalues$/.exec(pfad);
      return Promise.resolve(m ? [...(s.werte.get(Number(m[1])) ?? [])] : null);
    },
    schreibe: (pfad: string, a: { method: string; json?: { value?: string } }) => {
      s.schreibAufrufe.push(`${a.method} ${pfad}`);
      if (s.verschlucken) return Promise.resolve();
      const m = /customdatacategories\/(\d+)\/customdatavalues(?:\/(\d+))?$/.exec(pfad)!;
      const liste = s.werte.get(Number(m[1]))!;
      if (a.method === 'POST')
        liste.push({ id: s.naechste++, dataCategoryId: Number(m[1]), value: a.json!.value! });
      const i = liste.findIndex((w) => w.id === Number(m[2]));
      if (a.method === 'PUT') liste[i] = { ...liste[i], value: a.json!.value! };
      if (a.method === 'DELETE') liste.splice(i, 1);
      return Promise.resolve();
    },
    fehler: (status: number, m: string) => Object.assign(new Error(m), { status }),
    istKeinRecht: () => false,
    istNichtGefunden: () => false,
  };
  return { s, port };
});
vi.mock('./ladeEntwuerfe', () => ({ port: ct.port, modulId: () => Promise.resolve(16) }));

import {
  ladePpAblage,
  ppAuftragGeben,
  ppAuftragZuruecknehmen,
  _vergissPpKategorie,
} from './ladePropresenter';

const ICH = { personId: 1, name: 'Alwin' };
const werte = (): Wert[] => ct.s.werte.get(148) ?? [];
const einrichten = () => {
  ct.s.kategorien.push({ id: 148, shorty: PP_KATEGORIE.kuerzel });
  ct.s.werte.set(148, []);
};

beforeEach(() => {
  ct.s.kategorien = [{ id: 43, shorty: 'dienstplaner-einstellungen' }];
  ct.s.werte = new Map([[43, []]]);
  ct.s.verschlucken = false;
  ct.s.schreibAufrufe = [];
  _vergissPpKategorie();
});

describe('ladePpAblage', () => {
  it('ohne Kategorie: nicht eingerichtet – und später angelegt, wird sie gefunden', async () => {
    expect(await ladePpAblage()).toMatchObject({ kategorie: null, werte: [] });
    einrichten();
    expect((await ladePpAblage()).kategorie).toBe(148);
  });

  it('ein Lesefehler wird geworfen, nie „nicht eingerichtet“', async () => {
    einrichten();
    const daten = vi.spyOn(ct.port, 'daten').mockRejectedValueOnce(new Error('503'));
    await expect(ladePpAblage()).rejects.toThrow('503');
    daten.mockRestore();
  });
});

describe('ppAuftragGeben', () => {
  it('legt die Kategorie nie an', async () => {
    await expect(ppAuftragGeben(397, ICH)).rejects.toThrow('Ablage „Dienstplaner: ProPresenter“');
    expect(ct.s.kategorien.map((k) => k.shorty)).not.toContain(PP_KATEGORIE.kuerzel);
    expect(ct.s.schreibAufrufe).toEqual([]);
  });

  it('ohne Auftrag: anlegen, nachgelesen steht er da', async () => {
    einrichten();
    const r = await ppAuftragGeben(397, ICH, () => 'neu-1');
    expect(ct.s.schreibAufrufe).toEqual([
      'POST /custommodules/16/customdatacategories/148/customdatavalues',
    ]);
    expect(auftragVon(r.werte, 397)?.auftrag).toMatchObject({ id: 'neu-1', wer: ICH });
  });

  it('mit Auftrag: denselben Wert ändern (ein Wert je Termin), neue ID', async () => {
    einrichten();
    werte().push({
      id: 77,
      dataCategoryId: 148,
      value: auftragText({ terminId: 397, id: 'alt', wer: ICH, zeit: 1 }),
    });
    await ppAuftragGeben(397, ICH, () => 'neu-2');
    expect(ct.s.schreibAufrufe).toEqual([
      'PUT /custommodules/16/customdatacategories/148/customdatavalues/77',
    ]);
    expect(werte()).toHaveLength(1);
    expect(auftragVon(werte(), 397)?.auftrag.id).toBe('neu-2');
  });

  it('der Auftrag eines anderen Termins bleibt unberührt', async () => {
    einrichten();
    werte().push({
      id: 5,
      dataCategoryId: 148,
      value: auftragText({ terminId: 1, id: 'x', wer: ICH, zeit: 1 }),
    });
    await ppAuftragGeben(397, ICH, () => 'neu');
    expect(auftragVon(werte(), 1)?.auftrag.id).toBe('x');
  });

  it('nachgelesen nicht da: Fehler „nicht übernommen“, kein zweiter Versuch', async () => {
    einrichten();
    ct.s.verschlucken = true;
    await expect(ppAuftragGeben(397, ICH)).rejects.toThrow('nicht übernommen');
    expect(ct.s.schreibAufrufe).toHaveLength(1);
  });
});

describe('ppAuftragZuruecknehmen', () => {
  it('löscht jeden Auftrag dieses Termins und liest nach', async () => {
    einrichten();
    for (const [i, t] of [397, 397, 1].entries())
      werte().push({
        id: 10 + i,
        dataCategoryId: 148,
        value: auftragText({ terminId: t, id: `a${i}`, wer: ICH, zeit: i }),
      });
    const r = await ppAuftragZuruecknehmen(397);
    expect(auftragVon(r.werte, 397)).toBeNull();
    expect(auftragVon(r.werte, 1)?.auftrag.id).toBe('a2');
  });

  it('nachgelesen noch da: Fehler', async () => {
    einrichten();
    werte().push({
      id: 10,
      dataCategoryId: 148,
      value: auftragText({ terminId: 397, id: 'a', wer: ICH, zeit: 1 }),
    });
    ct.s.verschlucken = true;
    await expect(ppAuftragZuruecknehmen(397)).rejects.toThrow('nicht übernommen');
  });
});
