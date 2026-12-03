import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import { ladeNamen, VERANTWORTLICH_VERWEIGERT, verantwortlicheAendern } from './verantwortliche';

/**
 * Verantwortliche ändern (T3c) gegen eine nachgestellte ChurchTools-Instanz: `GET /events/{id}` (mit `adminIds`),
 * `PATCH /events/{id}` und `GET /persons`. Jede Anfrage steht in `anfragen`; `patchFehler` lässt das Schreiben scheitern
 * (`ausgefuehrt`: trotzdem ausgeführt), `schlucken` antwortet „200“, ohne etwas zu ändern.
 */
interface Anfrage {
  methode: string;
  pfad: string;
  body: Record<string, unknown> | undefined;
}
const ctMock = vi.hoisted(() => ({
  ctAnfrage: vi.fn<(pfad: string, init?: { method?: string; body?: string }) => Promise<unknown>>(),
}));
vi.mock('@ui/ct/verbindung', async (orig) => {
  const echt = await orig<typeof import('@ui/ct/verbindung')>();
  return {
    ...echt,
    ctAnfrage: ctMock.ctAnfrage,
    ctDaten: async (pfad: string) => {
      const r = (await ctMock.ctAnfrage(pfad)) as { data?: unknown } | null;
      return r?.data ?? r;
    },
  };
});

let admins: number[];
let anfragen: Anfrage[];
let patchFehler: { fehler: Error; ausgefuehrt?: boolean } | null;
let schlucken: boolean;

const schreiben = () => anfragen.filter((a) => a.methode !== 'GET');

beforeEach(() => {
  admins = [1, 19];
  anfragen = [];
  patchFehler = null;
  schlucken = false;
  ctMock.ctAnfrage.mockImplementation((pfad, init) => {
    const methode = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    anfragen.push({ methode, pfad, body });
    if (pfad === '/events/12' && methode === 'GET') {
      return Promise.resolve({ data: { id: 12, adminIds: [...admins] } });
    }
    if (pfad === '/events/12' && methode === 'PATCH') {
      if (!patchFehler || patchFehler.ausgefuehrt) {
        if (!schlucken) admins = body!.adminIds as number[];
      }
      return patchFehler ? Promise.reject(patchFehler.fehler) : Promise.resolve({ data: null });
    }
    if (pfad.startsWith('/persons?')) {
      return Promise.resolve({
        data: [
          { id: 1, firstName: 'Alwin', lastName: 'Friesen' },
          { id: 19, firstName: 'Spike', lastName: 'Musiker' },
        ],
      });
    }
    return Promise.reject(new ApiError(404, 'weg'));
  });
});

describe('verantwortlicheAendern: Ablauf', () => {
  it('schreibt per PATCH nur adminIds auf dem frisch gelesenen Stand – nie PUT – und liest nach', async () => {
    const jetzt = await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1, 46] });
    expect(schreiben()).toEqual([
      { methode: 'PATCH', pfad: '/events/12', body: { adminIds: [1, 46] } },
    ]);
    expect(anfragen.map((a) => a.methode)).toEqual(['GET', 'PATCH', 'GET']);
    expect(jetzt).toEqual([1, 46]);
  });

  it('nichts geändert: nichts geschrieben', async () => {
    await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [19, 1] });
    expect(schreiben()).toEqual([]);
  });

  it('wer inzwischen jemand anders eingetragen hat, bleibt – ich ändere nur meinen Teil', async () => {
    admins = [1, 19, 52];
    const jetzt = await verantwortlicheAendern({
      eventId: 12,
      gesehen: [1, 19],
      gewollt: [1, 19, 46],
    });
    expect(schreiben()[0].body).toEqual({ adminIds: [1, 19, 52, 46] });
    expect(jetzt).toEqual([1, 19, 52, 46]);
  });

  it('ist die Änderung schon da (jemand anders war schneller), wird nichts geschrieben', async () => {
    admins = [1];
    await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] });
    expect(schreiben()).toEqual([]);
  });

  it('alle entfernen schreibt die leere Liste', async () => {
    const jetzt = await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [] });
    expect(schreiben()[0].body).toEqual({ adminIds: [] });
    expect(jetzt).toEqual([]);
  });
});

