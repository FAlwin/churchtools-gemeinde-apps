// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { schriftHochladen } from './bildablage';

// Der Anschluss an ChurchTools: `ctDaten` liest die Dateiliste, `ctHochladen` lädt hoch – hier Nachbauten, die mitzählen.
const ct = vi.hoisted(() => ({ daten: vi.fn(), hochladen: vi.fn(), anfrage: vi.fn() }));
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDaten: ct.daten,
  ctHochladen: ct.hochladen,
  ctAnfrage: ct.anfrage,
}));

const ABLAGE = { art: 'website-bilder' as const, fassung: 1 as const, kategorie: 951, seite: 's1' };
const WOFF2 = [0x77, 0x4f, 0x46, 0x32, 1, 2];
const eintrag = (id: number, name: string) => ({
  id,
  name,
  fileUrl: `https://ct.example/?id=${id}`,
  size: 10,
  meta: { createdDate: '2026-12-11T10:00:00Z' },
});

beforeEach(() => {
  ct.daten.mockReset();
  ct.hochladen.mockReset();
});

describe('schriftHochladen – die Prüfung steht VOR allem, was ChurchTools sieht', () => {
  it.each([
    ['falsche Endung', new File([new Uint8Array(WOFF2)], 'x.ttf'), /keine WOFF2-Datei/],
    ['über 1 MB', new File([new Uint8Array(1_048_577).fill(1)], 'x.woff2'), /größer als 1 MB/],
    ['falsche Kennung', new File([new Uint8Array([1, 2, 3, 4])], 'x.woff2'), /keine WOFF2-Datei/],
  ])('%s: Meldung, und es wird weder gelesen noch hochgeladen', async (_was, datei, meldung) => {
    const e = await schriftHochladen(ABLAGE, datei).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).message).toMatch(meldung);
    expect(ct.hochladen).not.toHaveBeenCalled();
    expect(ct.daten).not.toHaveBeenCalled();
  });

  it('eine gültige Datei: hochladen, nachlesen, die neue Schrift finden – Bilder und Schriften aus DEMSELBEN Nachlesen', async () => {
    const bild = {
      id: 5,
      name: 'a.jpg',
      imageUrl: `https://ct.example/images/5/${'00000005'.repeat(4)}`,
      fileUrl: 'https://ct.example/?id=5',
    };
    const liste: unknown[] = [bild];
    ct.daten.mockImplementation(async () => structuredClone(liste));
    ct.hochladen.mockImplementation(async () => {
      liste.push(eintrag(77, 'Meine.woff2'));
      return { data: [{ id: 77 }] };
    });
    const r = await schriftHochladen(ABLAGE, new File([new Uint8Array(WOFF2)], 'Meine.woff2'));
    expect(r.neu).toMatchObject({ dateiId: 77, name: 'Meine.woff2' });
    expect(r.schriften.map((s) => s.name)).toEqual(['Meine.woff2']);
    expect(r.bilder.map((b) => b.name)).toEqual(['a.jpg']);
    expect(ct.daten).toHaveBeenCalledTimes(2); // vorher und nachher – nicht ein drittes Mal für die Bilder
    expect(ct.hochladen).toHaveBeenCalledTimes(1);
  });
});
