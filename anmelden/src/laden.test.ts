// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@ui/ct/fehler';
import { _bremseLoesen, ChurchToolsBremst } from '@ui/ct/verbindung';
import { offeneVeranstaltungAus } from '@shared/anmeldung/offene';
import { beschreibungMit, publicGroup, signUpPerson } from '@shared/anmeldung/offene.testdaten';
import { adresseFuer, ladeOffene, ladeStart, mitProfil, profilAus } from './laden';

/**
 * Lesen für die Seite „Anmelden“ gegen eine nachgestellte ChurchTools-Instanz. Die Antworten haben die Form, die an der
 * Test-Instanz gemessen wurde (Messung L1, 11.12.2026); die Beschreibungen schreibt der Erzeuger der Einstellungen.
 */
function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type Antworten = Record<string, () => Response>;

/** Antwortet nach Pfad ohne `limit`/`page` und merkt sich, was gefragt wurde. */
function ct(antworten: Antworten): string[] {
  const gefragt: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
    const url = new URL(String(input));
    url.searchParams.delete('limit');
    url.searchParams.delete('page');
    const pfad = url.pathname.replace(/^\/api/, '') + url.search;
    gefragt.push(pfad);
    const a = antworten[pfad];
    return Promise.resolve(a ? a() : json(404, { message: `nicht nachgestellt: ${pfad}` }));
  });
  return gefragt;
}

/** Vor allen Terminen der Testdaten – sonst fiele Vergangenes weg (E111). */
const HEUTE = '2026-12-01';
const OFFEN = '/groups?is_open_for_members=true';
const liste = (ids: number[], art?: Record<number, number>) =>
  json(200, {
    data: ids.map((id) => ({ id, ...(art ? { information: { groupTypeId: art[id] } } : {}) })),
    meta: {},
  });
const ARTEN = '/group/grouptypes';
const arten = () =>
  json(200, {
    data: [
      { id: 1, name: 'Hauskreis' },
      { id: 5, name: 'Anmeldung' },
    ],
  });
const gruppe = (name: string, note: string | null, personen: unknown[] = []) =>
  json(200, {
    data: { name, information: { note }, canSignUp: true, signUpPersons: personen },
  });
const PERSONEN = [
  signUpPerson(201, 'Anna Muster', 'NOT_CLICKED'),
  signUpPerson(202, 'Ben Muster', 'IN_GROUP'),
];

function standard(): Antworten {
  return {
    [OFFEN]: () => liste([601, 650, 602]),
    '/publicgroups/601': () =>
      gruppe('Frauentreff', beschreibungMit({ beginn: '2026-12-20T19:00', ort: 'Saal' }), PERSONEN),
    // Offen für Mitglieder, aber keine Anmeldung der Erweiterung.
    '/publicgroups/650': () => gruppe('Hauskreis Nord', 'Wir treffen uns montags.', PERSONEN),
    '/publicgroups/602': () =>
      gruppe('Kindertag', beschreibungMit({ beginn: '2026-12-05T10:00' }), PERSONEN),
  };
}

beforeEach(() => _bremseLoesen());
afterEach(() => {
  vi.restoreAllMocks();
  _bremseLoesen();
});

