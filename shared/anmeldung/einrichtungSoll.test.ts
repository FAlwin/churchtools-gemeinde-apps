import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  einrichtungAusfuehren,
  einrichtungPruefen,
  weggelassenNach,
  type Punkt,
} from '../ct/einrichtung';
import type { RechtZiel } from '../ct/gruppenart';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import { DATEN_RECHT_SCHLUESSEL } from '../ct/rollenRechte';
import { nachweisAngabenKategorie } from './nachweisAngaben';
import { NACHWEIS_STAND_KATEGORIE } from './nachweise';
import {
  EINRICHTUNG_KATEGORIEN,
  RECHTE_MITARBEIT,
  abschnittVon,
  auswahlAus,
  einrichtenStand,
  fremdeAblage,
  gruppenAusSummary,
  punkteAus,
  vorschlag,
  type Auswahl,
} from './einrichtungSoll';

/** Die Rechte-Tabelle der Anleitung: je Schlüssel ein ✓ je Ablage, in der Reihenfolge von `EINRICHTUNG_KATEGORIEN`. */
function tabelle(): Map<string, boolean[]> {
  const text = readFileSync(
    fileURLToPath(new URL('../../docs/betrieb/ANMELDUNGEN.md', import.meta.url)),
    'utf8',
  );
  const m = new Map<string, boolean[]>();
  for (const zeile of text.split('\n')) {
    const z = /^\|.*\(`([a-z ]+)`\)[^|]*\|([^|]*)\|([^|]*)\|([^|]*)\|/.exec(zeile);
    if (z)
      m.set(
        z[1],
        [z[2], z[3], z[4]].map((x) => x.includes('✓')),
      );
  }
  return m;
}

describe('Soll gegen die Rechte-Tabelle der Anleitung', () => {
  it('jedes Recht steht dort genau bei den Ablagen, an denen die Einrichtung es setzt', () => {
    const t = tabelle();
    for (const [recht, schluessel] of Object.entries(DATEN_RECHT_SCHLUESSEL)) {
      const zeile = t.get(schluessel);
      expect(zeile, `„${schluessel}“ fehlt in der Tabelle`).toBeDefined();
      const soll = EINRICHTUNG_KATEGORIEN.map((k) =>
        RECHTE_MITARBEIT.some(
          (r) => r.recht === recht && (r.kategorie === null || r.kategorie === k.kuerzel),
        ),
      );
      expect(zeile, schluessel).toEqual(soll);
    }
  });
  it('die Spalten heißen wie die Ablagen', () => {
    const text = readFileSync(
      fileURLToPath(new URL('../../docs/betrieb/ANMELDUNGEN.md', import.meta.url)),
      'utf8',
    );
    const kopf = text.split('\n').find((z) => /^\| Recht\s/.test(z))!;
    expect(
      kopf
        .split('|')
        .slice(2, 5)
        .map((x) => x.trim()),
    ).toEqual(EINRICHTUNG_KATEGORIEN.map((k) => k.name));
  });
});

const AUSWAHL: Auswahl = {
  status: [0, 3],
  gruppen: [{ id: 7, rollen: [71] }],
  teams: [{ id: 9, einrichten: [91], bearbeiten: [92], kalender: [2] }],
  einladung: false,
  weggelassen: ['status:0'],
  fertig: true,
};

