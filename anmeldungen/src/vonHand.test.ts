import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as V from '@ui/ct/verbindung';
import * as E from './einrichten';
import * as G from './grenzeAnheben';
import * as M from './mitglieder';
import { ApiError } from '@ui/ct/fehler';
import type { HandPlatz } from '@shared/anmeldung/vonHand';
import { GibtEsSchon, vonHandAnmelden, type VonHandPlan } from './vonHand';

/**
 * Anmeldung von Hand schreiben (A7-4a) gegen ein nachgestelltes ChurchTools – so, wie es am 19.10.2026 gemessen
 * wurde: `PUT` nimmt mit Rolle, Status und Feldern auf, `DELETE` entfernt (danach 404), `POST /persons` meldet einen
 * gleichen Namen mit 400 und `args.duplicatePersonId`.
 */
vi.mock('@ui/ct/verbindung', () => ({ ctAnfrage: vi.fn(), ctDaten: vi.fn() }));
vi.mock('./einrichten', async (original) => ({
  ...(await original<typeof import('./einrichten')>()),
  teilnehmerRolle: vi.fn(),
  neuePersonVorgaben: vi.fn(),
}));
// Platz ist da – die Grenze samt Reihenfolge und Rückgängig prüft `grenzeAnheben.test.ts`.
vi.mock('./grenzeAnheben', () => ({ platzSchaffen: vi.fn() }));
vi.mock('./mitglieder', () => ({ personenRoh: vi.fn() }));
const ct = vi.mocked(V);
const ei = vi.mocked(E);
const mi = vi.mocked(M);

const GRUPPE = 165;
const HEUTE = '2026-10-22';
const NR_FELD = 669;
const HANNA = 152;

interface Mitglied {
  groupTypeRoleId: number;
  groupMemberStatus: string;
  waitinglistPosition: number | null;
  fields: { id: number; value: unknown }[];
}
let gruppe: Map<number, Mitglied>;
/** Wie oft die Grenze zurückgesetzt wurde. */
let grenzeZurueck: number;
let personen: Map<
  number,
  {
    id: number;
    firstName: string;
    lastName: string;
    birthday?: string;
    street?: string;
    zip?: string;
    city?: string;
    sexId?: number;
  }
>;
/** F4c: Schreibrechte an der Person fehlen – ChurchTools sagt 200, übernimmt die Adresse aber nicht. */
let adresseOhneRecht: boolean;
/** F4c: Das Schreiben der Adresse scheitert (z. B. 502). */
let adresseFehler: ApiError | null;
/** ChurchTools setzt einen anderen Status als geschickt. */
let andererStatus: string | null;
/** Das Eintragen scheitert. */
let putFehler: ApiError | null;
/** Eine Person mit diesem Namen gibt es schon (Nummer). */
let doppelt: number | null;
/** Kein Recht, Personen anzulegen oder zu ändern (403). */
let personFehler: ApiError | null;
const anfragen: { pfad: string; method: string; body: Record<string, unknown> }[] = [];

