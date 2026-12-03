import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TerminFelder } from '@shared/dienstplan/terminAendern';
import { fehlerMeldung } from '@ui/ct/fehlerMeldung';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { KeinSpeicherRecht } from '@ui/ct/verbindung';
import { eintraegeDemo, type DemoEvent } from './demoEintraege';
import {
  ANMELDUNG,
  KEIN_EINTRAG,
  TERMIN_VERWEIGERT,
  terminAendern,
  terminVorschau,
} from './terminAendern';

/**
 * „Termin bearbeiten“ (T3a) gegen eine nachgestellte ChurchTools-Instanz: die Kalendereinträge der Demo (`demoEintraege`,
 * verhält sich wie am 02.12.2026 gemessen – das Event behält seine ID und folgt seinem Eintrag) und `GET /events/{id}`.
 * Jede Anfrage steht in `anfragen`; `fehlerBei` und `schlucken` lassen einzelne scheitern bzw. nichts tun.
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

const ZEITZONE = 'Europe/Berlin';
let events: DemoEvent[];
let anfragen: Anfrage[];
/** Wer diese Anfrage (Methode + Pfadanfang) bekommt, scheitert mit diesem Fehler – `ausgefuehrt`: trotzdem ausgeführt. */
let fehlerBei: { methode: string; pfad: RegExp; fehler: Error; ausgefuehrt?: boolean } | null;
/** Antworten ohne etwas zu ändern (ChurchTools sagt „200“ und ignoriert es – gemessen für `PUT /events`). */
let schlucken: { methode: string; pfad: RegExp } | null;

const ev = (id: number, name: string, tag: string, appt: number, kal = 1): DemoEvent => ({
  id,
  name,
  startDate: `${tag}T09:00:00Z`,
  endDate: `${tag}T10:30:00Z`,
  appointmentId: appt,
  calendar: {
    title: kal === 1 ? 'Gottesdienste' : 'Gemeindeveranstaltungen',
    domainIdentifier: String(kal),
  },
});

beforeEach(() => {
  // Ein Einzeltermin (Eintrag 100, Kalender 2) und eine wöchentliche Serie (Eintrag 200, Kalender 1, vier Termine).
  events = [
    ev(1, 'Gebetsabend', '2027-02-14', 100, 2),
    ev(11, 'Gottesdienst', '2027-02-07', 200),
    ev(12, 'Gottesdienst', '2027-02-14', 200),
    ev(13, 'Gottesdienst', '2027-02-21', 200),
    ev(14, 'Gottesdienst', '2027-02-28', 200),
  ];
  const eintraege = eintraegeDemo(events);
  anfragen = [];
  fehlerBei = null;
  schlucken = null;
  ctMock.ctAnfrage.mockImplementation((pfad, init) => {
    const methode = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    anfragen.push({ methode, pfad, body });
    const event = /^\/events\/(\d+)$/.exec(pfad);
    if (event && methode === 'GET') {
      const e = events.find((x) => x.id === Number(event[1]));
      return e ? Promise.resolve({ data: { ...e } }) : Promise.reject(new ApiError(404, 'weg'));
    }
    if (schlucken?.methode === methode && schlucken.pfad.test(pfad))
      return Promise.resolve({ data: null });
    const trifft = fehlerBei?.methode === methode && fehlerBei.pfad.test(pfad);
    if (trifft && !fehlerBei?.ausgefuehrt)
      return Promise.reject(fehlerBei?.fehler ?? new Error('unerwartet'));
    const r = eintraege.anfrage(methode, `/api${pfad}`, body);
    if (r === undefined) return Promise.reject(new ApiError(404, 'nicht gefunden'));
    if (trifft) return Promise.reject(fehlerBei?.fehler ?? new Error('unerwartet'));
    return Promise.resolve(r);
  });
});

