import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import { ApiError, NichtUebernommen, Unklar } from '@ui/ct/fehler';
import { plusTage } from '@shared/ct/datum';
import { _vergissGemeindeZeitzone, heuteImKalender, merkeGemeindeZeitzone } from '@shared/ct/zeit';
import {
  ERGEBNIS_OHNE,
  NACHWEIS_AUFGABE_ERNEUT,
  NACHWEIS_AUFGABE_ERSTE,
  NACHWEIS_FELDER,
  nachweisNotiz,
  type NachweisEinstellungen,
} from '@shared/anmeldung/nachweise';
import { nachweisGueltigBis, plusJahre } from '@shared/anmeldung/nachweisStand';
import * as Gemeinde from './gemeinde';
import { GibtEsSchon } from './vonHand';
import {
  EingetragenOhneEinsicht,
  SchonInDerGruppe,
  personZumNachweis,
  type PersonEintragenEingabe,
} from './nachweisPersonEintragen';
import { FalschesNachweisCt } from './nachweisArten.testutil';

/**
 * „Person eintragen“ (N4) gegen das nachgestellte ChurchTools der Nachweise. Der Ablauf der Art ist nachgebaut wie gemessen
 * (M13): Wer aktiv als Teilnehmer eingetragen wird, hat im selben Aufruf die Aufgabe „Einsicht nehmen“. Soll-Werte aus den
 * Erzeugern (`nachweisGueltigBis`, `NACHWEIS_FELDER`). Die Fehlerzweige des Eintragens einzeln; und: es wird **nie**
 * ausgetragen.
 */
vi.mock('@ui/ct/verbindung', async (original) => ({
  ...(await original<typeof import('@ui/ct/verbindung')>()),
  ctAnfrage: vi.fn(),
  ctDaten: vi.fn(),
  ctAlleSeiten: vi.fn(),
}));
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);
vi.mock('./gemeinde', async (original) => ({
  ...(await original<typeof import('./gemeinde')>()),
  gespeicherteVorgaben: vi.fn(),
}));
const ct = vi.mocked(V);
const gemeinde = vi.mocked(Gemeinde);

let falsch: FalschesNachweisCt;
/** Legt der nachgebaute Ablauf beim Eintragen „Einsicht nehmen“ an? (M13: ja, im selben Aufruf) */
let ablauf: boolean;
/** Personen, die `POST /persons` angelegt hat. */
let angelegt: { firstName: string; lastName: string; email?: string }[];
const HEUTE = heuteImKalender();
const E: NachweisEinstellungen = { gueltigJahre: 3, ab: 'ausstellung', betreff: 'B', text: 'T' };
const AUSGESTELLT = plusTage(HEUTE, -8);
const sofort = () => Promise.resolve();

beforeEach(() => {
  merkeGemeindeZeitzone({ timezone: 'Europe/Berlin' });
  falsch = new FalschesNachweisCt().mitArt();
  falsch.serverHeute = HEUTE;
  ablauf = true;
  angelegt = [];
  gemeinde.gespeicherteVorgaben
    .mockReset()
    .mockResolvedValue({ statusId: 3, campusId: 0, departmentId: 1 });
  ct.ctDaten.mockReset().mockImplementation((pfad: string) => falsch.holen(pfad));
  ct.ctAlleSeiten.mockReset().mockImplementation((pfad: string) => falsch.alleSeiten(pfad));
  ct.ctAnfrage.mockReset().mockImplementation(async (pfad: string, opt?: unknown) => {
    const o = (opt ?? {}) as { method?: string; body?: string };
    const kopf = o.method ?? 'GET';
    const json = typeof o.body === 'string' ? JSON.parse(o.body) : undefined;
    if (kopf === 'GET') return { data: await falsch.holen(pfad) };
    if (pfad.startsWith('/persons') && kopf === 'POST') {
      falsch.aufrufe.push({ methode: kopf, pfad, json });
      const j = json as { firstName: string; lastName: string; email?: string };
      angelegt.push(j);
      const id = 900 + angelegt.length;
      falsch.personen.set(id, {
        id,
        firstName: j.firstName,
        lastName: j.lastName,
        email: j.email ?? null,
        birthday: null,
        street: null,
        zip: null,
        city: null,
      });
      return { data: { id } };
    }
    const r = await falsch.schicken(pfad, kopf, json);
    const m = /^\/groups\/(\d+)\/members\/(\d+)$/.exec(pfad);
    // Der Ablauf der Art (Rolle Teilnehmer + aktiv): Mail, Einladung, „Einsicht nehmen“ – alles im selben Aufruf (M13).
    if (m && kopf === 'PUT' && ablauf && json?.groupMemberStatus === 'active')
      falsch.aufgabeSetzen(Number(m[1]), {
        personId: Number(m[2]),
        title: NACHWEIS_AUFGABE_ERSTE,
        createdDate: `${HEUTE}T10:00:00Z`,
      });
    return r;
  });
});
afterEach(() => _vergissGemeindeZeitzone());

