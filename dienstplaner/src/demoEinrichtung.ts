/**
 * **ChurchTools-Rechte der Demo** (ER-3, nur beim Entwickeln) – Formen wie an der Test-Instanz gelesen (27.12.2026).
 *
 * - `?demo` – von Hand eingerichtet: Alles hängt am Gruppentyp, niemand kann „Programm“ planen.
 * - `?demo=einrichten` – es gibt noch nichts; `?demo=einrichtenfehler` – dasselbe, und ChurchTools antwortet mittendrin einmal nicht.
 * - `?demo=einrichtengross` – ganz neu mit 9 Dienstgruppen und 17 Gruppen; `Fürbitte` besetzt zwei davon.
 * - `?demo=einrichtenluecke` – dieselbe Gemeinde, nur der Live-Verlauf fehlt überall.
 * - `?demo=einrichteneinzeln` – dieselbe, einzelne Lücken und eine Rolle, die sich nicht prüfen lässt.
 * - `?demo=einrichtenbereit` – dieselbe, alles da.
 * - `?demo=einrichtenmehr` – dieselbe, dazu zusätzliche Rechte gewählt; eines davon fehlt.
 * - `?demo=einrichtenbremse` – wie `einrichten`, aber ChurchTools bremst beim Prüfen und beim Speichern je einmal (429, 20 Sekunden).
 */
import { vorschlagFuer, type Auswahl } from '@shared/dienstplan/einrichtungSoll';

interface Zeile {
  authId: number;
  dataId: number | null;
}

export const istEinrichtenDemo = (fall: string): boolean =>
  fall === 'einrichten' ||
  fall === 'einrichtenfehler' ||
  fall === 'einrichtenbremse' ||
  istGross(fall);

const GROSS = [
  'einrichtengross',
  'einrichtenluecke',
  'einrichteneinzeln',
  'einrichtenbereit',
  'einrichtenmehr',
];
const istGross = (fall: string): boolean => GROSS.includes(fall);
/** 9 Dienstgruppen, 17 Gruppen. Alles erfunden; „Fürbitte“ gehört zu „Gebet“ und „Moderation“. */
const GROSSE_GEMEINDE: [string, string[]][] = [
  ['Technik', ['Ton', 'Kamera']],
  ['Musik', ['Band', 'Chor']],
  ['Moderation', ['Moderation', 'Lesung', 'Fürbitte']],
  ['Kinder', ['Kinderstunde', 'Krabbelgruppe']],
  ['Begrüßung', ['Türdienst', 'Parkplatz']],
  ['Küche', ['Kaffee', 'Mittagessen']],
  ['Deko', ['Blumen', 'Aufbau']],
  ['Gebet', ['Gebetsteam', 'Fürbitte']],
  ['Büro', ['Büro']],
];
const GROSSE_GRUPPEN = [...new Set(GROSSE_GEMEINDE.flatMap(([, g]) => g))].map((name, i) => ({
  id: 60 + i,
  name,
}));
const gruppeId = (name: string) => GROSSE_GRUPPEN.find((g) => g.name === name)!.id;

/** Dienste, Dienstgruppen und Mitglieder der großen Gemeinde – ersetzt die der Standard-Demo. */
export function grosseDaten(fall: string): Record<string, unknown> {
  if (!istGross(fall)) return {};
  return {
    '/api/services': {
      data: GROSSE_GEMEINDE.flatMap(([, gruppen], d) =>
        gruppen.map((name, i) => ({
          id: (d + 1) * 10 + i,
          name,
          serviceGroupId: d + 1,
          groupIds: [gruppeId(name)],
        })),
      ),
    },
    '/api/servicegroups': {
      data: GROSSE_GEMEINDE.map(([name], d) => ({
        id: d + 1,
        name,
        nameTranslated: name,
        sortKey: d,
      })),
    },
    ...Object.fromEntries(
      GROSSE_GRUPPEN.map((g) => [
        `/api/groups/${g.id}/members`,
        {
          data: [16, 15].map((rolle, i) => ({
            personId: [1, 19][i],
            person: { title: ['Alwin', 'Spike'][i], domainIdentifier: String([1, 19][i]) },
            groupTypeRoleId: rolle,
            groupMemberStatus: 'active',
          })),
          meta: { pagination: { lastPage: 1 } },
        },
      ]),
    ),
  };
}

