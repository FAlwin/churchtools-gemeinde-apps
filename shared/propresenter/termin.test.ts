import { describe, expect, it } from 'vitest';
import {
  HOECHSTENS_ABLAEUFE,
  playlistName,
  TERMIN_NACHLAUF_MS,
  terminKandidaten,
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
