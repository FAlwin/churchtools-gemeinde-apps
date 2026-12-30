import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { mailVorlagenLaden, vorlagenLage } from './mailVorlage';

/** E-Mail-Vorlagen lesen (G3) – Antworten wie am 30.12.2026 gemessen. */
vi.mock('@ui/ct/verbindung', () => ({ ctAnfrage: vi.fn(), ctAlleSeiten: vi.fn() }));
const ct = vi.mocked(V);

beforeEach(() => vi.clearAllMocks());

describe('vorlagenLage', () => {
  it('404 = weg, 403 = nicht zu sehen – das ist nicht dasselbe', async () => {
    ct.ctAnfrage.mockRejectedValueOnce(new ApiError(404, 'x'));
    expect(await vorlagenLage(1)).toBe('weg');
    ct.ctAnfrage.mockRejectedValueOnce(new ApiError(403, 'x'));
    expect(await vorlagenLage(1)).toBe('unsichtbar');
  });

  it('ein Aussetzer oder eine unlesbare Antwort wirft', async () => {
    ct.ctAnfrage.mockRejectedValueOnce(new ApiError(502, 'x'));
    await expect(vorlagenLage(1)).rejects.toThrow();
    ct.ctAnfrage.mockResolvedValueOnce({ message: 'nichts' });
    await expect(vorlagenLage(1)).rejects.toThrow(/nicht geliefert/);
  });

  it('nimmt den Quelltext als Text und in `data`', async () => {
    ct.ctAnfrage.mockResolvedValueOnce('<p>{{body}}</p>');
    expect(await vorlagenLage(1)).toBe('da');
    ct.ctAnfrage.mockResolvedValueOnce({ data: '<p>Logo</p>' });
    expect(await vorlagenLage(1)).toBe('ohneText');
  });
});

it('mailVorlagenLaden: nur die der Gemeinde, nach Namen, eben gelöschte nicht', async () => {
  ct.ctAlleSeiten.mockResolvedValue([
    { id: 3, name: 'Zelt', isGlobal: true },
    { id: 4, name: 'Meine', isGlobal: false },
    { id: 5, name: 'Advent', isGlobal: true },
    { id: 6, name: 'Weg', isGlobal: true },
  ]);
  ct.ctAnfrage.mockImplementation(async (pfad: string) => {
    if (pfad.includes('/6/')) throw new ApiError(404, 'x');
    return pfad.includes('/5/') ? '{{body}}' : 'Logo';
  });
  expect(await mailVorlagenLaden()).toEqual([
    { id: 5, name: 'Advent', lage: 'da' },
    { id: 3, name: 'Zelt', lage: 'ohneText' },
  ]);
  expect(ct.ctAlleSeiten.mock.calls[0][0]).toContain('domain_type=email');
});