const EINSTELLUNGEN = 300;
const VERLAUF = 301;
const entwuerfe = (d: number) => 310 + d;
const antworten = (d: number) => 330 + d;
/** Die Ablagen, die es am Anfang schon gibt. */
export function grosseAblagen(fall: string): { id: number; shorty: string; name: string }[] {
  if (!istGross(fall) || fall === 'einrichtengross') return [];
  return [
    {
      id: EINSTELLUNGEN,
      shorty: 'dienstplaner-einstellungen',
      name: 'Dienstplaner: Einstellungen',
    },
    ...(fall === 'einrichtenluecke'
      ? []
      : [{ id: VERLAUF, shorty: 'dienstplaner-live-verlauf', name: 'Dienstplaner: Live-Verlauf' }]),
    ...GROSSE_GEMEINDE.flatMap(([name], i) => [
      {
        id: entwuerfe(i + 1),
        shorty: `dienstplaner-entwuerfe-${i + 1}`,
        name: `Dienstplaner: Entwürfe ${name}`,
      },
      {
        id: antworten(i + 1),
        shorty: `dienstplaner-antworten-${i + 1}`,
        name: `Dienstplaner: Antworten ${name}`,
      },
    ]),
  ];
}
/** Alle Rechte, wie der Assistent sie setzt – je Rolle der Gruppe, ohne die Lücken des Falls. */
function grosseRechte(fall: string, rechte: Map<string, Zeile[]>) {
  if (!istGross(fall) || fall === 'einrichtengross') return;
  const an = (dataId: number, ...authIds: number[]) =>
    authIds.map((authId) => ({ authId, dataId }));
  for (const g of GROSSE_GRUPPEN)
    for (const r of ROLLEN) {
      const dgs = GROSSE_GEMEINDE.flatMap(([, gs], i) => (gs.includes(g.name) ? [i + 1] : []));
      const wer = `${r.name}/${g.name}`;
      const einzeln = fall === 'einrichteneinzeln';
      rechte.set(`group_role/${g.id * 100 + r.typ}`, [
        { authId: 2020, dataId: null },
        { authId: 10102, dataId: 1 },
        { authId: 10301, dataId: null },
        { authId: 10321, dataId: null },
        ...an(EINSTELLUNGEN, 2021, 2025, ...(r.isLeader ? [2026, 2027] : [])),
        ...(fall === 'einrichtenluecke' ? [] : an(VERLAUF, 2021, 2025, 2026, 2027)),
        ...dgs.flatMap((d) => [
          ...(einzeln && wer === 'Mitarbeiter/Kamera'
            ? []
            : an(antworten(d), 2021, 2025, 2026, 2027, 2028)),
          ...(r.isLeader && !(einzeln && wer === 'Co-Leiter/Chor')
            ? an(entwuerfe(d), 2021, 2025, 2026, 2027, 2028)
            : []),
        ]),
        // „Vorlagen“ (333) fehlt: Das ist die Lücke des Falls.
        ...(fall === 'einrichtenmehr' && wer === 'Leiter/Ton' ? an(1, 332) : []),
      ]);
    }
}

/** `?demo=einrichtenmehr`: Die Auswahl ist gespeichert, der Leiter von „Ton“ soll Abläufe und Vorlagen schreiben. */
export function grosseWerte(fall: string) {
  if (fall !== 'einrichtenmehr') return [];
  const auswahl: Auswahl = {
    dienstgruppen: GROSSE_GEMEINDE.map(([, gruppen], d) =>
      vorschlagFuer(d + 1, gruppen.map(gruppeId), (g) =>
        ROLLEN.map((r) => ({ id: g * 100 + r.typ, name: r.name, leitung: r.isLeader })),
      ),
    ),
    weggelassen: [],
    mehr: { ablauf: { rollen: [gruppeId('Ton') * 100 + 16], kalender: [1], vorlagen: true } },
    fertig: true,
  };
  const dokument = {
    art: 'dienstplaner-einrichtung',
    fassung: 1,
    version: 1,
    zeit: '2026-12-28T10:00:00Z',
    von: { personId: 1, name: 'Alwin' },
    inhalt: auswahl,
  };
  return [{ id: 450, dataCategoryId: EINSTELLUNGEN, value: JSON.stringify(dokument) }];
}

const DATEN = [
  'view',
  'view custom category',
  'create custom category',
  'edit custom category',
  'delete custom category',
  'view custom data',
  'create custom data',
  'edit custom data',
  'delete custom data',
];
const GRUPPEN = [
  { id: 6, name: 'Programm' },
  { id: 7, name: 'Technik' },
  { id: 9, name: 'Lobpreisteam' },
];
const ROLLEN = [
  { typ: 16, name: 'Leiter', isLeader: true },
  { typ: 17, name: 'Co-Leiter', isLeader: true },
  { typ: 15, name: 'Mitarbeiter', isLeader: false },
  { typ: 19, name: 'Organisator', isLeader: false },
];

