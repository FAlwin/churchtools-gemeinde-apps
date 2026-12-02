import { describe, expect, it } from 'vitest';
import {
  darfTerminAendern,
  INFOS_MAX,
  INFOS_NICHT_ANGEKOMMEN,
  infosAus,
  infosSpeichern,
  type TerminInfosPort,
} from './terminInfos';
import type { SchreibAuftrag } from './schreibKern';

class Fehler extends Error {
  constructor(
    readonly status: number,
    meldung: string,
  ) {
    super(meldung);
  }
}

/**
 * Ein Termin in ChurchTools, nachgebaut wie gemessen (02.12.2026, CT 3.139.1): `PATCH /events/{id}` ändert **nur, was
 * im Rumpf steht** (`description`: `null` leert); `isCanceled` und `adminIds` bleiben, wenn sie fehlen. `PUT` gibt es nicht
 * mehr – es antwortet wie veraltet mit einem Fehler.
 */
class CtTermin implements TerminInfosPort {
  description: string | null = null;
  isCanceled = false;
  adminIds = [1];
  schreiben: SchreibAuftrag[] = [];
  pfade: string[] = [];
  /** Schreiben meldet Erfolg, übernimmt aber nichts. */
  stumm = false;
  termin(): Promise<{ description?: unknown }> {
    const d = {
      description: this.description,
      isCanceled: this.isCanceled,
      adminIds: this.adminIds,
    };
    return Promise.resolve(d);
  }
  schreibe(pfad: string, a: SchreibAuftrag): Promise<unknown> {
    this.pfade.push(pfad);
    this.schreiben.push(a);
    if (a.method !== 'PATCH')
      return Promise.reject(new Fehler(405, 'PUT /events/{id} ist veraltet'));
    if (this.stumm) return Promise.resolve(null);
    const json = a.json as {
      description?: string | null;
      isCanceled?: boolean;
      adminIds?: number[];
    };
    if ('description' in json) this.description = json.description ?? null;
    if (json.isCanceled !== undefined) this.isCanceled = json.isCanceled;
    if (json.adminIds) this.adminIds = json.adminIds;
    return Promise.resolve(null);
  }
  fehler(status: number, meldung: string): Error {
    return new Fehler(status, meldung);
  }
}

describe('infosAus', () => {
  it('Text oder leer', () => {
    expect(infosAus({ description: 'Abendmahl' })).toBe('Abendmahl');
    expect(infosAus({ description: null })).toBe('');
    expect(infosAus({})).toBe('');
    expect(infosAus(null)).toBe('');
    expect(infosAus({ description: 5 })).toBe('');
  });
});

describe('infosSpeichern', () => {
  it('schreibt per PATCH an /events/{id} genau { description } – ohne isCanceled, die Absage bleibt', async () => {
    const ct = new CtTermin();
    ct.isCanceled = true;
    const r = await infosSpeichern(ct, 222, 'Zeile 1\nZeile 2 äöü', '');
    expect(r).toEqual({ ok: true, text: 'Zeile 1\nZeile 2 äöü' });
    expect(ct.schreiben).toHaveLength(1);
    expect(ct.pfade).toEqual(['/events/222']);
    expect(ct.schreiben[0].method).toBe('PATCH');
    expect(ct.schreiben[0].json).toEqual({ description: 'Zeile 1\nZeile 2 äöü' });
    expect(ct.schreiben[0].json).not.toHaveProperty('isCanceled');
    expect(ct.isCanceled).toBe(true);
    // Die Admins schickt der Dienstplaner nicht mit (ändern bräuchte „edit masterdata“) – sie bleiben.
    expect(ct.schreiben[0].json).not.toHaveProperty('adminIds');
    expect(ct.adminIds).toEqual([1]);
  });

  it('leer oder nur Leerraum leert das Feld (null) – wie ChurchTools es speichert', async () => {
    const ct = new CtTermin();
    ct.description = 'alt';
    expect(await infosSpeichern(ct, 222, '  \n ', 'alt')).toEqual({ ok: true, text: '' });
    expect(ct.schreiben[0].json).toEqual({ description: null });
    expect(ct.description).toBeNull();
  });

  it('mehr als 4000 Zeichen: Fehler 400, nichts geschrieben', async () => {
    const ct = new CtTermin();
    await expect(infosSpeichern(ct, 222, 'x'.repeat(INFOS_MAX + 1), '')).rejects.toMatchObject({
      status: 400,
    });
    expect(ct.schreiben).toHaveLength(0);
    await expect(infosSpeichern(ct, 222, 'x'.repeat(INFOS_MAX), '')).resolves.toMatchObject({
      ok: true,
    });
  });

  it('jemand hat inzwischen anders gespeichert: kein Schreiben, der neue Text kommt zurück – mit „trotzdem“ wird geschrieben', async () => {
    const ct = new CtTermin();
    ct.description = 'von David';
    expect(await infosSpeichern(ct, 222, 'meins', 'alt')).toEqual({
      ok: false,
      aktuell: 'von David',
    });
    expect(ct.schreiben).toHaveLength(0);
    expect(await infosSpeichern(ct, 222, 'meins', 'alt', true)).toEqual({
      ok: true,
      text: 'meins',
    });
  });

  it('steht dort schon genau mein Text, ist das kein Konflikt', async () => {
    const ct = new CtTermin();
    ct.description = 'meins';
    expect(await infosSpeichern(ct, 222, 'meins', 'alt')).toEqual({ ok: true, text: 'meins' });
  });

  it('gemeldet, aber nicht übernommen → Fehler 502 („nicht angekommen“), kein zweites Schreiben', async () => {
    const ct = new CtTermin();
    ct.stumm = true;
    await expect(infosSpeichern(ct, 222, 'neu', '')).rejects.toMatchObject({
      status: 502,
      message: INFOS_NICHT_ANGEKOMMEN,
    });
    expect(ct.schreiben).toHaveLength(1);
  });

  it('verweigert-Meldung für den Schreiber', async () => {
    const ct = new CtTermin();
    await infosSpeichern(ct, 222, 'x', '');
    expect(ct.schreiben[0].verweigert).toMatch(/nicht, die Infos dieses Termins zu ändern/);
  });
});

describe('darfTerminAendern – gemessen 02.11.2026 mit Spike', () => {
  const termin = (kalenderId: number | null, terminAdminIds: number[] = []) => ({
    kalenderId,
    terminAdminIds,
  });
  it('„edit events“ für den Kalender des Termins', () => {
    expect(darfTerminAendern({ isAdmin: false, terminKalender: [3] }, termin(3), 19)).toBe(true);
    expect(darfTerminAendern({ isAdmin: false, terminKalender: [3] }, termin(2), 19)).toBe(false);
  });
  it('Admin dieses Termins – auch ohne das Recht', () => {
    expect(darfTerminAendern({ isAdmin: false, terminKalender: [3] }, termin(2, [19]), 19)).toBe(
      true,
    );
    expect(darfTerminAendern({ isAdmin: false, terminKalender: [] }, termin(2, [19]), null)).toBe(
      false,
    );
  });
  it('Admin oder Recht für alle Kalender', () => {
    expect(darfTerminAendern({ isAdmin: true, terminKalender: [] }, termin(2), 1)).toBe(true);
    expect(darfTerminAendern({ isAdmin: false, terminKalender: null }, termin(2), 1)).toBe(true);
  });
});
