import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import { modulId, modulPort } from '@ui/ct/modulPort';
import {
  vorlageSpeichern,
  vorlagenLesen,
  VORLAGEN_NICHT_EINGERICHTET,
} from '@shared/anmeldung/vorlagenAblage';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import * as N from './nachweise';
import { alsVorlageSpeichern, eigeneVorlagen, vorlagenEinrichtenWennAdmin } from './vorlagenAblage';

vi.mock('@ui/ct/modulPort', async (original) => ({
  ...(await original<typeof import('@ui/ct/modulPort')>()),
  modulId: vi.fn(),
}));
vi.mock('@shared/anmeldung/vorlagenAblage', async (original) => ({
  ...(await original<typeof import('@shared/anmeldung/vorlagenAblage')>()),
  vorlagenLesen: vi.fn(),
  vorlageSpeichern: vi.fn(),
  vorlagenAblageSichern: vi.fn(),
}));
vi.mock('./nachweise', async (original) => ({
  ...(await original<typeof import('./nachweise')>()),
  darfBerechtigungenVerwalten: vi.fn(),
}));
const id = vi.mocked(modulId);
const lesen = vi.mocked(vorlagenLesen);
const speichern = vi.mocked(vorlageSpeichern);
const admin = vi.mocked(N.darfBerechtigungenVerwalten);

beforeEach(() => {
  id.mockReset();
  lesen.mockReset();
  speichern.mockReset();
  admin.mockReset();
});

/**
 * Die Erweiterungs-Seite der Vorlagen-Ablage (A5): was „nicht lesbar“ heißt (keine Vorlagen, ohne Meldung) und was
 * wirft (alles Vorübergehende), dazu das Speichern mit seiner Absage.
 */
describe('eigeneVorlagen', () => {
  it('Modul nicht zu finden (404, kein „Anmeldungen sehen“) oder kein Recht → keine, ohne weiter zu fragen', async () => {
    id.mockRejectedValue(new ApiError(404, 'weg'));
    expect(await eigeneVorlagen()).toEqual([]);
    id.mockRejectedValue(new KeinSpeicherRecht('kein Recht'));
    expect(await eigeneVorlagen()).toEqual([]);
    expect(lesen).not.toHaveBeenCalled();
  });

  it('nicht lesbar (Kategorie unsichtbar) → keine', async () => {
    id.mockResolvedValue(7);
    lesen.mockResolvedValue({ art: 'nichtLesbar' });
    expect(await eigeneVorlagen()).toEqual([]);
  });

  it('gelesen → die Vorlagen, über den Anschluss der Erweiterung', async () => {
    id.mockResolvedValue(7);
    lesen.mockResolvedValue({ art: 'gelesen', vorlagen: [] });
    expect(await eigeneVorlagen()).toEqual([]);
    expect(lesen).toHaveBeenCalledWith(modulPort, 7);
  });

  it('vorübergehend (503, Drosselung, Netz) wirft – nie „keine Vorlagen“, beim Suchen des Moduls wie beim Lesen', async () => {
    id.mockRejectedValue(new ApiError(503, 'weg'));
    await expect(eigeneVorlagen()).rejects.toMatchObject({ status: 503 });
    id.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(eigeneVorlagen()).rejects.toBeInstanceOf(TypeError);
    id.mockResolvedValue(7);
    lesen.mockRejectedValue(new ApiError(429, 'zu viele'));
    await expect(eigeneVorlagen()).rejects.toMatchObject({ status: 429 });
  });
});

describe('Einrichten im Hintergrund', () => {
  it('ein Fehler wird nur in die Konsole geschrieben – das Fenster funktioniert weiter', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    admin.mockRejectedValue(new ApiError(503, 'weg'));
    await expect(vorlagenEinrichtenWennAdmin()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('wer nicht „Berechtigungen verwalten“ hat, richtet nichts ein', async () => {
    admin.mockResolvedValue(false);
    await vorlagenEinrichtenWennAdmin();
    expect(
      vi.mocked((await import('@shared/anmeldung/vorlagenAblage')).vorlagenAblageSichern),
    ).not.toHaveBeenCalled();
  });
});

describe('alsVorlageSpeichern', () => {
  const v = { name: 'Freizeit', gruppe: 'Team', einstellungen: neueEinstellungen('freizeit') };

  it('ein Admin richtet vorher die Ablage ein, dann wird gespeichert (Absage-Text für fehlende Ablage)', async () => {
    const sichern = vi.mocked(
      (await import('@shared/anmeldung/vorlagenAblage')).vorlagenAblageSichern,
    );
    admin.mockResolvedValue(true);
    id.mockResolvedValue(7);
    speichern.mockResolvedValue('neu');
    expect(await alsVorlageSpeichern(v)).toBe('neu');
    expect(sichern).toHaveBeenCalledTimes(1);
    expect(speichern).toHaveBeenCalledWith(
      modulPort,
      7,
      expect.objectContaining({ name: 'Freizeit', gruppe: 'Team', einstellungen: v.einstellungen }),
      VORLAGEN_NICHT_EINGERICHTET,
    );
    expect(sichern.mock.invocationCallOrder[0]).toBeLessThan(speichern.mock.invocationCallOrder[0]);
  });

  it('kein Admin: nur speichern; „ersetzt“ kommt durch', async () => {
    const sichern = vi.mocked(
      (await import('@shared/anmeldung/vorlagenAblage')).vorlagenAblageSichern,
    );
    admin.mockResolvedValue(false);
    id.mockResolvedValue(7);
    speichern.mockResolvedValue('ersetzt');
    expect(await alsVorlageSpeichern(v)).toBe('ersetzt');
    expect(sichern).not.toHaveBeenCalled();
  });

  it('zu groß: kommt als 422 mit der Meldung an (keine Störung von ChurchTools, kein „antwortet nicht“)', async () => {
    const { VorlageZuGross } = await import('@shared/anmeldung/vorlagenAblage');
    admin.mockResolvedValue(false);
    id.mockResolvedValue(7);
    speichern.mockRejectedValue(new VorlageZuGross(12000));
    await expect(alsVorlageSpeichern(v)).rejects.toMatchObject({
      status: 422,
      message: expect.stringContaining('zu groß') as string,
    });
  });

  it('403 (nicht eingerichtet / kein Recht) bleibt ein 403 mit der Meldung', async () => {
    admin.mockResolvedValue(false);
    id.mockResolvedValue(7);
    speichern.mockRejectedValue(new KeinSpeicherRecht(VORLAGEN_NICHT_EINGERICHTET));
    await expect(alsVorlageSpeichern(v)).rejects.toMatchObject({
      status: 403,
      message: VORLAGEN_NICHT_EINGERICHTET,
    });
  });
});