beforeEach(() => {
  gruppe = new Map();
  grenzeZurueck = 0;
  personen = new Map([[HANNA, { id: HANNA, firstName: 'Hanna', lastName: 'Handtest' }]]);
  andererStatus = null;
  putFehler = null;
  doppelt = null;
  personFehler = null;
  adresseOhneRecht = false;
  adresseFehler = null;
  anfragen.length = 0;
  ei.teilnehmerRolle.mockResolvedValue(32);
  ei.neuePersonVorgaben.mockResolvedValue({ statusId: 2, campusId: 0, departmentId: 1 });
  vi.mocked(G.platzSchaffen).mockImplementation(async () => ({
    belegt: null,
    zurueck: async () => {
      grenzeZurueck++;
    },
  }));
  mi.personenRoh.mockImplementation(async (ids: number[]) =>
    ids.flatMap((i) => (personen.has(i) ? [structuredClone(personen.get(i)!)] : [])),
  );
  ct.ctDaten.mockImplementation(async (pfad: string) => {
    const m = /\/groups\/\d+\/members\/(\d+)$/.exec(pfad);
    if (m) {
      const x = gruppe.get(Number(m[1]));
      if (!x) throw new ApiError(404, 'nicht gefunden');
      return structuredClone(x);
    }
    if (pfad.startsWith('/search'))
      return [
        { domainType: 'person', domainIdentifier: '152', domainAttributes: {} },
        { domainType: 'person', domainIdentifier: '7', domainAttributes: { isArchived: true } },
        { domainType: 'person', domainIdentifier: '99', domainAttributes: {} },
      ];
    throw new Error(`unerwartet: ${pfad}`);
  });
  ct.ctAnfrage.mockImplementation(async (pfad: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    anfragen.push({ pfad, method, body });
    if (pfad.startsWith('/persons') && method === 'POST') {
      if (personFehler) throw personFehler;
      if (doppelt !== null && !pfad.includes('force=true'))
        throw new ApiError(400, 'Es gibt bereits eine Person mit diesem Namen.', {
          args: { duplicatePersonId: doppelt },
        });
      personen.set(200, {
        id: 200,
        firstName: body.firstName as string,
        lastName: body.lastName as string,
      });
      return { data: { id: 200 } };
    }
    if (pfad.startsWith('/persons/') && method === 'PATCH') {
      const p = personen.get(Number(pfad.split('/')[2]))!;
      if ('birthday' in body && personFehler) throw personFehler;
      if ('birthday' in body) p.birthday = body.birthday as string;
      if ('street' in body || 'zip' in body || 'city' in body) {
        if (adresseFehler) throw adresseFehler;
        if (!adresseOhneRecht)
          for (const k of ['street', 'zip', 'city'] as const)
            if (k in body) p[k] = body[k] as string;
      }
      // E77: dieselben Rechte wie die Adresse (Kategorie `f_address`, M18).
      if ('sexId' in body) {
        if (adresseFehler) throw adresseFehler;
        if (!adresseOhneRecht) p.sexId = body.sexId as number;
      }
      return null;
    }
    const pid = Number(/members\/(\d+)/.exec(pfad)![1]);
    if (method === 'DELETE') gruppe.delete(pid);
    if (method === 'PUT') {
      if (putFehler) throw putFehler;
      // Wie gemessen (28.10.2026): nur anlegen, nie überschreiben.
      if (body.only_add !== true)
        throw new Error('PUT ohne only_add – Ändern per PUT ist veraltet');
      if (gruppe.has(pid)) throw new ApiError(403, 'Die Person ist bereits in der Gruppe');
      gruppe.set(pid, {
        groupTypeRoleId: body.groupTypeRoleId as number,
        groupMemberStatus: andererStatus ?? (body.groupMemberStatus as string),
        waitinglistPosition: (body.waitinglistPosition as number) ?? null,
        fields: Object.entries(body.fields as Record<string, unknown>).map(([id, value]) => ({
          id: Number(id),
          value,
        })),
      });
    }
    return null;
  });
});

const PLATZ: HandPlatz = {
  status: 'active',
  warteplatz: null,
  dazu: { personen: 1, anmeldungen: 1 },
  anheben: null,
  ja: false,
  wuerdeWarten: false,
  gesperrt: false,
  nurLeitung: null,
};
const plan = (mehr: Partial<VonHandPlan> = {}): VonHandPlan => ({
  person: { art: 'da', personId: HANNA, geburtstagNachtragen: null },
  felder: { [NR_FELD]: 'HAND01', 585: '6,00 €' },
  nrFeld: NR_FELD,
  platz: PLATZ,
  adresse: null,
  anrede: null,
  ...mehr,
});