const felder = (id: number): TerminFelder => {
  const e = events.find((x) => x.id === id)!;
  return {
    titel: e.name,
    beginn: e.startDate,
    ende: e.endDate!,
    kalender: Number(e.calendar!.domainIdentifier),
  };
};
const aendern = (
  id: number,
  neu: Partial<TerminFelder>,
  umfang: 'diese' | 'ab' | 'serie' = 'diese',
  gesehen = felder(id),
) =>
  terminAendern({
    eventId: id,
    zeitzone: ZEITZONE,
    gesehen,
    gewollt: { ...gesehen, ...neu },
    umfang,
  });
const event = (id: number) => events.find((x) => x.id === id)!;
const schreibend = () => anfragen.filter((a) => a.methode !== 'GET');
// Ein Tag später, eine Stunde später, eine halbe Stunde länger (Februar 2027: Berlin = UTC+1).
const SPAETER = { beginn: '2027-02-15T10:00:00Z', ende: '2027-02-15T12:00:00Z' };

describe('Einzeltermin', () => {
  it('schreibt Titel und Zeit über den Kalendereintrag – nie über /events – und lässt alles andere stehen', async () => {
    await aendern(1, { titel: 'Gebetsabend mit Abendmahl', ...SPAETER });
    expect(schreibend()).toHaveLength(1);
    expect(schreibend()[0]).toMatchObject({
      methode: 'PUT',
      pfad: '/calendars/2/appointments/100',
      body: {
        title: 'Gebetsabend mit Abendmahl',
        startDate: SPAETER.beginn,
        endDate: SPAETER.ende,
        isInternal: false,
      },
    });
    expect(event(1)).toMatchObject({
      name: 'Gebetsabend mit Abendmahl',
      startDate: SPAETER.beginn,
    });
    expect(anfragen.some((a) => a.methode !== 'GET' && a.pfad.startsWith('/events'))).toBe(false);
  });

  it('der Kalender steht in der Adresse, nicht im Rumpf', async () => {
    await aendern(1, { kalender: 1 });
    expect(schreibend()[0].pfad).toBe('/calendars/1/appointments/100');
    expect(schreibend()[0].body).not.toHaveProperty('calendarId');
    expect(event(1).calendar?.domainIdentifier).toBe('1');
    // Titel und Zeit blieben dabei, wie sie waren.
    expect(event(1)).toMatchObject({ name: 'Gebetsabend', startDate: '2027-02-14T09:00:00Z' });
  });

  it('ohne Änderung wird nichts geschrieben', async () => {
    await aendern(1, {});
    expect(schreibend()).toEqual([]);
  });

  it('ein Feld, das man nicht angefasst hat, nimmt den frischen Wert (jemand hat inzwischen in ChurchTools geändert)', async () => {
    const gesehen = felder(1);
    // Jemand anders verschiebt den Termin in ChurchTools um einen Tag.
    await aendern(1, SPAETER);
    anfragen.length = 0;
    await aendern(1, { titel: 'Neuer Titel' }, 'diese', gesehen);
    expect(event(1)).toMatchObject({ name: 'Neuer Titel', startDate: SPAETER.beginn });
  });

  it('ein Termin ohne Kalendereintrag lässt sich nicht ändern', async () => {
    delete events[0].appointmentId;
    await expect(aendern(1, { titel: 'x' })).rejects.toMatchObject({
      status: 409,
      message: KEIN_EINTRAG,
    });
    expect(schreibend()).toEqual([]);
  });

  it('eine Anmeldung am Termin: nichts wird geändert', async () => {
    const eintraege = eintraegeDemo(events);
    const roh = eintraege.anfrage('GET', '/api/calendars/2/appointments/100', undefined) as {
      data: { appointment: Record<string, unknown> };
    };
    roh.data.appointment.signup = { signupGroupTypeId: 3 };
    ctMock.ctAnfrage.mockImplementation((pfad) =>
      Promise.resolve(/^\/events\//.test(pfad) ? { data: { ...event(1) } } : roh),
    );
    await expect(aendern(1, { titel: 'x' })).rejects.toMatchObject({
      status: 409,
      message: ANMELDUNG,
    });
  });
});

describe('Serie', () => {
  it('„nur dieser“: teilt per POST, das Event behält seine ID und hängt am neuen Eintrag, die anderen bleiben', async () => {
    await aendern(12, { titel: 'Ostergottesdienst', ...SPAETER }, 'diese');
    const post = schreibend().filter((a) => a.methode === 'POST');
    expect(post).toHaveLength(1);
    expect(post[0]).toMatchObject({
      pfad: '/calendars/1/appointments/200',
      body: {
        splitDate: '2027-02-14',
        splitUntilEnd: false,
        repeatId: 0,
        title: 'Ostergottesdienst',
      },
    });
    expect(event(12)).toMatchObject({ name: 'Ostergottesdienst', startDate: SPAETER.beginn });
    expect(event(12).appointmentId).not.toBe(200);
    for (const id of [11, 13, 14]) {
      expect(event(id).appointmentId).toBe(200);
      expect(event(id).name).toBe('Gottesdienst');
    }
  });

  it('„ab diesem“: teilt bis zum Ende, Termine davor bleiben', async () => {
    await aendern(
      13,
      { titel: 'Neue Reihe', ...{ beginn: '2027-02-21T10:00:00Z', ende: '2027-02-21T11:30:00Z' } },
      'ab',
    );
    const post = schreibend().find((a) => a.methode === 'POST')!;
    expect(post.body).toMatchObject({ splitDate: '2027-02-21', splitUntilEnd: true });
    expect(event(13).name).toBe('Neue Reihe');
    expect(event(14).name).toBe('Neue Reihe');
    expect(event(13).appointmentId).toBe(event(14).appointmentId);
    expect(event(11).name).toBe('Gottesdienst');
    expect(event(12).name).toBe('Gottesdienst');
    expect(event(12).appointmentId).toBe(200);
  });

  it('„ab diesem“ am ersten Termin der Serie ist die ganze Serie – ohne Teilen (ChurchTools lehnt dort mit 422 ab)', async () => {
    await aendern(11, { titel: 'Neue Reihe' }, 'ab');
    expect(schreibend().map((a) => a.methode)).toEqual(['PUT']);
    for (const id of [11, 12, 13, 14]) expect(event(id).name).toBe('Neue Reihe');
  });

  it('„ganze Serie“: jeder Termin rückt um dieselbe Zeit wie dieser (hier einen Tag und eine Stunde)', async () => {
    const vorher = [11, 12, 13, 14].map((id) => Date.parse(event(id).startDate));
    await aendern(12, SPAETER, 'serie');
    expect(schreibend().map((a) => a.methode)).toEqual(['PUT']);
    [11, 12, 13, 14].forEach((id, i) => {
      // +1 Tag und +1 Stunde (09:00Z → 10:00Z am Folgetag), Dauer 2 Stunden.
      expect(Date.parse(event(id).startDate) - vorher[i]).toBe(25 * 3_600_000);
      expect(Date.parse(event(id).endDate!) - Date.parse(event(id).startDate)).toBe(2 * 3_600_000);
    });
    expect(event(12).appointmentId).toBe(200);
  });

  it('„ganze Serie“ nur mit neuem Titel: Zeit der Serie bleibt wie gelesen', async () => {
    await aendern(13, { titel: 'Neuer Name' }, 'serie');
    expect(schreibend()[0].body).toMatchObject({
      title: 'Neuer Name',
      startDate: '2027-02-07T09:00:00Z',
    });
    expect(event(11).startDate).toBe('2027-02-07T09:00:00Z');
  });

  it('Kalenderwechsel bei „nur dieser“: erst teilen (im Quellkalender), dann den neuen Eintrag in den Zielkalender verschieben', async () => {
    await aendern(12, { kalender: 2 }, 'diese');
    const s = schreibend();
    expect(s.map((a) => `${a.methode} ${a.pfad}`)).toEqual([
      'POST /calendars/1/appointments/200',
      `PUT /calendars/2/appointments/${event(12).appointmentId}`,
    ]);
    expect(event(12).calendar?.domainIdentifier).toBe('2');
    expect(event(13).calendar?.domainIdentifier).toBe('1');
  });

  it('Kalenderwechsel der ganzen Serie: eine Anfrage, Zielkalender in der Adresse', async () => {
    await aendern(12, { kalender: 2 }, 'serie');
    expect(schreibend().map((a) => `${a.methode} ${a.pfad}`)).toEqual([
      'PUT /calendars/2/appointments/200',
    ]);
    for (const id of [11, 12, 13, 14]) expect(event(id).calendar?.domainIdentifier).toBe('2');
  });

  it('ein zweiter Klick teilt nicht noch einmal', async () => {
    const gesehen = felder(12);
    await aendern(12, { titel: 'Ostergottesdienst' }, 'diese', gesehen);
    await aendern(12, { titel: 'Ostergottesdienst' }, 'diese', gesehen);
    expect(schreibend().filter((a) => a.methode === 'POST')).toHaveLength(1);
  });

  it('der Tag ist schon aus der Serie genommen: klare Meldung, nichts geschrieben', async () => {
    const eintraege = eintraegeDemo(events);
    // Der Tag steht als Ausnahme in der Serie, das Event hängt aber (veraltet) noch an ihr.
    const roh = eintraege.anfrage('GET', '/api/calendars/1/appointments/200', undefined) as {
      data: { appointment: { exceptions: unknown[] } };
    };
    roh.data.appointment.exceptions = [{ date: '2027-02-14' }];
    ctMock.ctAnfrage.mockImplementation((pfad, init) => {
      anfragen.push({ methode: init?.method ?? 'GET', pfad, body: undefined });
      return Promise.resolve(/^\/events\//.test(pfad) ? { data: { ...event(12) } } : roh);
    });
    await expect(aendern(12, { titel: 'x' }, 'diese')).rejects.toBeInstanceOf(ApiError);
    expect(schreibend()).toEqual([]);
  });
});

describe('Fehlerzweige', () => {
  it('403 von ChurchTools: „erlaubt dir nicht“, nichts als Erfolg gewertet', async () => {
    fehlerBei = {
      methode: 'PUT',
      pfad: /appointments/,
      fehler: new KeinSpeicherRecht(TERMIN_VERWEIGERT),
    };
    const e = await aendern(1, { titel: 'x' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(KeinSpeicherRecht);
    expect(fehlerMeldung(e).text).toBe(TERMIN_VERWEIGERT);
    expect(TERMIN_VERWEIGERT).toMatch(/^ChurchTools erlaubt dir nicht/);
    expect(event(1).name).toBe('Gebetsabend');
  });

  it('502/Netz beim Schreiben, nichts angekommen: der ursprüngliche Fehler geht weiter („gleich noch einmal“), kein „nicht übernommen“', async () => {
    fehlerBei = { methode: 'PUT', pfad: /appointments/, fehler: new ApiError(502, 'Bad Gateway') };
    const e = await aendern(1, { titel: 'x' }).catch((x: unknown) => x);
    expect(e).toMatchObject({ status: 502, message: 'Bad Gateway' });
    expect(e).not.toBeInstanceOf(NichtUebernommen);
    expect(fehlerMeldung(e).nochmal).toBe(true);
  });

  it('504 beim Schreiben, aber ChurchTools hat es doch übernommen: das Nachlesen belegt es – Erfolg', async () => {
    fehlerBei = {
      methode: 'PUT',
      pfad: /appointments/,
      fehler: new ApiError(504, 'Zeit'),
      ausgefuehrt: true,
    };
    await expect(aendern(1, { titel: 'Angekommen' })).resolves.toBeUndefined();
    expect(event(1).name).toBe('Angekommen');
  });

  it('beim Teilen: 502 und nichts passiert → der Fehler; 504, aber geteilt → Erfolg', async () => {
    fehlerBei = { methode: 'POST', pfad: /appointments/, fehler: new ApiError(502, 'x') };
    await expect(aendern(12, { titel: 'A' }, 'diese')).rejects.toMatchObject({ status: 502 });
    expect(event(12).appointmentId).toBe(200);

    fehlerBei = {
      methode: 'POST',
      pfad: /appointments/,
      fehler: new ApiError(504, 'x'),
      ausgefuehrt: true,
    };
    await expect(aendern(12, { titel: 'A' }, 'diese')).resolves.toBeUndefined();
    expect(event(12).name).toBe('A');
  });

  it('ChurchTools sagt „200“, ändert aber nichts: „ChurchTools hat … nicht übernommen“', async () => {
    schlucken = { methode: 'PUT', pfad: /appointments/ };
    const e = await aendern(1, { titel: 'x' }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(NichtUebernommen);
    expect((e as Error).message).toMatch(/ChurchTools hat .* nicht übernommen/);
  });

  it('Teilen ohne Wirkung (200, Event bleibt am alten Eintrag): „nicht übernommen“', async () => {
    schlucken = { methode: 'POST', pfad: /appointments/ };
    const e = await aendern(12, { titel: 'x' }, 'diese').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(NichtUebernommen);
  });

  it('Teilen ohne Wirkung und Kalenderwechsel: es wird NICHTS weiter geschrieben (sonst rückte die ganze Serie um)', async () => {
    schlucken = { methode: 'POST', pfad: /appointments/ };
    await expect(aendern(12, { kalender: 2 }, 'diese')).rejects.toBeInstanceOf(NichtUebernommen);
    expect(schreibend().map((a) => a.methode)).toEqual(['POST']);
    expect(event(11).calendar?.domainIdentifier).toBe('1');
  });

  it('Titel angekommen, Zeit nicht: auch das ist „nicht übernommen“ (minutengenau geprüft)', async () => {
    // ChurchTools übernimmt nur den Titel: die Zeit des Events bleibt.
    const echt = ctMock.ctAnfrage.getMockImplementation()!;
    ctMock.ctAnfrage.mockImplementation(async (pfad, init) => {
      if (init?.method === 'PUT' && init.body) {
        const b = JSON.parse(init.body) as Record<string, unknown>;
        return echt(pfad, {
          ...init,
          body: JSON.stringify({
            ...b,
            startDate: events[0].startDate,
            endDate: events[0].endDate,
          }),
        });
      }
      return echt(pfad, init);
    });
    await expect(aendern(1, { titel: 'Nur der Titel', ...SPAETER })).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
  });

  it('ein Aussetzer beim Nachlesen (504) ist kein Erfolg', async () => {
    // Das erste Lesen des Events (vor dem Schreiben) geht, erst das Nachlesen danach scheitert.
    let n = 0;
    const echt = ctMock.ctAnfrage.getMockImplementation()!;
    ctMock.ctAnfrage.mockImplementation((pfad, init) => {
      if (pfad === '/events/1' && (init?.method ?? 'GET') === 'GET' && ++n === 2)
        return Promise.reject(new ApiError(504, 'Zeit'));
      return echt(pfad, init);
    });
    await expect(aendern(1, { titel: 'x' })).rejects.toMatchObject({ status: 504 });
  });
});

describe('terminVorschau', () => {
  it('Einzeltermin: keine Serie', async () => {
    expect((await terminVorschau(1, ZEITZONE)).serie).toBeNull();
  });

  it('Serie: Anzahl, Zeitraum und „erster Termin“ aus ChurchTools', async () => {
    const mitte = await terminVorschau(13, ZEITZONE);
    expect(mitte.tag).toBe('2027-02-21');
    expect(mitte.serie).toEqual({ erster: false, anzahl: 4, von: '2027-02-07', bis: '2027-02-28' });
    expect((await terminVorschau(11, ZEITZONE)).serie?.erster).toBe(true);
  });
});
