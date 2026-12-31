import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { istFremd, type FremdesRecht, type Punkt } from '../ct/einrichtung';
import { darfBearbeiten, darfEinrichten } from './rechte';
import {
  RECHTE_BEARBEITEN,
  RECHTE_EINRICHTEN,
  teamPunkte,
  teamVorschlag,
  teamsAus,
  type TeamUmfeld,
  type TeamWahl,
} from './teamSoll';

const umfeld = (a: Partial<TeamUmfeld> = {}): TeamUmfeld => ({
  zielName: (z) => `Rolle ${z.id}`,
  teamName: (id) => `Team ${id}`,
  kalender: [
    { id: 1, name: 'Sonntag' },
    { id: 2, name: 'Woche' },
  ],
  ebenen: {
    lesen: () => Promise.resolve(0),
    aufEins: () => Promise.resolve(),
    vergiss: () => {},
  },
  gruppentyp: () => Promise.resolve(5),
  link: undefined,
  ...a,
});
const TEAM: TeamWahl = { id: 9, einrichten: [91], bearbeiten: [92], kalender: [2, 77] };
const rechteVon = (p: Punkt[], id: string): FremdesRecht[] => {
  const x = p.find((y) => y.id === id);
  return x?.art === 'rechte' ? x.rechte.filter(istFremd) : [];
};

describe('Soll gegen die Tabelle „Rechte je Team“ der Anleitung', () => {
  const text = readFileSync(
    fileURLToPath(new URL('../../docs/betrieb/ANMELDUNGEN.md', import.meta.url)),
    'utf8',
  );
  const tabelle = text
    .split(/^\| Recht je Team.*$/m)[1]
    .split('\n\n')[0]
    .split('\n')
    .flatMap((zeile) => {
      const z = /^\| (.+) \(`([+a-z ]+)`\) *\|([^|]*)\|([^|]*)\| *([^|]*?) *\|/.exec(zeile);
      return z
        ? [{ name: z[1], schluessel: z[2], ein: z[3].trim(), bearb: z[4].trim(), gilt: z[5] }]
        : [];
    });
  const punkte = teamPunkte([TEAM], umfeld());
  const einrichten = ['anlegen', 'einrichten', 'termine'].flatMap((was) =>
    rechteVon(punkte, `team:${was}:91`),
  );
  const bearbeiten = rechteVon(punkte, 'team:bearbeiten:92');

  it('was „Bearbeitet“ bekommt, reicht in der App zum Bearbeiten – und nicht zum Einrichten', () => {
    const rechte = (l: readonly FremdesRecht[]) =>
      Object.fromEntries(l.map((r) => [r.schluessel, r.dataId ?? true]));
    expect([
      darfBearbeiten(rechte(RECHTE_BEARBEITEN), {}),
      darfEinrichten(rechte(RECHTE_BEARBEITEN), {}),
      darfEinrichten(rechte(RECHTE_EINRICHTEN), {}),
    ]).toEqual([true, false, true]);
  });

  it('jedes Recht steht dort genau einmal, bei den richtigen Rollen und mit dem richtigen Ort', () => {
    expect(tabelle.map((z) => z.schluessel).sort()).toEqual(
      einrichten.map((r) => r.schluessel).sort(),
    );
    for (const z of tabelle) {
      const r = einrichten.find((x) => x.schluessel === z.schluessel)!;
      expect(z.ein, z.schluessel).toBe('✓');
      expect(z.bearb, z.schluessel).toBe(
        bearbeiten.some((x) => x.schluessel === z.schluessel) ? '✓' : '–',
      );
      expect(z.gilt, z.schluessel).toBe(
        r.untergruppen ? 'in den Veranstaltungen' : r.modul === 'churchcal' ? 'überall' : 'im Team',
      );
      expect(z.name.includes('Stufe 3'), z.schluessel).toBe(r.stufe === true);
    }
  });
});

describe('Rechte', () => {
  it('bearbeiten 7, einrichten 11, alle nur in den Untergruppen; Stufe immer 3', () => {
    expect([RECHTE_BEARBEITEN.length, RECHTE_EINRICHTEN.length]).toEqual([7, 11]);
    for (const r of RECHTE_EINRICHTEN) {
      expect(r).toMatchObject({ untergruppen: true, gruppenrecht: true });
      expect(r.dataId).toBe(r.stufe ? 3 : null);
    }
  });
});

describe('Punkte', () => {
  it('je Rolle und Team; der Gruppentyp kommt frisch, „Anlegen“ zuletzt', async () => {
    const p = teamPunkte([TEAM], umfeld());
    expect(p.map((x) => x.id)).toEqual([
      'team:einrichten:91',
      'team:bearbeiten:92',
      'team:termine:91',
      'team:ebene:9',
      'team:anlegen:91',
    ]);
    expect(p.filter((x) => x.zuletzt).map((x) => x.id)).toEqual(['team:anlegen:91']);
    const [anlegen] = rechteVon(p, 'team:anlegen:91');
    expect(anlegen.untergruppen).toBeUndefined();
    expect(await anlegen.auswahl!.lesen()).toBe(5);
  });
  it('nur Kalender, die es noch gibt; ohne einen kein Punkt', () => {
    expect(rechteVon(teamPunkte([TEAM], umfeld()), 'team:termine:91')).toMatchObject([
      { schluessel: 'edit category', dataId: 2 },
    ]);
    const ohne = teamPunkte([{ ...TEAM, kalender: [77] }], umfeld());
    expect(ohne.some((x) => x.id.startsWith('team:termine'))).toBe(false);
  });
  it('Kalender nicht lesbar: „nicht prüfbar“ statt still weg', async () => {
    const [r] = rechteVon(teamPunkte([TEAM], umfeld({ kalender: null })), 'team:termine:91');
    await expect(r.auswahl!.lesen()).rejects.toMatchObject({ art: 'unlesbar' });
  });
  it('ein Team ohne Rolle hat keine Punkte', () => {
    expect(teamPunkte([{ ...TEAM, einrichten: [], bearbeiten: [] }], umfeld())).toEqual([]);
  });
});

describe('Auswahl', () => {
  it('ältere Werte ohne Teams und Unsinn: leer; eine Rolle steht nur an einer Stelle', () => {
    expect(teamsAus(undefined)).toEqual([]);
    expect(
      teamsAus([null, { id: 0, einrichten: [1] }, { id: 4 }, { ...TEAM, bearbeiten: [91, 92] }]),
    ).toEqual([TEAM]);
  });
  it('Vorschlag nach dem Namen der Rolle; Kalender nie', () => {
    const rollen = [
      'Leiter',
      'Co-Leiter',
      'Organisator',
      'Mitarbeiter',
      'Teilnehmer',
      'Leiterin',
      'Zeltleiter',
      'Ehemalige Mitarbeiter',
    ].map((name, i) => ({ id: i + 1, name }));
    expect(teamVorschlag(9, rollen)).toEqual({
      id: 9,
      einrichten: [1, 2, 3, 6],
      bearbeiten: [4],
      kalender: [],
    });
  });
});
