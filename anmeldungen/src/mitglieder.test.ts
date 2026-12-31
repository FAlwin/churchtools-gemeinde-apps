import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { VERLAUF_JE_SEITE, VERLAUF_SEITEN, ladeMitglieder } from './mitglieder';
import { anredeVonPerson } from '@shared/anmeldung/anrede';

/** Mitglieder laden (A7-1): ohne Leitung, Verlauf, Gruppenfelder, Personen in Paketen – Rechte einzeln. */
vi.mock('@ui/ct/verbindung', () => ({ ctAlleSeiten: vi.fn(), ctDaten: vi.fn() }));
vi.mock('./einrichten', () => ({ leitungsRollen: vi.fn().mockResolvedValue(new Set([35])) }));
const ct = vi.mocked(V);

const mitglied = (personId: number, status: string, rolle = 32) => ({
  personId,
  person: { title: `Person ${personId}` },
  groupTypeRoleId: rolle,
  groupMemberStatus: status,
  memberStartDate: '2026-10-19',
  fields: [{ id: 531, value: '96' }],
});
const VERLAUF = [
  {
    memberId: 9,
    previous: { membershipStatus: 'active', fields: { Fotos: 'Nein' } },
    current: { membershipStatus: null, fields: null },
    meta: { createdDate: '2026-10-18T10:00:00Z', createdPerson: { id: 9 } },
  },
  {
    memberId: 2,
    previous: { membershipStatus: null },
    current: { membershipStatus: 'waiting' },
    meta: { createdDate: '2026-10-17T10:00:00Z', createdPerson: { id: 2 } },
  },
];
const FELDER = [
  {
    type: 'group',
    field: { id: 531, name: 'Fotos', fieldTypeCode: 'select', options: [{ id: 96, name: 'Nein' }] },
  },
];

/** Antwortet je Pfad – wie ChurchTools. `fehler`: Pfad-Anfang → Fehler. */
function antworten(fehler: Record<string, ApiError> = {}, verlauf: unknown[] = VERLAUF) {
  ct.ctDaten.mockImplementation(async (pfad: string) => {
    for (const [p, x] of Object.entries(fehler)) if (pfad.startsWith(p)) throw x;
    if (pfad.includes('/members/history')) return verlauf;
    if (pfad.includes('/memberfields')) return FELDER;
    if (pfad.startsWith('/persons'))
      return [...pfad.matchAll(/ids\[\]=(\d+)/g)].map(([, id]) => ({
        id: Number(id),
        firstName: 'Vor',
        lastName: id,
        email: `p${id}@example.org`,
        birthday: '2018-05-01',
        // F4b: Person 2 hat eine Adresse im Profil, die anderen nicht.
        ...(id === '2' ? { street: 'Hauptstr. 4', zip: '53797', city: 'Lohmar' } : {}),
        // E77: Person 2 ist „Frau“ (sexId 2), Person 3 hat „unbekannt“ (0).
        ...(id === '2' ? { sexId: 2 } : id === '3' ? { sexId: 0 } : {}),
      }));
    throw new Error(`unerwartet: ${pfad}`);
  });
}

beforeEach(() => {
  ct.ctAlleSeiten.mockReset();
  ct.ctDaten.mockReset();
});

