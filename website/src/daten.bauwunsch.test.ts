import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import * as W from '@shared/website/bauWunsch';
import { websiteAusWerten } from '@shared/website/speicher';
import { ladeBauwunsch, ladeFreigaben, sendeBauwunsch } from './daten';

vi.mock('@shared/website/speicher', async (original) => ({
  ...(await original<typeof import('@shared/website/speicher')>()),
  websiteLesen: vi.fn(() => Promise.resolve(websiteAusWerten([]))),
}));
vi.mock('@shared/website/bauStatus', async (original) => ({
  ...(await original<typeof import('@shared/website/bauStatus')>()),
  bauStatusLesen: vi.fn(() => Promise.resolve(null)),
}));
vi.mock('@shared/website/bauWunsch', async (original) => ({
  ...(await original<typeof import('@shared/website/bauWunsch')>()),
  bauWunschLesen: vi.fn(),
  bauWunschSchreiben: vi.fn(),
}));
const lesen = vi.mocked(W.bauWunschLesen);
const schreiben = vi.mocked(W.bauWunschSchreiben);

const KAT = { modul: 7, entwuerfe: 1, veroeffentlicht: 2 };
const WUNSCH: W.BauWunsch = {
  art: 'website-bauwunsch',
  fassung: 1,
  aktion: 'zurueckschalten',
  zeit: '2026-12-14T10:00:00.000Z',
};

beforeEach(() => {
  lesen.mockReset();
  schreiben.mockReset();
});

describe('ladeBauwunsch (W5-4b-2)', () => {
  it('liest den Wunsch der Status-Kategorie', async () => {
    lesen.mockResolvedValueOnce(WUNSCH);
    expect(await ladeBauwunsch({ ...KAT, baudienst: 9 })).toEqual(WUNSCH);
    expect(lesen).toHaveBeenCalledWith(expect.anything(), 7, 9);
  });

  it('keine Kategorie: `null`, es wird gar nicht gelesen', async () => {
    expect(await ladeBauwunsch(KAT)).toBeNull();
    expect(await ladeBauwunsch({ ...KAT, baudienst: null })).toBeNull();
    expect(lesen).not.toHaveBeenCalled();
  });

  it.each([403, 404, 429, 503])(
    'jeder Lesefehler (%i) heißt „kein Wunsch“ – er wirft nie und lässt die Freigaben nicht scheitern',
    async (code) => {
      lesen.mockRejectedValueOnce(new ApiError(code, 'weg'));
      expect(await ladeBauwunsch({ ...KAT, baudienst: 9 })).toBeNull();
    },
  );
});

describe('sendeBauwunsch', () => {
  it('schreibt in die Status-Kategorie mit der gewählten Aktion', async () => {
    schreiben.mockResolvedValueOnce(WUNSCH);
    await sendeBauwunsch({ ...KAT, baudienst: 9 }, 'fortsetzen');
    expect(schreiben).toHaveBeenCalledWith(expect.anything(), 7, 9, 'fortsetzen', expect.any(Date));
  });

  it('ohne Status-Kategorie wirft es, ohne etwas zu schreiben', async () => {
    await expect(sendeBauwunsch(KAT, 'fortsetzen')).rejects.toMatchObject({ status: 404 });
    expect(schreiben).not.toHaveBeenCalled();
  });

  it('Fehler beim Schreiben (403, 503) kommen unverändert an', async () => {
    schreiben.mockRejectedValueOnce(new ApiError(403, 'Dir fehlt das Recht'));
    await expect(sendeBauwunsch({ ...KAT, baudienst: 9 }, 'fortsetzen')).rejects.toMatchObject({
      status: 403,
    });
  });
});

describe('ladeFreigaben liest den Wunsch mit (W5-4b-2)', () => {
  it('der Wunsch kommt in `bauwunsch` an – sonst bliebe „Wird angehalten …“ für immer aus', async () => {
    lesen.mockResolvedValueOnce(WUNSCH);
    const d = await ladeFreigaben({ ...KAT, baudienst: 9 });
    expect(d.bauwunsch).toEqual(WUNSCH);
    expect(lesen).toHaveBeenCalledWith(expect.anything(), 7, 9);
  });

  it('ein Lesefehler beim Wunsch lässt die Freigaben nicht scheitern', async () => {
    lesen.mockRejectedValueOnce(new ApiError(503, 'weg'));
    const d = await ladeFreigaben({ ...KAT, baudienst: 9 });
    expect(d.bauwunsch).toBeNull();
  });
});
