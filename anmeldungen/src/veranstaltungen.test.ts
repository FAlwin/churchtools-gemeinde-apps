import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import {
  einstellungenAlsText,
  EINSTELLUNGEN_KENNUNG,
  type OeffentlicheEinstellungen,
  sicherungTeile,
  einstellungenLesen,
} from '@shared/anmeldung/formular';
import type { MeineGruppe } from '@shared/ct/gruppen';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { ladeUebersicht } from './veranstaltungen';
import { nachweisHinweiseLesen } from './nachweisHinweis';

// N3d: Wie gezählt wird, prüft `nachweisHinweis.test.ts`; hier zählt, WER gefragt wird und was daraus wird.
vi.mock('./nachweisHinweis', () => ({
  nachweisHinweiseLesen: vi.fn(() => Promise.resolve(new Map<number, number>())),
}));

/**
 * Lesen der Veranstaltungen (A2, #480) gegen eine nachgestellte ChurchTools-Instanz. Die Antworten haben
 * die Form, die an der Test-Instanz gemessen wurde (12.10.2026): `children` mit voller Beschreibung in
 * `domainAttributes.note`, `members` mit `fields[].value` '1'/'0', Seiten über `meta.pagination`.
 */
const JETZT = new Date('2026-10-12T10:00:00Z');

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function beschreibung(beginn: string | null, bezahlt?: number, betrag?: number): string {
  const e: OeffentlicheEinstellungen = {
    ...neueEinstellungen('einfach'),
    termin: beginn ? { beginn, ende: null, ort: 'Saal', terminId: null } : null,
    preis: {
      ...neueEinstellungen('einfach').preis,
      grundpreis: { art: 'fest', betragCent: 1200, gilt: 'person', auswahlName: '', optionen: [] },
    },
    // Offen ist seit dem Fund der U1-Prüfung nur, was einen Betrag hat – wie in der Liste.
    ctFelder: { ...(bezahlt ? { bezahlt } : {}), ...(betrag ? { betrag } : {}) },
  };
  return einstellungenAlsText(e);
}

const kind = (id: number, title: string, note: string, groupStatusId = 1, groupTypeId = 5) => ({
  title,
  domainIdentifier: String(id),
  domainAttributes: { note, groupStatusId, groupTypeId },
});

let naechstePerson = 100;
const mitglied = (status: string, bezahlt?: string, rolle = 32) => ({
  personId: naechstePerson++,
  groupMemberStatus: status,
  groupTypeRoleId: rolle,
  fields:
    bezahlt === undefined
      ? []
      : [
          { id: 73, name: 'Bezahlt', value: bezahlt },
          { id: 74, name: 'Betrag', value: '12,00 €' },
        ],
});

type Antworten = Record<string, (init?: RequestInit) => Response>;

/** Antwortet nach Pfad ohne `limit`/`page`; zählt, welche Pfade gefragt wurden. */
function ct(antworten: Antworten): string[] {
  const gefragt: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = new URL(String(input));
    url.searchParams.delete('limit');
    url.searchParams.delete('page');
    const pfad = decodeURIComponent(url.pathname.replace(/^\/api/, '') + url.search);
    gefragt.push(pfad);
    const a = antworten[pfad];
    return Promise.resolve(a ? a(init) : json(404, { message: `nicht nachgestellt: ${pfad}` }));
  });
  return gefragt;
}

const seite = (data: unknown[]) => json(200, { data, meta: { pagination: { lastPage: 1 } } });

/** Unsere beiden Routinen, an (A9-1) – so sieht eine eingerichtete Veranstaltung aus. */
const ROUTINEN_AN = () =>
  json(200, {
    data: [
      {
        groupTypeRoleId: 32,
        groupMemberStatus: 'active',
        routine: { name: 'Anmeldungen: Platz', isEnabled: true },
      },
      {
        groupTypeRoleId: 32,
        groupMemberStatus: 'waiting',
        routine: { name: 'Anmeldungen: Warteliste', isEnabled: true },
      },
    ],
  });
const GRUPPE = () => json(200, { data: { information: { groupTypeId: 5 }, settings: {} } });

const LOBPREIS: MeineGruppe = { id: 9, name: 'Lobpreisteam', leitung: true };
const TECHNIK: MeineGruppe = { id: 7, name: 'Technik', leitung: false };

