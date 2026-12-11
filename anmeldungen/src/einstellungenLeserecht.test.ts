import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { modulPort } from '@ui/ct/modulPort';
import { KATEGORIE_KUERZEL } from '@ui/anmeldeformular/gemeindeAblage';
import { einstellungenLeserechtSichern } from '@shared/anmeldung/einstellungenLeserecht';
import * as N from './nachweise';
import {
  _vergissOeffnen,
  einstellungenLeserechtBeimOeffnen,
  einstellungenLeserechtEinrichten,
  einstellungenLeserechtWennAdmin,
} from './einstellungenLeserecht';

vi.mock('@shared/anmeldung/einstellungenLeserecht', () => ({
  einstellungenLeserechtSichern: vi.fn(),
}));
vi.mock('./nachweise', async (original) => ({
  ...(await original<typeof import('./nachweise')>()),
  darfBerechtigungenVerwalten: vi.fn(),
}));
const sichern = vi.mocked(einstellungenLeserechtSichern);
const admin = vi.mocked(N.darfBerechtigungenVerwalten);
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  sichern.mockReset().mockResolvedValue(36);
  admin.mockReset().mockResolvedValue(true);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  _vergissOeffnen();
});
afterEach(() => warn.mockRestore());

describe('Leserecht auf die Einstellungen – Anschluss', () => {
  it('Admin: ergänzt mit dem Kürzel der Einstellungen-Kategorie und dem echten Modul-Port', async () => {
    await einstellungenLeserechtWennAdmin();
    expect(sichern).toHaveBeenCalledTimes(1);
    expect(sichern).toHaveBeenCalledWith(expect.anything(), modulPort, KATEGORIE_KUERZEL);
  });

  it('Nicht-Admin: kein Aufruf', async () => {
    admin.mockResolvedValue(false);
    await einstellungenLeserechtWennAdmin();
    expect(sichern).not.toHaveBeenCalled();
  });

  it('Fehler beim Ergänzen: wirft nicht, nur Konsole', async () => {
    sichern.mockRejectedValue(new ApiError(503, 'kurz weg'));
    await expect(einstellungenLeserechtWennAdmin()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('Recht nicht klärbar (Admin-Prüfung wirft): wirft nicht, kein Aufruf', async () => {
    admin.mockRejectedValue(new ApiError(503, 'kurz weg'));
    await expect(einstellungenLeserechtWennAdmin()).resolves.toBeUndefined();
    expect(sichern).not.toHaveBeenCalled();
  });

  it('„Einrichten“ wirft bei Fehlern (in den Fehlerarten des Projekts)', async () => {
    sichern.mockRejectedValue(new ApiError(503, 'kurz weg'));
    await expect(einstellungenLeserechtEinrichten()).rejects.toBeInstanceOf(Error);
  });

  it('beim Öffnen: nur einmal je Seite, auch bei mehrfachem Aufruf', async () => {
    await Promise.all([einstellungenLeserechtBeimOeffnen(), einstellungenLeserechtBeimOeffnen()]);
    await einstellungenLeserechtBeimOeffnen();
    expect(sichern).toHaveBeenCalledTimes(1);
  });
});