describe('ladeOffene – die offenen Veranstaltungen der Erweiterung', () => {
  it('nur Gruppen, die die Erweiterung verwaltet, nach Beginn sortiert, mit dem Stand der Personen', async () => {
    const gefragt = ct(standard());
    const v = await ladeOffene(HEUTE);
    expect(v.map((x) => x.name)).toEqual(['Kindertag', 'Frauentreff']);
    expect(v[0].personen.map((p) => [p.vorname, p.stand])).toEqual([
      ['Anna', 'NOT_CLICKED'],
      ['Ben', 'IN_GROUP'],
    ]);
    // Jede Gruppe der Liste wird nachgesehen – gefiltert wird an der Beschreibung, nicht an der Liste.
    expect(gefragt).toEqual(
      expect.arrayContaining(['/publicgroups/601', '/publicgroups/650', '/publicgroups/602']),
    );
  });

  it('alle Seiten der Liste: eine Gruppe auf Seite 2 fehlt nicht', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = new URL(String(input));
      const pfad = url.pathname.replace(/^\/api/, '');
      if (pfad === '/groups') {
        const nr = url.searchParams.get('page');
        return Promise.resolve(
          json(200, {
            data: [{ id: nr === '1' ? 601 : 602 }],
            meta: { pagination: { lastPage: 2 } },
          }),
        );
      }
      const g = /^\/publicgroups\/(\d+)$/.exec(pfad);
      return Promise.resolve(
        gruppe(
          `G${g?.[1]}`,
          beschreibungMit({ beginn: `2026-12-0${g?.[1] === '601' ? 1 : 2}T10:00` }),
        ),
      );
    });
    expect((await ladeOffene(HEUTE)).map((x) => x.id)).toEqual([601, 602]);
  });

  it('nichts offen → leere Liste (das ist der leere Zustand, kein Fehler)', async () => {
    ct({ [OFFEN]: () => liste([]) });
    expect(await ladeOffene(HEUTE)).toEqual([]);
  });

  it('403 und 404 bei einer Gruppe: sie fehlt, die übrigen stehen da', async () => {
    ct({
      ...standard(),
      '/publicgroups/601': () => json(403, { message: 'Forbidden' }),
      '/publicgroups/650': () => json(404, { message: 'Not found' }),
    });
    expect((await ladeOffene(HEUTE)).map((x) => x.name)).toEqual(['Kindertag']);
  });

  it('ein 5xx bei EINER Gruppe wirft – nie „Gerade ist nichts offen“ (vorübergehend ist nicht leer)', async () => {
    ct({ ...standard(), '/publicgroups/601': () => json(503, { message: 'down' }) });
    await expect(ladeOffene(HEUTE)).rejects.toMatchObject({ status: 503 });
  });

  it('ChurchTools bremst (429) → wirft die Bremse, nicht „leer“', async () => {
    ct({ ...standard(), '/publicgroups/602': () => json(429, {}) });
    await expect(ladeOffene(HEUTE)).rejects.toBeInstanceOf(ChurchToolsBremst);
  });

  it('ein Fehler beim Lesen der Liste selbst wirft ebenfalls', async () => {
    ct({ [OFFEN]: () => json(502, { message: 'bad gateway' }) });
    await expect(ladeOffene(HEUTE)).rejects.toBeInstanceOf(ApiError);
  });

  it('Netz weg → wirft (kein Ergebnis aus „keine Antwort“)', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(ladeOffene(HEUTE)).rejects.toBeInstanceOf(TypeError);
  });
});

describe('ladeOffene – E111: Vergangenes bleibt weg', () => {
  it('eine Veranstaltung, die vor heute zu Ende war, steht nicht in der Liste – eine ohne Termin schon', async () => {
    ct({
      [OFFEN]: () => liste([601, 602, 603]),
      '/publicgroups/601': () =>
        gruppe(
          'Alt',
          beschreibungMit({ beginn: '2026-10-21T19:00', ende: '2026-10-21T21:00' }),
          PERSONEN,
        ),
      '/publicgroups/602': () =>
        gruppe('Heute', beschreibungMit({ beginn: '2026-12-01T10:00' }), PERSONEN),
      '/publicgroups/603': () => gruppe('Ohne Termin', beschreibungMit(null), PERSONEN),
    });
    expect((await ladeOffene('2026-12-01')).map((x) => x.name)).toEqual(['Heute', 'Ohne Termin']);
  });
});

