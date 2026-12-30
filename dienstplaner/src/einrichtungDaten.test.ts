// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf, verbindungEinrichten } from '@ui/ct/verbindung';
import type { Auswahl } from '@shared/dienstplan/einrichtungSoll';
import {
  allePunkte,
  einrichten,
  ladeErstEinrichtung,
  ladePruefung,
  ladeStand,
  pruefen,
} from './einrichtungDaten';
import { _vergissModul } from './ladeEntwuerfe';
import { ladeStart, type Start } from './start';

/** Gegen das nachgespielte ChurchTools der Demo, mit den echten Wegen. */
let schreibend: { was: string; json: Record<string, unknown> }[];
let start: Start;
const echt = window.fetch;
/** Antworten, die ein Test anders haben will (`Response`) oder verändert (Funktion auf `data`). */
let anders: Record<string, (data: unknown) => unknown> = {};
async function demo(fall: string) {
  vi.resetModules();
  const { demoStarten } = await import('./demo');
  demoStarten(fall);
  const innen = window.fetch;
  window.fetch = (ziel, init) => {
    const url = new URL(typeof ziel === 'string' ? ziel : (ziel as Request).url, 'https://ct.test');
    const m = init?.method ?? 'GET';
    if (m !== 'GET' && url.pathname.startsWith('/api/'))
      schreibend.push({
        was: `${m} ${url.pathname}`,
        json: JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<
          string,
          unknown
        >,
      });
    const f = m === 'GET' ? anders[url.pathname] : undefined;
    if (!f) return innen(url.href, init);
    return innen(url.href, init).then(async (r) => {
      const neu = f(((await r.json()) as { data: unknown }).data);
      return neu instanceof Response ? neu : new Response(JSON.stringify({ data: neu }));
    });
  };
  start = await ladeStart();
}
beforeEach(() => {
  schreibend = [];
  anders = {};
  _vergissCsrf();
  _bremseLoesen();
  _vergissModul();
  verbindungEinrichten({});
  window.settings = { base_url: 'https://ct.test/' };
});
afterEach(() => {
  window.fetch = echt;
});

/** Ein Lauf wie im Assistenten: laden, Punkte bilden, prüfen, nur Fehlendes einrichten. */
async function lauf(
  aendern: (a: Auswahl) => Auswahl = (a) => a,
  ohne: string[] = [],
  vollstaendig = true,
  mitKalendern = false,
) {
  const s = await ladeStand(start, mitKalendern);
  const auswahl = aendern(s.auswahl);
  const alle = allePunkte(s, auswahl);
  const offen = (await pruefen(alle, auswahl.weggelassen))
    .filter((b) => b.stand.art === 'fehlt')
    .map((b) => b.punkt)
    .filter((p) => !(p.art === 'eigen' && p.vonHand));
  await einrichten({
    start,
    auswahl,
    punkte: offen.filter((p) => !ohne.includes(p.id)),
    abgewaehlt: ohne,
    bekannt: alle.map((p) => p.id),
    merken: true,
    vollstaendig,
    onFertig: () => {},
  });
}
const nurTechnik = (a: Auswahl): Auswahl => ({
  ...a,
  dienstgruppen: a.dienstgruppen.filter((d) => d.id === 3),
});
const mitGruppe =
  (teil: Partial<Auswahl['dienstgruppen'][number]['gruppen'][number]>) =>
  (a: Auswahl): Auswahl => ({
    ...a,
    dienstgruppen: nurTechnik(a).dienstgruppen.map((d) => ({
      ...d,
      gruppen: d.gruppen.map((g) => ({ ...g, ...teil })),
    })),
  });
const offene = async () =>
  Object.fromEntries(
    (await ladePruefung(start)).befunde
      .filter((b) => b.stand.art !== 'ok')
      .map((b) => [b.punkt.id, b.stand.art]),
  );
const geschrieben = (authId: number) => schreibend.filter((x) => x.json.authId === authId);