describe('vorhandene Person', () => {
  it('trägt mit Rolle, Status und Feldern ein; Rückgängig nimmt sie wieder heraus', async () => {
    const r = await vonHandAnmelden(GRUPPE, plan(), HEUTE);
    expect(gruppe.get(HANNA)).toMatchObject({ groupTypeRoleId: 32, groupMemberStatus: 'active' });
    expect(r).toMatchObject({ personId: HANNA, warteplatz: null });
    await r.rueckgaengig();
    expect(gruppe.has(HANNA)).toBe(false);
  });

  it('wartet → hinten an, mit Warteplatz', async () => {
    const r = await vonHandAnmelden(
      GRUPPE,
      plan({ platz: { ...PLATZ, status: 'waiting', warteplatz: 3, wuerdeWarten: true } }),
      HEUTE,
    );
    expect(gruppe.get(HANNA)).toMatchObject({
      groupMemberStatus: 'waiting',
      waitinglistPosition: 3,
    });
    expect(r.warteplatz).toBe(3);
  });

  it('schon dabei → nichts überschrieben', async () => {
    gruppe.set(HANNA, {
      groupTypeRoleId: 32,
      groupMemberStatus: 'waiting',
      waitinglistPosition: 1,
      fields: [],
    });
    await expect(vonHandAnmelden(GRUPPE, plan(), HEUTE)).rejects.toThrow(/schon .* angemeldet/);
    expect(anfragen.some((a) => a.method === 'PUT')).toBe(false);
    expect(gruppe.get(HANNA)!.groupMemberStatus).toBe('waiting');
  });

  it('über den Link abgesagt, erst zum Löschen vorgemerkt (H3): ganz entfernt, dann neu aufgenommen', async () => {
    gruppe.set(HANNA, {
      groupTypeRoleId: 32,
      groupMemberStatus: 'to_delete',
      waitinglistPosition: null,
      fields: [{ id: NR_FELD, value: 'ALT001' }],
    });
    await vonHandAnmelden(GRUPPE, plan(), HEUTE);
    expect(gruppe.get(HANNA)).toMatchObject({ groupMemberStatus: 'active' });
    expect(anfragen.map((a) => a.method)).toEqual(['DELETE', 'PUT']);
    expect(gruppe.get(HANNA)!.fields).toContainEqual({ id: NR_FELD, value: 'HAND01' });
  });

  it('hat sie nur angefragt, bleibt es bei „schon angemeldet“ – nichts entfernt', async () => {
    gruppe.set(HANNA, {
      groupTypeRoleId: 32,
      groupMemberStatus: 'requested',
      waitinglistPosition: null,
      fields: [],
    });
    await expect(vonHandAnmelden(GRUPPE, plan(), HEUTE)).rejects.toThrow(/schon .* angemeldet/);
    expect(anfragen.some((a) => a.method === 'DELETE')).toBe(false);
  });

  it('fehlendes Geburtsdatum wird nachgetragen und nachgelesen', async () => {
    await vonHandAnmelden(
      GRUPPE,
      plan({ person: { art: 'da', personId: HANNA, geburtstagNachtragen: '2018-03-04' } }),
      HEUTE,
    );
    expect(personen.get(HANNA)!.birthday).toBe('2018-03-04');
  });
});

describe('Geburtsdatum ohne Recht an der Person', () => {
  it('403 → sagt es, niemand ist angemeldet; 502 bleibt 502', async () => {
    const versuch = () =>
      vonHandAnmelden(
        GRUPPE,
        plan({ person: { art: 'da', personId: HANNA, geburtstagNachtragen: '2018-03-04' } }),
        HEUTE,
      );
    personFehler = new ApiError(403, 'Forbidden');
    await expect(versuch()).rejects.toThrow(/fehlt bei dieser Person das Geburtsdatum/);
    personFehler = new ApiError(502, 'weg');
    await expect(versuch()).rejects.toThrow('weg');
    expect(gruppe.has(HANNA)).toBe(false);
  });
});

describe('nichts bleibt halb stehen', () => {
  it('anderer Status übernommen → wieder heraus, Grenze zurück, „nicht übernommen“', async () => {
    andererStatus = 'waiting';
    await expect(vonHandAnmelden(GRUPPE, plan(), HEUTE)).rejects.toThrow(/nicht übernommen/);
    expect([gruppe.has(HANNA), grenzeZurueck]).toEqual([false, 1]);
  });

  it('gleicher Name bei einer neuen Person → Grenze zurück', async () => {
    doppelt = 149;
    const person: VonHandPlan['person'] = {
      art: 'neu',
      neu: { vor: 'Nina', nach: 'Neu', geburtstag: null, email: null, zugestimmt: 'eltern' },
      trotzdem: false,
    };
    await expect(vonHandAnmelden(GRUPPE, plan({ person }), HEUTE)).rejects.toBeInstanceOf(
      GibtEsSchon,
    );
    expect(grenzeZurueck).toBe(1);
  });
});