describe('verantwortlicheAendern: Fehlerzweige einzeln', () => {
  const lesen = () => anfragen.filter((a) => a.methode === 'GET').length;

  it('200, aber nicht übernommen (Erfolgssignal ist kein Beleg): „ChurchTools hat die Verantwortlichen nicht übernommen“', async () => {
    schlucken = true;
    const e = await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(NichtUebernommen);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat die Verantwortlichen nicht übernommen. Bitte noch einmal versuchen.',
    );
  });

  it('fehlendes Recht (KeinSpeicherRecht, auch aus einem 401): sofort, ohne Nachlesen, mit der Meldung zu den Verantwortlichen', async () => {
    patchFehler = { fehler: new KeinSpeicherRecht(VERANTWORTLICH_VERWEIGERT) };
    const e = await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(KeinSpeicherRecht);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools erlaubt dir nicht, die Verantwortlichen zu ändern.',
    );
    expect(lesen()).toBe(1);
    expect(admins).toEqual([1, 19]);
  });

  it('anderes 4xx (z. B. 400): ausdrücklich abgelehnt – sofort, ohne Nachlesen', async () => {
    patchFehler = { fehler: new ApiError(400, 'Ungültige Personen') };
    const e = await verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }).catch(
      (x: unknown) => x,
    );
    expect((e as ApiError).status).toBe(400);
    expect(lesen()).toBe(1);
  });

  it('403 ohne ChurchTools-Rumpf (Proxy) ist unklar: nachgelesen – angekommen heißt Erfolg', async () => {
    patchFehler = { fehler: new ApiError(403, 'Proxy'), ausgefuehrt: true };
    await expect(
      verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }),
    ).resolves.toEqual([1]);
    expect(lesen()).toBe(2);
  });

  it('403 ohne Rumpf, nichts angekommen: der ursprüngliche Fehler geht weiter', async () => {
    const proxy = new ApiError(403, 'Proxy');
    patchFehler = { fehler: proxy };
    await expect(
      verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }),
    ).rejects.toBe(proxy);
    expect(lesen()).toBe(2);
  });

  it.each([
    ['502', new ApiError(502, 'Bad Gateway')],
    ['504 Zeitgrenze', new ApiError(504, 'Zeitüberschreitung')],
    ['Netz (kein ApiError)', new TypeError('Failed to fetch')],
  ])(
    '%s: nachgelesen – angekommen heißt Erfolg, sonst bleibt der Fehler (nie als Erfolg)',
    async (_n, fehler) => {
      patchFehler = { fehler, ausgefuehrt: true };
      await expect(
        verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }),
      ).resolves.toEqual([1]);

      admins = [1, 19];
      patchFehler = { fehler };
      await expect(
        verantwortlicheAendern({ eventId: 12, gesehen: [1, 19], gewollt: [1] }),
      ).rejects.toBe(fehler);
    },
  );
});

describe('ladeNamen', () => {
  it('Namen aus ChurchTools; wer fehlt, steht als „Person {Nummer}“ da', async () => {
    const namen = await ladeNamen([1, 19, 46]);
    expect(namen.get(1)).toBe('Alwin Friesen');
    expect(namen.get(19)).toBe('Spike Musiker');
    expect(namen.get(46)).toBe('Person 46');
  });

  it('scheitert das Lesen, bleiben die Nummern erhalten – nichts geht verloren', async () => {
    ctMock.ctAnfrage.mockRejectedValue(new ApiError(504, 'Zeit'));
    const namen = await ladeNamen([1, 19]);
    expect([...namen]).toEqual([
      [1, 'Person 1'],
      [19, 'Person 19'],
    ]);
  });

  it('ohne Nummern keine Anfrage', async () => {
    await ladeNamen([]);
    expect(anfragen).toEqual([]);
  });
});
