// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { ApiError } from '@ui/ct/fehler';
import { VORLAGEN_NICHT_EINGERICHTET } from '@shared/anmeldung/vorlagenAblage';
import { farbeUmschalten, farbenLesen } from '@shared/anmeldung/farbFavoriten';
import { modulId } from '@ui/ct/modulPort';
import { darfBerechtigungenVerwalten } from './nachweise';
import { vorlagenEinrichten } from './vorlagenAblage';
import {
  MERKEN_GESCHEITERT,
  eigeneFarbFavoriten,
  farbeMerken,
  useFarbFavoriten,
} from './farbFavoriten';

/**
 * Die Erweiterungs-Seite der Lieblingsfarben (B3): welche Meldung die Tafel bekommt und dass ein Lesefehler nie zu
 * „keine Favoriten“ wird. Die Regeln der Ablage selbst prüft `shared/anmeldung/farbFavoriten.test.ts`.
 */
vi.mock('@ui/ct/modulPort', () => ({
  modulId: vi.fn(),
  modulPort: {
    istKeinRecht: (e: unknown) => (e as { status?: number } | null)?.status === 401,
    istNichtGefunden: (e: unknown) => (e as { status?: number } | null)?.status === 404,
  },
}));
vi.mock('./nachweise', () => ({ darfBerechtigungenVerwalten: vi.fn() }));
vi.mock('./vorlagenAblage', () => ({ vorlagenEinrichten: vi.fn() }));
const FARBEN_VOLL = 'Höchstens 16 Lieblingsfarben – erst eine entfernen.';
vi.mock('@shared/anmeldung/farbFavoriten', () => ({
  farbenLesen: vi.fn(),
  farbeUmschalten: vi.fn(),
}));

const mId = vi.mocked(modulId);
const admin = vi.mocked(darfBerechtigungenVerwalten);
const einrichten = vi.mocked(vorlagenEinrichten);
const lesen = vi.mocked(farbenLesen);
const umschalten = vi.mocked(farbeUmschalten);

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mId.mockResolvedValue(7);
  admin.mockResolvedValue(false);
  einrichten.mockResolvedValue(undefined);
});

describe('eigeneFarbFavoriten', () => {
  it('gelesen: die Farben', async () => {
    lesen.mockResolvedValue({ art: 'gelesen', farben: ['#e4003a'] });
    expect(await eigeneFarbFavoriten()).toEqual(['#e4003a']);
  });

  it('Modul nicht gefunden (404): keine Favoriten, kein Fehler', async () => {
    mId.mockRejectedValue(new ApiError(404, 'nicht da'));
    expect(await eigeneFarbFavoriten()).toEqual([]);
    expect(lesen).not.toHaveBeenCalled();
  });

  it('kein Recht (401): keine Favoriten, kein Fehler', async () => {
    mId.mockRejectedValue(new ApiError(401, 'kein Recht'));
    expect(await eigeneFarbFavoriten()).toEqual([]);
  });

  it('nichtLesbar (Kategorie fehlt): keine Favoriten', async () => {
    lesen.mockResolvedValue({ art: 'nichtLesbar' });
    expect(await eigeneFarbFavoriten()).toEqual([]);
  });

  it('503 beim Lesen der Werte: wirft', async () => {
    lesen.mockRejectedValue(new ApiError(503, 'weg'));
    await expect(eigeneFarbFavoriten()).rejects.toMatchObject({ status: 503 });
  });

  it('503 beim Suchen des Moduls: wirft', async () => {
    mId.mockRejectedValue(new ApiError(503, 'weg'));
    await expect(eigeneFarbFavoriten()).rejects.toMatchObject({ status: 503 });
  });
});