describe('neue Person', () => {
  const neu = (trotzdem = false): VonHandPlan['person'] => ({
    art: 'neu',
    neu: {
      vor: 'Nina',
      nach: 'Neu',
      geburtstag: '2017-01-02',
      email: 'friesen.alwin+a7h@ecg-donrath.de',
      zugestimmt: 'eltern',
    },
    trotzdem,
  });

  it('legt mit Vorgaben und Zustimmung (außerhalb, Elternteil) an und trägt ein', async () => {
    const r = await vonHandAnmelden(GRUPPE, plan({ person: neu() }), HEUTE);
    const post = anfragen.find((a) => a.method === 'POST')!;
    expect(post.pfad).toBe('/persons');
    expect(post.body).toMatchObject({
      firstName: 'Nina',
      lastName: 'Neu',
      birthday: '2017-01-02',
      statusId: 2,
      campusId: 0,
      departmentIds: [1],
      privacyPolicyAgreement: { date: HEUTE, typeId: 3, whoId: 2 },
    });
    expect(r.personId).toBe(200);
    expect(gruppe.has(200)).toBe(true);
  });

  it('gleicher Name → „gibt es schon“ mit der Nummer, nichts eingetragen; trotzdem → force', async () => {
    doppelt = 149;
    const x = await vonHandAnmelden(GRUPPE, plan({ person: neu() }), HEUTE).catch(
      (y: unknown) => y,
    );
    expect(x).toBeInstanceOf(GibtEsSchon);
    expect((x as GibtEsSchon).personId).toBe(149);
    expect(gruppe.size).toBe(0);
    await vonHandAnmelden(GRUPPE, plan({ person: neu(true) }), HEUTE);
    expect(anfragen.filter((a) => a.method === 'POST').at(-1)!.pfad).toBe('/persons?force=true');
  });

  it('kein Recht, Personen anzulegen (403) → sagt, wer hilft; 502 bleibt 502', async () => {
    personFehler = new ApiError(403, 'Forbidden');
    const versuch = () => vonHandAnmelden(GRUPPE, plan({ person: neu() }), HEUTE);
    await expect(versuch()).rejects.toThrow(/Neue Personen darfst du .* nicht anlegen/);
    personFehler = new ApiError(502, 'weg');
    await expect(versuch()).rejects.toThrow('weg');
    expect(gruppe.size).toBe(0);
  });

  it('ohne Vorgaben für neue Personen → Hinweis, nichts angelegt', async () => {
    ei.neuePersonVorgaben.mockResolvedValue(null);
    await expect(vonHandAnmelden(GRUPPE, plan({ person: neu() }), HEUTE)).rejects.toThrow(
      /Gruppen-Admin/,
    );
    expect(anfragen).toEqual([]);
  });
});

// Die Tests der Suche stehen seit O6 bei ihr in `ui/ct/personen.test.ts`.

describe('Adresse ins Profil (F4c)', () => {
  const HAUPT = { strasse: 'Hauptstr. 4', plz: '53797', ort: 'Lohmar' };
  const BACH = { strasse: 'Am Bach 2', plz: '51766', ort: 'Engelskirchen' };
  const hanna = () => personen.get(HANNA)!;
  const methoden = () => anfragen.map((x) => `${x.method} ${x.pfad.split('?')[0]}`);

  it('erst eintragen, dann die Adresse – nachgelesen', async () => {
    const r = await vonHandAnmelden(GRUPPE, plan({ adresse: { neu: HAUPT, vorher: null } }), HEUTE);
    expect(r.adresseFehlt).toBe(false);
    expect([hanna().street, hanna().zip, hanna().city]).toEqual(['Hauptstr. 4', '53797', 'Lohmar']);
    expect(methoden()).toEqual([
      `PUT /groups/${GRUPPE}/members/${HANNA}`,
      `PATCH /persons/${HANNA}`,
    ]);
  });

  it('ohne Adresse im Plan wird die Person nicht angefasst', async () => {
    await vonHandAnmelden(GRUPPE, plan(), HEUTE);
    expect(methoden().filter((m) => m.startsWith('PATCH'))).toEqual([]);
  });

  it('leere Teile werden nicht geschickt', async () => {
    await vonHandAnmelden(
      GRUPPE,
      plan({ adresse: { neu: { strasse: '', plz: '53797', ort: ' ' }, vorher: null } }),
      HEUTE,
    );
    expect(anfragen.find((x) => x.method === 'PATCH')?.body).toEqual({ zip: '53797' });
  });

  it('kein Recht an der Person (200, aber nicht übernommen) → die Anmeldung steht, „Adresse fehlt“', async () => {
    adresseOhneRecht = true;
    const r = await vonHandAnmelden(GRUPPE, plan({ adresse: { neu: HAUPT, vorher: null } }), HEUTE);
    expect(r.adresseFehlt).toBe(true);
    expect(gruppe.has(HANNA)).toBe(true);
  });

  it('vorübergehender Fehler beim Schreiben → die Anmeldung steht trotzdem, „Adresse fehlt“', async () => {
    adresseFehler = new ApiError(502, 'weg');
    const r = await vonHandAnmelden(GRUPPE, plan({ adresse: { neu: HAUPT, vorher: null } }), HEUTE);
    expect(r.adresseFehlt).toBe(true);
    expect(gruppe.has(HANNA)).toBe(true);
  });

  it('Rückgängig stellt die alte Adresse wieder her – ersetzt wie ergänzt', async () => {
    Object.assign(hanna(), { street: 'Am Bach 2', zip: '51766', city: 'Engelskirchen' });
    const r = await vonHandAnmelden(GRUPPE, plan({ adresse: { neu: HAUPT, vorher: BACH } }), HEUTE);
    expect(hanna().city).toBe('Lohmar');
    await r.rueckgaengig();
    expect([hanna().street, hanna().zip, hanna().city]).toEqual([
      'Am Bach 2',
      '51766',
      'Engelskirchen',
    ]);

    Object.assign(hanna(), { street: '', zip: '', city: '' });
    const r2 = await vonHandAnmelden(
      GRUPPE,
      plan({ adresse: { neu: HAUPT, vorher: null } }),
      HEUTE,
    );
    await r2.rueckgaengig();
    expect([hanna().street, hanna().zip, hanna().city]).toEqual(['', '', '']);
  });

  it('kam die Adresse nicht an, lässt „Rückgängig“ das Profil in Ruhe', async () => {
    adresseOhneRecht = true;
    const r = await vonHandAnmelden(GRUPPE, plan({ adresse: { neu: HAUPT, vorher: null } }), HEUTE);
    anfragen.length = 0;
    await r.rueckgaengig();
    expect(methoden().filter((m) => m.startsWith('PATCH'))).toEqual([]);
  });

  it('neue Person: erst anlegen, dann eintragen, dann die Adresse', async () => {
    personen.delete(200);
    await vonHandAnmelden(
      GRUPPE,
      plan({
        person: {
          art: 'neu',
          neu: { vor: 'Nora', nach: 'Neu', geburtstag: null, email: null, zugestimmt: 'selbst' },
          trotzdem: false,
        },
        adresse: { neu: HAUPT, vorher: null },
      }),
      HEUTE,
    );
    expect(methoden()).toEqual([
      'POST /persons',
      `PUT /groups/${GRUPPE}/members/200`,
      'PATCH /persons/200',
    ]);
    expect(personen.get(200)?.city).toBe('Lohmar');
  });
});

