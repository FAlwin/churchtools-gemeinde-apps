import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import { einrichtungAusfuehren, einrichtungPruefen } from '../ct/einrichtung';
import type { RechtZiel } from '../ct/gruppenart';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import { DATEN_RECHT_SCHLUESSEL } from '../ct/rollenRechte';
import { GEWOLLT_KATEGORIE, GW_KATEGORIE, PLAN_KATEGORIE, SICHTBAR_KATEGORIE } from './ablagen';
import {
  fremdeAblage,
  punkteAus,
  wahlAusTraegern,
  zieleAus,
  zugangHinweis,
  ZUGANG_ABLAGEN,
  ZUGANG_RECHTE,
  type ZugangWahl,
} from './zugangSoll';

/** Die Tabelle „Rechte an der Erweiterung“ der Anleitung: Schlüssel → Häkchen. */
function tabelle(): { kopf: string[]; zeilen: Map<string, boolean> } {
  const text = readFileSync(
    fileURLToPath(new URL('../../docs/betrieb/ORGANIGRAMM.md', import.meta.url)),
    'utf8',
  );
  const abschnitt = text.split('### Rechte an der Erweiterung')[1].split('\n### ')[0];
  const kopf = abschnitt.split('\n').find((z) => /^\| Recht\s/.test(z))!;
  const zeilen = new Map<string, boolean>();
  for (const zeile of abschnitt.split('\n')) {
    const z = /^\|.*\(`([a-z ]+)`\)[^|]*\|([^|]*)\|\s*$/.exec(zeile);
    if (z) zeilen.set(z[1], z[2].includes('✓'));
  }
  return {
    kopf: kopf
      .split('|')
      .slice(2, -1)
      .map((x) => x.trim()),
    zeilen,
  };
}

describe('Soll gegen die Rechte-Tabelle der Anleitung', () => {
  it('jedes Recht hat dort genau dann ein Häkchen, wenn die Einrichtung es setzt', () => {
    const { zeilen } = tabelle();
    for (const [recht, schluessel] of Object.entries(DATEN_RECHT_SCHLUESSEL)) {
      expect(zeilen.has(schluessel), `„${schluessel}“ fehlt in der Tabelle`).toBe(true);
      expect(zeilen.get(schluessel), schluessel).toBe(ZUGANG_RECHTE.some((r) => r.recht === recht));
    }
  });
  it('die Spalte heißt wie die Ablage, und nur an ihr hängen Rechte', () => {
    expect(tabelle().kopf).toEqual(ZUGANG_ABLAGEN.map((k) => k.name));
    for (const r of ZUGANG_RECHTE)
      expect([null, SICHTBAR_KATEGORIE.kuerzel]).toContain(r.kategorie);
  });
});

/** Alle vier Arten; Rolle 99 kennt ChurchTools keiner Gruppe zu. */
const TRAEGER = {
  ziele: [
    { art: 'status', id: 0 },
    { art: 'group_type_role', id: 70 },
    { art: 'group_role', id: 91 },
    { art: 'group_role', id: 99 },
    { art: 'person', id: 1 },
  ] as RechtZiel[],
  gruppen: [{ id: 9, rollen: [91] }],
  typen: [{ id: 2, rollen: [70] }],
};

describe('Auswahl', () => {
  it('jeder heutige Träger ist dabei – auch Personen und Rollen ohne bekannte Gruppe', () => {
    const w = wahlAusTraegern(TRAEGER);
    expect(w).toMatchObject({ status: [0], typen: TRAEGER.typen, gruppen: TRAEGER.gruppen });
    expect(w.weitere).toEqual([
      { art: 'group_role', id: 99 },
      { art: 'person', id: 1 },
    ]);
    expect(new Set(zieleAus(w))).toEqual(new Set(TRAEGER.ziele));
  });
  it('neue Gemeinde: niemand vorausgewählt', () => {
    expect(zieleAus(wahlAusTraegern({ ziele: [], gruppen: [], typen: [] }))).toEqual([]);
  });
});

describe('Hinweis über dem Organigramm', () => {
  it.each([
    ['fehlt', true, true, 'einrichten'],
    ['fehlt', false, true, 'anlegenFehlt'],
    ['fehlt', true, false, 'verwaltenFehlt'],
    ['fehlt', false, false, null],
    // Versteckt oder schon da: nie „noch nicht eingerichtet“.
    ['unklar', true, true, null],
    ['unklar', false, true, null],
    ['unklar', true, false, 'verwaltenFehlt'],
    ['da', true, true, null],
    ['da', false, true, null],
    ['da', true, false, null],
  ] as const)(
    'Ablage %s, anlegen %s, verwalten %s → %s',
    (ablage, darfAnlegen, verwalten, soll) => {
      expect(zugangHinweis({ ablage, darfAnlegen, verwalten })).toBe(soll);
    },
  );
});