describe('Einrichtung gegen das nachgespielte ChurchTools', () => {
  it('ganz neu: Laden und Prüfen schreiben nichts; danach bleibt nur, was die App nur prüft', async () => {
    await demo('einrichten');
    expect(await ladeErstEinrichtung()).toBe('neu');
    expect(await ladePruefung(start)).toMatchObject({ ohneAuswahl: true, neu: true });
    expect(schreibend).toEqual([]);

    await lauf(nurTechnik);
    expect(await offene()).toEqual({
      'grundrecht:events': 'fehlt',
      'grundrecht:kalender': 'fehlt',
    });
    expect(await ladeErstEinrichtung()).toBeNull();
    // Ohne ausdrücklichen Wunsch weder das Selbst-Eintragen noch ein Planungsrecht, und nie „Alle“.
    expect(geschrieben(10302)).toEqual([]);
    expect(geschrieben(305)).toEqual([]);
    expect(JSON.stringify(schreibend)).not.toContain('[-1]');
    // Jede Rolle, die mitmacht, sieht ihre Gruppe – sonst bliebe „Verfügbarkeit“ gesperrt.
    expect(geschrieben(10102)).toHaveLength(4);
    expect(geschrieben(10102)[0].json).toEqual({ authId: 10102, dataId: [1] });
    // Nur an Rollen der Gruppe, nie am Gruppentyp.
    const rechte = schreibend.filter((x) => x.was.includes('/permissions/'));
    expect(rechte.every((x) => x.was.startsWith('PUT /api/permissions/group_role/7'))).toBe(true);
  });

  it('zweiter Durchlauf mit derselben Auswahl: kein Schreibaufruf', async () => {
    await demo('einrichten');
    await lauf(nurTechnik);
    schreibend = [];
    await lauf();
    expect(schreibend).toEqual([]);
  });

  it('blieb etwas ungeprüft liegen: bleibt „angefangen“, wiederholt schreibt es nichts', async () => {
    await demo('einrichten');
    await lauf(nurTechnik, [], false);
    expect(await ladeErstEinrichtung()).toBe('angefangen');
    schreibend = [];
    await lauf(undefined, [], false);
    expect(schreibend).toEqual([]);
  });

  it('von Hand am Gruppentyp eingerichtet: alles in Ordnung, keine Karte, nichts zu schreiben', async () => {
    await demo('');
    expect(await ladeErstEinrichtung()).toBeNull();
    const p = await ladePruefung(start);
    expect(p).toMatchObject({ ohneAuswahl: true, neu: false });
    // Geprüft werden nur die Dienstgruppen mit Ablage (Technik, Musik), nicht „Programm“.
    expect(p.auswahl.dienstgruppen.map((d) => d.id)).toEqual([3, 4]);
    expect(await offene()).toEqual({});
    expect(schreibend).toEqual([]);
  });

  it('Aussetzer mittendrin: „angefangen“, dann weiter ohne doppelte Ablage', async () => {
    await demo('einrichtenfehler');
    await expect(lauf(nurTechnik)).rejects.toMatchObject({ status: 503 });
    expect(await ladeErstEinrichtung()).toBe('angefangen');
    await lauf();
    expect(await ladeErstEinrichtung()).toBeNull();
    const angelegt = schreibend
      .filter((x) => x.was.endsWith('/customdatacategories'))
      .map((x) => x.json.shorty);
    expect(angelegt).toHaveLength(4);
    expect(new Set(angelegt).size).toBe(4);
  });

  it('Auswahl gespeichert, aber nicht da: „nicht übernommen“ – kein Fall fürs Warten', async () => {
    await demo('einrichten');
    const innen = window.fetch;
    // ChurchTools sagt „erledigt“, behält aber nichts.
    window.fetch = (ziel, init) =>
      typeof ziel === 'string' && init?.method === 'POST' && ziel.endsWith('/customdatavalues')
        ? Promise.resolve(new Response(JSON.stringify({ data: { id: 1 } }), { status: 201 }))
        : innen(ziel, init);
    const fehler = await lauf(nurTechnik).catch((e: unknown) => e);
    expect((fehler as Error).name).toBe('NichtUebernommen');
  });

  it('Rolle ohne Leitung als Planer: Planungsrecht nur für diese Dienstgruppe', async () => {
    await demo('einrichten');
    await lauf(mitGruppe({ planer: [716, 719] }));
    expect(geschrieben(305)).toEqual([
      { was: 'PUT /api/permissions/group_role/719', json: { authId: 305, dataId: [3] } },
    ]);
  });

  it('Selbst-Eintragen gewünscht: nur für die Rollen, die mitmachen', async () => {
    await demo('einrichten');
    await lauf(mitGruppe({ mitarbeit: [715], planer: [716], frei: true }));
    expect(geschrieben(10302).map((x) => x.was)).toEqual(['PUT /api/permissions/group_role/715']);
  });

  it('in der Vorschau abgewählt: bleibt weggelassen und zählt nicht als offen', async () => {
    await demo('einrichten');
    await lauf(nurTechnik, ['mitmachen:719']);
    expect((await offene())['mitmachen:719']).toBe('weggelassen');
    expect(schreibend.some((x) => x.was.endsWith('/719'))).toBe(false);
  });

  /** Dem Dienst „Ton“ (6) werden andere Gruppen zugeordnet. */
  const technikGruppen = (gruppenIds: number[]) => {
    start = {
      ...start,
      dienste: new Map(
        [...start.dienste].map(([id, d]) => [
          id,
          d.dienstgruppeId === 3 ? { ...d, gruppenIds } : d,
        ]),
      ),
    };
  };
  const technik = async () => (await ladeStand(start)).auswahl.dienstgruppen[0].gruppen;

  it('eine Gruppe kommt nach dem Speichern dazu: steht mit dem Vorschlag da und ist offen', async () => {
    await demo('einrichten');
    await lauf(nurTechnik);
    technikGruppen([7, 9]);
    expect((await technik()).map((g) => g.id)).toEqual([7, 9]);
    expect(await offene()).toMatchObject({ 'mitmachen:915': 'fehlt', 'planen:916': 'fehlt' });
  });

  it('erst ohne Gruppe gespeichert, dann eine zugeordnet: Rollen lassen sich wählen', async () => {
    await demo('einrichten');
    technikGruppen([]);
    await lauf(nurTechnik);
    expect(await technik()).toEqual([]);
    technikGruppen([7]);
    expect((await technik())[0].mitarbeit).toEqual([716, 717, 715, 719]);
  });

  it('bewusst leer gewählte Rollen bleiben leer', async () => {
    await demo('einrichten');
    await lauf(mitGruppe({ mitarbeit: [], planer: [] }));
    expect(await technik()).toEqual([{ id: 7, mitarbeit: [], planer: [], frei: false }]);
  });

  const PRUEFPUNKTE = ['leitung:3', 'grundrecht:events', 'grundrecht:kalender'];
  const nichtPruefbar = Object.fromEntries(PRUEFPUNKTE.map((p) => [p, 'nichtPruefbar']));

  it('Rollen nicht lesbar (403): „nicht prüfbar“, weder „in Ordnung“ noch „fehlt“', async () => {
    await demo('einrichten');
    await lauf(nurTechnik);
    anders = {
      '/api/groups/7/roles': () => new Response('{}', { status: 403 }),
      // Sonst belegte Alwins eigenes Planungsrecht schon, dass jemand plant.
      '/api/permissions/global/auths/305/persons': () => ({
        authId: 305,
        selections: [{ dataId: 3, personIds: [] }],
      }),
    };
    expect(await offene()).toMatchObject(nichtPruefbar);
  });

  it('nur eine von zwei Gruppen lesbar: ebenfalls „nicht prüfbar“', async () => {
    await demo('einrichten');
    technikGruppen([7, 9]);
    anders = { '/api/groups/9/roles': () => new Response('{}', { status: 403 }) };
    await lauf(mitGruppe({ mitarbeit: [716], planer: [] }));
    expect(await offene()).toMatchObject({
      'grundrecht:events': 'nichtPruefbar',
      'grundrecht:kalender': 'nichtPruefbar',
    });
  });

  it('eine gewählte Rolle gibt es nicht mehr: Sie fällt aus der Auswahl, statt für immer offen zu bleiben', async () => {
    await demo('einrichten');
    await lauf(mitGruppe({ mitarbeit: [715, 719], planer: [719] }));
    anders = {
      '/api/groups/7/roles': (d) => (d as { id: number }[]).filter((r) => r.id !== 719),
    };
    expect(await technik()).toMatchObject([{ mitarbeit: [715], planer: [] }]);
    expect(Object.keys(await offene()).filter((id) => id.endsWith('719'))).toEqual([]);
  });

  it('Planungsrecht abgewählt: die Rolle belegt nicht, dass jemand planen kann', async () => {
    await demo('einrichten');
    anders = {
      '/api/permissions/global/auths/305/persons': () => ({
        authId: 305,
        selections: [{ dataId: 3, personIds: [] }],
      }),
    };
    const mitarbeiterPlanen = mitGruppe({ planer: [715] });
    await lauf(mitarbeiterPlanen, ['planungsrecht:715']);
    expect((await offene())['leitung:3']).toBe('fehlt');
    await lauf((a) => ({ ...a, weggelassen: [] }));
    expect((await offene())['leitung:3']).toBeUndefined();
  });

  it('Ablagen da, aber für einen selbst nicht zu sehen: keine Einladung', async () => {
    await demo('einrichten');
    anders = {
      '/api/permissions/definitions': (d) => ({
        modules: (d as { modules: { key: string; permissions: object[] }[] }).modules.map((m) =>
          m.key === 'dienstplaner'
            ? {
                ...m,
                permissions: m.permissions.map((p) => ({
                  ...p,
                  selections: [
                    { dataId: 77, kind: 'value', name: 'Dienstplaner: Entwürfe Technik' },
                  ],
                })),
              }
            : m,
        ),
      }),
    };
    expect(await ladeErstEinrichtung()).toBeNull();
  });

  it('nur geprüft: niemand kann „Programm“ planen; wem „Events“ fehlt, steht mit Rolle und Zahl da', async () => {
    await demo('einrichten');
    const { befunde } = await ladePruefung(start);
    const punkt = (id: string) => {
      const b = befunde.find((x) => x.punkt.id === id)!;
      return { art: b.stand.art, text: b.punkt.art === 'eigen' ? b.punkt.zeilen.join(' ') : '' };
    };
    expect(punkt('leitung:1').art).toBe('fehlt');
    expect(punkt('leitung:3').art).toBe('ok');
    expect(punkt('grundrecht:events').text).toContain(
      '„Mitarbeiter“ in „Technik“ (1 von 3 Personen)',
    );
  });

  // ── Zusätzliche Rechte (ER-4a) ──
  const mitMehr =
    (mehr: Auswahl['mehr']) =>
    (a: Auswahl): Auswahl => ({ ...mitGruppe({ planer: [716, 719] })(a), mehr });
  const ABLAUF: Auswahl['mehr'] = {
    ablauf: { rollen: [716], kalender: [1, 3], vorlagen: false },
    abwesenheiten: { rollen: [719] },
  };
  const gespeichert = async () => (await ladeStand(start)).auswahl;
  const kalenderAnfragen = () => {
    const innen = window.fetch;
    let n = 0;
    window.fetch = (ziel, init) => {
      if ((typeof ziel === 'string' ? ziel : (ziel as Request).url).includes('/api/calendars')) n++;
      return innen(ziel, init);
    };
    return () => n;
  };

  it('nie nach „mehr“ gefragt: kein Punkt, kein Schreibaufruf, das Feld fehlt weiter, Kalender bleiben ungelesen', async () => {
    await demo('einrichten');
    await lauf(nurTechnik);
    for (const id of [303, 307, 332, 333]) expect(geschrieben(id)).toEqual([]);
    // Ein Aussetzer bei den Kalendern kippte sonst die Prüfliste jeder Gemeinde.
    anders = { '/api/calendars': () => new Response('{}', { status: 503 }) };
    const n = kalenderAnfragen();
    expect((await ladePruefung(start)).befunde.map((b) => b.punkt.id).join()).not.toMatch(
      /ablauf:|vorlagen:|infos:|abwesenheiten:/,
    );
    expect('mehr' in (await gespeichert())).toBe(false);
    expect((await ladePruefung(start)).mehr).toBeUndefined();
    expect(n()).toBe(0);
    schreibend = [];
    await lauf();
    expect(schreibend).toEqual([]);
  });

  it('gewählt: zwei Kalender sind ein Aufruf, nie „Alle“; ein zweiter Lauf schreibt nichts', async () => {
    await demo('einrichten');
    await lauf(mitMehr(ABLAUF), [], true, true);
    expect(geschrieben(332)).toEqual([
      { was: 'PUT /api/permissions/group_role/716', json: { authId: 332, dataId: [1, 3] } },
    ]);
    expect(geschrieben(307)).toEqual([
      { was: 'PUT /api/permissions/group_role/719', json: { authId: 307 } },
    ]);
    expect(JSON.stringify(schreibend)).not.toContain('[-1]');
    expect((await gespeichert()).mehr).toEqual(ABLAUF);
    schreibend = [];
    await lauf();
    expect(schreibend).toEqual([]);
  });

  it('„niemand“ wird gespeichert, ohne ein Recht zu setzen', async () => {
    await demo('einrichten');
    await lauf(nurTechnik);
    schreibend = [];
    await lauf((a) => ({ ...a, mehr: {} }));
    expect(schreibend.filter((x) => x.was.includes('/permissions/'))).toEqual([]);
    expect((await gespeichert()).mehr).toEqual({});
    expect((await ladePruefung(start)).mehr).toEqual([]);
  });

  it('abgewählt in der Vorschau: bleibt weggelassen', async () => {
    await demo('einrichten');
    await lauf(mitMehr(ABLAUF), ['abwesenheiten:719'], true, true);
    expect(geschrieben(307)).toEqual([]);
    expect((await offene())['abwesenheiten:719']).toBe('weggelassen');
  });

  it('von Hand „Alle Kalender“ vergeben: zählt als da', async () => {
    await demo('einrichten');
    anders = {
      '/api/permissions/group_role/716': (d) => [
        ...(d as object[]),
        { authId: 332, dataId: -1, type: 'grant' },
      ],
    };
    await lauf(mitMehr(ABLAUF), [], true, true);
    expect(geschrieben(332)).toEqual([]);
    expect((await offene())['ablauf:716']).toBeUndefined();
  });

  it('in ChurchTools entzogen: bleibt entzogen', async () => {
    await demo('einrichten');
    anders = {
      '/api/permissions/group_role/719': (d) => [
        ...(d as object[]),
        { authId: 307, dataId: null, type: 'revoke' },
      ],
    };
    await lauf(mitMehr(ABLAUF), [], true, true);
    expect(geschrieben(307)).toEqual([]);
    expect((await offene())['abwesenheiten:719']).toBe('fehlt');
  });

  it.each([
    ['403', () => new Response('{}', { status: 403 })],
    ['leere Liste', () => []],
  ])('Kalender nicht zu sehen (%s): „nicht prüfbar“, die Auswahl bleibt', async (_, antwort) => {
    await demo('einrichten');
    await lauf(mitMehr(ABLAUF), [], true, true);
    anders = { '/api/calendars': antwort };
    expect(await offene()).toMatchObject({ 'ablauf:716': 'nichtPruefbar' });
    expect((await gespeichert()).mehr).toEqual(ABLAUF);
  });

  it('eine Rolle ist gelöscht: kein Punkt; ihre Rollen sind nur nicht lesbar: Der Punkt bleibt', async () => {
    await demo('einrichten');
    await lauf(mitMehr(ABLAUF), [], true, true);
    const ids = async () => (await ladePruefung(start)).befunde.map((b) => b.punkt.id);
    anders = {
      '/api/groups/7/roles': (d) => (d as { id: number }[]).filter((r) => r.id !== 719),
    };
    expect(await ids()).toContain('ablauf:716');
    expect(await ids()).not.toContain('abwesenheiten:719');
    anders = { '/api/groups/7/roles': () => new Response('{}', { status: 403 }) };
    expect(await ids()).toEqual(expect.arrayContaining(['ablauf:716', 'abwesenheiten:719']));
  });

  it('Demo „einrichtenmehr“: gespeichert, und genau die Ablaufvorlagen fehlen', async () => {
    await demo('einrichtenmehr');
    expect(await ladePruefung(start)).toMatchObject({ ohneAuswahl: false, neu: false });
    expect(await offene()).toEqual({ 'vorlagen:6016': 'fehlt' });
  });
});