function standard(): Antworten {
  return {
    '/groups/hierarchies': () =>
      json(200, {
        data: [
          { groupId: 9, children: [40, 43, 46, 99] },
          { groupId: 7, children: [52, 60] },
        ],
      }),
    '/groups/9/children': () =>
      json(200, {
        data: [
          kind(40, 'Lobpreisabend', beschreibung('2026-11-01T19:00')),
          kind(43, 'Workshop', beschreibung('2026-12-05T10:00'), 2),
          kind(46, 'Freizeit', beschreibung('2026-11-20T18:00', 73, 74)),
          kind(99, 'Bandprobe', 'Wir proben donnerstags.', 1, 2),
        ],
      }),
    '/groups/7/children': () =>
      json(200, { data: [kind(52, 'Grundkurs', beschreibung('2026-09-19T10:00'))] }),
    '/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52': () =>
      seite([
        { id: 40, settings: { maxMembers: 6, signUpOpeningDate: '2026-10-01T00:00:00Z' } },
        { id: 43, settings: { maxMembers: 20 } },
        { id: 46, settings: { maxMembers: 20, signUpOpeningDate: '2026-09-15T00:00:00Z' } },
        { id: 52, settings: { maxMembers: 10 } },
      ]),
    // #623: Die Leitung (Rolle 35) zählt nicht als Teilnehmer – wie bei ChurchTools selbst.
    '/group/roles': () =>
      json(200, {
        data: [
          { id: 32, groupTypeId: 5, type: 'participant', isLeader: false },
          { id: 35, groupTypeId: 5, type: 'leader', isLeader: true },
        ],
      }),
    '/groups/40/members': () =>
      seite([
        mitglied('active', undefined, 35),
        ...Array.from({ length: 5 }, () => mitglied('active')),
        mitglied('waiting'),
        mitglied('waiting'),
      ]),
    '/groups/46/members': () =>
      seite([mitglied('active', '1'), mitglied('active', '0'), mitglied('active', '0')]),
    // A9-5: Die freigegebenen sind eingerichtet – Teilnehmerrolle über Gruppe und Rollen.
    ...Object.fromEntries(
      [40, 46, 52].flatMap((id) => [
        [`/groups/${id}/members/routines`, ROUTINEN_AN],
        [`/groups/${id}`, GRUPPE],
      ]),
    ),
  };
}

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  vi.stubGlobal('window', {
    settings: { base_url: 'https://ct.test/' },
    location: { origin: 'https://ct.test' },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ladeUebersicht', () => {
  it('teilt ein, zählt Belegung und meldet, was Aufmerksamkeit braucht', async () => {
    ct(standard());
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    expect(u.einteilung.anstehend.map((v) => [v.name, v.anmeldung, v.belegung])).toEqual([
      ['Lobpreisabend', 'offen', { aktiv: 5, wartend: 2, unbezahlt: null }],
      ['Freizeit', 'offen', { aktiv: 3, wartend: 0, unbezahlt: 2 }],
    ]);
    expect(u.einteilung.entwuerfe.map((v) => v.name)).toEqual(['Workshop']);
    expect(u.einteilung.vorbei.map((v) => v.name)).toEqual(['Grundkurs']);
    expect(u.hinweise.map((h) => h.art)).toEqual(['nachruecken', 'zahlungen', 'freigabe']);
    expect(u.offen).toEqual(
      new Map([
        [9, 3],
        [7, 0],
      ]),
    );
  });

  it('H3: Ob Anfragen ihren Platz halten, kommt aus den Einstellungen der Gruppe', async () => {
    const belegung = async (zaehlt: string[]) => {
      const a = standard();
      a['/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52'] = () =>
        seite([
          { id: 40, settings: { autoAccept: false, statusesCountedTowardsSeats: zaehlt } },
          ...[43, 46, 52].map((id) => ({ id, settings: {} })),
        ]);
      a['/groups/40/members'] = () =>
        seite([mitglied('active'), mitglied('requested'), mitglied('requested')]);
      ct(a);
      const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      return u.einteilung.anstehend.find((v) => v.id === 40)!.belegung;
    };
    expect(await belegung(['active', 'requested'])).toMatchObject({
      aktiv: 1,
      angefragt: 2,
      haelt: true,
    });
    expect(await belegung(['active'])).not.toHaveProperty('haelt');
  });

  it('fremde Untergruppen zählen nicht als Veranstaltung', async () => {
    const a = standard();
    a['/groups?ids[]=40&ids[]=43&ids[]=46'] = a['/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52'];
    ct(a);
    const u = await ladeUebersicht([LOBPREIS], JETZT);
    const alle = [...u.einteilung.anstehend, ...u.einteilung.entwuerfe, ...u.einteilung.vorbei];
    expect(alle.map((v) => v.id)).not.toContain(99);
  });

  it('Mitglieder nur für anstehende Veranstaltungen – nicht für Entwürfe und Vergangenes', async () => {
    const gefragt = ct(standard());
    await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    expect(gefragt.filter((p) => p.endsWith('/members')).sort()).toEqual([
      '/groups/40/members',
      '/groups/46/members',
    ]);
  });

  describe('A9-4: abgelaufen – Löschdatum erreicht, keine Anmeldungen mehr', () => {
    /** Technik bekommt „Sommerfest“ (01.06.2026 → Löschdatum 01.09.2026, vor dem 12.10.). */
    function mitSommerfest(mitglieder: unknown[], probe: number) {
      const a = standard();
      a['/groups/hierarchies'] = () =>
        json(200, {
          data: [
            { groupId: 9, children: [40, 43, 46, 99] },
            { groupId: 7, children: [52, 55] },
          ],
        });
      a['/groups/7/children'] = () =>
        json(200, {
          data: [
            kind(52, 'Grundkurs', beschreibung('2026-09-19T10:00')),
            kind(55, 'Sommerfest', beschreibung('2026-06-01T10:00')),
          ],
        });
      a['/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52&ids[]=55'] = () =>
        seite([
          { id: 40, settings: { maxMembers: 6, signUpOpeningDate: '2026-10-01T00:00:00Z' } },
          { id: 43, settings: { maxMembers: 20 } },
          { id: 46, settings: { maxMembers: 20, signUpOpeningDate: '2026-09-15T00:00:00Z' } },
          { id: 52, settings: { maxMembers: 10 } },
          { id: 55, settings: { maxMembers: 10 } },
        ]);
      a['/groups/55/members'] = () => seite(mitglieder);
      a['/csrftoken'] = () => json(200, { data: 't' });
      a['/groups/55?dry_run=true'] = (init) =>
        init?.method === 'DELETE'
          ? json(probe, probe === 409 ? { references: [] } : { message: 'Forbidden' })
          : json(405, {});
      return a;
    }

    it('Hinweis für alle in der Gruppe; den Knopf bekommt, wen der Probelauf lässt (409)', async () => {
      const gefragt = ct(mitSommerfest([mitglied('active', undefined, 35)], 409));
      const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      const h = u.hinweise.find((x) => x.art === 'endgueltig');
      expect(h).toMatchObject({ art: 'endgueltig', seit: '2026-09-01', darf: true });
      expect(h && 'v' in h && h.v.id).toBe(55);
      // Nur Grundkurs (Löschdatum noch nicht erreicht) bleibt ohne Mitglieder-Abfrage.
      expect(gefragt).toContain('/groups/55/members');
      expect(gefragt).not.toContain('/groups/52/members');
    });

    it('Probelauf 403 (Leitung, kein Admin) → Hinweis ohne Löschknopf', async () => {
      ct(mitSommerfest([], 403));
      const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      expect(u.hinweise.find((x) => x.art === 'endgueltig')).toMatchObject({ darf: false });
    });

    it('noch Anmeldungen da → kein Hinweis und kein Probelauf', async () => {
      const gefragt = ct(mitSommerfest([mitglied('active')], 409));
      const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      expect(u.hinweise.some((x) => x.art === 'endgueltig')).toBe(false);
      expect(gefragt).not.toContain('/groups/55?dry_run=true');
    });
  });

  describe('A9-5: freigegeben ohne Abläufe – „Mails und Löschen einrichten“', () => {
    const ohneAblaeufe = (a: Antworten, id: number) => {
      a[`/groups/${id}/members/routines`] = () => json(200, { data: [] });
      a['/permissions/global'] = () => json(200, { data: { churchdb: {} } });
      a[`/permissions/internal/groups/${id}`] = () =>
        json(200, { data: { churchdb: { '+admin routines': true } } });
      return a;
    };

    it('anstehend ohne Abläufe → Hinweis für alle; den Knopf, wer Routinen verwalten darf', async () => {
      const gefragt = ct(ohneAblaeufe(standard(), 46));
      const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      const h = u.hinweise.find((x) => x.art === 'einrichten');
      expect(h).toMatchObject({ art: 'einrichten', darf: true });
      expect(h && 'v' in h && h.v.id).toBe(46);
      // Zahlungen der Freizeit bleiben daneben stehen.
      expect(u.hinweise.map((x) => x.art)).toEqual([
        'nachruecken',
        'einrichten',
        'zahlungen',
        'freigabe',
      ]);
      // Entwürfe fragt niemand – dort richtet das Freigeben ein.
      expect(gefragt).not.toContain('/groups/43/members/routines');
    });

    it('H3: Schalter an, aber „Anfrage eingegangen“ fehlt → auch dann der Hinweis', async () => {
      const a = ohneAblaeufe(standard(), 46);
      a['/groups/46/members/routines'] = ROUTINEN_AN;
      const hinweis = async () => {
        ct(a);
        const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
        return u.hinweise.some((x) => x.art === 'einrichten');
      };
      expect(await hinweis()).toBe(false);
      a['/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52'] = () =>
        seite([{ id: 40 }, { id: 43 }, { id: 46, settings: { autoAccept: false } }, { id: 52 }]);
      expect(await hinweis()).toBe(true);
    });

    it('ohne das Recht für Routinen → Hinweis ohne Knopf', async () => {
      const a = ohneAblaeufe(standard(), 46);
      a['/permissions/internal/groups/46'] = () => json(200, { data: { churchdb: {} } });
      ct(a);
      const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      expect(u.hinweise.find((x) => x.art === 'einrichten')).toMatchObject({ darf: false });
    });

    it('vergangen ohne Abläufe: nur, solange noch jemand angemeldet ist', async () => {
      const a = ohneAblaeufe(standard(), 52);
      a['/groups/52/members'] = () => seite([mitglied('active', undefined, 35)]);
      ct(a);
      let u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      expect(u.hinweise.some((x) => x.art === 'einrichten')).toBe(false);
      a['/groups/52/members'] = () => seite([mitglied('active')]);
      ct(a);
      u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      expect(u.hinweise.find((x) => x.art === 'einrichten')).toMatchObject({ darf: true });
    });

    it('Abläufe nicht lesbar (403) → kein Hinweis, die Übersicht kommt trotzdem', async () => {
      const a = standard();
      a['/groups/46/members/routines'] = () => json(403, { message: 'Forbidden' });
      ct(a);
      const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
      expect(u.hinweise.some((x) => x.art === 'einrichten')).toBe(false);
      expect(u.einteilung.anstehend).toHaveLength(2);
    });
  });

  it('nicht freigegeben: Untergruppen laut Hierarchie, die man nicht sehen darf', async () => {
    ct(standard());
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    // Technik: 60 gibt es laut Hierarchie, sichtbar ist nur 52.
    expect(u.verborgen).toEqual(
      new Map([
        [9, 0],
        [7, 1],
      ]),
    );
  });

  it('kaputte Einstellungen werden zum Hinweis, nicht stillschweigend weggelassen', async () => {
    const a = standard();
    a['/groups/7/children'] = () =>
      json(200, { data: [kind(52, 'Grundkurs', EINSTELLUNGEN_KENNUNG + '{kaputt')] });
    // Keine Sicherung in den Feldern (A5) → bleibt ein Hinweis.
    a['/groups/52/memberfields'] = () => json(200, { data: [] });
    a['/groups?ids[]=40&ids[]=43&ids[]=46'] = a['/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52'];
    ct(a);
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    expect(u.hinweise[0]).toEqual({ art: 'kaputt', id: 52, name: 'Grundkurs', gruppeId: 7 });
  });

  it('Beschreibung in ChurchTools überschrieben → an der Gruppenart erkannt und aus der Sicherung repariert (A5)', async () => {
    const a = standard();
    const richtig = beschreibung('2026-11-19T10:00', 73);
    let note = 'Treffpunkt: Technikraum.'; // so hat der ChurchTools-Editor gespeichert
    let sicherung = sicherungTeile(richtig)![0];
    a['/groups/7/children'] = () => json(200, { data: [kind(52, 'Grundkurs', note)] });
    a['/groups/52'] = (init) => {
      if (init?.method === 'PATCH') note = String(JSON.parse(String(init.body)).note);
      return json(200, { data: { id: 52, name: 'Grundkurs', information: { note } } });
    };
    a['/groups/52/memberfields'] = () =>
      json(200, { data: [{ type: 'group', field: { id: 73, name: 'Bezahlt', note: sicherung } }] });
    a['/groups/52/memberfields/group/73'] = (init) => {
      sicherung = String(JSON.parse(String(init!.body)).note);
      return json(200, { data: {} });
    };
    a['/groups/52/members'] = () => seite([]);
    a['/csrftoken'] = () => json(200, { data: 't' });
    ct(a);
    // Ohne Gruppenart wäre sie keine Veranstaltung (nur ein Text) – mit ihr wird sie erkannt und repariert.
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT, 5);
    expect(u.einteilung.anstehend.some((v) => v.id === 52)).toBe(true);
    expect(note.startsWith('Treffpunkt: Technikraum.\n\n[anmeldung]: #v2:')).toBe(true);
    expect(einstellungenLesen(note)).toEqual(einstellungenLesen(richtig));
  });

  it('eine fremde Untergruppe ohne Einstellungen, aber anderer Gruppenart, bleibt außen vor', async () => {
    const a = standard();
    a['/groups/7/children'] = () =>
      json(200, { data: [kind(52, 'Grundkurs', 'Nur ein Text.', 1, 2)] });
    a['/groups?ids[]=40&ids[]=43&ids[]=46'] = a['/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52'];
    ct(a);
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT, 5);
    expect(u.hinweise.some((h) => h.art === 'kaputt')).toBe(false);
  });

  it('Anmeldungen ohne Recht (403): die Veranstaltung steht da, nur ohne Belegung', async () => {
    const a = standard();
    a['/groups/40/members'] = () =>
      json(403, { message: 'Forbidden', messageKey: 'error.forbidden.view' });
    a['/whoami'] = () => json(200, { data: { id: 1 } });
    ct(a);
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    expect(u.einteilung.anstehend.find((v) => v.id === 40)?.belegung).toBeNull();
  });

  it('ChurchTools antwortet nicht (502) → Fehler statt einer halben Übersicht', async () => {
    const a = standard();
    a['/groups/46/members'] = () => json(502, {});
    ct(a);
    await expect(ladeUebersicht([LOBPREIS, TECHNIK], JETZT)).rejects.toBeInstanceOf(ApiError);
  });

  it('dieselbe Veranstaltung unter zwei eigenen Gruppen zählt einmal', async () => {
    const a = standard();
    a['/groups/7/children'] = () =>
      json(200, { data: [kind(40, 'Lobpreisabend', beschreibung('2026-11-01T19:00'))] });
    a['/groups?ids[]=40&ids[]=43&ids[]=46'] = a['/groups?ids[]=40&ids[]=43&ids[]=46&ids[]=52'];
    ct(a);
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    expect(u.einteilung.anstehend.filter((v) => v.id === 40)).toHaveLength(1);
    // …und zwar bei der ersten eigenen Gruppe (Lobpreisteam), nicht der zweiten.
    expect(u.einteilung.anstehend.find((v) => v.id === 40)?.gruppeId).toBe(9);
  });

  it('keine eigenen Gruppen → leere Übersicht, ohne Detail-Abfrage', async () => {
    const gefragt = ct(standard());
    const u = await ladeUebersicht([], JETZT);
    expect(u.einteilung).toEqual({ anstehend: [], entwuerfe: [], vorbei: [] });
    expect(gefragt).toEqual(['/groups/hierarchies']);
  });
});

