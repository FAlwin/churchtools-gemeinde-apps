import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import {
  EINLADEN_RECHT_AUTH_ID,
  EINLADEN_RECHT_TEXT,
  EINLADUNG_ABLAUF_NAME,
  EINLADUNG_NAME,
  istEinladungGruppe,
} from '@shared/anmeldung/einladung';
import { einladungEinrichten, einladungLesen } from './einladung';

/**
 * **„Einladung zu ChurchTools“ einrichten** (Paket L, L4) gegen ein nachgestelltes ChurchTools, das sich merkt, was
 * geschrieben wurde – flache Felder in `PATCH /groups` übernommen, verschachtelte still ignoriert (gemessen). Die
 * Gemeinde-Ablage und die schon getesteten Helfer aus `einrichten` sind ersetzt; `anmeldeBedingungen` liest hier aus
 * dem Zustand der nachgestellten Gruppe, was ChurchTools Gästen melden würde.
 */
const ART = 5;
const ICH = 7;
const LEITUNG = 20;
const TEILNEHMER = 21;
const VORGABEN = { statusId: 2, campusId: 0, departmentId: 1 };

const ablage = vi.hoisted(() => ({
  einladungGruppe: null as number | null,
  vorgaben: true,
  gemerkt: [] as number[],
}));
vi.mock('./gemeinde', () => ({
  gemeindeWert: async () => ({
    neuePersonen: ablage.vorgaben ? { statusId: 2, campusId: 0, departmentId: 1 } : null,
    einladungGruppe: ablage.einladungGruppe,
  }),
  einladungGruppeMerken: async (id: number) => {
    ablage.gemerkt.push(id);
    ablage.einladungGruppe = id;
  },
}));

interface G {
  id: number;
  name: string;
  typ: number;
  status: number;
  note: string;
  settings: Record<string, unknown>;
  newMember: Record<string, unknown>;
  mitglieder: {
    personId: number;
    groupTypeRoleId: number;
    groupMemberStatus: string;
    memberEndDate?: string | null;
  }[];
}
interface R {
  id: number;
  name: string;
  isEnabled: boolean;
  steps: { id?: number; actionKey: string; isEnabled: boolean }[];
  gruppe: number;
}
let gruppen: Map<number, G>;
let routinen: Map<number, R>;
let naechste: number;
let aufrufe: string[];
/** „ChurchTools antwortet nicht“ für Anfragen, deren `METHODE /pfad` so beginnt – die ersten `ausfallNach` gehen noch durch. */
let ausfall: string | null;
let ausfallNach: number;
/** ChurchTools sagt 200 und übernimmt diese flachen Felder nicht. */
let schlucken: Set<string>;
/** ChurchTools sagt 200 beim Eintragen der Leitung und trägt nicht ein. */
let schluckeMitglied: boolean;
/** Was ChurchTools Gästen zusätzlich meldet (z. B. „Anmeldung geschlossen“), obwohl alles geschrieben ist. */
let gastMeldet: string[];
/** Die Rechte der Leiter-Rolle der Gruppenart „Anmeldung“ (L5) – `authId`s. */
let leiterRechte: number[];
/** Das Recht ist an der Leiter-Rolle bewusst entzogen (`type: revoke`). */
let entzogen: boolean;
/** ChurchTools sagt 200 zum Recht und übernimmt es nicht. */
let schluckeRecht: boolean;
/** `GET /permissions/group_type_role/…` antwortet mit diesem Status (403 = „Berechtigungen verwalten“ fehlt). */
let rechteStatus: number;