function art() {
  const g = falsch.gruppeAnlegen('Nachweis: Führungszeugnis', nachweisNotiz(E));
  falsch.felder.set(
    g.id,
    NACHWEIS_FELDER.map((f, i) => ({
      id: 500 + i,
      name: f.name,
      fieldTypeCode: f.fieldTypeCode,
      securityLevel: 4,
      useInRegistrationForm: false,
      requiredInRegistrationForm: false,
      ...('optionen' in f
        ? { options: f.optionen.map((o, j) => ({ id: String(335 + j * 3), name: o })) }
        : {}),
    })),
  );
  return g;
}

const eingabe = (
  g: { id: number },
  extra: Partial<PersonEintragenEingabe> = {},
): PersonEintragenEingabe => ({
  art: { id: g.id, name: 'Führungszeugnis', einstellungen: E },
  typId: 11,
  wer: { art: 'da', personId: 20, name: 'Lena Probst' },
  heute: HEUTE,
  einsicht: null,
  ...extra,
});
const EINSICHT = { eingesehenAm: HEUTE, ausgestelltAm: AUSGESTELLT, ergebnis: 'ohne' as const };
const zeit = { warte: sofort, pauseMs: 0 };
const mitglied = (g: number, p: number) => falsch.mitglieder.get(g)?.find((x) => x.personId === p);
const nieAusgetragen = () => expect(falsch.schreibend('DELETE')).toEqual([]);
const feld = (g: number, p: number, name: string) => {
  const f = falsch.felder.get(g)!.find((x) => x.name === name)!;
  return mitglied(g, p)!.fields.find((x) => x.id === f.id)?.value;
};