describe('N3d: Hinweis „ohne gültigen Nachweis“ – wer gefragt wird', () => {
  const mitNachweis = (beginn: string, nachweise = true) =>
    einstellungenAlsText({
      ...neueEinstellungen('einfach'),
      termin: { beginn, ende: null, ort: 'Saal', terminId: null },
      nachweise: nachweise ? [{ artGruppeId: 61, fuer: 'alle' }] : undefined,
    });
  /** 12.10.2026 + 42 Tage = 23.11.: der letzte Tag des Fensters; 43 Tage = 24.11. */
  function antworten(): Antworten {
    const a = standard();
    a['/groups/hierarchies'] = () =>
      json(200, {
        data: [
          { groupId: 9, children: [70, 71, 72, 73, 75] },
          { groupId: 7, children: [74] },
        ],
      });
    a['/groups/9/children'] = () =>
      json(200, {
        data: [
          kind(70, 'Genau 42 Tage', mitNachweis('2026-11-23T19:00')),
          kind(71, 'Schon 43 Tage', mitNachweis('2026-11-24T19:00')),
          kind(72, 'Ohne Nachweis', mitNachweis('2026-11-01T19:00', false)),
          kind(73, 'Entwurf', mitNachweis('2026-11-01T19:00'), 2),
          // Vorbei, Löschdatum erreicht, noch Anmeldungen: wird gezählt (A9-4), bekommt aber keinen Hinweis.
          kind(75, 'Vorbei', mitNachweis('2026-06-01T19:00')),
        ],
      });
    a['/groups/7/children'] = () =>
      json(200, { data: [kind(74, 'Fremde Gruppe', mitNachweis('2026-11-01T19:00'))] });
    a['/groups?ids[]=70&ids[]=71&ids[]=72&ids[]=73&ids[]=75&ids[]=74'] = () =>
      seite([70, 71, 72, 73, 74, 75].map((id) => ({ id, settings: { maxMembers: 10 } })));
    for (const id of [70, 71, 72, 74, 75]) {
      a[`/groups/${id}/members`] = () => seite([mitglied('active', undefined, 32)]);
      a[`/groups/${id}/members/routines`] = ROUTINEN_AN;
      a[`/groups/${id}`] = GRUPPE;
    }
    return a;
  }
  const gefragt = () =>
    vi
      .mocked(nachweisHinweiseLesen)
      .mock.calls.at(-1)?.[0]
      .map((k) => k.id);

  beforeEach(() => vi.mocked(nachweisHinweiseLesen).mockClear());

  it('nur Leitung der Gruppe, anstehend, Nachweis eingeschaltet und höchstens 42 Tage bis zum Beginn', async () => {
    ct(antworten());
    await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    expect(gefragt()).toEqual([70]);
  });

  it('die gelesenen Mitglieder werden mitgegeben – kein zweites Lesen; die Rollen der Leitung ebenso', async () => {
    const f = ct(antworten());
    await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    const [k, leitung, heute] = vi.mocked(nachweisHinweiseLesen).mock.calls.at(-1)!;
    expect(k[0].mitglieder).toHaveLength(1);
    expect(leitung).toEqual(new Set([35]));
    expect(heute).toBe('2026-10-12');
    expect(f.filter((p) => p === '/groups/70/members')).toHaveLength(1);
  });

  it('die Zahl wird zum Hinweis – nur für die Leitung der Gruppe der Veranstaltung', async () => {
    vi.mocked(nachweisHinweiseLesen).mockResolvedValueOnce(
      new Map([
        [70, 3],
        [74, 5],
      ]),
    );
    ct(antworten());
    const u = await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    const h = u.hinweise.filter((x) => x.art === 'nachweise');
    expect(h.map((x) => [x.v.id, x.n])).toEqual([[70, 3]]);
  });

  it('liest die Nachweise neben der Prüfung der Abläufe, nicht danach (Fund 22)', async () => {
    const f = ct(antworten());
    const routinen = () => f.filter((p) => p.endsWith('/members/routines')).length;
    let beimStart = -1;
    vi.mocked(nachweisHinweiseLesen).mockImplementationOnce(() => {
      beimStart = routinen();
      return Promise.resolve(new Map());
    });
    await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    // Beim Start der Nachweise ist erst die erste Runde (PARALLEL = 3) losgeschickt – vorher waren alle schon durch.
    expect([beimStart, routinen()]).toEqual([3, 5]);
  });

  it('ohne Kandidaten bekommt der Leser eine leere Liste (und liest dann nichts)', async () => {
    ct(standard());
    await ladeUebersicht([LOBPREIS, TECHNIK], JETZT);
    expect(gefragt()).toEqual([]);
  });
});
