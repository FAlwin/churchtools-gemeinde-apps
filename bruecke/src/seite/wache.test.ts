import { describe, expect, it } from 'vitest';
import { wache, type AnfrageKopf } from './wache';

const PORT = 47817;
const LESEN: AnfrageKopf = { methode: 'GET', host: `127.0.0.1:${PORT}` };
const SCHREIBEN: AnfrageKopf = {
  methode: 'POST',
  host: `127.0.0.1:${PORT}`,
  origin: `http://127.0.0.1:${PORT}`,
  secFetchSite: 'same-origin',
  inhalt: 'application/json',
};

describe('wache – Host (gegen DNS-Rebinding)', () => {
  it('127.0.0.1 und localhost mit dem eigenen Port sind erlaubt', () => {
    expect(wache(LESEN, PORT).ok).toBe(true);
    expect(wache({ ...LESEN, host: `localhost:${PORT}` }, PORT).ok).toBe(true);
    expect(wache({ ...LESEN, host: `LOCALHOST:${PORT}` }, PORT).ok).toBe(true);
  });

  it('ein fremder Name, ein anderer Port oder gar kein Host werden abgewiesen (403)', () => {
    for (const host of [`boese.example:${PORT}`, `127.0.0.1:${PORT + 1}`, '127.0.0.1', undefined]) {
      expect(wache({ ...LESEN, host }, PORT)).toMatchObject({ ok: false, status: 403 });
    }
  });

  it('gilt auch für schreibende Anfragen', () => {
    expect(wache({ ...SCHREIBEN, host: `boese.example:${PORT}` }, PORT)).toMatchObject({
      ok: false,
      status: 403,
    });
  });
});

describe('wache – schreibende Anfragen nur von der Seite selbst', () => {
  it('passender Origin, same-origin und JSON gehen durch', () => {
    expect(wache(SCHREIBEN, PORT).ok).toBe(true);
    expect(
      wache(
        {
          ...SCHREIBEN,
          origin: `http://localhost:${PORT}`,
          inhalt: 'application/json; charset=utf-8',
        },
        PORT,
      ).ok,
    ).toBe(true);
  });

  it('ohne Origin gilt sie als fremd', () => {
    expect(wache({ ...SCHREIBEN, origin: undefined }, PORT)).toMatchObject({
      ok: false,
      status: 403,
    });
  });

  it('ein fremder Origin wird abgewiesen – auch https oder ein anderer Port', () => {
    for (const origin of [
      'https://boese.example',
      `https://127.0.0.1:${PORT}`,
      `http://127.0.0.1:${PORT + 1}`,
      'null',
    ]) {
      expect(wache({ ...SCHREIBEN, origin }, PORT)).toMatchObject({ ok: false, status: 403 });
    }
  });

  it('meldet der Browser cross-site oder same-site, wird abgewiesen; fehlt der Kopf, entscheidet der Origin', () => {
    expect(wache({ ...SCHREIBEN, secFetchSite: 'cross-site' }, PORT)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(wache({ ...SCHREIBEN, secFetchSite: 'same-site' }, PORT)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(wache({ ...SCHREIBEN, secFetchSite: undefined }, PORT).ok).toBe(true);
  });

  it('nur JSON – ein Formular (urlencoded, multipart, text/plain) wird abgewiesen (415)', () => {
    for (const inhalt of [
      'application/x-www-form-urlencoded',
      'multipart/form-data; boundary=x',
      'text/plain',
      undefined,
    ]) {
      expect(wache({ ...SCHREIBEN, inhalt }, PORT)).toMatchObject({ ok: false, status: 415 });
    }
  });

  it('jede andere Methode zählt als schreibend', () => {
    expect(wache({ ...SCHREIBEN, methode: 'DELETE', origin: undefined }, PORT)).toMatchObject({
      ok: false,
      status: 403,
    });
    expect(wache({ ...LESEN, methode: 'HEAD' }, PORT).ok).toBe(true);
  });
});