describe('Auswahl', () => {
  it('Speicherform hin und zurück; Status 0 bleibt eine gültige Nummer', () => {
    expect(auswahlAus(JSON.parse(JSON.stringify(AUSWAHL)))).toEqual(AUSWAHL);
    // Gespeichert vor ER-6c: ohne „Anmelden“ und Einladung – nie gefragt, nichts gewählt.
    const { einladung: _, ...alt } = AUSWAHL;
    expect(auswahlAus(JSON.parse(JSON.stringify(alt)))).toEqual(AUSWAHL);
    const mit = { ...AUSWAHL, anmelden: [], einladung: true };
    expect(auswahlAus(JSON.parse(JSON.stringify(mit)))).toEqual(mit);
  });
  it('Unsinn: nur das Lesbare; eine Gruppe ohne Rolle zählt nicht', () => {
    expect(auswahlAus(null)).toBeNull();
    expect(
      auswahlAus({ status: [null, 3, -1], gruppen: [{ id: 7, rollen: [] }, null, { id: 0 }] }),
    ).toEqual({
      status: [3],
      gruppen: [],
      teams: [],
      einladung: false,
      weggelassen: [],
      fertig: false,
    });
  });
  it('Vorschlag = wer die Erweiterung heute sieht; sonst niemand, auch nicht „alle Mitglieder“', () => {
    const gruppen = gruppenAusSummary({
      assignments: { groups: [{ groupId: 7, groupRoleIds: [71, 72], personCount: 1 }] },
    });
    expect(vorschlag([{ art: 'status', id: 3 }], gruppen)).toMatchObject({
      status: [3],
      gruppen: [{ id: 7, rollen: [71, 72] }],
      fertig: false,
    });
    expect(vorschlag([], [])).toMatchObject({ status: [], gruppen: [] });
  });
  it('weggelassen: bleibt, solange es den Punkt gibt und er nicht eingerichtet wird', () => {
    const f = ['person:1', 'status:9', 'status:3'];
    expect(weggelassenNach(f, ['gruppenart'], ['status:3'], ['person:1', 'status:3'])).toEqual([
      'person:1',
      'gruppenart',
    ]);
    // Träger nicht lesbar: nichts vergessen, nur weil man es gerade nicht sieht.
    expect(weggelassenNach(f, [], [], null)).toEqual(f);
  });
});

describe('Wer darf einrichten?', () => {
  it.each([
    [true, true, false, 'einrichten'],
    [true, false, true, 'einrichten'],
    [true, false, false, 'rechtFehlt'],
    [false, true, false, 'rechtFehlt'],
    [false, true, true, 'nichts'],
    [false, false, false, 'nichts'],
  ] as const)(
    'verwalten %s, anlegen %s, alle Ablagen %s → %s',
    (verwalten, darfAnlegen, alleAblagen, soll) => {
      expect(einrichtenStand({ verwalten, darfAnlegen, alleAblagen })).toBe(soll);
    },
  );
});

