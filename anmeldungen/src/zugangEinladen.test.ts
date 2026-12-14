import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { ApiError, NichtUebernommen, Unklar } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { EINLADEN_KEIN_RECHT, EINLADEN_UNKLAR } from '@shared/anmeldung/zugang';
import { zugangEinladen } from './zugangEinladen';

/**
 * **Eine Person zu ChurchTools einladen** (L5) gegen ein nachgestelltes ChurchTools: Die Person hat einen
 * `invitationStatus`, `POST /persons/{id}/invite` setzt ihn auf `pending`. Die Zweige einzeln – vor dem Schicken (nichts
 * passiert), beim Schicken (403 / vorübergehend = unklar) und beim Nachlesen (nicht übernommen / unklar).
 */
const ID = 42;
interface P {
  invitationStatus: string | null;
  email: string | null;
  isArchived?: boolean;
}
let person: P;
let aufrufe: string[];
/** Antwort des POST: Status (200 = ChurchTools tut es), `netz` = fetch wirft, `still` = 200 ohne etwas zu tun. */
let einladen: { status: number; netz?: boolean; still?: boolean; body?: unknown };
/** Ab dem wievielten GET der Person die Antwort ein Fehler ist (0 = der erste, Infinity = nie). */
let lesenFehltAb: number;
let gelesen: number;

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  person = { invitationStatus: 'not_invited', email: 'tom@beispiel.test' };
  aufrufe = [];
  einladen = { status: 200 };
  lesenFehltAb = Infinity;
  gelesen = 0;
  vi.stubGlobal('window', {
    settings: { base_url: 'https://ct.test/' },
    location: { origin: 'https://ct.test' },
  });
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const pfad = url.pathname.replace(/^\/api/, '');
    const m = (init?.method ?? 'GET').toUpperCase();
    if (pfad === '/csrftoken') return json(200, { data: 't' });
    aufrufe.push(`${m} ${pfad}`);
    if (m === 'GET' && pfad === '/persons') {
      if (gelesen++ >= lesenFehltAb) return json(503, {});
      return json(200, { data: [{ id: ID, firstName: 'Tom', lastName: 'Test', ...person }] });
    }
    if (m === 'POST' && pfad === `/persons/${ID}/invite`) {
      if (einladen.netz) throw new TypeError('Failed to fetch');
      if (einladen.status === 200 && !einladen.still) person.invitationStatus = 'pending';
      return json(einladen.status, einladen.body ?? {});
    }
    return json(404, {});
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const schreibend = () => aufrufe.filter((a) => a.startsWith('POST'));

