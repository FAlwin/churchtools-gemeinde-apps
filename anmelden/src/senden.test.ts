import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { ChurchToolsBremst, ctAnfrage } from '@ui/ct/verbindung';
import {
  KEIN_NETZ,
  SERVERFEHLER,
  SendeProblem,
  VORUEBERGEHEND,
} from '@shared/anmeldung/sendeSchleife';
import { netz } from './senden';

vi.mock('@ui/ct/verbindung', async (alt) => ({
  ...(await alt<typeof import('@ui/ct/verbindung')>()),
  ctAnfrage: vi.fn(),
}));
const anfrage = vi.mocked(ctAnfrage);

/**
 * **Das Netz der Seite „Anmelden“ – welcher Fehler „unklar“ heißt** (L6, F4): Zeitgrenze (504), Status über 500 und ein
 * Netzfehler können eine angenommene Anmeldung bedeuten; die Bremse (ChurchTools bremst, es ging nichts raus) und ein 500
 * nicht.
 */
const fehler = async (e: unknown): Promise<SendeProblem> => {
  anfrage.mockRejectedValueOnce(e);
  const r = await netz('/publicgroups/7/signup', { method: 'POST', body: '{}' }).then(
    () => null,
    (x: unknown) => x,
  );
  expect(r).toBeInstanceOf(SendeProblem);
  return r as SendeProblem;
};

beforeEach(() => anfrage.mockReset());

describe('netz (Zugang „login“): Fehler in Sätze, `unklar` nur wo es stimmt', () => {
  it('Zeitgrenze (504), Status über 500 und Netzfehler: unklar', async () => {
    for (const status of [502, 503, 504]) {
      const f = await fehler(new ApiError(status, 'x'));
      expect([f.message, f.unklar]).toEqual([VORUEBERGEHEND, true]);
    }
    const kein = await fehler(new TypeError('Failed to fetch'));
    expect([kein.message, kein.unklar]).toEqual([KEIN_NETZ, true]);
  });

  it('die Bremse (ging nichts raus) und ein 500 sind nicht unklar', async () => {
    const bremse = await fehler(new ChurchToolsBremst(5000));
    expect([bremse.message, bremse.unklar]).toEqual([VORUEBERGEHEND, false]);
    const fehlerCt = await fehler(new ApiError(500, 'x'));
    expect([fehlerCt.message, fehlerCt.unklar]).toEqual([SERVERFEHLER, false]);
  });
});
