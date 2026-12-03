import { describe, it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';

/**
 * `POST /api/songs/:songId/arrangements/:arrangementId/songselect/chordsheet` (#1223) – der Controller prüft die
 * Eingabe und reicht sie durch; die Regeln stehen im Kern (`akkordblattAusSongSelect`, Tests in
 * `shared/ct/songselect.test.ts` und `arrangementFileVerwaltung.test.ts`). Hier: nur Tonarten, die `files/ccli`
 * kennt, nur eine oder zwei Spalten – und bei ungültiger Eingabe geht **nichts** an ChurchTools.
 */
vi.mock('../services/setlistBuilder.js', () => ({
  holeAkkordblattAusSongSelect: vi.fn().mockResolvedValue([{ fileId: 9, name: 'Treu - E.pdf' }]),
  holeChordProAusSongSelect: vi.fn(),
}));
vi.mock('../utils/ctCookie.js', () => ({ ctCookie: () => 'cookie' }));

const { postSongSelectChordSheet, postSongSelectChordPro } =
  await import('./songSelectController.js');
const dienst = await import('../services/setlistBuilder.js');

const anfrage = (body: unknown) =>
  ({ params: { songId: '12', arrangementId: '500' }, body }) as unknown as Request;
const GUT = { songNumber: 4328979, key: 'E', columns: 2 };

describe('POST …/songselect/chordsheet', () => {
  it('reicht Lied, Arrangement, Nummer, Tonart und Spalten durch und liefert die frische Liste', async () => {
    const json = vi.fn();
    await postSongSelectChordSheet(anfrage(GUT), { json } as unknown as Response);
    expect(vi.mocked(dienst.holeAkkordblattAusSongSelect)).toHaveBeenCalledWith('cookie', {
      songId: 12,
      arrangementId: 500,
      songNumber: 4328979,
      key: 'E',
      columns: 2,
    });
    expect(json).toHaveBeenCalledWith([{ fileId: 9, name: 'Treu - E.pdf' }]);
  });

  for (const [name, body] of [
    ['eine Tonart, die SongSelect nicht kennt („H“)', { ...GUT, key: 'H' }],
    ['ohne Tonart', { songNumber: 4328979, columns: 1 }],
    ['drei Spalten', { ...GUT, columns: 3 }],
    ['Spalten als Text', { ...GUT, columns: '1' }],
    ['ohne CCLI-Nummer', { key: 'E', columns: 1 }],
    ['CCLI-Nummer 0', { ...GUT, songNumber: 0 }],
  ] as const) {
    it(`${name} → Fehler, nichts weitergereicht`, async () => {
      vi.mocked(dienst.holeAkkordblattAusSongSelect).mockClear();
      await expect(
        postSongSelectChordSheet(anfrage(body), { json: vi.fn() } as unknown as Response),
      ).rejects.toThrow();
      expect(vi.mocked(dienst.holeAkkordblattAusSongSelect)).not.toHaveBeenCalled();
    });
  }
});

/** `POST …/songselect/chordpro` (#322, #1262): `art` wählt Akkorde oder nur den Liedtext – ungültige Werte gehen nirgends hin. */
describe('POST …/songselect/chordpro – art', () => {
  const aufruf = (body: unknown) =>
    postSongSelectChordPro(anfrage(body), { json: vi.fn() } as unknown as Response);

  it('ohne art: Akkorde (wie bisher); mit „liedtext“: nur Liedtext', async () => {
    vi.mocked(dienst.holeChordProAusSongSelect).mockClear();
    await aufruf({ songNumber: 4328979 });
    expect(vi.mocked(dienst.holeChordProAusSongSelect)).toHaveBeenLastCalledWith(
      'cookie',
      12,
      500,
      4328979,
      'chordPro',
    );
    await aufruf({ songNumber: 4328979, art: 'liedtext' });
    expect(vi.mocked(dienst.holeChordProAusSongSelect)).toHaveBeenLastCalledWith(
      'cookie',
      12,
      500,
      4328979,
      'liedtext',
    );
  });

  it('eine unbekannte art → Fehler, nichts weitergereicht', async () => {
    vi.mocked(dienst.holeChordProAusSongSelect).mockClear();
    await expect(aufruf({ songNumber: 4328979, art: 'pdf' })).rejects.toThrow();
    expect(vi.mocked(dienst.holeChordProAusSongSelect)).not.toHaveBeenCalled();
  });
});