describe('zugangEinladen (L5)', () => {
  it('schickt die Einladung und belegt sie durch Nachlesen (pending)', async () => {
    const r = await zugangEinladen(ID, 'Tom Test');
    expect(r).toEqual({ status: 'pending', nochmal: false, email: 'tom@beispiel.test' });
    // Reihenfolge: lesen → schicken → nachlesen.
    expect(aufrufe).toEqual(['GET /persons', `POST /persons/${ID}/invite`, 'GET /persons']);
  });

  it('war sie schon eingeladen (pending): „noch einmal“ – ehrlich als solche gemeldet', async () => {
    person.invitationStatus = 'pending';
    expect(await zugangEinladen(ID, 'Tom Test')).toMatchObject({
      status: 'pending',
      nochmal: true,
    });
    expect(schreibend()).toHaveLength(1);
  });

  it('hat inzwischen einen Zugang (accepted) → Hinweis, es wird NICHTS geschickt', async () => {
    person.invitationStatus = 'accepted';
    await expect(zugangEinladen(ID, 'Tom Test')).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('hat inzwischen einen Zugang') as unknown,
    });
    expect(schreibend()).toEqual([]);
  });

  it('archiviert → Hinweis, nichts geschickt', async () => {
    person.isArchived = true;
    await expect(zugangEinladen(ID, 'Tom Test')).rejects.toMatchObject({ status: 409 });
    expect(schreibend()).toEqual([]);
  });

  it.each([null, '', '   '])(
    'ohne E-Mail-Adresse (%j) → verständlicher Hinweis, nichts geschickt',
    async (mail) => {
      person.email = mail;
      await expect(zugangEinladen(ID, 'Tom Test')).rejects.toMatchObject({
        status: 422,
        message: expect.stringContaining('keine E-Mail-Adresse') as unknown,
      });
      expect(schreibend()).toEqual([]);
    },
  );

  it('403 beim Schicken → Klartext „Recht fehlt“, Status unverändert', async () => {
    einladen = {
      status: 403,
      body: { messageKey: 'error.forbidden.invite', message: 'Forbidden' },
    };
    const e = await zugangEinladen(ID, 'Tom Test').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(fehlerMeldung(e).text).toBe(EINLADEN_KEIN_RECHT);
    expect(person.invitationStatus).toBe('not_invited');
  });

  it.each([
    ['502', { status: 502 }],
    ['503', { status: 503 }],
    ['504 (Zeitüberschreitung)', { status: 504 }],
    ['Netzfehler', { status: 200, netz: true }],
  ])(
    '%s beim Schicken → UNKLAR (nie „eingeladen“, nie „nicht eingeladen“), nicht zum Wiederholen',
    async (_, e) => {
      einladen = e;
      const fehler = await zugangEinladen(ID, 'Tom Test').catch((x: unknown) => x);
      expect(fehler).toBeInstanceOf(Unklar);
      expect(fehlerMeldung(fehler)).toEqual({ text: EINLADEN_UNKLAR, nochmal: false });
      // Es wurde nicht nachgelesen, um etwas zu behaupten.
      expect(aufrufe.filter((a) => a === 'GET /persons')).toHaveLength(1);
    },
  );

  it.each([404, 409, 422, 429])(
    '%i beim Schicken → nichts geschickt, normaler Fehler (nicht „unklar“)',
    async (status) => {
      einladen = { status };
      const fehler = await zugangEinladen(ID, 'Tom Test').catch((x: unknown) => x);
      expect(fehler).toBeInstanceOf(ApiError);
      expect(fehler).not.toBeInstanceOf(Unklar);
    },
  );

  it('ChurchTools sagt 200 und tut nichts (Nachlesen: not_invited) → NichtUebernommen', async () => {
    einladen = { status: 200, still: true };
    await expect(zugangEinladen(ID, 'Tom Test')).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('war schon pending und das Nachlesen zeigt not_invited → ebenfalls nicht übernommen', async () => {
    person.invitationStatus = 'pending';
    einladen = { status: 200, still: true };
    // Die Einladung verschwindet (Gegenstelle setzt zurück) – nie „geschickt“ melden.
    vi.mocked(globalThis.fetch).mockImplementationOnce(async () =>
      json(200, { data: [{ id: ID, invitationStatus: 'pending', email: 'tom@beispiel.test' }] }),
    );
    vi.mocked(globalThis.fetch).mockImplementationOnce(async () => json(200, {})); // csrftoken
    vi.mocked(globalThis.fetch).mockImplementationOnce(async () => json(200, {})); // POST
    vi.mocked(globalThis.fetch).mockImplementationOnce(async () =>
      json(200, {
        data: [{ id: ID, invitationStatus: 'not_invited', email: 'tom@beispiel.test' }],
      }),
    );
    await expect(zugangEinladen(ID, 'Tom Test')).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('Nachlesen unbekannter Status → nicht bestätigt (NichtUebernommen), nichts geraten', async () => {
    einladen = { status: 200, still: true };
    person.invitationStatus = 'seltsam';
    await expect(zugangEinladen(ID, 'Tom Test')).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('Nachlesen scheitert vorübergehend (503) → UNKLAR, die Einladung kann raus sein', async () => {
    lesenFehltAb = 1;
    const fehler = await zugangEinladen(ID, 'Tom Test').catch((x: unknown) => x);
    expect(fehler).toBeInstanceOf(Unklar);
    expect(schreibend()).toHaveLength(1);
  });

  it('das erste Lesen scheitert (503) → nichts geschickt, normaler Fehler „antwortet nicht“', async () => {
    lesenFehltAb = 0;
    const fehler = await zugangEinladen(ID, 'Tom Test').catch((x: unknown) => x);
    expect(fehler).toMatchObject({ status: 503 });
    expect(fehler).not.toBeInstanceOf(Unklar);
    expect(schreibend()).toEqual([]);
    expect(fehlerMeldung(fehler).text).toContain('antwortet gerade nicht');
  });
});