vi.mock('./einrichten', () => ({
  anmeldungsArt: async () => 5,
  meineId: async () => 7,
  leiterRolle: async () => 20,
  teilnehmerRolle: async () => 21,
  /** Was ChurchTools Gästen meldet – leer = nimmt Anmeldungen an. */
  anmeldeBedingungen: async (id: number) => {
    const g = gruppen.get(id);
    if (!g) throw new ApiError(404, 'weg');
    const fehlt: string[] = [];
    if (g.status !== 1 || g.settings.visibility !== 'public') fehlt.push('Nicht öffentlich.');
    if (!g.mitglieder.some((m) => m.groupTypeRoleId === 20)) fehlt.push('Keine Leitung.');
    return [...fehlt, ...gastMeldet];
  },
}));

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const roh = (g: G) => ({
  id: g.id,
  name: g.name,
  information: { note: g.note, groupStatusId: g.status, groupTypeId: g.typ },
  settings: { ...g.settings, newMember: g.newMember },
});

function ct() {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const pfad = url.pathname.replace(/^\/api/, '');
    const m = (init?.method ?? 'GET').toUpperCase();
    const body =
      typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    if (pfad === '/csrftoken') return json(200, { data: 't' });
    aufrufe.push(`${m} ${pfad}`);
    if (ausfall && `${m} ${pfad}`.startsWith(ausfall) && ausfallNach-- <= 0) return json(503, {});
    if (m === 'GET' && pfad === '/groups') {
      const art = Number(url.searchParams.get('group_type_ids[]'));
      const liste = [...gruppen.values()].filter((g) => g.typ === art);
      return json(200, {
        data: liste.map((g) => ({ id: g.id, name: g.name })),
        meta: { pagination: { lastPage: 1 } },
      });
    }
    const rr = /^\/permissions\/group_type_role\/(\d+)$/.exec(pfad);
    if (rr) {
      if (m === 'GET') {
        if (rechteStatus !== 200) return json(rechteStatus, {});
        return json(200, {
          data: entzogen
            ? [
                {
                  authId: EINLADEN_RECHT_AUTH_ID,
                  dataId: null,
                  isInherited: false,
                  type: 'revoke',
                },
              ]
            : leiterRechte.map((authId) => ({ authId, dataId: null, isInherited: false })),
        });
      }
      if (m === 'PUT') {
        if (!schluckeRecht) leiterRechte.push(Number(body.authId));
        return json(200, {});
      }
    }
    if (m === 'POST' && pfad === '/groups') {
      const id = naechste++;
      gruppen.set(id, {
        id,
        name: String(body.name),
        typ: Number(body.groupTypeId),
        status: Number(body.groupStatusId),
        note: '',
        settings: {},
        newMember: {},
        mitglieder: [],
      });
      return json(201, { data: { id } });
    }
    const gm = /^\/groups\/(\d+)(\/.*)?$/.exec(pfad);
    if (gm) {
      const g = gruppen.get(Number(gm[1]));
      if (!g) return json(404, {});
      const rest = gm[2] ?? '';
      if (rest === '' && m === 'GET') return json(200, { data: roh(g) });
      if (rest === '' && m === 'PATCH') {
        for (const [k, w] of Object.entries(body)) {
          if (schlucken.has(k) || (typeof w === 'object' && w !== null)) continue;
          if (k === 'note') g.note = String(w);
          else if (k === 'groupStatusId') g.status = Number(w);
          else if (k.startsWith('newPerson'))
            g.newMember[k.replace('newPerson', '').replace(/^./, (c) => c.toLowerCase())] = w;
          else g.settings[k] = w;
        }
        return json(200, { data: roh(g) });
      }
      if (rest === '/members' && m === 'GET')
        return json(200, { data: g.mitglieder, meta: { pagination: { lastPage: 1 } } });
      const mm = /^\/members\/(\d+)$/.exec(rest);
      if (mm && (m === 'PUT' || m === 'PATCH')) {
        if (schluckeMitglied) return json(200, {});
        const person = Number(mm[1]);
        const alt = g.mitglieder.find((x) => x.personId === person)?.memberEndDate;
        g.mitglieder = g.mitglieder.filter((x) => x.personId !== person);
        g.mitglieder.push({
          personId: person,
          groupTypeRoleId: Number(body.groupTypeRoleId),
          groupMemberStatus: String(body.groupMemberStatus),
          // Wie gemessen: Das Enddatum bleibt stehen, solange es nicht mitgeschickt wird.
          ...(alt && !('memberEndDate' in body) ? { memberEndDate: alt } : {}),
        });
        return json(200, {});
      }
      if (rest === '/members/routines' && m === 'GET')
        return json(200, {
          data: [...routinen.values()]
            .filter((r) => r.gruppe === g.id)
            .map((r) => ({
              id: r.id,
              groupTypeRoleId: TEILNEHMER,
              groupMemberStatus: 'active',
              routine: { name: r.name },
            })),
        });
    }
    if (m === 'POST' && pfad === '/routines') {
      const id = naechste++;
      const ctx = body.domainContext as { groupId: number };
      routinen.set(id, {
        id,
        name: String(body.name),
        isEnabled: false,
        steps: [],
        gruppe: ctx.groupId,
      });
      return json(201, { data: { id } });
    }
    const rm = /^\/routines\/(\d+)$/.exec(pfad);
    if (rm) {
      const r = routinen.get(Number(rm[1]));
      if (!r) return json(404, {});
      if (m === 'PATCH') {
        r.isEnabled = Boolean(body.isEnabled);
        r.steps = (body.steps as R['steps']).map((s, i) => ({ ...s, id: s.id ?? 900 + i }));
      }
      return json(200, { data: { isEnabled: r.isEnabled, steps: r.steps } });
    }
    return json(404, {});
  });
}

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  gruppen = new Map();
  routinen = new Map();
  naechste = 100;
  aufrufe = [];
  ausfall = null;
  ausfallNach = 0;
  schlucken = new Set();
  schluckeMitglied = false;
  gastMeldet = [];
  leiterRechte = [];
  entzogen = false;
  schluckeRecht = false;
  rechteStatus = 200;
  ablage.einladungGruppe = null;
  ablage.vorgaben = true;
  ablage.gemerkt = [];
  vi.stubGlobal('window', {
    settings: { base_url: 'https://ct.test/' },
    location: { origin: 'https://ct.test' },
  });
  ct();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const JETZT = new Date('2026-12-14T10:00:00Z');
