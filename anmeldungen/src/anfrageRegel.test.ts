import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { anfrageRegelKopieren, setzeAnfrageRegel } from './anfrageRegel';

/** Der Schalter in ChurchTools (H3) gegen nachgestellte Gruppen – flach geschickt, unter `settings` gelesen (gemessen). */
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
}));
let gruppen: Record<string, Record<string, unknown>>;
let geschrieben: [string, unknown][];
let schlucken: boolean;

beforeEach(() => {
  gruppen = { '9': { autoAccept: true, statusesCountedTowardsSeats: ['active'] }, '8': {} };
  geschrieben = [];
  schlucken = false;
  vi.mocked(V.ctDaten).mockImplementation(async (pfad: string) => ({
    id: 9,
    name: 'Lager',
    settings: { ...gruppen[pfad.split('/')[2]] },
  }));
  vi.mocked(V.ctAnfrage).mockImplementation(async (pfad: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    geschrieben.push([`${init?.method} ${pfad}`, body]);
    if (!schlucken) Object.assign(gruppen[pfad.split('/')[2]], body);
    return {};
  });
});

describe('setzeAnfrageRegel', () => {
  it('schreibt beides, je nachdem, ob eine Anfrage ihren Platz hält – und wieder zurück', async () => {
    await setzeAnfrageRegel(9, { an: true, haelt: true });
    await setzeAnfrageRegel(9, { an: true, haelt: false });
    await setzeAnfrageRegel(9, { an: false, haelt: false });
    expect(geschrieben).toEqual([
      [
        'PATCH /groups/9',
        { autoAccept: false, statusesCountedTowardsSeats: ['active', 'requested'] },
      ],
      ['PATCH /groups/9', { autoAccept: false, statusesCountedTowardsSeats: ['active'] }],
      ['PATCH /groups/9', { autoAccept: true, statusesCountedTowardsSeats: ['active'] }],
    ]);
  });

  it('steht es schon so da, wird nichts geschrieben – auch nicht bei einer Gruppe ohne die Angaben', async () => {
    await setzeAnfrageRegel(9, { an: false, haelt: false });
    await setzeAnfrageRegel(8, { an: false, haelt: false });
    expect(geschrieben).toEqual([]);
  });

  it('ChurchTools sagt „200“, übernimmt es aber nicht → Fehler, der es nennt', async () => {
    schlucken = true;
    await expect(setzeAnfrageRegel(9, { an: true, haelt: true })).rejects.toThrow(
      /Leitung bestätigt jede Anmeldung/,
    );
  });
});

describe('anfrageRegelKopieren', () => {
  it('die Kopie bekommt die Einstellung der Vorlage, auch wenn ChurchTools sie nicht mitkopiert hat', async () => {
    gruppen['9'] = { autoAccept: false, statusesCountedTowardsSeats: ['active', 'requested'] };
    await anfrageRegelKopieren(9, 8);
    expect(gruppen['8']).toEqual(gruppen['9']);
    geschrieben = [];
    await anfrageRegelKopieren(9, 8);
    expect(geschrieben).toEqual([]);
  });
});