describe('Einrichten gegen das nachgebaute ChurchTools', () => {
  const MODUL = 13;
  const recht = (key: string) => ANMELDUNGEN_RECHTE.find((r) => r.key === key)!.authId;
  const SEHEN = recht('view');
  const LESEN = [recht('view custom category'), recht('view custom data')];
  const VIER = [...LESEN, recht('create custom data'), recht('edit custom data')];
  /** Alle vier Arten von Trägern – auch die Leitung der Nachweise (Gruppenart-Rolle) und eine einzelne Person. */
  const TRAEGER: RechtZiel[] = [
    { art: 'status', id: 2 },
    { art: 'group_type_role', id: 70 },
    { art: 'group_role', id: 91 },
    { art: 'person', id: 1 },
  ];
  let ct: FalschesCt;
  beforeEach(() => {
    ct = new FalschesCt();
    ct.gruppenRollen.set(9, [{ id: 91, groupTypeRoleId: 15 }]);
    ct.rechte.set(70, [{ authId: SEHEN, dataId: null }]);
    for (const z of ['status:2', 'group_role:91', 'person:1'])
      ct.rechteAn.set(z, [
        { authId: SEHEN, dataId: null },
        { authId: 99, dataId: 5 },
      ]);
  });
  const leer: Auswahl = {
    status: [],
    gruppen: [],
    teams: [],
    einladung: false,
    weggelassen: [],
    fertig: false,
  };
  const punkte = (a: Auswahl = leer) =>
    punkteAus(a, TRAEGER, (z) => `${z.art} ${z.id}`, [{ id: 9, rollen: [91] }]);
  const los = (a?: Auswahl) =>
    einrichtungAusfuehren(ct.port, ct.modulPort, MODUL, punkte(a), {
      verweigert: 'nein',
      fremd: fremdeAblage,
    });
  const an = (z: RechtZiel) =>
    (z.art === 'group_type_role' ? ct.rechte.get(z.id) : ct.rechteAn.get(`${z.art}:${z.id}`)) ?? [];

  it('jeder heutige Träger bekommt genau den bisherigen Umfang; Fremdes bleibt, gelöscht wird nichts', async () => {
    await los();
    for (const z of TRAEGER)
      for (const [i, k] of EINRICHTUNG_KATEGORIEN.entries()) {
        const id = ct.kategorien.find((x) => x.shorty === k.kuerzel)!.id;
        const hat = an(z).flatMap((r) => (r.dataId === id ? [r.authId] : []));
        expect(hat.sort(), `${z.art} an ${k.name}`).toEqual([...(i === 0 ? LESEN : VIER)].sort());
      }
    expect(ct.rechteAn.get('person:1')).toContainEqual({ authId: 99, dataId: 5 });
    expect(ct.schreibende('DELETE')).toEqual([]);
  });

  it('eigene Ablage da, aber für einen selbst unsichtbar: „nicht prüfbar“, keine zweite angelegt, nichts geschrieben', async () => {
    const versteckt = (name: string) => {
      ct.definitionen = {
        modules: [
          {
            key: 'anmeldungen',
            permissions: ANMELDUNGEN_RECHTE.map((r) => ({
              ...r,
              selections: [{ dataId: 777, kind: 'value', name }],
            })),
          },
        ],
      };
    };
    versteckt(EINRICHTUNG_KATEGORIEN[0].name);
    const p = punkte().slice(0, 3);
    const befunde = await einrichtungPruefen(ct.port, ct.modulPort, MODUL, p, [], fremdeAblage);
    expect(befunde.map((b) => b.stand.art)).toEqual(Array(3).fill('nichtPruefbar'));
    await expect(los()).rejects.toThrow('nicht prüfen');
    expect(ct.aufrufe).toEqual([]);
    // Gegenprobe: Ist nur eine Ablage der Nachweise unsichtbar, geht es weiter.
    versteckt(NACHWEIS_STAND_KATEGORIE.name);
    await los();
    expect(ct.kategorien).toHaveLength(3);
  });

  it('zweiter Durchlauf: kein einziger Schreibaufruf', async () => {
    await los();
    ct.aufrufe = [];
    await los();
    expect(ct.aufrufe).toEqual([]);
  });

  it('Auswahl und heutige Träger: jedes Ziel nur einmal; die Auswahl gibt auch „Anmeldungen sehen“', async () => {
    const a = { ...leer, status: [2, 3] };
    expect(punkte(a).map((p) => p.id)).toEqual([
      ...EINRICHTUNG_KATEGORIEN.map((k) => `ablage:${k.kuerzel}`),
      'status:2',
      'status:3',
      'group_type_role:70',
      'group_role:91',
      'person:1',
    ]);
    await los(a);
    expect(ct.rechteAn.get('status:3')).toContainEqual({ authId: SEHEN, dataId: null });
  });

  it('weggenommenes Recht: die Prüfung nennt genau dieses – auch wenn „sehen“ selbst fehlt', async () => {
    const a = { ...leer, status: [3] };
    await los(a);
    ct.rechteAn.set(
      'status:3',
      ct.rechteAn.get('status:3')!.filter((r) => r.authId !== SEHEN),
    );
    const befunde = await einrichtungPruefen(ct.port, ct.modulPort, MODUL, punkte(a));
    expect(befunde.filter((b) => b.stand.art !== 'ok')).toEqual([
      expect.objectContaining({
        punkt: expect.objectContaining({ id: 'status:3' }) as unknown,
        stand: { art: 'fehlt', rechte: [{ recht: 'modulSehen', kategorie: null }] },
      }),
    ]);
  });
});

describe('Abschnitte und fremde Ablagen', () => {
  it('Ablagen und Rechte finden ihren Abschnitt', () => {
    const p = punkteAus({ ...AUSWAHL }, [], () => 'x', []);
    expect([...new Set(p.map(abschnittVon))]).toEqual(['ablagen', 'zugriff']);
  });
  it('was zu einem Team gehört, steht bei „Teams“ – auch Rechte und Eigenes', () => {
    const rechte = punkteAus({ ...AUSWAHL }, [], () => 'x', []).find((p) => p.art === 'rechte')!;
    const eigen: Punkt = {
      art: 'eigen',
      id: 'team:ebene:9',
      titel: '',
      zeilen: [],
      stimmt: () => Promise.resolve(true),
      tun: () => Promise.resolve(),
    };
    expect(abschnittVon({ ...rechte, id: 'team:anlegen:91' })).toBe('teams');
    expect(abschnittVon(eigen)).toBe('teams');
  });
  it('die Ablagen der Nachweise sind fremd, die eigenen drei nicht', () => {
    expect(fremdeAblage(NACHWEIS_STAND_KATEGORIE.name)).toBe(true);
    expect(fremdeAblage(nachweisAngabenKategorie(61, 'Führungszeugnis').name)).toBe(true);
    expect(EINRICHTUNG_KATEGORIEN.some((k) => fremdeAblage(k.name))).toBe(false);
  });
});
