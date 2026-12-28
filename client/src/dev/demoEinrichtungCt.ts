/**
 * **Nur zum Entwickeln und für Tests:** spielt die ChurchTools-Antworten für die Einrichtung (ER-5a) nach – in der Form, die an
 * der Test-Instanz gemessen wurde (`einrichtung-planung/docs/messung-er2.md`). Alles im Speicher, nichts geht an ChurchTools.
 * Fälle:
 *  - `neu` – Admin, nichts eingerichtet.
 *  - `halb` – wie `neu`, aber ohne „Kategorien erstellen“.
 *  - `bestand` – läuft, von Hand eingerichtet: Team-Gruppe und Links gespeichert, keine Auswahl.
 *  - `fertig` – eingerichtet, alles in Ordnung.
 *  - `luecke` – eingerichtet, dem Status fehlt „Daten sehen“.
 *  - `zugang` – eingerichtet, aber die angemeldete Admin-Person sieht die Ablagen nicht.
 */
import { EINSTELLUNGEN_KATEGORIE } from '@shared/ct/einstellungen';
import type { RechtSoll } from '@shared/ct/einrichtung';
import { DATEN_RECHT_SCHLUESSEL, type DatenRechteNummern } from '@shared/ct/rollenRechte';
import {
  ABLAGEN,
  AUSWAHL_DOKUMENT,
  RECHTE_MUSIKER,
  RECHTE_NUTZER,
} from '@shared/musik/einrichtungSoll';

export type DemoFall = 'neu' | 'halb' | 'bestand' | 'fertig' | 'luecke' | 'zugang';

export const KUERZEL = 'musik-app';
const MODUL = 30;
export const EINSTELLUNGEN = 75;
export const TEILEN = 76;
export const MITGLIED = 1;
export const MUSIKTEAM = 9;
/** Rolle „Musiker“: am Gruppentyp 15, in der Gruppe 71. „Leiter“ trägt in der Gruppe die 15 – leicht zu verwechseln. */
export const MUSIKER = { typRolle: 15, rolle: 71 };
export const LEITER = { typRolle: 16, rolle: 15 };
export const ICH = 5;

export const NUMMERN: DatenRechteNummern = {
  modulSehen: 100,
  kategorieSehen: 101,
  datenSehen: 102,
  datenAnlegen: 103,
  datenAendern: 104,
  datenLoeschen: 105,
};
export const ABLAGEN_ANLEGEN = 106;

interface Zeile {
  authId: number;
  dataId: number | null;
}

export interface DemoCt {
  /** Schreibaufrufe als „METHODE pfad“. */
  geschrieben: string[];
  kategorien: { id: number; shorty: string; name: string }[];
  /** Rechte je Ziel, z. B. `status:1`. */
  zeilen: Map<string, Zeile[]>;
  werte: Map<number, { id: number; dataCategoryId: number; value: string }[]>;
  /** Hat die angemeldete Person „Berechtigungen verwalten“? */
  verwalten: boolean;
  /** Ausfälle: Pfad-Teil (`GET /statuses`) → Status. */
  stoerung: Map<string, number>;
}

const dokument = (inhalt: unknown) =>
  JSON.stringify({
    ...AUSWAHL_DOKUMENT,
    version: 1,
    zeit: '2026-12-28T10:00:00Z',
    von: { personId: 1, name: 'Demo' },
    inhalt,
  });

export const LINKS = [
  { id: 'a', label: 'Gemeinde-Website', url: 'https://example.org/', showOnLogin: false },
];