describe('ladeMitglieder', () => {
  it('ohne Leitung; Auswahl als Text; Anmeldetag aus dem Verlauf; Absage mit Namen', async () => {
    ct.ctAlleSeiten.mockResolvedValue([mitglied(1, 'active', 35), mitglied(2, 'active')]);
    antworten();
    const st = await ladeMitglieder(165);
    expect(st?.mitglieder.map((m) => [m.personId, m.werte[531], m.angemeldetAm, m.email])).toEqual([
      [2, 'Nein', '2026-10-17', 'p2@example.org'],
    ]);
    expect(st?.absagen.map((a) => [a.personId, a.name, a.selbst, a.werte[531]])).toEqual([
      [9, 'Vor 9', true, 'Nein'],
    ]);
    expect(String(ct.ctDaten.mock.calls.find(([p]) => p.includes('history'))![0])).toMatch(
      new RegExp(`limit=${VERLAUF_JE_SEITE}$`),
    );
    expect(st?.verlaufGekuerzt).toBe(false);
  });

  it('F4b: die Adresse aus dem Profil – leer ist null', async () => {
    ct.ctAlleSeiten.mockResolvedValue([mitglied(2, 'active'), mitglied(3, 'active')]);
    antworten({}, []);
    const st = await ladeMitglieder(165);
    expect(st?.mitglieder.map((m) => [m.personId, m.adresse])).toEqual([
      [2, { strasse: 'Hauptstr. 4', plz: '53797', ort: 'Lohmar' }],
      [3, null],
    ]);
  });

  it('E77: die Anrede aus dem Profil – nur Frau/Herr, sonst keine', async () => {
    ct.ctAlleSeiten.mockResolvedValue([mitglied(2, 'active'), mitglied(3, 'active')]);
    antworten({}, []);
    const st = await ladeMitglieder(165);
    expect(st?.mitglieder.map((m) => [m.personId, anredeVonPerson(m, {})])).toEqual([
      [2, 'Frau'],
      [3, null],
    ]);
  });

  it('Personen in Paketen zu 50', async () => {
    ct.ctAlleSeiten.mockResolvedValue(
      Array.from({ length: 60 }, (_, i) => mitglied(i + 100, 'active')),
    );
    antworten({}, []);
    await ladeMitglieder(165);
    const personen = ct.ctDaten.mock.calls.filter(([p]) => p.startsWith('/persons'));
    expect(personen).toHaveLength(2);
    expect(String(personen[0][0])).toMatch(/&limit=50$/);
  });

  it('Mitglieder nicht lesbar (403) → null; vorübergehend → wirft', async () => {
    ct.ctAlleSeiten.mockRejectedValueOnce(new ApiError(403, 'nein'));
    expect(await ladeMitglieder(165)).toBeNull();
    ct.ctAlleSeiten.mockRejectedValueOnce(new ApiError(502, 'weg'));
    await expect(ladeMitglieder(165)).rejects.toThrow();
  });

  it('Verlauf oder Personen nicht lesbar (403) → ohne Absagen bzw. E-Mail; 502 dort → wirft', async () => {
    ct.ctAlleSeiten.mockResolvedValue([mitglied(2, 'active')]);
    antworten({ '/groups/165/members/history': new ApiError(403, 'nein') });
    const ohneVerlauf = await ladeMitglieder(165);
    expect([ohneVerlauf?.absagen, ohneVerlauf?.mitglieder[0].angemeldetAm]).toEqual([
      [],
      '2026-10-19',
    ]);
    // Die Liste soll dann nicht behaupten, es habe niemand abgesagt.
    expect(ohneVerlauf?.ohneVerlauf).toBe(true);
    antworten();
    expect((await ladeMitglieder(165))?.ohneVerlauf).toBeUndefined();
    antworten({ '/persons': new ApiError(403, 'nein') });
    expect((await ladeMitglieder(165))?.mitglieder[0].email).toBeNull();
    antworten({ '/groups/165/members/history': new ApiError(502, 'weg') });
    await expect(ladeMitglieder(165)).rejects.toThrow();
    antworten({ '/persons': new ApiError(504, 'weg') });
    await expect(ladeMitglieder(165)).rejects.toThrow();
  });

  it('H2: die Gruppenfelder kommen mit; nicht lesbar (403) → leer, die Liste bleibt; 502 → wirft', async () => {
    ct.ctAlleSeiten.mockResolvedValue([mitglied(2, 'active')]);
    antworten();
    expect((await ladeMitglieder(165))?.felder?.get(531)?.name).toBeTruthy();
    antworten({ '/groups/165/memberfields': new ApiError(403, 'nein') });
    const ohne = await ladeMitglieder(165);
    expect([ohne?.felder?.size, ohne?.mitglieder.length]).toEqual([0, 1]);
    antworten({ '/groups/165/memberfields': new ApiError(502, 'weg') });
    await expect(ladeMitglieder(165)).rejects.toThrow();
  });

  describe('Verlauf blättern (H4)', () => {
    /** Ein Verlauf wie in ChurchTools: neueste zuerst, `offset_id` liefert nur Älteres. */
    const lang = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: 9000 + (n - i) * 3,
        memberId: 5000 + (n - i),
        previous: { membershipStatus: null },
        current: { membershipStatus: 'active' },
        meta: { createdDate: '2026-10-17T10:00:00Z' },
      }));
    const blaettern = (alle: { id: number }[], stoerung?: (vor: number | null) => void) => {
      const gefragt: (number | null)[] = [];
      antworten();
      const sonst = ct.ctDaten.getMockImplementation()!;
      ct.ctDaten.mockImplementation(async (pfad: string) => {
        if (!pfad.includes('/members/history')) return sonst(pfad);
        const m = /offset_id=(\d+)/.exec(pfad);
        const vor = m ? Number(m[1]) : null;
        gefragt.push(vor);
        stoerung?.(vor);
        return alle.filter((v) => vor === null || v.id < vor).slice(0, VERLAUF_JE_SEITE);
      });
      return gefragt;
    };
    /** Eine Absage ganz am Anfang des Verlaufs – sie fehlte bis zum 30.12.2026, sobald 500 Einträge darüber standen. */
    const ALTE_ABSAGE = { ...VERLAUF[0], id: 1 };

    it('liest über die erste Seite hinaus – die älteste Absage ist dabei', async () => {
      ct.ctAlleSeiten.mockResolvedValue([mitglied(2, 'active')]);
      const alle = [...lang(1200), ALTE_ABSAGE];
      const gefragt = blaettern(alle);
      const st = await ladeMitglieder(165);
      expect(st?.absagen.map((a) => a.personId)).toEqual([9]);
      expect(st?.verlaufGekuerzt).toBe(false);
      expect(gefragt).toEqual([null, alle[499].id, alle[999].id]);
    });

    it('genau eine volle Seite: noch einmal fragen, dann vollständig', async () => {
      ct.ctAlleSeiten.mockResolvedValue([]);
      const gefragt = blaettern(lang(VERLAUF_JE_SEITE));
      expect((await ladeMitglieder(165))?.verlaufGekuerzt).toBe(false);
      expect(gefragt).toHaveLength(2);
    });

    it('zu lang → hört nach der Höchstzahl auf und sagt es', async () => {
      ct.ctAlleSeiten.mockResolvedValue([]);
      const gefragt = blaettern(lang(VERLAUF_JE_SEITE * VERLAUF_SEITEN + 1));
      expect((await ladeMitglieder(165))?.verlaufGekuerzt).toBe(true);
      expect(gefragt).toHaveLength(VERLAUF_SEITEN);
    });

    it('blättert ChurchTools nicht weiter (immer dieselbe Seite, keine Nummern) → gekürzt statt endlos', async () => {
      ct.ctAlleSeiten.mockResolvedValue([]);
      const seite = lang(VERLAUF_JE_SEITE);
      antworten({}, seite);
      expect((await ladeMitglieder(165))?.verlaufGekuerzt).toBe(true);
      const anfragen = () => ct.ctDaten.mock.calls.filter(([p]) => p.includes('history')).length;
      expect(anfragen()).toBe(2);
      antworten(
        {},
        seite.map(() => ({})),
      );
      expect((await ladeMitglieder(165))?.verlaufGekuerzt).toBe(true);
      expect(anfragen()).toBe(3);
    });

    it('Fehler auf der zweiten Seite → wirft, kein halber Verlauf', async () => {
      ct.ctAlleSeiten.mockResolvedValue([]);
      blaettern(lang(600), (vor) => {
        if (vor !== null) throw new ApiError(502, 'weg');
      });
      await expect(ladeMitglieder(165)).rejects.toThrow('weg');
    });
  });
});