const schreibend = () => aufrufe.filter((a) => !a.startsWith('GET'));

describe('Recht der Leitung, einzuladen (L5)', () => {
  it('Einrichten ergänzt `+invite person` an der Leiter-Rolle – vor dem Festhalten', async () => {
    expect(leiterRechte).toEqual([]);
    await einladungEinrichten(JETZT);
    expect(leiterRechte).toEqual([EINLADEN_RECHT_AUTH_ID]);
    expect(EINLADEN_RECHT_AUTH_ID).toBe(10103);
    const w = aufrufe.filter((a) => a.startsWith('PUT /permissions'));
    expect(w).toEqual(['PUT /permissions/group_type_role/20']);
  });

  it('Lesen: fehlt das Recht an der Rolle → „unvollständig“ mit verständlichem Wort; Einrichten zieht es nach', async () => {
    await einladungEinrichten(JETZT);
    leiterRechte = [];
    const lage = await einladungLesen();
    expect(lage).toMatchObject({ art: 'unvollstaendig', id: 100 });
    expect(lage.art === 'unvollstaendig' && lage.was).toEqual([EINLADEN_RECHT_TEXT]);
    await einladungEinrichten(JETZT);
    expect(leiterRechte).toEqual([EINLADEN_RECHT_AUTH_ID]);
    expect(await einladungLesen()).toMatchObject({ art: 'eingerichtet' });
  });

  it('Rechte nicht lesbar (403) → NICHT „fehlt“: die Gruppe gilt als eingerichtet', async () => {
    await einladungEinrichten(JETZT);
    leiterRechte = [];
    rechteStatus = 403;
    expect(await einladungLesen()).toMatchObject({ art: 'eingerichtet' });
  });

  it('Rechte vorübergehend nicht lesbar (503) → Lesen wirft, es wird nichts als „fehlt“ gemeldet', async () => {
    await einladungEinrichten(JETZT);
    rechteStatus = 503;
    await expect(einladungLesen()).rejects.toMatchObject({ status: 503 });
  });

  it('ChurchTools sagt 200 zum Recht und übernimmt es nicht → NichtUebernommen mit dem Namen, nichts festgehalten', async () => {
    schluckeRecht = true;
    await expect(einladungEinrichten(JETZT)).rejects.toBeInstanceOf(NichtUebernommen);
    await expect(einladungEinrichten(JETZT)).rejects.toThrow(/zu ChurchTools einladen/);
    expect(ablage.gemerkt).toEqual([]);
  });

  it('in der Einrichtung (`streng`) ist „nicht lesbar“ auch nicht „eingerichtet“', async () => {
    await einladungEinrichten(JETZT);
    rechteStatus = 403;
    await expect(einladungLesen({ streng: true })).rejects.toMatchObject({ art: 'unlesbar' });
  });

  it('in ChurchTools entzogen: bleibt so, alles andere wird fertig und gilt als eingerichtet', async () => {
    entzogen = true;
    await einladungEinrichten(JETZT);
    expect(aufrufe.filter((a) => a.startsWith('PUT /permissions'))).toEqual([]);
    expect(ablage.gemerkt).toEqual([100]);
    expect(await einladungLesen({ streng: true })).toMatchObject({
      art: 'eingerichtet',
      rechtEntzogen: true,
    });
  });

  it('andere Angaben für neue Personen gewählt: Die Gruppe zieht mit', async () => {
    await einladungEinrichten(JETZT);
    expect(await einladungLesen({ vorgaben: { ...VORGABEN, statusId: 3 } })).toMatchObject({
      art: 'unvollstaendig',
      was: ['die Vorgaben für neue Personen'],
    });
  });

  it('Einrichten ohne „Berechtigungen verwalten“ (403 beim Recht) → wirft den 403 (die Oberfläche macht Klartext daraus), nichts festgehalten', async () => {
    rechteStatus = 403;
    await expect(einladungEinrichten(JETZT)).rejects.toMatchObject({ status: 403 });
    expect(ablage.gemerkt).toEqual([]);
  });
});

