import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import * as B from '@shared/website/bauStatus';
import { ladeBaustatus } from './daten';

vi.mock('@shared/website/bauStatus', async (original) => ({
  ...(await original<typeof import('@shared/website/bauStatus')>()),
  bauStatusLesen: vi.fn(),
}));
const lesen = vi.mocked(B.bauStatusLesen);

const KAT = { modul: 7, entwuerfe: 1, veroeffentlicht: 2 };
const STATUS: B.BauStatus = {
  art: 'website-baustatus',
  fassung: 1,
  zeit: '2026-12-14T10:00:00.000Z',
  ergebnis: 'hochgeladen',
};

describe('ladeBaustatus (W5-4a)', () => {
  it('liest den Status der Kategorie `baudienst`', async () => {
    lesen.mockResolvedValueOnce(STATUS);
    expect(await ladeBaustatus({ ...KAT, baudienst: 9 })).toEqual(STATUS);
    expect(lesen).toHaveBeenCalledWith(expect.anything(), 7, 9);
  });

  it('keine Kategorie (fehlt, nicht sichtbar): `null`, und es wird gar nicht erst gelesen', async () => {
    expect(await ladeBaustatus(KAT)).toBeNull();
    expect(await ladeBaustatus({ ...KAT, baudienst: null })).toBeNull();
    expect(lesen).not.toHaveBeenCalled();
  });

  it.each([403, 404, 429, 502, 503, 504])(
    'jeder Lesefehler (%i) heißt „kein Status“ – er wirft nie und lässt die Freigaben nicht scheitern',
    async (code) => {
      lesen.mockImplementationOnce(async () => {
        await Promise.resolve();
        throw new ApiError(code, 'weg');
      });
      expect(await ladeBaustatus({ ...KAT, baudienst: 9 })).toBeNull();
    },
  );

  it('noch nie gelaufen (kein Wert): `null`', async () => {
    lesen.mockResolvedValueOnce(null);
    expect(await ladeBaustatus({ ...KAT, baudienst: 9 })).toBeNull();
  });
});
