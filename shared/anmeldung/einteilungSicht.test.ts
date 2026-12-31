import { describe, expect, it } from 'vitest';
import type { EinteilungsGruppe, EinteilungsStand } from './einteilung';
import {
  auswahlUmschalten,
  eingeteilt,
  freieFarbe,
  gruppenUebernehmen,
  kurznamen,
  listen,
  namenFehler,
  neuerSchluessel,
  platzJeGruppe,
  verschoben,
  zuordnen,
  type SichtPerson,
} from './einteilungSicht';

const gruppe = (key: string, fuer: EinteilungsGruppe['fuer'] = 'alle'): EinteilungsGruppe => ({
  key,
  name: key,
  farbe: 0,
  fuer,
});
const stand = (teil: Partial<EinteilungsStand> = {}): EinteilungsStand => ({
  gruppen: [gruppe('1'), gruppe('2'), gruppe('3', 'ma')],
  zu: {},
  leiter: [],
  zusammen: [],
  wuensche: {},
  regeln: { wer: 'tn', gross: 'stehen' },
  personen: { mitarbeiter: null, wunschFelder: [], angaben: [] },
  ...teil,
});
const person = (id: number, vor = `P${id}`, nach = 'X', leitung = false): SichtPerson => ({
  id,
  vor,
  nach,
  leitung,
});
const fuenf = [1, 2, 3, 4, 5].map((i) => person(i));
const leitung = person(9, 'David', 'L', true);

describe('Zahlen', () => {
  it('Planzahl: Teilnehmer ohne Leitung, Gruppen ohne reine Mitarbeiter-Gruppen, aufgerundet', () => {
    expect(platzJeGruppe(stand(), [...fuenf, leitung])).toBe(3);
    // Mit Leitung wären es drei.
    expect(platzJeGruppe(stand(), [...fuenf.slice(0, 4), leitung])).toBe(2);
    expect(platzJeGruppe(stand({ gruppen: [] }), fuenf)).toBeNull();
    expect(platzJeGruppe(stand({ gruppen: [gruppe('3', 'ma')] }), fuenf)).toBeNull();
  });

  it('die Leitung zählt nicht beim „eingeteilt“; eine verschwundene Gruppe zählt nicht', () => {
    const s = stand({ zu: { 1: '1', 2: 'weg', 9: '1' } });
    expect(eingeteilt(s, [...fuenf, leitung])).toEqual({ drin: 1, von: 5 });
  });
});

describe('Listen', () => {
  it('Teilnehmer und Leitung getrennt; verschwundene Gruppe liegt unter „ohne Gruppe“', () => {
    const l = listen(stand({ zu: { 1: '1', 2: 'weg', 9: '1' } }), [...fuenf, leitung]);
    expect(l.je.get('1')!.teilnehmer.map((p) => p.id)).toEqual([1]);
    expect(l.je.get('1')!.leitung.map((p) => p.id)).toEqual([9]);
    expect(l.ohne.teilnehmer.map((p) => p.id)).toEqual([2, 3, 4, 5]);
  });
});

describe('Zuordnen', () => {
  it('mehrere auf einmal hinein und heraus; wer zusammengehört, geht mit', () => {
    const s = stand({ zusammen: [[1, 2]], zu: { 4: '1' } });
    expect(zuordnen(s, [1, 3], '2').zu).toEqual({ 1: '2', 2: '2', 3: '2', 4: '1' });
    expect(zuordnen(zuordnen(s, [1, 3], '2'), [2, 4], null).zu).toEqual({ 3: '2' });
    expect(s.zu).toEqual({ 4: '1' });
  });

  it('die Auswahl nimmt den ganzen Block mit und lässt ihn wieder los', () => {
    const s = stand({ zusammen: [[1, 2]] });
    const an = auswahlUmschalten(s, new Set([3]), 2);
    expect([...an].sort()).toEqual([1, 2, 3]);
    expect([...auswahlUmschalten(s, an, 1)]).toEqual([3]);
  });
});

describe('Gruppen', () => {
  it('neue Nummer ist höher als jede je benutzte', () => {
    expect(neuerSchluessel([[{ key: '800' }]])).toBe('neu-1');
    expect(neuerSchluessel([[{ key: 'neu-1' }], [{ key: 'neu-4' }], []])).toBe('neu-5');
  });

  it('neue Farbe ist die erste freie', () => {
    expect(freieFarbe([{ farbe: 0 }, { farbe: 2 }])).toBe(1);
    expect(freieFarbe([0, 1, 2, 3, 4, 5, 6, 7].map((farbe) => ({ farbe })))).toBe(0);
  });

  it('gelöschte Gruppe: ihre Zuordnungen fallen weg', () => {
    const s = gruppenUebernehmen(stand({ zu: { 1: '1', 2: '2' } }), [gruppe('2')]);
    expect(s.zu).toEqual({ 2: '2' });
  });

  it('hoch und runter, am Rand bleibt alles', () => {
    expect(verschoben([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
    expect(verschoben([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });

  it('leere und doppelte Namen (ohne Leerzeichen und Groß/Klein)', () => {
    expect(
      namenFehler([{ name: 'Rot' }, { name: ' rot ' }, { name: '  ' }, { name: 'Blau' }]),
    ).toEqual(['doppelt', 'doppelt', 'leer', null]);
  });
});

describe('Kurznamen', () => {
  it('Vorname, bei Gleichheit mit Nachname-Anfang, sonst ausgeschrieben', () => {
    const k = kurznamen([
      person(1, 'Mia', 'Berg'),
      person(2, 'Leon', 'Ernst'),
      person(3, 'leon', 'Weber'),
      person(4, 'Ben', 'Koch'),
      person(5, 'Ben', 'Kurz'),
    ]);
    expect([1, 2, 3, 4, 5].map((i) => k.get(i))).toEqual([
      'Mia',
      'Leon E.',
      'leon W.',
      'Ben Koch',
      'Ben Kurz',
    ]);
  });
});