describe('Anrede ins Profil (E77)', () => {
  const hanna = () => personen.get(HANNA)!;
  const methoden = () => anfragen.map((x) => `${x.method} ${x.pfad.split('?')[0]}`);

  it('erst eintragen, dann die Anrede (sexId als Zahl) – nachgelesen', async () => {
    const r = await vonHandAnmelden(GRUPPE, plan({ anrede: '2' }), HEUTE);
    expect(r.anredeFehlt).toBe(false);
    expect(hanna().sexId).toBe(2);
    expect(methoden()).toEqual([
      `PUT /groups/${GRUPPE}/members/${HANNA}`,
      `PATCH /persons/${HANNA}`,
    ]);
    expect(anfragen.find((x) => x.method === 'PATCH')?.body).toEqual({ sexId: 2 });
  });

  it('ohne Anrede im Plan wird die Person nicht angefasst', async () => {
    const r = await vonHandAnmelden(GRUPPE, plan({ anrede: null }), HEUTE);
    expect(r.anredeFehlt).toBe(false);
    expect(methoden().filter((m) => m.startsWith('PATCH'))).toEqual([]);
  });

  it('kein Recht an der Person (200, aber nicht übernommen) → die Anmeldung steht, „Anrede fehlt“', async () => {
    adresseOhneRecht = true;
    const r = await vonHandAnmelden(GRUPPE, plan({ anrede: '1' }), HEUTE);
    expect(r.anredeFehlt).toBe(true);
    expect(gruppe.has(HANNA)).toBe(true);
  });

  it('vorübergehender Fehler beim Schreiben → die Anmeldung steht trotzdem, „Anrede fehlt“', async () => {
    adresseFehler = new ApiError(502, 'weg');
    const r = await vonHandAnmelden(GRUPPE, plan({ anrede: '1' }), HEUTE);
    expect(r.anredeFehlt).toBe(true);
    expect(gruppe.has(HANNA)).toBe(true);
  });

  it('neue Person: erst anlegen, dann eintragen, dann die Anrede', async () => {
    personen.delete(200);
    await vonHandAnmelden(
      GRUPPE,
      plan({
        person: {
          art: 'neu',
          neu: { vor: 'Nora', nach: 'Neu', geburtstag: null, email: null, zugestimmt: 'selbst' },
          trotzdem: false,
        },
        anrede: '2',
      }),
      HEUTE,
    );
    expect(methoden()).toEqual([
      'POST /persons',
      `PUT /groups/${GRUPPE}/members/200`,
      'PATCH /persons/200',
    ]);
    expect(personen.get(200)?.sexId).toBe(2);
  });
});
