// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { SCHRIFT_MAX_BYTES, blobBytes, istWoff2, schriftPruefen } from './schriftPruefen';

const WOFF2 = [0x77, 0x4f, 0x46, 0x32]; // „wOF2“
const datei = (name: string, bytes: number[] | Uint8Array, type = '') =>
  new File([new Uint8Array(bytes)], name, { type });

describe('schriftPruefen', () => {
  it('eine echte WOFF2-Datei geht durch – auch ohne `File.type` (bei WOFF2 oft leer) und mit großgeschriebener Endung', async () => {
    await expect(schriftPruefen(datei('a.woff2', [...WOFF2, 1, 2, 3]))).resolves.toBeUndefined();
    await expect(
      schriftPruefen(datei('A.WOFF2', [...WOFF2, 1], 'font/woff2')),
    ).resolves.toBeUndefined();
  });

  it('falsche Endung (z. B. .ttf): klare Meldung', async () => {
    const e = await schriftPruefen(datei('x.ttf', [...WOFF2, 1])).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).message).toBe(
      '„x.ttf“ ist keine WOFF2-Datei. Wandle die Schrift vorher in WOFF2 um.',
    );
  });

  it('über 1 MB: klare Meldung – genau 1 MB ist noch erlaubt', async () => {
    const gross = datei('x.woff2', new Uint8Array(SCHRIFT_MAX_BYTES + 1).fill(1));
    const e = await schriftPruefen(gross).catch((x: unknown) => x);
    expect((e as ApiError).message).toBe('„x.woff2“ ist größer als 1 MB.');
    expect((e as ApiError).status).toBe(413);
    const genau = new Uint8Array(SCHRIFT_MAX_BYTES);
    genau.set(WOFF2);
    await expect(schriftPruefen(datei('x.woff2', genau))).resolves.toBeUndefined();
  });

  it('Endung stimmt, Inhalt nicht (umbenannte Datei, leere Datei): keine WOFF2-Kennung → Meldung', async () => {
    for (const bytes of [
      [0x00, 0x01, 0x00, 0x00, 5],
      [],
      [0x77, 0x4f, 0x46],
      [0x77, 0x4f, 0x46, 0x46, 1],
    ]) {
      const e = await schriftPruefen(datei('x.woff2', bytes)).catch((x: unknown) => x);
      expect(e, JSON.stringify(bytes)).toBeInstanceOf(ApiError);
      expect((e as ApiError).message).toMatch(/keine WOFF2-Datei/);
    }
  });

  it('blobBytes liest über FileReader (die Testumgebung hat kein Blob.arrayBuffer); istWoff2 prüft die ersten vier Bytes', async () => {
    expect(await blobBytes(new Blob([new Uint8Array([1, 2, 3])]))).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect(istWoff2(new Uint8Array(WOFF2))).toBe(true);
    expect(istWoff2(new Uint8Array([0x77, 0x4f, 0x46]))).toBe(false);
  });
});