export function demoCt(fall: DemoFall): DemoCt {
  const da = fall !== 'neu' && fall !== 'halb';
  const idVon = (kuerzel: string) =>
    kuerzel === EINSTELLUNGEN_KATEGORIE.kuerzel ? EINSTELLUNGEN : TEILEN;
  const ct: DemoCt = {
    geschrieben: [],
    kategorien: da
      ? ABLAGEN.map((k) => ({ id: idVon(k.kuerzel), shorty: k.kuerzel, name: k.name }))
      : [],
    zeilen: new Map(),
    werte: new Map(),
    verwalten: true,
    stoerung: new Map(),
  };
  const zeile = (r: RechtSoll): Zeile => ({
    authId: NUMMERN[r.recht],
    dataId: r.kategorie === null ? null : idVon(r.kategorie),
  });
  const alleRechte = (kategorie: number): Zeile[] =>
    (Object.keys(NUMMERN) as (keyof DatenRechteNummern)[])
      .filter((r) => r !== 'modulSehen')
      .map((r) => ({ authId: NUMMERN[r], dataId: kategorie }));
  const ich = `person:${ICH}`;
  ct.zeilen.set(ich, [
    { authId: NUMMERN.modulSehen, dataId: null },
    ...(fall === 'halb' ? [] : [{ authId: ABLAGEN_ANLEGEN, dataId: null }]),
    ...(da && fall !== 'zugang' ? [...alleRechte(EINSTELLUNGEN), ...alleRechte(TEILEN)] : []),
  ]);
  if (da) {
    const nutzer = RECHTE_NUTZER.map(zeile);
    ct.zeilen.set(`status:${MITGLIED}`, fall === 'luecke' ? nutzer.slice(0, -1) : nutzer);
    ct.zeilen.set(`group_role:${MUSIKER.rolle}`, RECHTE_MUSIKER.map(zeile));
    const config = {
      links: LINKS,
      musicianGroupIds: [MUSIKTEAM],
      noteRoles: [{ groupId: MUSIKTEAM, roles: [MUSIKER.typRolle] }],
      standardAnsicht: 'dokument',
    };
    ct.werte.set(EINSTELLUNGEN, [
      {
        id: 1,
        dataCategoryId: EINSTELLUNGEN,
        value: JSON.stringify({ art: 'musikapp-einstellungen', fassung: 1, config }),
      },
      ...(fall === 'bestand'
        ? []
        : [
            {
              id: 2,
              dataCategoryId: EINSTELLUNGEN,
              value: dokument({ status: [MITGLIED], weggelassen: [], fertig: true }),
            },
          ]),
    ]);
  }

  let naechsteId = 100;
  const antwort = (daten: unknown, status = 200, meta?: unknown) =>
    Promise.resolve(
      new Response(JSON.stringify({ data: daten, ...(meta ? { meta } : {}) }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  /** Was bei der angemeldeten Person wirkt (hier nur ihre eigenen Zeilen). */
  const meine = (authId: number) =>
    (ct.zeilen.get(ich) ?? []).filter((z) => z.authId === authId).map((z) => z.dataId);
  const sichtbar = () => ct.kategorien.filter((k) => meine(NUMMERN.kategorieSehen).includes(k.id));

  window.fetch = (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const pfad = url.pathname.replace(/^.*\/api/, '');
    const method = init?.method ?? 'GET';
    const rumpf: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    if (method !== 'GET') ct.geschrieben.push(`${method} ${pfad}`);
    for (const [teil, status] of ct.stoerung)
      if (`${method} ${pfad}`.startsWith(teil)) return antwort(null, status);

    if (pfad === '/csrftoken') return antwort('demo-csrf');
    if (pfad === '/whoami') return antwort({ id: ICH, firstName: 'Helene', lastName: 'Wiebe' });
    if (pfad === '/info') return antwort({ siteName: 'Demo-Gemeinde' });
    if (pfad === '/config') return antwort({});
    if (pfad === '/custommodules') return antwort([{ id: MODUL, shorty: KUERZEL }]);
    if (pfad === '/permissions/global')
      return antwort({
        churchcore: { 'administer persons': ct.verwalten },
        [KUERZEL]: {
          ...Object.fromEntries(
            (Object.keys(NUMMERN) as (keyof DatenRechteNummern)[]).map((r) => [
              DATEN_RECHT_SCHLUESSEL[r],
              r === 'modulSehen' ? meine(NUMMERN[r]).length > 0 : meine(NUMMERN[r]),
            ]),
          ),
          'create custom category': meine(ABLAGEN_ANLEGEN).length > 0,
        },
      });
    if (pfad === '/permissions/definitions') {
      const selections = [
        { dataId: -1, name: '-- Alle --' },
        ...ct.kategorien.map((k) => ({ dataId: k.id, name: k.name })),
      ];
      return antwort({
        modules: [
          {
            key: KUERZEL,
            permissions: [
              ...Object.entries(DATEN_RECHT_SCHLUESSEL).map(([name, key]) => ({
                key,
                authId: NUMMERN[name as keyof DatenRechteNummern],
                selections: name === 'modulSehen' ? [] : selections,
              })),
              { key: 'create custom category', authId: ABLAGEN_ANLEGEN, selections: [] },
            ],
          },
        ],
      });
    }
    if (pfad === `/permissions/global/auths/${NUMMERN.modulSehen}/assignment-summary`) {
      const mit = [...ct.zeilen]
        .filter(([, z]) => z.some((r) => r.authId === NUMMERN.modulSehen))
        .map(([ziel]) => ziel.split(':'));
      const ids = (art: string) => mit.filter(([a]) => a === art).map(([, id]) => Number(id));
      return antwort({
        assignments: {
          statuses: ids('status').map((statusId) => ({ statusId })),
          groupTypes: [],
          groups: [{ groupId: MUSIKTEAM, groupRoleIds: ids('group_role') }],
          persons: ids('person').map((personId) => ({ personId })),
        },
      });
    }
    const rechte = /^\/permissions\/(status|group_role|group_type_role|person)\/(\d+)$/.exec(pfad);
    if (rechte) {
      const ziel = `${rechte[1]}:${rechte[2]}`;
      // Ohne das Recht: 200 und leer beim Lesen (gemessen), 403 beim Schreiben.
      if (!ct.verwalten) return method === 'PUT' ? antwort(null, 403) : antwort([]);
      const liste = ct.zeilen.get(ziel) ?? [];
      if (method !== 'PUT') return antwort(liste);
      const r = rumpf as { authId: number; dataId?: number[] };
      for (const dataId of r.dataId ?? [null]) liste.push({ authId: r.authId, dataId });
      ct.zeilen.set(ziel, liste);
      return antwort(null);
    }
    if (pfad === '/statuses')
      return antwort([
        { id: MITGLIED, name: 'status.member', nameTranslated: 'Mitglied', isMember: true },
        { id: 2, name: 'Freund', isMember: false },
        { id: 3, name: 'Gast', isMember: false },
      ]);
    if (pfad === '/groups')
      return antwort(
        [
          { id: MUSIKTEAM, name: 'Musikteam' },
          { id: 8, name: 'Technik' },
        ],
        200,
        { pagination: { lastPage: 1 } },
      );
    if (/^\/groups\/\d+\/roles$/.test(pfad))
      return antwort([
        { id: LEITER.rolle, groupTypeRoleId: LEITER.typRolle, name: 'Leiter', isActive: true },
        { id: MUSIKER.rolle, groupTypeRoleId: MUSIKER.typRolle, name: 'Musiker', isActive: true },
      ]);
    if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
      if (method === 'POST') {
        const k = rumpf as { shorty: string; name: string };
        const id = idVon(k.shorty);
        ct.kategorien.push({ id, shorty: k.shorty, name: k.name });
        // Wer eine Ablage anlegt, hat sofort alle Rechte daran (gemessen).
        ct.zeilen.get(ich)?.push(...alleRechte(id));
        return antwort({ id }, 201);
      }
      return antwort(sichtbar());
    }
    const wert =
      /^\/custommodules\/\d+\/customdatacategories\/(\d+)\/customdatavalues(?:\/(\d+))?$/.exec(
        pfad,
      );
    if (wert) {
      const kategorie = Number(wert[1]);
      if (!meine(NUMMERN.datenSehen).includes(kategorie)) return antwort(null, 403);
      const liste = ct.werte.get(kategorie) ?? [];
      const neu = rumpf as { value: string } | null;
      if (method === 'POST' && neu) {
        liste.push({ id: naechsteId++, dataCategoryId: kategorie, value: neu.value });
        ct.werte.set(kategorie, liste);
        return antwort(liste.at(-1), 201);
      }
      if (method === 'PUT' && neu) {
        const w = liste.find((x) => x.id === Number(wert[2]));
        if (!w) return antwort(null, 404);
        w.value = neu.value;
        return antwort(w);
      }
      return antwort(liste);
    }
    return antwort(null, 404);
  };
  return ct;
}