describe('farbeMerken', () => {
  it('Admin: die Ablage wird VOR dem Schreiben eingerichtet', async () => {
    admin.mockResolvedValue(true);
    const reihenfolge: string[] = [];
    einrichten.mockImplementation(() => {
      reihenfolge.push('einrichten');
      return Promise.resolve();
    });
    umschalten.mockImplementation(() => {
      reihenfolge.push('umschalten');
      return Promise.resolve(['#e4003a']);
    });
    expect(await farbeMerken('#e4003a', true)).toEqual(['#e4003a']);
    expect(reihenfolge).toEqual(['einrichten', 'umschalten']);
    expect(umschalten.mock.calls[0].slice(1)).toEqual([
      7,
      '#e4003a',
      true,
      VORLAGEN_NICHT_EINGERICHTET,
    ]);
  });

  it('kein Admin: es wird nicht eingerichtet', async () => {
    umschalten.mockResolvedValue([]);
    await farbeMerken('#e4003a', false);
    expect(einrichten).not.toHaveBeenCalled();
    expect(umschalten.mock.calls[0][3]).toBe(false);
  });

  it('403 (Einrichten-Meldung) wird durchgereicht', async () => {
    umschalten.mockRejectedValue(new ApiError(403, VORLAGEN_NICHT_EINGERICHTET));
    await expect(farbeMerken('#e4003a', true)).rejects.toMatchObject({
      status: 403,
      message: VORLAGEN_NICHT_EINGERICHTET,
    });
  });

  it('401 (kein Recht) wird durchgereicht', async () => {
    umschalten.mockRejectedValue(new ApiError(401, 'kein Recht'));
    await expect(farbeMerken('#e4003a', true)).rejects.toMatchObject({ message: 'kein Recht' });
  });

  it('422 (voll) wird durchgereicht', async () => {
    umschalten.mockRejectedValue(new ApiError(422, FARBEN_VOLL));
    await expect(farbeMerken('#e4003a', true)).rejects.toMatchObject({
      status: 422,
      message: FARBEN_VOLL,
    });
  });

  it.each([500, 502, 503, 429])('%i wird zu MERKEN_GESCHEITERT', async (status) => {
    umschalten.mockRejectedValue(new ApiError(status, 'technisch'));
    await expect(farbeMerken('#e4003a', true)).rejects.toThrow(MERKEN_GESCHEITERT);
  });

  it('Netzfehler wird zu MERKEN_GESCHEITERT', async () => {
    umschalten.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(farbeMerken('#e4003a', true)).rejects.toThrow(MERKEN_GESCHEITERT);
  });

  it('Einrichten scheitert technisch (500): MERKEN_GESCHEITERT, nichts geschrieben', async () => {
    admin.mockResolvedValue(true);
    einrichten.mockRejectedValue(new ApiError(500, 'technisch'));
    await expect(farbeMerken('#e4003a', true)).rejects.toThrow(MERKEN_GESCHEITERT);
    expect(umschalten).not.toHaveBeenCalled();
  });
});

describe('useFarbFavoriten', () => {
  it('bereit mit den Farben', async () => {
    lesen.mockResolvedValue({ art: 'gelesen', farben: ['#e4003a'] });
    const { result } = renderHook(() => useFarbFavoriten(true));
    expect(result.current.favoriten).toEqual({ art: 'laedt' });
    await waitFor(() =>
      expect(result.current.favoriten).toEqual({ art: 'bereit', farben: ['#e4003a'] }),
    );
  });

  it('Lesefehler (503): { art: "fehler" } – nicht „bereit“ mit leerer Liste', async () => {
    lesen.mockRejectedValue(new ApiError(503, 'weg'));
    const { result } = renderHook(() => useFarbFavoriten(true));
    await waitFor(() => expect(result.current.favoriten).toEqual({ art: 'fehler' }));
  });

  it('nicht aktiv: es wird nichts geladen', () => {
    const { result } = renderHook(() => useFarbFavoriten(false));
    expect(lesen).not.toHaveBeenCalled();
    expect(mId).not.toHaveBeenCalled();
    expect(result.current.favoriten).toEqual({ art: 'laedt' });
  });

  it('merken übernimmt die Liste, wie sie danach in ChurchTools steht', async () => {
    lesen.mockResolvedValue({ art: 'gelesen', farben: [] });
    umschalten.mockResolvedValue(['#e4003a']);
    const { result } = renderHook(() => useFarbFavoriten(true));
    await waitFor(() => expect(result.current.favoriten.art).toBe('bereit'));
    await result.current.merken('#e4003a', true);
    await waitFor(() =>
      expect(result.current.favoriten).toEqual({ art: 'bereit', farben: ['#e4003a'] }),
    );
  });

  it('merken scheitert: der gezeigte Stand bleibt, der Fehler geht an die Tafel', async () => {
    lesen.mockResolvedValue({ art: 'gelesen', farben: ['#1d3557'] });
    umschalten.mockRejectedValue(new ApiError(500, 'technisch'));
    const { result } = renderHook(() => useFarbFavoriten(true));
    await waitFor(() => expect(result.current.favoriten.art).toBe('bereit'));
    await expect(result.current.merken('#e4003a', true)).rejects.toThrow(MERKEN_GESCHEITERT);
    expect(result.current.favoriten).toEqual({ art: 'bereit', farben: ['#1d3557'] });
  });
});