describe('Einladung einrichten (L4)', () => {
  it('legt EINE Gruppe an – Entwurf, Einstellungen flach, Leitung, Ablauf mit Einladung, erst zuletzt öffentlich', async () => {
    const r = await einladungEinrichten(JETZT);
    expect(r).toEqual({ id: 100, name: EINLADUNG_NAME });
    expect(gruppen.size).toBe(1);
    const g = gruppen.get(100)!;
    expect(g).toMatchObject({ typ: ART, status: 1 });
    expect(istEinladungGruppe(g.note)).toBe(true);
    expect(g.settings).toMatchObject({
      visibility: 'public',
      autoAccept: true,
      emailVerificationMode: 'all',
      sendDefaultSignUpMail: false,
      signUpOpeningDate: JETZT.toISOString(),
    });
    expect(g.settings.informLeader).not.toBe(true);
    // E121: Bestätigung für ALLE – nicht mehr `existing` (sonst käme jede neue Adresse ohne Mail hinein).
    expect(g.settings.emailVerificationMode).not.toBe('existing');
    expect(g.newMember).toEqual(VORGABEN);
    expect(g.mitglieder).toEqual([
      { personId: ICH, groupTypeRoleId: LEITUNG, groupMemberStatus: 'active' },
    ]);
    const ablauf = [...routinen.values()];
    expect(ablauf).toHaveLength(1);
    expect(ablauf[0]).toMatchObject({ name: EINLADUNG_ABLAUF_NAME, isEnabled: true, gruppe: 100 });
    expect(ablauf[0].steps.map((s) => s.actionKey)).toEqual(['invite-member']);
    // Reihenfolge: als Entwurf angelegt, öffentlich erst nach Leitung und Ablauf.
    const w = schreibend();
    expect(w[0]).toBe('POST /groups');
    expect(w.indexOf('PATCH /routines/101')).toBeLessThan(w.lastIndexOf('PATCH /groups/100'));
    expect(w.indexOf('PUT /groups/100/members/7')).toBeLessThan(w.lastIndexOf('PATCH /groups/100'));
    // Erst ganz am Ende festgehalten – ab da zeigt das Formular den Haken.
    expect(ablage.gemerkt).toEqual([100]);
  });

  it('schon eingerichtet: Lesen zeigt „eingerichtet“, ein zweiter Klick legt nichts doppelt an und schreibt nichts', async () => {
    await einladungEinrichten(JETZT);
    expect(await einladungLesen()).toEqual({ art: 'eingerichtet', id: 100, name: EINLADUNG_NAME });
    aufrufe = [];
    await einladungEinrichten(JETZT);
    expect(gruppen.size).toBe(1);
    expect(routinen.size).toBe(1);
    expect(schreibend().filter((a) => a !== 'PATCH /routines/101')).toEqual([]);
    expect(ablage.gemerkt).toEqual([100]);
  });

  it('die Leitung ist beendet (Status bleibt „active“): wer einrichtet, wird wieder Leitung – das Enddatum ist weg', async () => {
    await einladungEinrichten(JETZT);
    gruppen.get(100)!.mitglieder = [
      {
        personId: ICH,
        groupTypeRoleId: LEITUNG,
        groupMemberStatus: 'active',
        memberEndDate: '2026-12-13',
      },
    ];
    aufrufe = [];
    await einladungEinrichten(JETZT);
    expect(schreibend()).toContain('PATCH /groups/100/members/7');
    expect(gruppen.get(100)!.mitglieder).toEqual([
      { personId: ICH, groupTypeRoleId: LEITUNG, groupMemberStatus: 'active' },
    ]);
  });

  it('noch nichts festgehalten: Lesen sagt „fehlt“', async () => {
    expect(await einladungLesen()).toEqual({ art: 'fehlt' });
  });

  it('ChurchTools sagt 200, übernimmt aber `autoAccept` nicht → Fehler, nichts festgehalten', async () => {
    schlucken.add('autoAccept');
    await expect(einladungEinrichten(JETZT)).rejects.toBeInstanceOf(NichtUebernommen);
    expect(ablage.gemerkt).toEqual([]);
    // Und nicht öffentlich: Die halbe Gruppe nimmt keine Anmeldung an.
    expect(gruppen.get(100)!.settings.visibility).toBeUndefined();
  });

  it.each([
    ['beim Ablauf', 'POST /routines'],
    ['beim Öffentlich-Schalten', 'PATCH /groups/100'],
    ['bei der Leitung', 'PUT /groups/100/members'],
  ])(
    'ChurchTools antwortet nicht %s → wirft, nichts festgehalten; der nächste Klick macht weiter ohne zweite Gruppe',
    async (_, wo) => {
      // Beim Öffentlich-Schalten: erst der zweite PATCH darf ausfallen (der erste schreibt die Einstellungen).
      ausfall = wo;
      if (wo === 'PATCH /groups/100') ausfallNach = 1;
      await expect(einladungEinrichten(JETZT)).rejects.toBeInstanceOf(ApiError);
      expect(ablage.gemerkt).toEqual([]);
      expect(gruppen.size).toBe(1);
      expect(await einladungLesen()).toEqual({ art: 'fehlt' });
      ausfall = null;
      await einladungEinrichten(JETZT);
      expect(gruppen.size).toBe(1);
      expect(routinen.size).toBe(1);
      expect(ablage.gemerkt).toEqual([100]);
    },
  );

  it('festgehaltene Gruppe vorübergehend nicht lesbar → Lesen wirft (nie „fehlt“), Einrichten legt keine zweite an', async () => {
    await einladungEinrichten(JETZT);
    ausfall = 'GET /groups/100';
    await expect(einladungLesen()).rejects.toMatchObject({ status: 503 });
    await expect(einladungEinrichten(JETZT)).rejects.toBeInstanceOf(ApiError);
    expect(gruppen.size).toBe(1);
  });

  it('festgehaltene Gruppe gelöscht (404) → „verschwunden“; Einrichten legt eine neue an und hält sie fest', async () => {
    await einladungEinrichten(JETZT);
    gruppen.delete(100);
    routinen.clear();
    expect(await einladungLesen()).toEqual({ art: 'verschwunden', id: 100 });
    const r = await einladungEinrichten(JETZT);
    expect(r.id).not.toBe(100);
    expect(ablage.gemerkt).toEqual([100, r.id]);
  });

  it('in ChurchTools nachträglich verstellt → „unvollständig“ mit dem, was fehlt; Einrichten zieht es nach', async () => {
    await einladungEinrichten(JETZT);
    gruppen.get(100)!.settings.emailVerificationMode = 'existing';
    routinen.get(101)!.isEnabled = false;
    const lage = await einladungLesen();
    expect(lage).toMatchObject({ art: 'unvollstaendig', id: 100 });
    expect(lage.art === 'unvollstaendig' && lage.was).toEqual([
      'die Bestätigung per E-Mail für alle',
      'den Ablauf mit der Einladung',
    ]);
    await einladungEinrichten(JETZT);
    expect(await einladungLesen()).toMatchObject({ art: 'eingerichtet' });
  });

  it('zwei gleichnamige Gruppen ohne Festgehaltenes → 409, nichts angelegt', async () => {
    for (const id of [1, 2])
      gruppen.set(id, {
        id,
        name: EINLADUNG_NAME,
        typ: ART,
        status: 2,
        note: '',
        settings: {},
        newMember: {},
        mitglieder: [],
      });
    await expect(einladungEinrichten(JETZT)).rejects.toMatchObject({ status: 409 });
    expect(gruppen.size).toBe(2);
    expect(schreibend()).toEqual([]);
  });

  it('ein fremder Ablauf an der Gruppe bleibt unberührt → 409', async () => {
    gruppen.set(1, {
      id: 1,
      name: EINLADUNG_NAME,
      typ: ART,
      status: 2,
      note: '',
      settings: {},
      newMember: {},
      mitglieder: [],
    });
    routinen.set(50, { id: 50, name: 'Willkommen', isEnabled: true, steps: [], gruppe: 1 });
    await expect(einladungEinrichten(JETZT)).rejects.toMatchObject({ status: 409 });
    expect(routinen.get(50)).toMatchObject({ name: 'Willkommen', steps: [] });
    expect(ablage.gemerkt).toEqual([]);
  });

  it('ChurchTools sagt 200 zur Leitung, trägt aber nicht ein → Fehler, nicht öffentlich, nichts festgehalten', async () => {
    schluckeMitglied = true;
    await expect(einladungEinrichten(JETZT)).rejects.toBeInstanceOf(NichtUebernommen);
    expect(gruppen.get(100)!.status).toBe(2);
    expect(ablage.gemerkt).toEqual([]);
  });

  it('alles geschrieben, aber Gäste könnten sich nicht anmelden → 409 mit dem Grund, nichts festgehalten', async () => {
    gastMeldet = ['Die Anmeldung ist geschlossen.'];
    await expect(einladungEinrichten(JETZT)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('Die Anmeldung ist geschlossen.') as unknown,
    });
    expect(ablage.gemerkt).toEqual([]);
  });

  it('ohne gespeicherte Einstellungen der Gemeinde: Hinweis, nichts angelegt', async () => {
    ablage.vorgaben = false;
    await expect(einladungEinrichten(JETZT)).rejects.toMatchObject({ status: 422 });
    expect(aufrufe).toEqual([]);
  });
});