describe('ladeStart', () => {
  // `ladeStart` rechnet mit dem echten Heute; die Veranstaltungen aus `standard()` liegen im Dezember 2026 –
  // mit der echten Uhr fiel der Test am 21.12.2026. Deshalb ein fester Tag (`HEUTE`).
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(`${HEUTE}T09:00:00Z`));
  });
  afterEach(() => vi.useRealTimers());

  const whoami = () =>
    json(200, {
      data: { id: 201, firstName: ' Anna ', lastName: 'Muster', email: ' anna@beispiel.test ' },
    });

  it('Profil und Liste; ohne lesbare Formular-Adresse bleibt sie null (die Seite lädt trotzdem)', async () => {
    ct({ ...standard(), '/whoami': whoami });
    const s = await ladeStart();
    expect(s.ich).toEqual({
      id: 201,
      vor: 'Anna',
      nach: 'Muster',
      mail: 'anna@beispiel.test',
      geburt: '',
    });
    expect(s.veranstaltungen.length).toBeGreaterThan(0);
    // `ct()` kennt `/custommodules` nicht (404): für diese Person nicht lesbar → keine Adresse, kein Fehler.
    expect(s.formularAdresse).toBeNull();
  });

  it('die Adresse des Formulars kommt aus der Einstellung der Gemeinde in „Anmeldungen“', async () => {
    ct({
      ...standard(),
      '/whoami': whoami,
      '/custommodules': () => json(200, { data: [{ id: 5, shorty: 'anmeldungen' }] }),
      '/custommodules/5/customdatacategories': () =>
        json(200, { data: [{ id: 9, shorty: 'anmeldungen-einstellungen' }] }),
      '/custommodules/5/customdatacategories/9/customdatavalues': () =>
        json(200, {
          data: [
            {
              id: 1,
              dataCategoryId: 9,
              value: JSON.stringify({
                art: 'anmeldungen-einstellungen',
                fassung: 1,
                formularAdresse: 'https://anmeldung.example/',
              }),
            },
          ],
        }),
    });
    expect((await ladeStart()).formularAdresse).toBe('https://anmeldung.example/');
  });

  it('ein Aussetzer beim Lesen der Adresse macht die Seite nicht kaputt', async () => {
    ct({
      ...standard(),
      '/whoami': whoami,
      '/custommodules': () => json(503, { message: 'down' }),
    });
    const s = await ladeStart();
    expect(s.formularAdresse).toBeNull();
    expect(s.veranstaltungen.length).toBeGreaterThan(0);
  });

  it('ohne Mail im Profil: leer (das Formular fragt dann selbst danach)', async () => {
    ct({ ...standard(), '/whoami': () => json(200, { data: { id: 201, firstName: 'Anna' } }) });
    expect((await ladeStart()).ich).toMatchObject({ vor: 'Anna', nach: '', mail: '' });
  });

  it('abgemeldet (whoami: id −1) → 401, damit die Seite „nicht angemeldet“ sagt', async () => {
    ct({ ...standard(), '/whoami': () => json(200, { data: { id: -1 } }) });
    await expect(ladeStart()).rejects.toMatchObject({ status: 401 });
  });
});

describe('Adresse des Formulars je Veranstaltung (L2b, E113)', () => {
  it('„Anmelden“ liest sie aus den Einstellungen der Veranstaltung – je Veranstaltung die eigene', async () => {
    ct({
      [OFFEN]: () => liste([601, 602, 603]),
      '/publicgroups/601': () =>
        gruppe(
          'Frauentreff',
          beschreibungMit(
            { beginn: '2026-12-20T19:00' },
            { formularAdresse: 'https://a.example/' },
          ),
          PERSONEN,
        ),
      '/publicgroups/602': () =>
        gruppe(
          'Kindertag',
          beschreibungMit(
            { beginn: '2026-12-21T19:00' },
            { formularAdresse: 'https://b.example/' },
          ),
          PERSONEN,
        ),
      // Eine ältere Veranstaltung, die seit L2b noch nie gespeichert wurde.
      '/publicgroups/603': () =>
        gruppe('Alt', beschreibungMit({ beginn: '2026-12-22T19:00' }), PERSONEN),
    });
    const v = await ladeOffene(HEUTE);
    expect(v.map((x) => adresseFuer(x, null))).toEqual([
      'https://a.example/',
      'https://b.example/',
      null,
    ]);
  });

  it('die Adresse der Veranstaltung geht dem Rückfall (Einstellung der Gemeinde) vor; ohne sie gilt der Rückfall', async () => {
    ct({
      [OFFEN]: () => liste([601, 603]),
      '/publicgroups/601': () =>
        gruppe(
          'Mit',
          beschreibungMit(
            { beginn: '2026-12-20T19:00' },
            { formularAdresse: 'https://a.example/' },
          ),
          PERSONEN,
        ),
      '/publicgroups/603': () =>
        gruppe('Ohne', beschreibungMit({ beginn: '2026-12-22T19:00' }), PERSONEN),
    });
    const [mit, ohne] = await ladeOffene(HEUTE);
    expect(adresseFuer(mit, 'https://gemeinde.example/')).toBe('https://a.example/');
    expect(adresseFuer(ohne, 'https://gemeinde.example/')).toBe('https://gemeinde.example/');
    expect(adresseFuer(ohne, null)).toBeNull();
  });
});

describe('profilAus – Geburtstag (L2b)', () => {
  it('der Geburtstag aus /whoami als JJJJ-MM-TT; fehlt er oder hat er eine andere Form: leer', () => {
    expect(profilAus({ id: 201, birthday: '1985-03-14' }).geburt).toBe('1985-03-14');
    expect(profilAus({ id: 201, birthday: '14.03.1985' }).geburt).toBe('');
    expect(profilAus({ id: 201 }).geburt).toBe('');
  });
});