export function einrichtungDemo(fall: string) {
  const neu = istEinrichtenDemo(fall);
  const rechte = new Map<string, Zeile[]>();
  if (!neu)
    for (const r of ROLLEN)
      rechte.set(`group_type_role/${r.typ}`, [
        { authId: 2020, dataId: null },
        ...[2021, 2025, 2026, 2027, 2028].map((authId) => ({ authId, dataId: -1 })),
        { authId: 10102, dataId: r.typ === 15 ? 1 : 2 },
        { authId: 10301, dataId: null },
        { authId: 10321, dataId: null },
      ]);
  grosseRechte(fall, rechte);
  let bisFehler = fall === 'einrichtenfehler' ? 4 : 0;
  /** Bei wie vielen Aufrufen an Gruppenrollen gebremst wird, je Methode. */
  const bremst: Record<string, number> = fall === 'einrichtenbremse' ? { GET: 8, PUT: 30 } : {};

  return (
    methode: string,
    pfad: string,
    rumpf: unknown,
    suche: URLSearchParams,
  ): { status: number; data?: unknown; wartenS?: number } | undefined => {
    if (pfad === '/api/permissions/definitions')
      return {
        status: 200,
        data: {
          modules:
            suche.get('scope') === 'internal'
              ? [
                  { key: 'churchdb', permissions: [{ authId: 10102, key: '+see group' }] },
                  {
                    key: 'churchservice',
                    permissions: [
                      { authId: 10301, key: '+view service' },
                      { authId: 10302, key: '+entry free' },
                      { authId: 10321, key: '+view absence' },
                    ],
                  },
                ]
              : [
                  {
                    key: 'churchservice',
                    permissions: [
                      { authId: 301, key: 'view' },
                      { authId: 303, key: 'edit events' },
                      { authId: 305, key: 'edit servicegroup' },
                      { authId: 307, key: 'manage absent' },
                      { authId: 332, key: 'edit agenda' },
                      { authId: 333, key: 'edit agenda templates' },
                      {
                        authId: 306,
                        key: 'view events',
                        selections: [-1, 1, 2].map((dataId) => ({ dataId })),
                      },
                    ],
                  },
                  {
                    key: 'dienstplaner',
                    permissions: DATEN.map((key, i) => ({ authId: 2020 + i, key })),
                  },
                ],
        },
      };
    const wer = /^\/api\/permissions\/global\/auths\/(\d+)\/persons$/.exec(pfad);
    if (wer) {
      const data = suche.get('data_id');
      // David Penner (55) sieht noch keine Events; planen darf überall nur Alwin (1).
      if (istGross(fall))
        return {
          status: 200,
          data: {
            authId: Number(wer[1]),
            selections: [{ dataId: data === null ? null : Number(data), personIds: [1, 19] }],
          },
        };
      const personIds = wer[1] === '305' ? [1] : [1, 19, 46, 49, 52, ...(neu ? [] : [55])];
      return {
        status: 200,
        data: {
          authId: Number(wer[1]),
          selections: [{ dataId: data === null ? null : Number(data), personIds }],
        },
      };
    }
    const an = /^\/api\/permissions\/(group_role\/\d+|group_type_role\/\d+)$/.exec(pfad);
    if (an) {
      if (bremst[methode] && --bremst[methode] === 0) return { status: 429, wartenS: 20 };
      const liste = rechte.get(an[1]) ?? [];
      // Eine Rolle, zu der ChurchTools keine Auskunft gibt.
      if (fall === 'einrichteneinzeln' && an[1] === `group_role/${gruppeId('Kaffee') * 100 + 19}`)
        return { status: 403 };
      if (methode === 'GET') return { status: 200, data: liste };
      if (bisFehler > 0 && --bisFehler === 0) return { status: 503 };
      const r = rumpf as { authId: number; dataId?: number[] };
      const zeilen = (r.dataId ?? [null]).map((dataId) => ({ authId: r.authId, dataId }));
      rechte.set(an[1], [...liste, ...zeilen]);
      return { status: 200 };
    }
    const rollen = /^\/api\/groups\/(\d+)\/roles$/.exec(pfad);
    if (rollen)
      return {
        status: 200,
        data: ROLLEN.map((r) => ({
          id: Number(rollen[1]) * 100 + r.typ,
          groupTypeRoleId: r.typ,
          name: r.name,
          isLeader: r.isLeader,
          isActive: true,
        })),
      };
    if (pfad === '/api/groups' && suche.has('ids[]')) {
      const ids = suche.getAll('ids[]').map(Number);
      return {
        status: 200,
        data: [...GRUPPEN, ...GROSSE_GRUPPEN].filter((g) => ids.includes(g.id)),
      };
    }
    return undefined;
  };
}
