import { describe, expect, it } from 'vitest';
import { diensteAus } from '../ct/dienste';
import { zuordnungVorschlagen } from './csvImport';
import {
  auftraegeAus,
  grundText,
  importPruefen,
  KEINE_WAHL,
  werUndWann,
  type ImportWahl,
  type PruefAngaben,
  type Wahl,
} from './csvImportPruefen';
import { csvLesen } from './csvLesen';
import type { GruppenStand, PersonenDaten } from './personenDaten';
import type { PlanGruppe, PlanSpalte } from './plan';

// Alles erfunden. Zwei Mitglieder heißen „Chris Berg“ (Gesang und Klavier), zwei „Kim Test“ (beide Gesang).
const HEUTE = '2027-01-01';
const spalte = (id: number, tag: string, uhrzeit: string, name: string, abgesagt = false) =>
  ({ id, tag, uhrzeit, name, abgesagt, beginn: `${tag}T09:00:00Z`, ende: `${tag}T10:00:00Z` }) as PlanSpalte; // prettier-ignore
const TERMINE = [
  spalte(20, '2027-01-03', '10:00', 'Gottesdienst'),
  spalte(21, '2027-01-10', '10:00', 'Gottesdienst'),
  spalte(22, '2027-01-10', '18:00', 'Gebetsabend'),
  spalte(23, '2027-01-17', '10:00', 'Gottesdienst', true),
  spalte(24, '2027-01-24', '10:00', 'Gottesdienst'),
];
const LEUTE: [number, string, number[]][] = [
  [1, 'Anna Beispiel', [9]],
  [2, 'Chris Berg', [9]],
  [3, 'Chris Berg', [10]],
  [4, 'Kim Test', [9]],
  [5, 'Kim Test', [9]],
];
const gruppe = {
  zeilen: [...diensteAus([
    { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: [9], sortKey: 1 },
    { id: 10, name: 'Klavier', serviceGroupId: 4, groupIds: [10], sortKey: 2 },
  ]).values()].map((dienst) => ({ dienst })),
} as PlanGruppe; // prettier-ignore
const daten: PersonenDaten = new Map(
  [9, 10].map((g): [number, GruppenStand] => [
    g,
    {
      art: 'da',
      mitglieder: LEUTE.filter((l) => l[2].includes(g)).map(([id, name]) => ({
        id,
        name,
        bild: null,
        initialen: '',
      })),
      abwesenheiten: [],
    },
  ]),
);

function pruefen(text: string, wahl: Partial<ImportWahl> = {}) {
  const r = csvLesen(text);
  if (!r.ok) throw new Error(r.fehler);
  const offen = TERMINE.filter((t) => !t.abgesagt);
  const angaben: PruefAngaben = {
    kopf: r.kopf,
    zeilen: r.zeilen,
    zuordnung: zuordnungVorschlagen(r.kopf)!,
    termine: TERMINE,
    stand: {
      termine: offen,
      personen: LEUTE.map(([personId, name]) => ({ personId, name, werte: offen.map(() => '') })),
    },
    heute: HEUTE,
    nurAbwesend: false,
    darfAbwesenheiten: true,
    gruppe,
    daten,
  };
  return { ...importPruefen(angaben, { ...KEINE_WAHL, ...wahl }), angaben };
}
const kurz = (p: ReturnType<typeof pruefen>) =>
  p.eintraege.map((e) => `${e.personId}@${e.terminId} ${e.art === 'nicht' ? e.grund : e.art}`);