describe('Einrichten gegen das nachgebaute ChurchTools', () => {
  const MODUL = 13;
  const recht = (key: string) => ANMELDUNGEN_RECHTE.find((r) => r.key === key)!.authId;
  const SEHEN = recht('view');
  const LESEN = [recht('view custom category'), recht('view custom data')];
  const WAHL: ZugangWahl = {
    status: [2],
    typen: [{ id: 5, rollen: [70] }],
    gruppen: [{ id: 9, rollen: [91] }],
    weitere: [{ art: 'person', id: 1 }],
  };
  const punkte = punkteAus(WAHL, (z) => `${z.art} ${z.id}`);
  let ct: FalschesCt;
  beforeEach(() => {
    ct = new FalschesCt();
    ct.gruppenRollen.set(9, [{ id: 91, groupTypeRoleId: 15 }]);
    ct.rechteAn.set('status:2', [{ authId: 99, dataId: 5 }]);
  });
  const los = () =>
    einrichtungAusfuehren(ct.port, ct.modulPort, MODUL, punkte, {
      verweigert: 'nein',
      fremd: fremdeAblage,
    });
  const pruefen = () => einrichtungPruefen(ct.port, ct.modulPort, MODUL, punkte, [], fremdeAblage);
  const an = (z: RechtZiel) =>
    (z.art === 'group_type_role' ? ct.rechte.get(z.id) : ct.rechteAn.get(`${z.art}:${z.id}`)) ?? [];

  it('jedes Ziel bekommt genau die drei Rechte, an genau einer Ablage; Fremdes bleibt', async () => {
    await los();
    expect(ct.kategorien.map((k) => k.shorty)).toEqual(['sichtbar']);
    const id = ct.kategorien[0].id;
    for (const z of zieleAus(WAHL))
      expect(
        an(z).filter((r) => r.authId !== 99),
        `${z.art} ${z.id}`,
      ).toEqual([
        { authId: SEHEN, dataId: null },
        ...LESEN.map((authId) => ({ authId, dataId: id })),
      ]);
    expect(an({ art: 'status', id: 2 })).toContainEqual({ authId: 99, dataId: 5 });
    expect((await pruefen()).every((b) => b.stand.art === 'ok')).toBe(true);
  });

  it('zweiter Durchlauf: kein einziger Schreibaufruf, keine zweite Ablage', async () => {
    await los();
    ct.aufrufe = [];
    await los();
    expect(ct.aufrufe).toEqual([]);
    expect(ct.kategorien).toHaveLength(1);
  });

  it('ein vorhandenes „-- Alle --“ gilt als erfüllt und wird nie gesetzt', async () => {
    ct.rechteAn.set(
      'status:2',
      LESEN.map((authId) => ({ authId, dataId: -1 })),
    );
    await los();
    const status = ct.schreibende('PUT').filter((a) => a.pfad === '/permissions/status/2');
    expect(status.map((a) => a.json)).toEqual([{ authId: SEHEN }]);
    expect(JSON.stringify(ct.aufrufe)).not.toContain('-1');
  });

  it.each([
    ['status:2', 'modulSehen', null],
    ['status:2', 'datenSehen', 'sichtbar'],
    ['group_type_role:70', 'kategorieSehen', 'sichtbar'],
    ['group_role:91', 'datenSehen', 'sichtbar'],
  ] as const)('%s verliert %s: die Prüfung nennt genau das', async (id, name, kategorie) => {
    await los();
    const authId = recht(DATEN_RECHT_SCHLUESSEL[name]);
    const [art, nr] = id.split(':');
    const speicher = art === 'group_type_role' ? ct.rechte : ct.rechteAn;
    const schluessel = (art === 'group_type_role' ? Number(nr) : id) as never;
    speicher.set(
      schluessel,
      speicher.get(schluessel)!.filter((r) => r.authId !== authId),
    );
    const offen = (await pruefen()).filter((b) => b.stand.art !== 'ok');
    expect(offen.map((b) => [b.punkt.id, b.stand])).toEqual([
      [id, { art: 'fehlt', rechte: [{ recht: name, kategorie }] }],
    ]);
  });

  describe('die eigene Ablage ist da, aber für einen selbst unsichtbar', () => {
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
    it.each([SICHTBAR_KATEGORIE.name, 'Von Hand umbenannt'])(
      '„%s“: nicht prüfbar, nichts geschrieben',
      async (name) => {
        versteckt(name);
        expect((await pruefen())[0].stand).toEqual({ art: 'nichtPruefbar', versteckt: true });
        await expect(los()).rejects.toThrow('nicht prüfen');
        expect(ct.aufrufe).toEqual([]);
      },
    );
    it.each([PLAN_KATEGORIE, GEWOLLT_KATEGORIE, GW_KATEGORIE].map((k) => k.name))(
      '„%s“ gehört nicht dazu und hält nichts auf',
      async (name) => {
        versteckt(name);
        await los();
        expect(ct.kategorien).toHaveLength(1);
      },
    );
  });
});
