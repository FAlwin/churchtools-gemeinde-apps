import { describe, expect, it } from 'vitest';
import type { EinteilungsGruppe, EinteilungsStand } from './einteilung';
import {
  ablegen,
  aufzaehlung,
  auswahlUmschalten,
  bindeGruppen,
  binden,
  eingrenzen,
  herausnehmen,
  istBlock,
  loesen,
  mitRahmen,
  nichtBei,
  passtNicht,
  sucheIn,
  eingeteilt,
  freieFarbe,
  gruppenUebernehmen,
  kurznamen,
  listen,
  namenFehler,
  neuerSchluessel,
  platzJeGruppe,
  verschoben,
  zeigt,
  zuordnen,
  type Anzeige,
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
const person = (id: number, vor = `P${id}`, nach = 'X', mitarbeiter = false): SichtPerson => ({
  id,
  vor,
  nach,
  mitarbeiter,
});
const fuenf = [1, 2, 3, 4, 5].map((i) => person(i));
const mitarbeiter = person(9, 'David', 'L', true);

describe('Zahlen', () => {
  it('Planzahl der Mitarbeiter für sich; wer in der Küche steht, zählt nirgends mit', () => {
    const ma = [7, 8, 9].map((i) => person(i, 'M', 'X', true));
    expect(platzJeGruppe(stand(), [...fuenf, ...ma], true)).toBe(2);
    const inKueche = stand({ zu: { 9: '3', 1: '3' } });
    expect(platzJeGruppe(inKueche, [...fuenf, ...ma], true)).toBe(1);
    expect(platzJeGruppe(inKueche, [...fuenf, ...ma])).toBe(2);
    // Niemand mehr übrig: keine Zahl statt „0 von 0“.
    expect(platzJeGruppe(stand({ zu: { 9: '3' } }), [ma[2]], true)).toBeNull();
  });

  it('„passt nicht“: nur Teilnehmer in einer Gruppe „nur Mitarbeiter“', () => {
    expect(passtNicht(gruppe('3', 'ma'), fuenf[0])).toBe(true);
    expect(passtNicht(gruppe('3', 'ma'), mitarbeiter)).toBe(false);
    expect(passtNicht(gruppe('1'), fuenf[0])).toBe(false);
    expect(passtNicht(undefined, fuenf[0])).toBe(false);
  });

  it('Anzeige: alle, nur Teilnehmer, nur Mitarbeiter; „eingeteilt“ je Art', () => {
    const alle = [fuenf[0], mitarbeiter];
    const ids = (a: Anzeige) => alle.filter((p) => zeigt(a, p)).map((p) => p.id);
    expect([ids('alle'), ids('tn'), ids('ma')]).toEqual([[1, 9], [1], [9]]);
    expect(eingeteilt(stand({ zu: { 9: '1' } }), alle)).toEqual({ drin: 0, von: 1 });
    expect(eingeteilt(stand({ zu: { 9: '1' } }), alle, true)).toEqual({ drin: 1, von: 1 });
  });

  it('Planzahl: Teilnehmer ohne Mitarbeiter, Gruppen ohne reine Mitarbeiter-Gruppen, aufgerundet', () => {
    expect(platzJeGruppe(stand(), [...fuenf, mitarbeiter])).toBe(3);
    // Mit Leitung wären es drei.
    expect(platzJeGruppe(stand(), [...fuenf.slice(0, 4), mitarbeiter])).toBe(2);
    expect(platzJeGruppe(stand({ gruppen: [] }), fuenf)).toBeNull();
    expect(platzJeGruppe(stand({ gruppen: [gruppe('3', 'ma')] }), fuenf)).toBeNull();
  });

  it('die Leitung zählt nicht beim „eingeteilt“; eine verschwundene Gruppe zählt nicht', () => {
    const s = stand({ zu: { 1: '1', 2: 'weg', 9: '1' } });
    expect(eingeteilt(s, [...fuenf, mitarbeiter])).toEqual({ drin: 1, von: 5 });
  });
});

describe('Listen', () => {
  it('Teilnehmer und Leitung getrennt; verschwundene Gruppe liegt unter „ohne Gruppe“', () => {
    const l = listen(stand({ zu: { 1: '1', 2: 'weg', 9: '1' } }), [...fuenf, mitarbeiter]);
    expect(l.je.get('1')!.teilnehmer.map((p) => p.id)).toEqual([1]);
    expect(l.je.get('1')!.mitarbeiter.map((p) => p.id)).toEqual([9]);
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

describe('Gehören zusammen', () => {
  const block = stand({ zusammen: [[1, 2, 3]] });

  it('istBlock: genau ein Block, nicht weniger und nicht mehr', () => {
    expect(istBlock(block, new Set([1, 2, 3]))).toBe(true);
    expect(istBlock(block, new Set([1, 2]))).toBe(false);
    expect(istBlock(block, new Set([1, 2, 3, 4]))).toBe(false);
    expect(istBlock(block, new Set([4]))).toBe(false);
    expect(istBlock(block, new Set())).toBe(false);
  });

  it('binden: samt bisherigen Blöcken EIN Block', () => {
    const s = binden(stand({ zusammen: [[1, 2]] }), [2, 4]);
    expect(s.zusammen).toEqual([[1, 2, 4]]);
    expect(s.zu).toEqual({});
  });

  it('binden: wer schon dazugehörte, kommt mit in die Gruppe', () => {
    const s = binden(stand({ zusammen: [[1, 2]], zu: { 3: '1' } }), [1, 3]);
    expect(s.zu).toEqual({ 1: '1', 2: '1', 3: '1' });
  });

  it('binden: die einzige Gruppe gilt für alle; eine verschwundene zählt als keine', () => {
    const s = binden(stand({ zu: { 1: '2', 3: 'weg' } }), [1, 3, 4]);
    expect(s.zu).toEqual({ 1: '2', 3: '2', 4: '2' });
    expect(bindeGruppen(stand({ zu: { 1: 'weg' } }), [1, 2])).toEqual([]);
  });

  it('binden: verschiedene Gruppen – ohne Ziel passiert nichts, mit Ziel kommen alle dorthin', () => {
    const vorher = stand({ zu: { 1: '1', 2: '2' } });
    expect(bindeGruppen(vorher, [1, 2, 3])).toEqual(['1', '2']);
    expect(binden(vorher, [1, 2, 3])).toBe(vorher);
    const s = binden(vorher, [1, 2, 3], '2');
    expect(s.zu).toEqual({ 1: '2', 2: '2', 3: '2' });
    expect(s.zusammen).toEqual([[1, 2, 3]]);
  });

  it('loesen: Block weg, Gruppen bleiben', () => {
    const s = loesen(
      stand({
        zusammen: [
          [1, 2],
          [3, 4],
        ],
        zu: { 1: '1', 2: '1' },
      }),
      1,
    );
    expect(s.zusammen).toEqual([[3, 4]]);
    expect(s.zu).toEqual({ 1: '1', 2: '1' });
  });

  it('herausnehmen: nur diese Person; eine einzelne ist kein Block', () => {
    expect(herausnehmen(block, 2).zusammen).toEqual([[1, 3]]);
    expect(herausnehmen(stand({ zusammen: [[1, 2]] }), 2).zusammen).toEqual([]);
  });

  it('nichtBei: wer woanders steht, auch „ohne Gruppe“', () => {
    const s = stand({ zusammen: [[1, 2, 3]], zu: { 1: '1', 2: '2' } });
    expect(nichtBei(s, 1)).toEqual([2, 3]);
    expect(nichtBei(stand({ zusammen: [[1, 2]], zu: { 1: 'weg' } }), 1)).toEqual([]);
    expect(nichtBei(s, 4)).toEqual([]);
  });

  it('mitRahmen: ab zwei aus demselben Block, auch Leitung; sie stehen nicht noch einmal darunter', () => {
    const liste = {
      teilnehmer: [person(1), person(2), person(4)],
      mitarbeiter: [person(3, 'L', 'X', true), person(5, 'M', 'X', true)],
    };
    const r = mitRahmen(
      stand({
        zusammen: [
          [1, 3],
          [4, 9],
        ],
      }),
      liste,
    );
    expect(r.rahmen.map((b) => b.map((p) => p.id))).toEqual([[1, 3]]);
    expect(r.teilnehmer.map((p) => p.id)).toEqual([2, 4]);
    expect(r.mitarbeiter.map((p) => p.id)).toEqual([5]);
  });

  it('aufzaehlung', () => {
    expect(aufzaehlung(['Mia'])).toBe('Mia');
    expect(aufzaehlung(['Mia', 'Ben', 'Leon'])).toBe('Mia, Ben und Leon');
  });
});

describe('Ziehen: loslassen', () => {
  const s = stand({ zu: { 1: '1' } });

  it('nichts darunter, die eigene Gruppe oder schon „ohne Gruppe“: nichts', () => {
    expect(ablegen(s, [1], undefined)).toBeNull();
    expect(ablegen(s, [1], '1')).toBeNull();
    expect(ablegen(s, [2], null)).toBeNull();
    expect(ablegen(s, [2], 'weg')).not.toBeNull();
  });

  it('sonst wie Antippen, samt Block', () => {
    expect(ablegen(s, [1], '2')!.zu).toEqual({ 1: '2' });
    expect(ablegen(s, [1], null)!.zu).toEqual({});
    const block = stand({ zusammen: [[1, 2]], zu: { 1: '1' } });
    expect(ablegen(block, [1], '1')!.zu).toEqual({ 1: '1', 2: '1' });
  });
});

describe('Suchen und eingrenzen', () => {
  const leute = [
    person(1, 'Mia', 'Berg'),
    person(2, 'Johanna-Sophie', 'Brinkmann-Oberländer'),
    person(3, 'Leon', 'Weber', true),
  ];
  const ids = (b: string) => sucheIn(leute, b).map((p) => p.id);

  it('Anfang eines Worts, auch nach Bindestrich, oder des ganzen Namens', () => {
    expect(ids('mi')).toEqual([1]);
    expect(ids('  BER ')).toEqual([1]);
    expect(ids('soph')).toEqual([2]);
    expect(ids('oberl')).toEqual([2]);
    expect(ids('leon web')).toEqual([3]);
    expect(ids('ia')).toEqual([]);
    expect(ids(' ')).toEqual([]);
  });

  it('eingrenzen: nur ohne Gruppe und nur, wer passt', () => {
    const p = [1, 2, 3, 4].map((id) => person(id));
    p[1].mitarbeiter = true;
    const wer = eingrenzen(stand({ zu: { 1: '1' } }), p, (x) => x.id < 4);
    expect(wer.map((x) => x.id)).toEqual([3, 2]);
  });
});