describe('Fragen zu Namen', () => {
  const DATEI = 'Name;03.01.2027\nChris Berg;Ja\nChris Berg;Vielleicht\nAnna Beispiel;Ja\n';

  it('je Zeile eine Frage, Gleichnamige am Dienst unterscheidbar', () => {
    const p = pruefen(DATEI);
    expect(p.fragen.map((f) => f.text)).toEqual([
      'Mehrere Personen heißen „Chris Berg“ (Zeile 2). Wer ist gemeint?',
      'Mehrere Personen heißen „Chris Berg“ (Zeile 3). Wer ist gemeint?',
    ]);
    expect(p.fragen[0].optionen).toEqual([
      { id: 2, text: 'Chris Berg (Gesang)' },
      { id: 3, text: 'Chris Berg (Klavier)' },
    ]);
  });

  it('nach der Wahl bleibt die Frage stehen, die Zeilen gelten je für sich', () => {
    const p = pruefen(DATEI, { namen: new Map<string, Wahl>([['2', 3], ['3', 'weg']]) }); // prettier-ignore
    expect(p.fragen).toHaveLength(2);
    expect(kurz(p)).toEqual(['3@20 neu', 'null@20 name-unklar', '1@20 neu']);
    expect(werUndWann(p.eintraege[0], p.angaben)).toContain('Chris Berg (Klavier), ');
    const weg = p.eintraege[1];
    expect(weg.art === 'nicht' && grundText(weg, p, '').text).toBe('Von dir weggelassen');
  });

  it('nicht zu unterscheiden: keine gleichen Einträge, sondern gesagt', () => {
    const [f] = pruefen('Name;03.01.2027\nKim Test;Ja\n').fragen;
    expect(f).toMatchObject({ optionen: [], nichtZuUnterscheiden: true });
  });

  it('unbekannter Name: alle Mitglieder zur Wahl', () => {
    const [f] = pruefen('Name;03.01.2027\nAnna B.;Ja\n').fragen;
    expect(f.optionen.map((o) => o.id)).toEqual([1, 2, 3]);
  });

  const JE_ZEILE = 'Name;Datum;Uhrzeit;Antwort\nChris Berg;03.01.2027;10:00;Ja\n';
  it('eine Zeile je Person und Termin: eine Frage für alle Zeilen des Namens', () => {
    const text = JE_ZEILE + 'Chris Berg;24.01.2027;10:00;Ja\n';
    const [f, ...rest] = pruefen(text).fragen;
    expect(rest).toEqual([]);
    expect(kurz(pruefen(text, { namen: new Map([[f.id, 2]]) }))).toEqual(['2@20 neu', '2@24 neu']);
  });

  it('… außer derselbe Termin steht zweimal da: dann sind es wohl zwei Personen', () => {
    expect(pruefen(JE_ZEILE + 'Chris Berg;03.01.2027;10:00;Nein\n').fragen).toHaveLength(2);
  });
});

describe('Fragen zu Terminen', () => {
  it('am Tag gibt es andere: diese zur Wahl, die Frage bleibt nach der Wahl', () => {
    const text = 'Name;10.01.2027 17:00 Abendgebet\nAnna Beispiel;Ja\n';
    const [f] = pruefen(text).fragen;
    expect(f.optionen).toEqual([
      { id: 21, text: 'So, 10.01. 10:00 Gottesdienst' },
      { id: 22, text: 'So, 10.01. 18:00 Gebetsabend' },
    ]);
    const p = pruefen(text, { termine: new Map([[f.id, 22]]) });
    expect([p.fragen.length, ...kurz(p)]).toEqual([1, '1@22 neu']);
    const weg = pruefen(text, { termine: new Map([[f.id, 'weg']]) });
    const e = weg.eintraege[0];
    expect(e.art === 'nicht' && grundText(e, weg, '').text).toBe('Von dir weggelassen');
  });

  it('außerhalb des geladenen Zeitraums: keine Frage, der Grund nennt Zeitraum und Ausweg', () => {
    const p = pruefen('Name;28.02.2027\nAnna Beispiel;Ja\n');
    expect(p.fragen).toEqual([]);
    const e = p.eintraege[0];
    const g = e.art === 'nicht' ? grundText(e, p, '3. – 24. Januar 2027') : null;
    expect(g?.text).toContain('3. – 24. Januar 2027');
    expect(g?.tipp).toContain('weiteren Zeitraum wählen');
  });

  it('nur Abgesagtes am Tag oder derselbe Text über zwei Spalten: keine Frage', () => {
    expect(pruefen('Name;17.01.2027 17:00\nAnna Beispiel;Ja\n').fragen).toEqual([]);
    expect(pruefen('Name;10.01.2027;10.01.2027\nAnna Beispiel;Ja;Ja\n').fragen).toEqual([]);
  });
});

describe('Aufträge und Texte', () => {
  it('nur Neu und Geändertes, mit der gespeicherten Antwort', () => {
    const p = pruefen('Name;03.01.2027;10.01.2027 10:00;24.01.2027\nAnna Beispiel;Ja;evtl.;Nein\n');
    const jePerson = new Map([[1, { '24': { a: 'ja' as const, tag: '2027-01-24' } }]]);
    const a = auftraegeAus(p.eintraege, TERMINE, { jePerson });
    expect(a.map((x) => [x.termin.id, x.neu, x.gesehen])).toEqual([
      [20, 'ja', null],
      [24, 'nein', 'ja'],
    ]);
    expect(werUndWann(p.eintraege[0], p.angaben)).toBe(
      'Anna Beispiel, So, 03.01. 10:00 Gottesdienst',
    );
  });
});