describe('Aufforderung schicken', () => {
  it('trägt aktiv als Teilnehmer ein – über PUT mit only_add (die eine Eintrage-Regel) – und nachgelesen', async () => {
    const g = art();
    const r = await personZumNachweis(eingabe(g));
    const put = falsch.schreibend(`PUT /groups/${g.id}/members/20`);
    expect(put).toHaveLength(1);
    expect(put[0].json).toEqual({
      groupTypeRoleId: 53,
      groupMemberStatus: 'active',
      only_add: true,
    });
    expect(mitglied(g.id, 20)).toMatchObject({ groupTypeRoleId: 53, groupMemberStatus: 'active' });
    expect(r).toEqual({
      personId: 20,
      text: 'Lena Probst ist in „Nachweis: Führungszeugnis“ – ChurchTools hat die Aufforderung geschickt.',
    });
    // Ohne Einsicht: keine Felder, keine Aufgabe angefasst.
    expect(falsch.schreibend('PATCH')).toEqual([]);
    expect(falsch.schreibend('/followups/')).toEqual([]);
  });

  it('nachgelesen nicht da (ChurchTools sagt 200, legt aber nichts an) → NichtUebernommen', async () => {
    const g = art();
    falsch.ignoriere.push(`PUT /groups/${g.id}/members/20`);
    await expect(personZumNachweis(eingabe(g))).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('eine neue Person wird mit den Vorgaben der Gemeinde angelegt und dann eingetragen', async () => {
    const g = art();
    const r = await personZumNachweis(
      eingabe(g, {
        wer: {
          art: 'neu',
          neu: {
            vor: 'Nele',
            nach: 'Nachtrag',
            geburtstag: null,
            email: 'nele@example.org',
            zugestimmt: 'selbst',
          },
          trotzdem: false,
        },
      }),
    );
    expect(angelegt).toEqual([
      expect.objectContaining({
        firstName: 'Nele',
        lastName: 'Nachtrag',
        email: 'nele@example.org',
        statusId: 3,
        campusId: 0,
        departmentIds: [1],
      }),
    ]);
    expect(mitglied(g.id, r.personId)?.groupMemberStatus).toBe('active');
    expect(r.text).toContain('Nele Nachtrag');
  });

  it('ohne Vorgaben der Gemeinde wird niemand angelegt und nichts eingetragen', async () => {
    const g = art();
    gemeinde.gespeicherteVorgaben.mockResolvedValue(null);
    await expect(
      personZumNachweis(
        eingabe(g, {
          wer: {
            art: 'neu',
            neu: { vor: 'A', nach: 'B', geburtstag: null, email: 'a@b.de', zugestimmt: 'selbst' },
            trotzdem: false,
          },
        }),
      ),
    ).rejects.toThrow(/Status, Standort und Bereich/);
    expect(angelegt).toEqual([]);
    expect(falsch.schreibend('PUT')).toEqual([]);
  });

  it('gleicher Name beim Anlegen → GibtEsSchon, nichts eingetragen', async () => {
    const g = art();
    ct.ctAnfrage.mockImplementationOnce(async () => {
      throw new ApiError(400, 'doppelt', { args: { duplicatePersonId: 77 } });
    });
    // Die erste Anfrage nach den Rollen läuft über ctDaten; die erste ctAnfrage ist das Anlegen.
    await expect(
      personZumNachweis(
        eingabe(g, {
          wer: {
            art: 'neu',
            neu: { vor: 'A', nach: 'B', geburtstag: null, email: 'a@b.de', zugestimmt: 'selbst' },
            trotzdem: false,
          },
        }),
      ),
    ).rejects.toBeInstanceOf(GibtEsSchon);
    expect(falsch.schreibend('PUT')).toEqual([]);
  });
});

describe('Fehler beim Eintragen – die Zweige einzeln', () => {
  it('schon in der Gruppe (403 already-in-group) → SchonInDerGruppe, nichts verändert', async () => {
    const g = art();
    falsch.mitgliedSetzen(g.id, { personId: 20 });
    const e = await personZumNachweis(eingabe(g)).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(SchonInDerGruppe);
    expect((e as SchonInDerGruppe).personId).toBe(20);
    expect(falsch.aufgaben.get(g.id) ?? []).toEqual([]);
  });

  it('anderes 403 → kein Recht an dieser Art, mit Namen der Art', async () => {
    const g = art();
    falsch.scheitert.push({ muster: `PUT /groups/${g.id}/members/20`, status: 403 });
    await expect(personZumNachweis(eingabe(g))).rejects.toThrow(
      /Recht, in „Nachweis: Führungszeugnis“ einzutragen/,
    );
  });

  it('404 → Gruppe oder Person gibt es nicht (mehr)', async () => {
    const g = art();
    falsch.scheitert.push({ muster: `PUT /groups/${g.id}/members/20`, status: 404 });
    const e = await personZumNachweis(eingabe(g)).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).status).toBe(404);
    expect((e as Error).message).toMatch(/gibt es in ChurchTools nicht/);
  });

  it('5xx, aber nachgelesen doch eingetragen → weiter wie eingetragen (mit Einsicht)', async () => {
    const g = art();
    ct.ctAnfrage.mockImplementationOnce(async (pfad: string, opt?: unknown) => {
      // Kommt an, aber die Antwort geht verloren.
      const o = opt as { body: string };
      await falsch.schicken(pfad, 'PUT', JSON.parse(o.body));
      falsch.aufgabeSetzen(g.id, { personId: 20, createdDate: `${HEUTE}T10:00:00Z` });
      throw new ApiError(504, 'Zeitüberschreitung');
    });
    const r = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), zeit);
    expect(r.text).toContain('Einsicht bei Lena Probst festgehalten');
  });

  it('5xx und nachgelesen nicht drin → „nicht eingetragen“, nichts verbucht', async () => {
    const g = art();
    falsch.scheitert.push({ muster: `PUT /groups/${g.id}/members/20`, status: 503 });
    const e = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), zeit).catch(
      (x: unknown) => x,
    );
    expect((e as Error).message).toMatch(/Lena Probst ist nicht eingetragen/);
    expect(e).not.toBeInstanceOf(EingetragenOhneEinsicht);
    expect(falsch.schreibend('PATCH')).toEqual([]);
  });

  it('Drosselung (429) zählt wie vorübergehend – erst nachsehen', async () => {
    const g = art();
    falsch.scheitert.push({ muster: `PUT /groups/${g.id}/members/20`, status: 429 });
    await expect(personZumNachweis(eingabe(g))).rejects.toThrow(/nicht eingetragen/);
  });

  it('5xx und auch das Nachsehen scheitert → Unklar (erst nachsehen, nicht einfach wiederholen)', async () => {
    const g = art();
    falsch.scheitert.push({ muster: `PUT /groups/${g.id}/members/20`, status: 503 });
    const holen = falsch.holen;
    ct.ctDaten.mockImplementation((pfad: string) =>
      pfad === `/groups/${g.id}/members/20`
        ? Promise.reject(new ApiError(503, 'weg'))
        : holen(pfad),
    );
    const e = await personZumNachweis(eingabe(g)).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(Unklar);
    expect((e as Error).message).toMatch(/ließ sich nicht prüfen/);
  });
});

