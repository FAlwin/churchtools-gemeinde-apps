/**
 * **ChurchTools-Rechte der Demo** (ER-3, nur beim Entwickeln) – Formen wie an der Test-Instanz gelesen (27.12.2026).
 *
 * - `?demo` – von Hand eingerichtet: Alles hängt am Gruppentyp, niemand kann „Programm“ planen.
 * - `?demo=einrichten` – es gibt noch nichts; `?demo=einrichtenfehler` – dasselbe, und ChurchTools antwortet mittendrin einmal nicht.
 * - `?demo=einrichtenbremse` – wie `einrichten`, aber ChurchTools bremst beim Prüfen und beim Speichern je einmal (429, 20 Sekunden).
 */
interface Zeile {
  authId: number;
  dataId: number | null;
}

export const istEinrichtenDemo = (fall: string): boolean =>
  fall === 'einrichten' || fall === 'einrichtenfehler' || fall === 'einrichtenbremse';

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
                      { authId: 305, key: 'edit servicegroup' },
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
      return { status: 200, data: GRUPPEN.filter((g) => ids.includes(g.id)) };
    }
    return undefined;
  };
}