describe('Profil für „Für wen?“ (L3)', () => {
  it('sexId aus /whoami: nur 1 und 2 zählen, alles andere bleibt unbekannt (fehlt)', () => {
    expect(profilAus({ id: 201, sexId: 2 }).sexId).toBe(2);
    expect(profilAus({ id: 201, sexId: 1 }).sexId).toBe(1);
    for (const x of [0, 3, null, 'x', undefined])
      expect('sexId' in profilAus({ id: 201, sexId: x })).toBe(false);
  });

  const veranst = (formData?: unknown) =>
    offeneVeranstaltungAus(
      1,
      publicGroup('Test', beschreibungMit({ beginn: '2027-03-14T10:00' }), [
        signUpPerson(201, 'Anna Muster', 'NOT_CLICKED', formData),
        signUpPerson(202, 'Ben Muster', 'NOT_CLICKED'),
      ]),
    )!;
  const ich = { id: 201, vor: 'Anna', nach: 'Muster', mail: '', geburt: '1985-03-14', sexId: 2 };

  it('mitProfil: die eigene Person bekommt Geburtstag und Geschlecht aus dem Profil, die Kinder bleiben unbekannt', () => {
    const [v] = mitProfil([veranst()], ich);
    expect(v.personen[0]).toMatchObject({ id: 201, geburtstag: '1985-03-14', sexId: 2 });
    expect('geburtstag' in v.personen[1]).toBe(false);
    expect('sexId' in v.personen[1]).toBe(false);
  });

  it('was die Gruppe in formData nennt, hat Vorrang; ohne Profildaten bleibt es leer', () => {
    const [v] = mitProfil([veranst({ birthday: '1990-01-01', sexId: 1 })], ich);
    expect(v.personen[0]).toMatchObject({ geburtstag: '1990-01-01', sexId: 1 });
    const [w] = mitProfil([veranst()], { ...ich, geburt: '', sexId: undefined });
    expect('geburtstag' in w.personen[0]).toBe(false);
    expect('sexId' in w.personen[0]).toBe(false);
  });
});

describe('ladeOffene – nur Gruppen der Art „Anmeldung“ (Sicherheitsfund 15.12.2026)', () => {
  const art = { 601: 5, 650: 1, 602: 5 };

  it('eine kopierte Einstellungs-Zeile in einer Gruppe anderer Art zählt nicht – und wird gar nicht erst nachgelesen', async () => {
    const gefragt = ct({
      ...standard(),
      [OFFEN]: () => liste([601, 650, 602], art),
      [ARTEN]: arten,
      // Die Gruppe 650 trägt eine gültige Einstellungs-Zeile, ist aber ein Hauskreis.
      '/publicgroups/650': () =>
        gruppe('Hauskreis Nord', beschreibungMit({ beginn: '2026-12-10T10:00' }), PERSONEN),
    });
    expect((await ladeOffene(HEUTE)).map((x) => x.name)).toEqual(['Kindertag', 'Frauentreff']);
    expect(gefragt).not.toContain('/publicgroups/650');
  });

  it('Gruppenarten nicht lesbar (403/404) oder Art fehlt: nicht filtern, wie vor dem Fund', async () => {
    for (const antwort of [
      () => json(403, { message: 'Forbidden' }),
      () => json(404, { message: 'Not found' }),
      () => json(200, { data: [{ id: 1, name: 'Hauskreis' }] }),
    ]) {
      ct({ ...standard(), [OFFEN]: () => liste([601, 650, 602], art), [ARTEN]: antwort });
      expect((await ladeOffene(HEUTE)).map((x) => x.name)).toEqual(['Kindertag', 'Frauentreff']);
      vi.restoreAllMocks();
      _bremseLoesen();
    }
  });

  it('ein vorübergehender Fehler bei den Gruppenarten (5xx, 429) wirft – der Schutz fällt nicht still weg', async () => {
    ct({ ...standard(), [OFFEN]: () => liste([601, 602], art), [ARTEN]: () => json(503, {}) });
    await expect(ladeOffene(HEUTE)).rejects.toMatchObject({ status: 503 });
    vi.restoreAllMocks();
    _bremseLoesen();
    ct({ ...standard(), [OFFEN]: () => liste([601, 602], art), [ARTEN]: () => json(429, {}) });
    await expect(ladeOffene(HEUTE)).rejects.toBeInstanceOf(ChurchToolsBremst);
  });
});
