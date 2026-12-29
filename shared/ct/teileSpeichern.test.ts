import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ModulPort } from './modulDaten';
import { teileSpeichern, type TeileAuftrag } from './teileSpeichern';

/**
 * Der Ablauf „Teile → nachlesen → Kopf → nachlesen → alte weg“ (#1318), je Zweig. Der Nachbau hält die Teile als Werte im
 * Speicher und schreibt JEDEN Aufruf (auch Lesen) in eine Liste.
 */
interface Stand {
  teile: { id: number; stand: string }[];
  kopf: string;
}

function aufbau() {
  const teile = [
    { id: 1, stand: 'alt' },
    { id: 2, stand: 'alt' },
  ];
  const s = { teile, kopf: 'alt', naechste: 10 };
  const log: string[] = [];
  /** Aufruf (z. B. „LESEN 2“, „POST 2“, „DELETE 1“), der scheitert. */
  const kaputt = new Set<string>();
  /** POST meldet Erfolg und legt nichts an. */
  const schluckt = new Set<string>();
  const zaehler: Record<string, number> = {};
  const aufruf = (art: string, ziel?: string) => {
    zaehler[art] = (zaehler[art] ?? 0) + 1;
    const name = `${art} ${ziel ?? zaehler[art]}`;
    log.push(name);
    if (kaputt.has(name)) throw new Error(name);
    return name;
  };
  const port = {
    schreibe: async (pfad: string, a: { method: 'POST' | 'DELETE'; json?: unknown }) => {
      const id = /\/(\d+)$/.exec(pfad)?.[1];
      const name = aufruf(a.method, id);
      if (schluckt.has(name)) return;
      if (a.method === 'POST')
        s.teile.push({ id: s.naechste++, stand: (a.json as { value: string }).value });
      else s.teile = s.teile.filter((t) => t.id !== Number(id));
    },
    istNichtGefunden: () => false,
  } as unknown as ModulPort;
  const frisch = async (): Promise<Stand> => {
    aufruf('LESEN');
    return { teile: s.teile.map((t) => ({ ...t })), kopf: s.kopf };
  };
  const auftrag = (
    mehr: Partial<TeileAuftrag<Stand, { grund: string }>> = {},
  ): TeileAuftrag<Stand, { grund: string }> => ({
    port,
    modul: 7,
    kategorie: 1,
    verweigert: 'nein',
    stand: 'neu',
    werte: ['neu', 'neu'],
    zuerst: { teile: s.teile.map((t) => ({ ...t })), kopf: s.kopf },
    frisch,
    vollstaendig: (f) => f.teile.filter((t) => t.stand === 'neu').length >= 2,
    teileFehlen: () => new Error('Teile fehlen'),
    kopfUmstellen: async () => {
      aufruf('KOPF', 'schreiben');
      s.kopf = 'neu';
      return null;
    },
    kopfPruefen: (f) => {
      if (f.kopf !== 'neu') throw new Error('Kopf nicht übernommen');
      return null;
    },
    teile: (f) => f.teile,
    warnung: 'alter Teil bleibt liegen',
    ...mehr,
  });
  return { s, log, kaputt, schluckt, auftrag };
}

const staende = (s: Stand | { teile: Stand['teile'] }) => s.teile.map((t) => t.stand);

afterEach(() => vi.restoreAllMocks());

