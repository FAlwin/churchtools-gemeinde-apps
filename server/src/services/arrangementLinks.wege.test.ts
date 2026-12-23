import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * Die Links eines Arrangements auf beiden Server-Wegen: Ablauf und Liedblatt aus der Liederliste. Die
 * Regel selbst prüft `shared/ct/arrangementLinks.test.ts`, hier geht es um die Verdrahtung.
 */
vi.mock('./ctRead.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./ctRead.js')>()),
  getAgenda: vi.fn(),
  getSong: vi.fn(),
}));

import { getAgendaItems, getSongChart } from './setlistBuilder.js';
import { getAgenda, getSong } from './ctRead.js';
import type { CtSong } from './ctTypes.js';

const link = (id: string) => ({ filename: id, fileUrl: `https://youtu.be/${id}` });
const arrangement = (id: number, links?: ReturnType<typeof link>[]) => ({
  id,
  name: `A${id}`,
  isDefault: id === 70,
  key: 'C',
  keyOfArrangement: 'C',
  bpm: null,
  beat: null,
  files: [],
  ...(links ? { links } : {}),
});
const lied: CtSong = {
  id: 7,
  name: 'Lied',
  author: null,
  ccli: null,
  arrangements: [
    arrangement(70, [link('erstes')]),
    arrangement(71, [link('zweites')]),
    arrangement(72),
  ],
};

const ablauf = (arrangementId: number) => ({
  items: [
    {
      id: 1,
      title: 'Lied',
      type: 'song',
      song: { songId: 7, arrangementId, title: 'Lied', arrangement: 'A', key: 'C', bpm: null },
    },
  ],
});

beforeEach(() => {
  vi.mocked(getSong).mockReset().mockResolvedValue(lied);
  vi.mocked(getAgenda).mockReset();
});

describe('Server – Links am Arrangement', () => {
  const namen = (links?: { name: string }[]) => links?.map((l) => l.name);

  it('Ablauf: die Links des Arrangements aus dem Ablaufpunkt', async () => {
    vi.mocked(getAgenda).mockResolvedValue(ablauf(71));
    const [punkt] = await getAgendaItems('c', 1);
    expect(namen(punkt.song?.links)).toEqual(['zweites']);
  });

  it('Ablauf: verschwundenes Arrangement → die des benutzten (ersten)', async () => {
    vi.mocked(getAgenda).mockResolvedValue(ablauf(999));
    const [punkt] = await getAgendaItems('c', 1);
    expect(namen(punkt.song?.links)).toEqual(['erstes']);
  });

  it('Liedblatt: gewähltes bzw. Standard-Arrangement', async () => {
    expect(namen((await getSongChart('c', 7, 71)).links)).toEqual(['zweites']);
    expect(namen((await getSongChart('c', 7)).links)).toEqual(['erstes']);
  });

  it('ohne Feld `links` fehlt es auch am Lied', async () => {
    expect(await getSongChart('c', 7, 72)).not.toHaveProperty('links');
  });
});
