import { describe, expect, it } from 'vitest';
import {
  HOECHSTENS_ABLAEUFE,
  playlistName,
  TERMIN_NACHLAUF_MS,
  terminKandidaten,
  terminSuchen,
  terminWahl,
  terminZeitraum,
} from './termin';

const t = (id: number, start: string, ende: string) => ({ id, startDate: start, endDate: ende });
const A = t(400, '2026-12-08T15:00:00Z', '2026-12-08T15:10:00Z'); // „Wechsel A“ (§13 f)
const B = t(403, '2026-12-08T16:30:00Z', '2026-12-08T16:45:00Z'); // „Wechsel B“
const C = t(410, '2026-12-13T09:00:00Z', '2026-12-13T11:00:00Z');
const D = t(420, '2026-12-20T09:00:00Z', '2026-12-20T11:00:00Z');
const ms = (iso: string) => Date.parse(iso);

describe('terminZeitraum', () => {
  it('gestern bis in zwei Wochen', () => {
    expect(terminZeitraum('2026-12-31')).toEqual({ von: '2026-12-30', bis: '2027-01-14' });
  });
});

describe('terminKandidaten', () => {
  it('ein Termin gilt bis eine Stunde nach seinem Ende (gemessen: Wechsel um Ende A + 1 h)', () => {
    const ende = ms(A.endDate);
    expect(terminKandidaten([B, A], ende + TERMIN_NACHLAUF_MS - 1).map((x) => x.id)).toEqual([
      400, 403,
    ]);
    expect(terminKandidaten([B, A], ende + TERMIN_NACHLAUF_MS).map((x) => x.id)).toEqual([403]);
  });

  it('nach Beginn sortiert, höchstens drei', () => {
    const k = terminKandidaten([D, C, B, A], ms('2026-12-08T12:00:00Z'));
    expect(k.map((x) => x.id)).toEqual([400, 403, 410]);
    expect(k).toHaveLength(HOECHSTENS_ABLAEUFE);
  });

  it('fester Termin (nur zum Testen): nur dieser, auch wenn vorbei', () => {
    expect(terminKandidaten([A, B, C], ms('2027-01-01T00:00:00Z'), 400).map((x) => x.id)).toEqual([
      400,
    ]);
  });
});

describe('terminWahl', () => {
  it('der erste mit Ablauf', () => {
    expect(terminWahl([A, B, C], (id) => id !== 400)?.id).toBe(403);
  });

  it('einer mit laufender Live-Ansicht geht vor', () => {
    expect(terminWahl([A, B, C], () => true, new Set([410]))?.id).toBe(410);
  });

  it('Live läuft, aber ohne Ablauf: zählt nicht', () => {
    expect(terminWahl([A, B], (id) => id === 403, new Set([400]))?.id).toBe(403);
  });

  it('keiner mit Ablauf: null', () => {
    expect(terminWahl([A, B], () => false)).toBeNull();
  });
});

describe('playlistName – Datum, bei zwei Terminen am Tag mit Uhrzeit', () => {
  const ZZ = 'Europe/Berlin';
  const morgen = { id: 1, startDate: '2026-12-13T09:00:00Z' };
  const abend = { id: 2, startDate: '2026-12-13T18:00:00Z' };
  const naechste = { id: 3, startDate: '2026-12-20T09:00:00Z' };

  it('allein am Tag: nur das Datum', () => {
    expect(playlistName(morgen, [morgen, naechste], ZZ)).toBe('13.12.2026');
  });

  it('zwei Termine mit Ablauf am selben Tag: Datum + Uhrzeit in der Uhr der Gemeinde', () => {
    expect(playlistName(morgen, [morgen, abend], ZZ)).toBe('13.12.2026 10:00');
    expect(playlistName(abend, [morgen, abend], ZZ)).toBe('13.12.2026 19:00');
  });

  it('der Tag zählt in der Uhr der Gemeinde, nicht in UTC', () => {
    const nachMitternacht = { id: 4, startDate: '2026-12-12T23:30:00Z' };
    expect(playlistName(nachMitternacht, [nachMitternacht, morgen], ZZ)).toBe('13.12.2026 00:30');
    expect(playlistName(morgen, [morgen, nachMitternacht], ZZ)).toBe('13.12.2026 10:00');
  });
});

describe('terminSuchen', () => {
  const punkt = (id: number) => ({ id, title: `P${id}`, duration: 60 });
  const ablaufMit = (id: number, n: number) => ({
    id,
    items: Array.from({ length: n }, (_, i) => punkt(i + 1)),
  });
  const keineLive = () => Promise.resolve(null);

  it('nimmt den ersten mit Punkten – ohne Ablauf, leer oder ohne Recht (null) zählen nicht', async () => {
    const abl = new Map([
      [A.id, null],
      [B.id, ablaufMit(9, 0)],
      [C.id, ablaufMit(7, 2)],
    ]);
    const r = await terminSuchen(
      [A, B, C],
      (k) => Promise.resolve(abl.get(k.id) ?? null),
      keineLive,
    );
    expect(r?.termin.id).toBe(C.id);
    expect(r?.ablauf.id).toBe(7);
  });

  it('ein Termin mit laufender Live-Ansicht geht vor – Stelle 1…n, nicht 0 und nicht das Ende', async () => {
    const stelle = new Map([
      [C.id, 3], // Ende bei zwei Punkten
      [D.id, 2],
    ]);
    const r = await terminSuchen(
      [C, D],
      (k) => Promise.resolve(ablaufMit(k.id, 2)),
      (k) => Promise.resolve(stelle.get(k.id) ?? null),
    );
    expect(r?.termin.id).toBe(D.id);
  });

  it('fragt die Live-Stelle nur bei Abläufen mit Punkten und ID', async () => {
    const gefragt: number[] = [];
    await terminSuchen(
      [A, B, C],
      (k) =>
        Promise.resolve(
          k.id === A.id ? null : k.id === B.id ? { items: [punkt(1)] } : ablaufMit(5, 1),
        ),
      (k) => (gefragt.push(k.id), Promise.resolve(null)),
    );
    expect(gefragt).toEqual([C.id]);
  });

  it('ohne einen Ablauf: null', async () => {
    expect(await terminSuchen([A], () => Promise.resolve(null), keineLive)).toBeNull();
  });

  it('ein Lesefehler ist kein „kein Termin“ – er geht durch', async () => {
    await expect(
      terminSuchen([A], () => Promise.reject(new Error('Netz')), keineLive),
    ).rejects.toThrow('Netz');
  });
});
