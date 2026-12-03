import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import {
  ABSAGE_VERWEIGERT,
  ladeAbsageStand,
  LOESCHEN_VERWEIGERT,
  terminAbsagen,
  terminLoeschen,
} from './terminAbsagen';

/**
 * „Termin absagen“ (T3b) gegen eine nachgestellte ChurchTools-Instanz, wie am 02.12.2026 gemessen: `POST …/cancel` setzt
 * `isCanceled` (mit `sendMail` eine Mail je Person), `DELETE` entfernt das Event (danach 404). `fehlerBei` lässt eine
 * Anfrage scheitern – mit `ausgefuehrt` kommt sie trotzdem an (die Antwort ging verloren); `schlucken` antwortet 204, ohne
 * etwas zu tun (ein Erfolgssignal, das nichts bedeutet).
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

let event: { id: number; name: string; isCanceled: boolean; eventServices: unknown[] } | null;
let anfragen: Anfrage[];
let mails: number;
let fehlerBei: { methode: string; pfad: RegExp; fehler: Error; ausgefuehrt?: boolean } | null;
let schlucken: { methode: string; pfad: RegExp } | null;

beforeEach(() => {
  event = {
    id: 12,
    name: 'Gottesdienst',
    isCanceled: false,
    eventServices: [
      { id: 1, serviceId: 6, personId: 1, name: 'Alwin', isAccepted: true },
      { id: 2, serviceId: 9, personId: 19, name: 'Spike', isAccepted: false },
      { id: 3, serviceId: 9, personId: null, name: 'Gast', isAccepted: false },
    ],
  };
  anfragen = [];
  mails = 0;
  fehlerBei = null;
  schlucken = null;
  ctMock.ctAnfrage.mockImplementation((pfad, init) => {
    const methode = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    anfragen.push({ methode, pfad, body });
    if (methode === 'GET') {
      return event
        ? Promise.resolve({ data: { ...event } })
        : Promise.reject(new ApiError(404, 'weg'));
    }
    const fb = fehlerBei;
    const trifft = fb?.methode === methode && fb.pfad.test(pfad);
    if (trifft && !fb.ausgefuehrt) return Promise.reject(fb.fehler);
    const wirkt = !(schlucken?.methode === methode && schlucken.pfad.test(pfad));
    if (wirkt && event) {
      if (/\/cancel$/.test(pfad)) {
        event.isCanceled = true;
        if (body?.sendMail === true) mails += 2;
      } else if (methode === 'DELETE') event = null;
    }
    if (trifft) return Promise.reject(fb.fehler);
    return Promise.resolve(null);
  });
});

const schreibend = () => anfragen.filter((a) => a.methode !== 'GET');
const fehlerVon = async (p: Promise<unknown>): Promise<unknown> =>
  p.then(
    () => null,
    (e: unknown) => e,
  );

describe('ladeAbsageStand', () => {
  it('liest „schon abgesagt“ und die Zahl der Personen frisch, mit den Plätzen', async () => {
    expect(await ladeAbsageStand(12)).toEqual({ abgesagt: false, empfaenger: 2 });
    expect(anfragen[0].pfad).toBe('/events/12?include=eventServices');
  });
});

describe('terminAbsagen', () => {
  it('sagt per POST …/cancel mit sendMail ab – nie per PUT/PATCH', async () => {
    expect(await terminAbsagen(12, true)).toEqual({ mailGesendet: true });
    expect(schreibend()).toEqual([
      { methode: 'POST', pfad: '/events/12/cancel', body: { sendMail: true } },
    ]);
    expect(event?.isCanceled).toBe(true);
    expect(mails).toBe(2);
  });

  it('ohne Haken: sendMail false, keine Mail', async () => {
    expect(await terminAbsagen(12, false)).toEqual({ mailGesendet: false });
    expect(schreibend()[0].body).toEqual({ sendMail: false });
    expect(mails).toBe(0);
  });

  it('schon abgesagt: kein zweites cancel, keine zweite Mail', async () => {
    event!.isCanceled = true;
    expect(await terminAbsagen(12, true)).toEqual({ mailGesendet: false });
    expect(schreibend()).toEqual([]);
    expect(mails).toBe(0);
  });

  it('„nicht übernommen“: 204, aber das Event ist nicht abgesagt → Fehler, nie Erfolg', async () => {
    schlucken = { methode: 'POST', pfad: /cancel$/ };
    const e = await fehlerVon(terminAbsagen(12, true));
    expect(e).toBeInstanceOf(NichtUebernommen);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat die Absage nicht übernommen. Bitte noch einmal versuchen.',
    );
  });

  it('403 von ChurchTools: sofort abgelehnt mit dem Satz, ohne Nachlesen', async () => {
    fehlerBei = {
      methode: 'POST',
      pfad: /cancel$/,
      fehler: new KeinSpeicherRecht(ABSAGE_VERWEIGERT),
    };
    const e = await fehlerVon(terminAbsagen(12, true));
    expect(e).toBeInstanceOf(KeinSpeicherRecht);
    expect(fehlerMeldung(e).text).toBe('ChurchTools erlaubt dir nicht, diesen Termin abzusagen.');
    // nur das Lesen davor – nach der Ablehnung wird nicht noch einmal nachgelesen
    expect(anfragen.filter((a) => a.methode === 'GET')).toHaveLength(1);
  });

  it('502 und nichts angekommen: der Fehler „gleich noch einmal“, nicht Erfolg und nicht „abgelehnt“', async () => {
    fehlerBei = { methode: 'POST', pfad: /cancel$/, fehler: new ApiError(502, 'Bad Gateway') };
    const e = await fehlerVon(terminAbsagen(12, true));
    expect(e).toBe(fehlerBei.fehler);
    expect(fehlerMeldung(e)).toEqual({
      text: 'ChurchTools antwortet gerade nicht. Bitte versuch es gleich noch einmal.',
      nochmal: true,
    });
    expect(event?.isCanceled).toBe(false);
  });

  it('Netzfehler (keine Antwort) und nichts angekommen: derselbe Fehler', async () => {
    fehlerBei = { methode: 'POST', pfad: /cancel$/, fehler: new TypeError('Failed to fetch') };
    const e = await fehlerVon(terminAbsagen(12, true));
    expect(e).toBe(fehlerBei.fehler);
    expect(event?.isCanceled).toBe(false);
  });

  it('504, aber die Absage ist angekommen: Erfolg (nachgelesen)', async () => {
    fehlerBei = {
      methode: 'POST',
      pfad: /cancel$/,
      fehler: new ApiError(504, 'Timeout'),
      ausgefuehrt: true,
    };
    expect(await terminAbsagen(12, true)).toEqual({ mailGesendet: true });
    expect(event?.isCanceled).toBe(true);
  });

  it('ein zweiter Klick nach der unklaren Antwort sendet kein zweites cancel', async () => {
    fehlerBei = {
      methode: 'POST',
      pfad: /cancel$/,
      fehler: new ApiError(504, 'Timeout'),
      ausgefuehrt: true,
    };
    await terminAbsagen(12, true);
    await terminAbsagen(12, true);
    expect(schreibend()).toHaveLength(1);
    expect(mails).toBe(2);
  });

  it('das Nachlesen scheitert vorübergehend: Fehler, kein Erfolg', async () => {
    // Lesen 1 (vorher) klappt, Lesen 2 (nachher) scheitert
    const lesen = ctMock.ctAnfrage.getMockImplementation()!;
    let n = 0;
    ctMock.ctAnfrage.mockImplementation((pfad, init) => {
      if ((init?.method ?? 'GET') === 'GET' && ++n === 2)
        return Promise.reject(new ApiError(504, 'Timeout'));
      return lesen(pfad, init);
    });
    const e = await fehlerVon(terminAbsagen(12, true));
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).status).toBe(504);
  });
});

describe('terminLoeschen', () => {
  it('löscht per DELETE /events/{id} und liest 404 nach', async () => {
    await terminLoeschen(12);
    expect(schreibend()).toEqual([{ methode: 'DELETE', pfad: '/events/12', body: undefined }]);
    expect(event).toBeNull();
  });

  it('Reihenfolge: erst cancel, dann delete – und die Mail geht nur beim cancel raus', async () => {
    await terminAbsagen(12, true);
    await terminLoeschen(12);
    expect(schreibend().map((a) => `${a.methode} ${a.pfad}`)).toEqual([
      'POST /events/12/cancel',
      'DELETE /events/12',
    ]);
    expect(mails).toBe(2);
  });

  it('ist es schon weg (404), ist das Ziel erreicht – kein DELETE', async () => {
    event = null;
    await terminLoeschen(12);
    expect(schreibend()).toEqual([]);
  });

  it('„nicht übernommen“: 204, aber das Event steht noch → Fehler', async () => {
    schlucken = { methode: 'DELETE', pfad: /^\/events\/12$/ };
    const e = await fehlerVon(terminLoeschen(12));
    expect(e).toBeInstanceOf(NichtUebernommen);
    expect(fehlerMeldung(e).text).toBe(
      'ChurchTools hat das Löschen nicht übernommen. Bitte noch einmal versuchen.',
    );
  });

  it('403 von ChurchTools: abgelehnt mit dem Satz', async () => {
    fehlerBei = {
      methode: 'DELETE',
      pfad: /^\/events\/12$/,
      fehler: new KeinSpeicherRecht(LOESCHEN_VERWEIGERT),
    };
    const e = await fehlerVon(terminLoeschen(12));
    expect(fehlerMeldung(e).text).toBe('ChurchTools erlaubt dir nicht, diesen Termin zu löschen.');
    expect(event).not.toBeNull();
    // nur das Lesen davor – nach der Ablehnung wird nicht noch einmal nachgelesen
    expect(anfragen.filter((x) => x.methode === 'GET')).toHaveLength(1);
  });

  it('502 und nichts gelöscht: „gleich noch einmal“; 504 und gelöscht: Erfolg', async () => {
    fehlerBei = {
      methode: 'DELETE',
      pfad: /^\/events\/12$/,
      fehler: new ApiError(502, 'Bad Gateway'),
    };
    const e = await fehlerVon(terminLoeschen(12));
    expect(e).toBe(fehlerBei.fehler);
    expect(event).not.toBeNull();

    fehlerBei = {
      methode: 'DELETE',
      pfad: /^\/events\/12$/,
      fehler: new ApiError(504, 'Timeout'),
      ausgefuehrt: true,
    };
    await terminLoeschen(12);
    expect(event).toBeNull();
  });

  it('das Nachlesen scheitert vorübergehend: Fehler, kein Erfolg', async () => {
    const lesen = ctMock.ctAnfrage.getMockImplementation()!;
    let n = 0;
    ctMock.ctAnfrage.mockImplementation((pfad, init) => {
      if ((init?.method ?? 'GET') === 'GET' && ++n === 2)
        return Promise.reject(new ApiError(502, 'x'));
      return lesen(pfad, init);
    });
    const e = await fehlerVon(terminLoeschen(12));
    expect((e as ApiError).status).toBe(502);
  });
});
