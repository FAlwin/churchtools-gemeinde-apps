import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import { modulId, modulPort } from '@ui/ct/modulPort';
import {
  vorlageEntfernen,
  vorlageSpeichern,
  vorlagenLesen,
  VORLAGEN_KATEGORIE,
  VORLAGEN_NICHT_EINGERICHTET,
} from '@shared/anmeldung/vorlagenAblage';
import { kategorieSuchen } from '@shared/ct/modulDaten';
import { ctDaten } from '@ui/ct/verbindung';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import * as N from './nachweise';
import * as G from './gemerkt';
import {
  alsVorlageSpeichern,
  eigeneVorlagen,
  entferneVorlage,
  entfernenRechte,
  vorlagenEinrichtenWennAdmin,
} from './vorlagenAblage';

vi.mock('@ui/ct/modulPort', async (original) => ({
  ...(await original<typeof import('@ui/ct/modulPort')>()),
  modulId: vi.fn(),
}));
vi.mock('@shared/anmeldung/vorlagenAblage', async (original) => ({
  ...(await original<typeof import('@shared/anmeldung/vorlagenAblage')>()),
  vorlagenLesen: vi.fn(),
  vorlageSpeichern: vi.fn(),
  vorlageEntfernen: vi.fn(),
  vorlagenAblageSichern: vi.fn(),
}));
vi.mock('@shared/ct/modulDaten', async (original) => ({
  ...(await original<typeof import('@shared/ct/modulDaten')>()),
  kategorieSuchen: vi.fn(),
}));
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctDaten: vi.fn(),
}));
vi.mock('./gemerkt', () => ({ gemerkt: vi.fn(), gemerktVergessen: vi.fn() }));
vi.mock('./nachweise', async (original) => ({
  ...(await original<typeof import('./nachweise')>()),
  darfBerechtigungenVerwalten: vi.fn(),
}));
const id = vi.mocked(modulId);
const lesen = vi.mocked(vorlagenLesen);
const speichern = vi.mocked(vorlageSpeichern);
const admin = vi.mocked(N.darfBerechtigungenVerwalten);
const entfernen = vi.mocked(vorlageEntfernen);
const kategorie = vi.mocked(kategorieSuchen);
const whoami = vi.mocked(ctDaten);
const rechte = vi.mocked(G.gemerkt);

beforeEach(() => {
  id.mockReset();
  lesen.mockReset();
  speichern.mockReset();
  admin.mockReset();
  entfernen.mockReset();
  kategorie.mockReset();
  whoami.mockReset();
  rechte.mockReset();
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
  const v = {
    name: 'Freizeit',
    gruppe: 'Team',
    einstellungen: neueEinstellungen('freizeit'),
    plaetze: { max: 30, warteliste: true },
  };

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

describe('entfernenRechte (A5b)', () => {
  const KAT = 54;
  beforeEach(() => {
    id.mockResolvedValue(7);
    kategorie.mockResolvedValue(KAT);
    whoami.mockResolvedValue({ id: 5 });
  });

  it('ich aus /whoami; admin nur mit „Daten löschen“ an der Kategorie der Vorlagen', async () => {
    rechte.mockResolvedValue({ anmeldungen: { 'delete custom data': [KAT] } });
    expect(await entfernenRechte()).toEqual({ ich: 5, admin: true });
    expect(kategorie).toHaveBeenCalledWith(modulPort, 7, VORLAGEN_KATEGORIE.kuerzel);
    expect(rechte).toHaveBeenCalledWith('/permissions/global');
    // Das Löschrecht an einer ANDEREN Kategorie zählt nicht.
    rechte.mockResolvedValue({ anmeldungen: { 'delete custom data': [KAT + 1] } });
    expect(await entfernenRechte()).toEqual({ ich: 5, admin: false });
    rechte.mockResolvedValue({ anmeldungen: {} });
    expect(await entfernenRechte()).toEqual({ ich: 5, admin: false });
  });

  it('whoami scheitert: ich ist null (zählt nicht als Ersteller), das Recht wird trotzdem geklärt', async () => {
    whoami.mockRejectedValue(new ApiError(503, 'weg'));
    rechte.mockResolvedValue({ anmeldungen: { 'delete custom data': [KAT] } });
    expect(await entfernenRechte()).toEqual({ ich: null, admin: true });
    whoami.mockResolvedValue({});
    expect(await entfernenRechte()).toMatchObject({ ich: null });
  });

  it('keine Kategorie, Rechte oder Modul nicht lesbar: admin false, wirft nie', async () => {
    kategorie.mockResolvedValue(null);
    expect(await entfernenRechte()).toEqual({ ich: 5, admin: false });
    kategorie.mockResolvedValue(KAT);
    rechte.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await entfernenRechte()).toEqual({ ich: 5, admin: false });
    id.mockRejectedValue(new ApiError(503, 'weg'));
    expect(await entfernenRechte()).toEqual({ ich: 5, admin: false });
  });
});

describe('entferneVorlage (A5b)', () => {
  it('ruft den Kern über den Anschluss der Erweiterung; Fehler kommen durch', async () => {
    id.mockResolvedValue(7);
    entfernen.mockResolvedValue(undefined);
    await entferneVorlage(33);
    expect(entfernen).toHaveBeenCalledWith(modulPort, 7, 33);
    entfernen.mockRejectedValue(new ApiError(500, 'kaputt'));
    await expect(entferneVorlage(33)).rejects.toMatchObject({ status: 500 });
  });
});

describe('alsVorlageSpeichern schreibt die speichernde Person (A5b)', () => {
  const v = {
    name: 'Freizeit',
    gruppe: 'Team',
    einstellungen: neueEinstellungen('freizeit'),
    plaetze: { max: 30, warteliste: true },
  };
  beforeEach(() => {
    admin.mockResolvedValue(false);
    id.mockResolvedValue(7);
    speichern.mockResolvedValue('neu');
  });

  it('von = Nummer aus /whoami', async () => {
    whoami.mockResolvedValue({ id: 5 });
    await alsVorlageSpeichern(v);
    expect(speichern.mock.calls[0][2]).toMatchObject({ von: 5 });
  });

  it('whoami scheitert: gespeichert wird trotzdem, ohne Ersteller (von null)', async () => {
    whoami.mockRejectedValue(new ApiError(503, 'weg'));
    await alsVorlageSpeichern(v);
    expect(speichern.mock.calls[0][2]).toMatchObject({ von: null });
  });
});

describe('alsVorlageSpeichern gibt die Plätze der Quelle weiter (A5c)', () => {
  beforeEach(() => {
    admin.mockResolvedValue(false);
    id.mockResolvedValue(7);
    speichern.mockResolvedValue('neu');
    whoami.mockResolvedValue({ id: 5 });
  });

  it('Zahl und Warteliste landen in der Vorlage; unbegrenzt bleibt unbegrenzt', async () => {
    const e = neueEinstellungen('freizeit');
    await alsVorlageSpeichern({
      name: 'A',
      gruppe: 'T',
      einstellungen: e,
      plaetze: { max: 12, warteliste: true },
    });
    expect(speichern.mock.calls[0][2]).toMatchObject({ plaetze: { max: 12, warteliste: true } });
    await alsVorlageSpeichern({
      name: 'B',
      gruppe: 'T',
      einstellungen: e,
      plaetze: { max: null, warteliste: false },
    });
    expect(speichern.mock.calls[1][2]).toMatchObject({ plaetze: { max: null, warteliste: false } });
  });
});
