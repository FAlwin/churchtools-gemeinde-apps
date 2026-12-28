import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  type FremdesRecht,
  type JedesRecht,
} from '../ct/einrichtung';
import { EINSTELLUNGEN_KATEGORIE } from '../ct/einstellungen';
import { FalschesCt } from '../ct/gruppenart.testutil';
import { DATEN_RECHT_SCHLUESSEL } from '../ct/rollenRechte';
import { statusAus } from '../ct/status';
import { TEILEN_KATEGORIE } from '../ct/teilen';
import {
  ABLAGEN,
  abschnittVon,
  auswahlAus,
  punkteAus,
  RECHTE_MUSIKER,
  RECHTE_NUTZER,
  rechteVerwaltung,
  teamRollenAus,
  vorschlag,
  type Eingabe,
} from './einrichtungSoll';

const STATUS = statusAus([
  { id: 0, name: 'unknown', nameTranslated: 'Unbekannt', isMember: false },
  { id: 1, name: 'status.friend', nameTranslated: 'Freund', isMember: false },
  { id: 3, name: 'status.member', nameTranslated: 'Mitglied', isMember: true },
]);

/** Die Tabelle „Rechte der Erweiterung“: je Schlüssel sechs Häkchen (Einstellungen N/M/A, Team-Notizen N/M/A). */
function tabelle(): Map<string, boolean[]> {
  const text = readFileSync(
    fileURLToPath(new URL('../../docs/betrieb/ERWEITERUNG.md', import.meta.url)),
    'utf8',
  );
  const abschnitt = text.split('### Rechte der Erweiterung')[1].split('\n### ')[0];
  const m = new Map<string, boolean[]>();
  for (const zeile of abschnitt.split('\n')) {
    const z = /^\|.*\(`([a-z ]+)`\)[^|]*\|(.*)\|\s*$/.exec(zeile);
    if (z)
      m.set(
        z[1],
        z[2].split('|').map((x) => x.includes('✓')),
      );
  }
  return m;
}

const SPALTEN = [RECHTE_NUTZER, RECHTE_MUSIKER, rechteVerwaltung('musik-app')];
const eigenes = (r: JedesRecht) => !('modul' in r);

describe('Soll gegen die Rechte-Tabelle der Anleitung', () => {
  const t = tabelle();

  it('die Tabelle nennt alle neun Rechte mit sechs Spalten', () => {
    expect(t.size).toBe(9);
    for (const zeile of t.values()) expect(zeile).toHaveLength(6);
  });

  it('jedes Recht steht im Soll genau dort, wo die Tabelle ein Häkchen hat', () => {
    for (const [recht, schluessel] of Object.entries(DATEN_RECHT_SCHLUESSEL))
      SPALTEN.forEach((soll, wer) =>
        ABLAGEN.forEach((ablage, i) => {
          const hat = soll.some(
            (r) =>
              eigenes(r) &&
              'recht' in r &&
              r.recht === recht &&
              (r.kategorie === ablage.kuerzel || recht === 'modulSehen'),
          );
          expect(hat, `${schluessel}, Spalte ${i * 3 + wer + 1}`).toBe(
            t.get(schluessel)?.[i * 3 + wer],
          );
        }),
      );
  });

  it('Kategorien erstellen nur für die Verwaltung; bearbeiten und löschen für niemanden', () => {
    const fremde = (l: readonly JedesRecht[]) =>
      l.filter((r): r is FremdesRecht => 'modul' in r).map((r) => r.schluessel);
    expect(SPALTEN.map(fremde)).toEqual([[], [], ['create custom category']]);
    expect(t.get('create custom category')).toEqual([false, false, true, false, false, true]);
    for (const nie of ['edit custom category', 'delete custom category'])
      expect(t.get(nie)).toEqual(Array(6).fill(false));
  });
});

