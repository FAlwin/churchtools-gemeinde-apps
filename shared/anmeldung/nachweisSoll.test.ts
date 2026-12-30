import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  bleibtFuerMenschen,
  einrichtungAusfuehren,
  einrichtungPruefen,
  istFremd,
  type FremdesRecht,
  type RechtePunkt,
  type RechtSoll,
} from '../ct/einrichtung';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import { DATEN_RECHT_SCHLUESSEL } from '../ct/rollenRechte';
import { abschnittVon } from './einrichtungSoll';
import {
  NACHWEIS_LEITER_RECHTE,
  NACHWEIS_STAND_KATEGORIE,
  NACHWEIS_TEILNEHMER_RECHTE,
} from './nachweise';
import { nachweisAngabenKuerzel } from './nachweisAngaben';
import {
  RECHTE_STAND_LESEN,
  RECHTE_STAND_SCHREIBEN,
  RECHTE_TEILNEHMER,
  istNachweisPunkt,
  nachweisAblagen,
  nachweisPunkte,
  rechteAngaben,
  rechteVertrauen,
  type NachweisLage,
} from './nachweisSoll';

const ANLEITUNG = readFileSync(
  fileURLToPath(new URL('../../docs/betrieb/ANMELDUNGEN.md', import.meta.url)),
  'utf8',
);
const abschnitt = ANLEITUNG.split('### Rechte für die Nachweise')[1]?.split('\n### ')[0] ?? '';