describe('teileSpeichern', () => {
  it('Reihenfolge: Teile, lesen, Kopf, lesen, alte Teile – und liefert den zuletzt gelesenen Stand', async () => {
    const a = aufbau();
    const r = await teileSpeichern(a.auftrag());
    expect(a.log).toEqual([
      'POST 1',
      'POST 2',
      'LESEN 1',
      'KOPF schreiben',
      'LESEN 2',
      'DELETE 1',
      'DELETE 2',
    ]);
    expect(r).toMatchObject({ art: 'gespeichert', danach: { kopf: 'neu' } });
    expect(staende(a.s)).toEqual(['neu', 'neu']);
  });

  it('die Teile liegen schon da: nicht noch einmal angelegt, und nie gelöscht', async () => {
    const a = aufbau();
    a.s.teile.push({ id: 3, stand: 'neu' }, { id: 4, stand: 'neu' });
    await teileSpeichern(a.auftrag());
    expect(a.log).toEqual(['LESEN 1', 'KOPF schreiben', 'LESEN 2', 'DELETE 1', 'DELETE 2']);
    expect(staende(a.s)).toEqual(['neu', 'neu']);
  });

  it('zuerst = null: immer angelegt, auch wenn sie schon da sind', async () => {
    const a = aufbau();
    a.s.teile.push({ id: 3, stand: 'neu' }, { id: 4, stand: 'neu' });
    await teileSpeichern(a.auftrag({ zuerst: null }));
    expect(a.log.slice(0, 3)).toEqual(['POST 1', 'POST 2', 'LESEN 1']);
  });

  it('Fehler mitten beim Anlegen: geworfen, Kopf und alte Teile bleiben', async () => {
    const a = aufbau();
    a.kaputt.add('POST 2');
    await expect(teileSpeichern(a.auftrag())).rejects.toThrow('POST 2');
    expect(a.log).toEqual(['POST 1', 'POST 2']);
    expect(a.s.kopf).toBe('alt');
  });

  it('Teile nach dem Nachlesen unvollständig: teileFehlen, Kopf nicht angefasst', async () => {
    const a = aufbau();
    a.schluckt.add('POST 2');
    await expect(teileSpeichern(a.auftrag())).rejects.toThrow('Teile fehlen');
    expect(a.log).toEqual(['POST 1', 'POST 2', 'LESEN 1']);
    expect(a.s.kopf).toBe('alt');
  });

  it('Lesen nach den Teilen scheitert: geworfen, Kopf nicht angefasst', async () => {
    const a = aufbau();
    a.kaputt.add('LESEN 1');
    await expect(teileSpeichern(a.auftrag())).rejects.toThrow('LESEN 1');
    expect(a.log).toEqual(['POST 1', 'POST 2', 'LESEN 1']);
  });

  it('Abweisung vor dem Kopf: Ergebnis an den Aufrufer, kein weiteres Lesen, nichts gelöscht', async () => {
    const a = aufbau();
    const r = await teileSpeichern(
      a.auftrag({ kopfUmstellen: async () => ({ grund: 'gesperrt' }) }),
    );
    expect(r).toEqual({ art: 'abgewiesen', abweisung: { grund: 'gesperrt' } });
    expect(a.log).toEqual(['POST 1', 'POST 2', 'LESEN 1']);
  });

  it('Fehler beim Kopf: geworfen, nichts gelöscht', async () => {
    const a = aufbau();
    a.kaputt.add('KOPF schreiben');
    await expect(teileSpeichern(a.auftrag())).rejects.toThrow('KOPF schreiben');
    expect(a.log.at(-1)).toBe('KOPF schreiben');
    expect(staende(a.s)).toEqual(['alt', 'alt', 'neu', 'neu']);
  });

  it('Lesen nach dem Kopf scheitert: geworfen, nichts gelöscht', async () => {
    const a = aufbau();
    a.kaputt.add('LESEN 2');
    await expect(teileSpeichern(a.auftrag())).rejects.toThrow('LESEN 2');
    expect(staende(a.s)).toEqual(['alt', 'alt', 'neu', 'neu']);
  });

  it('die Prüfung nach dem Kopf wirft (nicht übernommen): nichts gelöscht', async () => {
    const a = aufbau();
    // Der Kopf wird „geschrieben“, steht aber nicht da.
    const auftrag = a.auftrag({ kopfUmstellen: async () => null });
    await expect(teileSpeichern(auftrag)).rejects.toThrow('Kopf nicht übernommen');
    expect(staende(a.s)).toEqual(['alt', 'alt', 'neu', 'neu']);
  });

  it('die Prüfung nach dem Kopf weist ab: Ergebnis an den Aufrufer, nichts gelöscht', async () => {
    const a = aufbau();
    const r = await teileSpeichern(a.auftrag({ kopfPruefen: () => ({ grund: 'weg' }) }));
    expect(r).toEqual({ art: 'abgewiesen', abweisung: { grund: 'weg' } });
    expect(staende(a.s)).toEqual(['alt', 'alt', 'neu', 'neu']);
  });

  it('Aufräumen scheitert: trotzdem gespeichert, die weiteren alten Teile werden versucht', async () => {
    const a = aufbau();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    a.kaputt.add('DELETE 1');
    expect((await teileSpeichern(a.auftrag())).art).toBe('gespeichert');
    expect(a.log.slice(-2)).toEqual(['DELETE 1', 'DELETE 2']);
    expect(warn).toHaveBeenCalledExactlyOnceWith('alter Teil bleibt liegen', 1, expect.any(Error));
    expect(staende(a.s)).toEqual(['alt', 'neu', 'neu']);
  });
});