describe('Auswahl', () => {
  it('Speicherform hin und zurück; Unsinn wird nie zu Status 0', () => {
    const a = { status: [0, 3], weggelassen: ['nutzer:status:0'], fertig: true };
    expect(auswahlAus(JSON.parse(JSON.stringify(a)))).toEqual(a);
    expect(auswahlAus(null)).toBeNull();
    expect(auswahlAus({ status: [null, 3, -1, 3] })).toEqual({
      status: [3],
      weggelassen: [],
      fertig: false,
    });
  });

  it('Vorschlag: neu = „Mitglied“, läuft schon = wer die App heute sieht', () => {
    expect(vorschlag(STATUS, []).status).toEqual([3]);
    expect(vorschlag(STATUS, [{ art: 'person', id: 1 }]).status).toEqual([3]);
    expect(vorschlag(STATUS, [{ art: 'status', id: 1 }]).status).toEqual([1]);
  });

  it('nur über Gruppen freigegeben: kein Status – nicht ungefragt die ganze Gemeinde', () => {
    expect(vorschlag(STATUS, [{ art: 'group_role', id: 3 }]).status).toEqual([]);
  });
});

/** Gruppe 9 „Musikteam“: Rolle am Gruppentyp und in der Gruppe tragen verschiedene Nummern – 8 kommt in beiden vor. */
const ROLLEN = new Map([
  [
    9,
    [
      { id: 71, groupTypeRoleId: 8, name: 'Musiker' },
      { id: 8, groupTypeRoleId: 16, name: 'Leiter' },
    ],
  ],
]);

describe('teamRollenAus', () => {
  it('rechnet die Rolle der Einstellungen in die Rolle für die Rechte um', () => {
    expect(
      teamRollenAus({ musicianGroupIds: [9], noteRoles: [{ groupId: 9, roles: [8] }] }, ROLLEN),
    ).toEqual([{ gruppe: 9, typRolle: 8, rolle: 71 }]);
  });

  it('Gruppe ohne Rollen = niemand; Rollen einer nicht gewählten Gruppe zählen nicht', () => {
    expect(teamRollenAus({ musicianGroupIds: [9] }, ROLLEN)).toEqual([]);
    expect(
      teamRollenAus({ musicianGroupIds: [], noteRoles: [{ groupId: 9, roles: [8] }] }, ROLLEN),
    ).toEqual([]);
  });

  it('eine Rolle, die es nicht mehr gibt, verschwindet nicht still', () => {
    expect(
      teamRollenAus({ musicianGroupIds: [9], noteRoles: [{ groupId: 9, roles: [99] }] }, ROLLEN),
    ).toEqual([{ gruppe: 9, typRolle: 99, rolle: null }]);
  });
});

const NAMEN = {
  status: (id: number) => STATUS.find((s) => s.id === id)?.name ?? null,
  gruppe: (id: number) => (id === 9 ? 'Musikteam' : null),
  rolle: (r: { typRolle: number }) => (r.typRolle === 8 ? 'Musiker' : null),
};
const eingabe = (teil: Partial<Eingabe> = {}): Eingabe => ({
  modul: 'anmeldungen',
  status: [3],
  team: [{ gruppe: 9, typRolle: 8, rolle: 71 }],
  verwaltung: [{ ziel: { art: 'person', id: 1 }, titel: 'Du selbst' }],
  ...teil,
});

describe('punkteAus', () => {
  it('Ablagen, Nutzer, Team, Verwaltung – mit Namen; Unbekanntes behält die Nummer', () => {
    const p = punkteAus(
      eingabe({
        team: [
          { gruppe: 9, typRolle: 8, rolle: 71 },
          { gruppe: 5, typRolle: 99, rolle: null },
        ],
      }),
      NAMEN,
    );
    expect(p.map((x) => [x.id, abschnittVon(x), x.titel])).toEqual([
      ['ablage:musikapp-einstellungen', 'ablagen', 'Ablage „Einstellungen der Musik App“'],
      ['ablage:musikapp-teilen', 'ablagen', 'Ablage „Team-Notizen der Musik App“'],
      ['nutzer:status:3', 'nutzer', 'Status „Mitglied“'],
      ['team:9:8', 'team', '„Musiker“ in „Musikteam“'],
      ['team:5:99', 'team', '„Rolle 99“ in „Gruppe 5“'],
      ['verwaltung:person:1', 'verwaltung', 'Du selbst'],
    ]);
    expect(p[3]).toMatchObject({ ziel: { art: 'group_role', id: 71 }, gruppe: 9 });
    expect(p[4]).toMatchObject({ art: 'eigen', vonHand: true });
  });
});