describe('Soll gegen die Tabelle der Anleitung', () => {
  /** Je Zeile „Wer | Recht (`schlüssel`) | Gilt für“ ein Eintrag. */
  const inDerAnleitung = abschnitt
    .split('\n')
    .flatMap((z) => {
      const m = /^\|([^|]*)\|.*\(`([^`]+)`\)[^|]*\|([^|]*)\|/.exec(z);
      return m ? [[m[1], m[2], m[3]].map((x) => x.trim()).join(' | ')] : [];
    })
    .sort();
  const zeilen = (
    wer: string,
    rechte: readonly (FremdesRecht | RechtSoll)[],
    gilt: (r: FremdesRecht | RechtSoll) => string,
  ) =>
    rechte.map((r) =>
      [wer, istFremd(r) ? r.schluessel : DATEN_RECHT_SCHLUESSEL[r.recht], gilt(r)].join(' | '),
    );
  const amTyp = (r: FremdesRecht | RechtSoll) => {
    if (!istFremd(r)) return 'die Erweiterung';
    if (r.auswahl) return 'Gruppentyp „Anmeldung“';
    return r.stufe ? `Stufe ${r.dataId}` : 'die eigene Nachweis-Gruppe';
  };
  it('jedes Recht steht dort – und nichts darüber hinaus', () => {
    const stand = () => '„Nachweis-Stand“';
    const soll = [
      ...zeilen(
        'Vertrauenspersonen',
        rechteVertrauen(() => Promise.resolve(5)),
        amTyp,
      ),
      ...zeilen('Vertrauenspersonen', RECHTE_STAND_SCHREIBEN, stand),
      ...zeilen('Vertrauenspersonen', rechteAngaben('x'), () => '„Nachweis-Angaben“ ihrer Art'),
      ...zeilen('Wer einen Nachweis braucht', RECHTE_TEILNEHMER, amTyp),
      ...zeilen('Alle mit „Anmeldungen sehen“', RECHTE_STAND_LESEN, stand),
    ].sort();
    expect(inDerAnleitung).toEqual(soll);
  });
});

const LEITER = 56;
const TEILNEHMER = 53;
const LAGE: NachweisLage = {
  art: 'da',
  leiter: LEITER,
  teilnehmer: TEILNEHMER,
  arten: [
    { gruppe: 61, name: 'Führungszeugnis', rolle: 4061 },
    { gruppe: 62, name: 'JuLeiCa', rolle: 4062 },
  ],
};
const mitarbeit = (id: string, ziel: RechtePunkt['ziel'], gruppe?: number): RechtePunkt => ({
  art: 'rechte',
  id,
  titel: `Rechte für ${id}`,
  ziel,
  gruppe,
  rechte: [],
});
const MITARBEIT = [
  mitarbeit('status:3', { art: 'status', id: 3 }),
  mitarbeit('group_role:91', { art: 'group_role', id: 91 }, 9),
  mitarbeit('person:1', { art: 'person', id: 1 }),
  mitarbeit(`group_type_role:${LEITER}`, { art: 'group_type_role', id: LEITER }),
];
const typ = () => Promise.resolve(5);

describe('Punkte', () => {
  it('ohne Gruppentyp „Nachweis“: kein Punkt, keine Ablage', () => {
    expect(nachweisPunkte({ art: 'fehlt' }, MITARBEIT, typ)).toEqual([]);
    expect(nachweisAblagen({ art: 'fehlt' })).toEqual([]);
  });
  it('alle im Abschnitt „Nachweise“, jede Nummer nur einmal, keiner hält die Einrichtung auf', () => {
    const p = nachweisPunkte(LAGE, MITARBEIT, typ);
    expect(p.every((x) => istNachweisPunkt(x.id) && abschnittVon(x) === 'nachweise')).toBe(true);
    expect(new Set(p.map((x) => x.id)).size).toBe(p.length);
    expect(p.every((punkt) => bleibtFuerMenschen({ punkt, stand: { art: 'nichtPruefbar' } }))).toBe(
      true,
    );
  });
  it('den Stand lesen alle, die mitarbeiten – die Leiter-Rolle steht nur einmal da, mit Schreiben', () => {
    const lesen = nachweisPunkte(LAGE, MITARBEIT, typ).filter((p) =>
      /^nachweise:stand:(status|group|person)/.test(p.id),
    );
    expect(lesen.map((p) => p.id)).toEqual([
      'nachweise:stand:status:3',
      'nachweise:stand:group_role:91',
      'nachweise:stand:person:1',
    ]);
    // Ohne die Gruppe wäre eine Rolle in einer Gruppe „nicht prüfbar“.
    expect(lesen[1]).toMatchObject({ gruppe: 9 });
  });
});

describe('Durchführen', () => {
  let ct: FalschesCt;
  const MODUL = 13;
  const nr = Object.fromEntries(ANMELDUNGEN_RECHTE.map((r) => [r.key, r.authId]));
  /** Wie die Erweiterung: Als unsichtbar zählen hier nur Ablagen der Nachweise. */
  const fremd = (name: string) => !name.startsWith('Nachweis-');
  beforeEach(() => {
    ct = new FalschesCt();
    ct.typen = [{ id: 11, name: 'Nachweis', sortKey: 1 }];
    ct.rollen = [
      { id: TEILNEHMER, groupTypeId: 11, isLeader: false },
      { id: LEITER, groupTypeId: 11, isLeader: true },
    ];
    for (const g of [61, 62]) ct.gruppenRollen.set(g, [{ id: 4000 + g, groupTypeRoleId: LEITER }]);
    ct.gruppenRollen.set(9, [{ id: 91, groupTypeRoleId: 70 }]);
    ct.gruppenrechte = {
      modules: [
        {
          key: 'churchdb',
          permissions: NACHWEIS_LEITER_RECHTE.map((r) => ({ authId: r.authId, key: r.schluessel })),
        },
      ],
    };
    definitionen();
  });
  const definitionen = (versteckt?: string) => {
    ct.definitionen = {
      modules: [
        {
          key: 'anmeldungen',
          permissions: ANMELDUNGEN_RECHTE.map((r) => ({
            ...r,
            ...(versteckt && { selections: [{ dataId: 777, kind: 'value', name: versteckt }] }),
          })),
        },
        {
          key: 'churchgroup',
          permissions: [{ authId: 1108, key: 'view groups of grouptype' }],
        },
      ],
    };
  };
  const punkte = () => nachweisPunkte(LAGE, MITARBEIT, typ);
  const los = () =>
    einrichtungAusfuehren(ct.port, ct.modulPort, MODUL, punkte(), { verweigert: 'nein', fremd });
  const pruefen = () => einrichtungPruefen(ct.port, ct.modulPort, MODUL, punkte(), [], fremd);
  const staende = async () =>
    Object.fromEntries((await pruefen()).map((b) => [b.punkt.id, b.stand.art]));
  const ablageId = (kuerzel: string) => ct.kategorien.find((k) => k.shorty === kuerzel)!.id;
  const paare = (l: readonly { authId: number; dataId: number | null }[] | undefined) =>
    (l ?? []).map((r) => `${r.authId}:${r.dataId ?? ''}`).sort();

  it('jede Rolle bekommt genau das, was bisher still gesetzt wurde – Angaben nur in der eigenen Art', async () => {
    await los();
    const stand = ablageId(NACHWEIS_STAND_KATEGORIE.kuerzel);
    const lesen = [nr['view custom category'], nr['view custom data']].map((a) => `${a}:${stand}`);
    expect(paare(ct.rechte.get(LEITER))).toEqual(
      [
        ...paare(NACHWEIS_LEITER_RECHTE),
        `${nr.view}:`,
        '1108:5',
        ...lesen,
        `${nr['create custom data']}:${stand}`,
        `${nr['edit custom data']}:${stand}`,
      ].sort(),
    );
    expect(paare(ct.rechte.get(TEILNEHMER))).toEqual(paare(NACHWEIS_TEILNEHMER_RECHTE));
    for (const g of [61, 62]) {
      const id = ablageId(nachweisAngabenKuerzel(g));
      const hat = ct.rechteAn.get(`group_role:${4000 + g}`)!;
      expect(hat).toHaveLength(5);
      expect(hat.every((r) => r.dataId === id)).toBe(true);
    }
    for (const z of ['status:3', 'group_role:91', 'person:1'])
      expect(paare(ct.rechteAn.get(z))).toEqual([...lesen].sort());
  });

  it('danach ist alles „ok“, und ein zweiter Lauf schreibt nichts', async () => {
    await los();
    expect(new Set(Object.values(await staende()))).toEqual(new Set(['ok']));
    ct.aufrufe = [];
    await los();
    expect(ct.aufrufe).toEqual([]);
  });

  it('eine Art von früher ohne Ablage: nur sie fehlt; der Lauf ergänzt nur dort', async () => {
    await los();
    ct.kategorien = ct.kategorien.filter((k) => k.shorty !== nachweisAngabenKuerzel(62));
    ct.rechteAn.delete('group_role:4062');
    const offen = Object.entries(await staende()).filter(([, s]) => s !== 'ok');
    expect(offen).toEqual([
      [`nachweise:ablage:${nachweisAngabenKuerzel(62)}`, 'fehlt'],
      ['nachweise:art:62', 'fehlt'],
    ]);
    ct.aufrufe = [];
    await los();
    const ziele = ct.schreibende('PUT').map((a) => a.pfad);
    expect(new Set(ziele)).toEqual(new Set(['/permissions/group_role/4062']));
    expect(ct.schreibende('DELETE')).toEqual([]);
  });

  it('eine höhere Stufe gilt und bleibt; Entzogenes wird nicht überschrieben', async () => {
    await los();
    const zeilen = ct.rechte.get(LEITER)!;
    zeilen.find((r) => r.authId === 10102)!.dataId = 3;
    const entzug = zeilen.find((r) => r.authId === 10118)!;
    entzug.type = 'revoke';
    const b = (await pruefen()).find((x) => x.punkt.id === 'nachweise:vertrauen')!;
    expect(b.stand).toMatchObject({ art: 'fehlt', rechte: [] });
    ct.aufrufe = [];
    await los();
    expect(ct.aufrufe).toEqual([]);
    expect(entzug.type).toBe('revoke');
  });

  it('eine Ablage der Nachweise, die man nicht sieht: „nicht prüfbar“, nie „fehlt“ – und keine zweite', async () => {
    definitionen('Nachweis-Angaben: Führungszeugnis');
    const s = await staende();
    for (const k of nachweisAblagen(LAGE))
      expect(s[`nachweise:ablage:${k.kuerzel}`]).toBe('nichtPruefbar');
    expect(s['nachweise:art:61']).toBe('nichtPruefbar');
    await expect(los()).rejects.toThrow('nicht prüfen');
    expect(ct.aufrufe).toEqual([]);
    // Eine unsichtbare Ablage der Grundeinrichtung stört hier nicht.
    definitionen('Vorlagen für Veranstaltungen');
    await los();
    expect(ct.kategorien).toHaveLength(3);
  });

  it('nicht lesbar ist „nicht prüfbar“, eine unklare Rolle bleibt für Menschen', async () => {
    const lesen = async (l: NachweisLage) =>
      (
        await einrichtungPruefen(
          ct.port,
          ct.modulPort,
          MODUL,
          nachweisPunkte(l, [], typ),
          [],
          fremd,
        )
      ).filter((b) => b.punkt.art === 'eigen');
    const [unklar] = await lesen({ art: 'unklar' });
    expect(unklar.stand.art).toBe('nichtPruefbar');
    const [rolle] = await lesen({ ...LAGE, arten: [{ gruppe: 61, name: 'X', rolle: null }] });
    expect(rolle.stand.art).toBe('fehlt');
    expect(bleibtFuerMenschen(rolle)).toBe(true);
  });
});