describe('Einsicht gleich festhalten', () => {
  it('trägt ein, schreibt die drei Felder, erledigt „Einsicht nehmen“ und legt „Erneut einsehen“ auf Gültig bis', async () => {
    const g = art();
    const r = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), zeit);
    const bis = nachweisGueltigBis(E, { eingesehenAm: HEUTE, ausgestelltAm: AUSGESTELLT })!;
    expect(bis).toBe(plusJahre(AUSGESTELLT, 3));
    expect(feld(g.id, 20, NACHWEIS_FELDER[0].name)).toBe(HEUTE);
    expect(feld(g.id, 20, NACHWEIS_FELDER[1].name)).toBe(AUSGESTELLT);
    expect(feld(g.id, 20, NACHWEIS_FELDER[2].name)).toBe(
      falsch.optionsNummer(g.id, NACHWEIS_FELDER[2].name, ERGEBNIS_OHNE),
    );
    const aufg = falsch.aufgaben.get(g.id)!;
    expect(aufg.find((a) => a.title === NACHWEIS_AUFGABE_ERSTE)?.doneDate).toBeTruthy();
    expect(aufg.find((a) => a.title === NACHWEIS_AUFGABE_ERNEUT)?.effectiveDueDate).toBe(bis);
    expect(r.text).toMatch(
      /Einsicht bei Lena Probst festgehalten.*Die Aufforderung ging trotzdem raus\./,
    );
    nieAusgetragen();
  });

  it('kommt „Einsicht nehmen“ nicht, wird mehrmals geschaut – dann „eingetragen, Einsicht fehlt“, nie ausgetragen', async () => {
    const g = art();
    ablauf = false;
    const warte = vi.fn(sofort);
    const e = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), {
      warte,
      pauseMs: 0,
      aufgabeVersuche: 3,
    }).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(EingetragenOhneEinsicht);
    expect((e as Error).message).toMatch(/Lena Probst ist eingetragen, die Aufforderung ist raus/);
    expect(warte).toHaveBeenCalledTimes(2);
    expect(mitglied(g.id, 20)?.groupMemberStatus).toBe('active');
    expect(falsch.schreibend('PATCH')).toEqual([]);
    nieAusgetragen();
  });

  it('erscheint die Aufgabe erst beim zweiten Blick, wird festgehalten', async () => {
    const g = art();
    ablauf = false;
    const warte = vi.fn(() => {
      if (!(falsch.aufgaben.get(g.id) ?? []).length)
        falsch.aufgabeSetzen(g.id, { personId: 20, createdDate: `${HEUTE}T10:00:00Z` });
      return sofort();
    });
    const r = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), {
      warte,
      pauseMs: 0,
    });
    expect(warte).toHaveBeenCalledTimes(1);
    expect(r.text).toContain('festgehalten');
  });

  it('scheitert das Schreiben der Felder → „eingetragen, Einsicht fehlt“, Person bleibt drin', async () => {
    const g = art();
    falsch.scheitert.push({ muster: `PATCH /groups/${g.id}/members/20`, status: 503 });
    const e = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), zeit).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(EingetragenOhneEinsicht);
    expect((e as Error).message).toMatch(/„Einsicht festhalten“ wählen/);
    expect(mitglied(g.id, 20)?.groupMemberStatus).toBe('active');
    nieAusgetragen();
  });

  it('scheitert das Erledigen der Aufgabe (Teilerfolg) → die Meldung sagt, was steht, Person bleibt drin', async () => {
    const g = art();
    falsch.scheitert.push({ muster: '/complete', status: 503 });
    const e = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), zeit).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(EingetragenOhneEinsicht);
    expect((e as Error).message).toMatch(/Die Angaben sind in ChurchTools gespeichert/);
    expect(feld(g.id, 20, NACHWEIS_FELDER[0].name)).toBe(HEUTE);
    nieAusgetragen();
  });

  it('scheitert schon das Lesen der Personen → „eingetragen, Einsicht fehlt“', async () => {
    const g = art();
    falsch.aufgabenLesenScheitert = 503;
    const e = await personZumNachweis(eingabe(g, { einsicht: EINSICHT }), zeit).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(EingetragenOhneEinsicht);
    nieAusgetragen();
  });
});