/** Gegen das gefälschte ChurchTools; dessen Erweiterung heißt `anmeldungen` – das Kürzel kommt immer von außen. */
describe('ein ganzer Lauf', () => {
  const lage = () => {
    const ct = new FalschesCt();
    ct.gruppenRollen.set(9, [{ id: 71, groupTypeRoleId: 8 }]);
    return ct;
  };
  const punkte = punkteAus(eingabe(), NAMEN);
  const staende = async (ct: FalschesCt) =>
    (await einrichtungPruefen(ct.port, ct.modulPort, 13, punkte)).map((b) => b.stand.art);
  const einrichten = (ct: FalschesCt) =>
    einrichtungAusfuehren(ct.port, ct.modulPort, 13, punkte, { verweigert: 'verweigert' });

  it('neu: alles fehlt; danach ist alles da, und der zweite Durchlauf schreibt nichts', async () => {
    const ct = lage();
    expect(new Set(await staende(ct))).toEqual(new Set(['fehlt']));
    expect(ct.aufrufe).toEqual([]);
    await einrichten(ct);
    expect(new Set(await staende(ct))).toEqual(new Set(['ok']));
    const bisher = ct.aufrufe.length;
    await einrichten(ct);
    expect(ct.aufrufe).toHaveLength(bisher);
    expect(ct.kategorien).toHaveLength(2);
  });

  it('jedes Ziel bekommt genau sein Soll – nie „-- Alle --“, nie Kategorien bearbeiten oder löschen', async () => {
    const ct = lage();
    await einrichten(ct);
    const [e, t] = [EINSTELLUNGEN_KATEGORIE, TEILEN_KATEGORIE].map(
      (k) => ct.kategorien.find((x) => x.shorty === k.kuerzel)!.id,
    );
    const zeilen = (ziel: string) =>
      (ct.rechteAn.get(ziel) ?? []).map((r) => `${r.authId}:${r.dataId}`).sort();
    const nutzer = ['2020:null', `2021:${e}`, `2025:${e}`];
    const musiker = [...nutzer, `2021:${t}`, `2025:${t}`, `2026:${t}`, `2028:${t}`];
    expect(zeilen('status:3')).toEqual([...nutzer].sort());
    expect(zeilen('group_role:71')).toEqual([...musiker].sort());
    expect(zeilen('person:1')).toEqual([...musiker, `2026:${e}`, `2027:${e}`, '2022:null'].sort());
  });

  it('Rechte am Gruppentyp zählen mit: Die Rolle in der Gruppe bekommt nichts doppelt', async () => {
    const ct = lage();
    await einrichten(ct);
    ct.rechte.set(8, ct.rechteAn.get('group_role:71')!);
    ct.rechteAn.delete('group_role:71');
    expect(new Set(await staende(ct))).toEqual(new Set(['ok']));
  });

  it('eine Ablage, die man nicht sehen darf, ist „nicht prüfbar“ – und es entsteht keine zweite', async () => {
    const ct = lage();
    await einrichten(ct);
    const versteckt = ct.kategorien.map((k) => ({ dataId: k.id, name: k.name }));
    ct.kategorien = [];
    const module = (ct.definitionen as { modules: { permissions: { key: string }[] }[] }).modules;
    Object.assign(module[0].permissions.find((r) => r.key === 'view custom category')!, {
      selections: versteckt,
    });
    expect((await staende(ct)).slice(0, 2)).toEqual(['nichtPruefbar', 'nichtPruefbar']);
    const bisher = ct.aufrufe.length;
    await expect(einrichten(ct)).rejects.toThrow();
    expect(ct.aufrufe).toHaveLength(bisher);
  });
});
