import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  LAEUFT_DATEI,
  laufAendern,
  laufAnlegen,
  laufEntfernen,
  laufIdFragen,
  laufLesen,
  laufVerwerfen,
  prozessLebt,
  type Lauf,
} from './laeuft';

let ordner: string;
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'bruecke-laeuft-'));
});
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

const lauf = (id: string, pid = 4242, port = 47817): Lauf => ({
  pid,
  port,
  id,
  version: '1.0.0',
  seit: '2026-12-21T13:00:00.000Z',
});

describe('laeuft.json (A17-6b)', () => {
  it('anlegen ist exklusiv: der zweite bekommt false, der erste bleibt; keine Hilfsdatei bleibt', () => {
    expect(laufAnlegen(ordner, lauf('aaaaaaaaaaaa'))).toBe(true);
    expect(laufAnlegen(ordner, lauf('bbbbbbbbbbbb'))).toBe(false);
    expect(laufLesen(ordner)?.id).toBe('aaaaaaaaaaaa');
    expect(readdirSync(ordner)).toEqual([LAEUFT_DATEI]);
    if (process.platform !== 'win32') {
      expect(statSync(join(ordner, LAEUFT_DATEI)).mode & 0o777).toBe(0o600);
    }
  });

  it('unlesbar oder fehlend ist null', () => {
    expect(laufLesen(ordner)).toBeNull();
    writeFileSync(join(ordner, LAEUFT_DATEI), '{ kaputt');
    expect(laufLesen(ordner)).toBeNull();
    writeFileSync(join(ordner, LAEUFT_DATEI), JSON.stringify({ pid: 'x' }));
    expect(laufLesen(ordner)).toBeNull();
  });

  it('entfernen und ändern nur den eigenen Eintrag', () => {
    laufAnlegen(ordner, lauf('aaaaaaaaaaaa'));
    expect(laufEntfernen(ordner, 'bbbbbbbbbbbb')).toBe(false);
    expect(laufAendern(ordner, lauf('bbbbbbbbbbbb', 1, 1))).toBe(false);
    expect(laufLesen(ordner)).toEqual(lauf('aaaaaaaaaaaa'));
    expect(laufAendern(ordner, lauf('aaaaaaaaaaaa', 4242, 50000))).toBe(true);
    expect(laufLesen(ordner)?.port).toBe(50000);
    expect(laufEntfernen(ordner, 'aaaaaaaaaaaa')).toBe(true);
    expect(readdirSync(ordner)).toEqual([]);
  });

  it('verwerfen nur, wenn noch derselbe (tote) Eintrag dasteht – auch einen unlesbaren', () => {
    laufAnlegen(ordner, lauf('neuerneuer12'));
    laufVerwerfen(ordner, 'altaltaltalt');
    expect(laufLesen(ordner)?.id).toBe('neuerneuer12');
    laufVerwerfen(ordner, 'neuerneuer12');
    expect(laufLesen(ordner)).toBeNull();
    writeFileSync(join(ordner, LAEUFT_DATEI), '{ kaputt');
    laufVerwerfen(ordner, null);
    expect(readdirSync(ordner)).toEqual([]);
  });

  it('prozessLebt: der eigene ja, ein sicher freier nein', () => {
    expect(prozessLebt(process.pid)).toBe(true);
    expect(prozessLebt(2 ** 22 + 12345)).toBe(false);
  });

  it('laufIdFragen: nur eine JSON-Antwort mit Kennung zählt', async () => {
    const holen = (antwort: Response | Error) =>
      (async () => {
        if (antwort instanceof Error) throw antwort;
        return antwort;
      }) as unknown as typeof fetch;
    expect(await laufIdFragen(1, holen(Response.json({ id: 'abc' })))).toBe('abc');
    expect(await laufIdFragen(1, holen(Response.json({ id: 7 })))).toBeNull();
    expect(await laufIdFragen(1, holen(new Response('x', { status: 404 })))).toBeNull();
    expect(await laufIdFragen(1, holen(new Response('kein json')))).toBeNull();
    expect(await laufIdFragen(1, holen(new TypeError('fetch failed')))).toBeNull();
  });
});
