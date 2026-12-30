/**
 * **`?demo=pruefen`** – „Alle prüfen“ (ER-7b) mit je einer Gruppe: stimmt · Rolle ohne Stufe · fehlendes Recht · nicht
 * prüfbar · „Kein Zugriff, hat aber noch Rechte“. Nur Daten und Antworten für die Demo; „Gruppe einrichten“ schreibt
 * wie sonst in den Speicher der Demo.
 */
import { datenRechteNummernAus } from '@shared/ct/rollenRechte';
import { sollRechte, type GruppenEinstellung, type Stufe } from '@shared/protokolle/einrichten';
import { kategorieName } from '@shared/protokolle/gruppen';
import { kuerzelMitarbeit, kuerzelProtokolle, KUERZEL_VORLAGEN } from '@shared/protokolle/speicher';

const GRUPPEN: { id: number; name: string; stufen: [number, Stufe][]; rollen: number[] }[] = [
  // stimmt
  {
    id: 11,
    name: 'Leitungsteam',
    rollen: [1101, 1102],
    stufen: [
      [1101, 'leitung'],
      [1102, 'mitglied'],
    ],
  },
  // Rolle 703 ohne Stufe
  { id: 7, name: 'Jugendleitung', rollen: [701, 703], stufen: [[701, 'leitung']] },
  // Teilnehmer darf seine To-Dos nicht ändern
  {
    id: 19,
    name: 'Technik-Team',
    rollen: [1901, 1902],
    stufen: [
      [1901, 'leitung'],
      [1902, 'mitglied'],
    ],
  },
  // Einstellung lässt sich nicht lesen
  {
    id: 30,
    name: 'Gebetsteam',
    rollen: [3001, 3002],
    stufen: [
      [3001, 'leitung'],
      [3002, 'mitglied'],
    ],
  },
  // „Kein Zugriff“ mit Rest
  {
    id: 31,
    name: 'Diakonie',
    rollen: [3101, 3102],
    stufen: [
      [3101, 'leitung'],
      [3102, 'keine'],
    ],
  },
];
const KAPUTT = 30;
const VORLAGEN = 5;
const protokolle = (gruppe: number) => 1000 + gruppe;
const mitarbeit = (gruppe: number) => 2000 + gruppe;

const rollenName = (rolle: number) =>
  rolle === 703 ? 'Praktikant' : rolle % 100 === 1 ? 'Leiter' : 'Teilnehmer';

interface Ziel {
  kategorien: { id: number; shorty: string; name: string; customModuleId: number }[];
  werte: Map<number, { id: number; dataCategoryId: number; value: string }[]>;
  rechte: Map<number, Set<string>>;
}

const definitionen = (rechte: readonly string[], daten: readonly string[]) => ({
  modules: [
    {
      key: 'churchcal',
      permissions: [
        { authId: 403, key: 'view category' },
        { authId: 404, key: 'edit category' },
      ],
    },
    {
      key: 'churchdb',
      permissions: [
        { authId: 10119, key: '+see hidden group' },
        { authId: 10111, key: '+do group meeting' },
        { authId: 10124, key: '+admin meetings' },
      ],
    },
    {
      key: 'protokolle',
      permissions: [...rechte, ...daten].map((key, i) => ({ authId: 2060 + i, key })),
    },
  ],
});

/** Ablagen, Einstellungen und Rechte in den Speicher der Demo legen. */
export function pruefenSeeden(
  s: Ziel,
  modul: number,
  rechte: readonly string[],
  daten: readonly string[],
): void {
  const nummern = datenRechteNummernAus(definitionen(rechte, daten), 'protokolle')!;
  s.kategorien = [
    { id: VORLAGEN, shorty: KUERZEL_VORLAGEN, name: 'Vorlagen', customModuleId: modul },
  ];
  s.werte = new Map();
  s.rechte = new Map();
  for (const g of GRUPPEN) {
    s.kategorien.push(
      {
        id: protokolle(g.id),
        shorty: kuerzelProtokolle(g.id),
        name: kategorieName('Protokolle', g.name),
        customModuleId: modul,
      },
      {
        id: mitarbeit(g.id),
        shorty: kuerzelMitarbeit(g.id),
        name: kategorieName('Mitarbeit', g.name),
        customModuleId: modul,
      },
    );
    const einstellung: GruppenEinstellung = {
      art: 'einstellung',
      fassung: 1,
      gruppe: g.id,
      rollen: g.stufen.map(([rolle, stufe]) => ({ rolle, stufe })),
      punkte: 'vorschlagen',
      kalender: 4,
    };
    s.werte.set(protokolle(g.id), [
      { id: g.id, dataCategoryId: protokolle(g.id), value: JSON.stringify(einstellung) },
    ]);
    const soll = sollRechte(
      {
        rollen: einstellung.rollen,
        kategorien: {
          protokolle: protokolle(g.id),
          mitarbeit: mitarbeit(g.id),
          vorlagen: VORLAGEN,
        },
        kalender: 4,
        versteckt: false,
      },
      { ...nummern, kalenderSehen: 403, kalenderBearbeiten: 404 },
    );
    for (const x of soll) {
      const set = s.rechte.get(x.rolle) ?? new Set<string>();
      set.add(`${x.authId}:${x.dataId ?? '-'}`);
      s.rechte.set(x.rolle, set);
    }
  }
  s.rechte.get(1902)!.delete(`${nummern.datenAendern}:${mitarbeit(19)}`);
  s.rechte.set(3102, new Set([`${nummern.datenSehen}:${protokolle(31)}`]));
}

/** Was in diesem Fall anders antwortet als sonst; `null`: wie sonst. */
export function pruefenAntwort(
  methode: string,
  pfad: string,
  abfrage: URLSearchParams,
  rechte: readonly string[],
  daten: readonly string[],
): { status: number; data?: unknown; meta?: unknown } | null {
  if (methode !== 'GET') return null;
  if (pfad === '/api/permissions/definitions')
    return { status: 200, data: definitionen(rechte, daten) };
  if (pfad.startsWith('/api/permissions/group_type_role/')) return { status: 200, data: [] };
  if (pfad === '/api/groups' && !abfrage.has('group_type_ids[]'))
    return {
      status: 200,
      data: GRUPPEN.map((g) => ({ id: g.id, name: g.name, settings: { isHidden: false } })),
      meta: { pagination: { lastPage: 1 } },
    };
  const rollen = /^\/api\/groups\/(\d+)\/roles$/.exec(pfad);
  const gruppe = rollen && GRUPPEN.find((g) => g.id === Number(rollen[1]));
  if (gruppe)
    return {
      status: 200,
      data: gruppe.rollen.map((id) => ({
        id,
        nameTranslated: rollenName(id),
        isLeader: id % 100 === 1,
        groupTypeRoleId: id % 100 === 1 ? 16 : 15,
      })),
    };
  if (pfad.endsWith(`/customdatacategories/${protokolle(KAPUTT)}/customdatavalues`))
    return { status: 500 };
  return null;
}
