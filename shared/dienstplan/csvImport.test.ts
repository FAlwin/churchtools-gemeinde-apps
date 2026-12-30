import { describe, expect, it } from 'vitest';
import { csvText } from './csv';
import { csvLesen } from './csvLesen';
import {
  importVorschau,
  zuordnungVorschlagen,
  type ImportAngaben,
  type ImportEintrag,
} from './csvImport';
import type { ImportTermin } from './csvImportWerte';
import type { PlanSpalte } from './plan';
import { verfuegbarkeitCsv, type AntwortTabelle, type CsvForm } from './verfuegbarkeitCsv';

// Alles erfunden. 20 liegt vor „heute“, 23 ist abgesagt, 21 beginnt spät am Abend.
const termin = (id: number, tag: string, uhrzeit: string, name: string, abgesagt = false) =>
  ({ id, tag, uhrzeit, name, abgesagt }) satisfies ImportTermin;
const TERMINE = [
  termin(20, '2026-10-04', '10:00', 'Gottesdienst'),
  termin(21, '2026-10-24', '23:30', 'Gebetsnacht; "lang", mit Frühstück'),
  termin(22, '2026-10-25', '10:00', 'Gottesdienst'),
  termin(23, '2026-10-28', '19:00', 'Fällt aus', true),
];
/** Wie `antwortTabelle`: ohne abgesagte Termine. */
const stand = (
  werte: string[][] = [
    ['Ja', 'Vielleicht', 'Kann nicht'],
    ['', '', ''],
  ],
): AntwortTabelle => ({
  termine: TERMINE.filter((t) => !t.abgesagt) as PlanSpalte[],
  personen: [
    { personId: 1, name: '=Anna "A" Test', werte: werte[0] },
    { personId: 2, name: 'Jörg Muster', werte: werte[1] },
  ],
});
const LEER = stand([
  ['', '', ''],
  ['', '', ''],
]);

function vorschau(text: string, mehr: Partial<ImportAngaben> = {}) {
  const r = csvLesen(text);
  if (!r.ok) throw new Error(r.fehler);
  const zuordnung = zuordnungVorschlagen(r.kopf);
  if (!zuordnung) throw new Error('keine Zuordnung');
  return importVorschau({
    kopf: r.kopf,
    zeilen: r.zeilen,
    zuordnung,
    termine: TERMINE,
    stand: stand(),
    heute: '2026-10-10',
    nurAbwesend: false,
    darfAbwesenheiten: true,
    ...mehr,
  });
}
const kurz = (e: ImportEintrag) =>
  e.art === 'nicht' ? e.grund : e.art === 'aendert' ? `${e.alt}>${e.neu}` : e.art;
const arten = (text: string, mehr: Partial<ImportAngaben> = {}) =>
  vorschau(text, mehr).eintraege.map(kurz);
/** Eine Datei „eine Zeile je Person und Termin“: [Name, Datum, Uhrzeit, Antwort]. */
const zeilen = (...z: [string, string, string, string][]) =>
  csvText([['Name', 'Datum', 'Uhrzeit', 'Antwort'], ...z]);
const eine = (name: string, wort: string, datum = '25.10.2026') => zeilen([name, datum, '', wort]);

describe('Rundlauf Export → Import', () => {
  it.each<CsvForm>(['jeTermin', 'jeZeile'])('%s: unverändert ist alles gleich', (form) => {
    const e = vorschau(verfuegbarkeitCsv(stand(), form), { darfAbwesenheiten: false }).eintraege;
    // Drei Antworten von Anna; die am 04.10. ist vergangen. Jörgs leere Zellen kommen nicht vor.
    expect(e.map((x) => [x.personId, x.terminId, kurz(x)])).toEqual([
      [1, 20, 'vergangen'],
      [1, 21, 'gleich'],
      [1, 22, 'gleich'],
    ]);
  });
  it.each<CsvForm>(['jeTermin', 'jeZeile'])(
    '%s: gegen einen leeren Stand ist alles neu',
    (form) => {
      const e = vorschau(verfuegbarkeitCsv(stand(), form), { stand: LEER }).eintraege;
      expect(e.map((x) => [x.terminId, x.art === 'neu' ? x.neu : kurz(x)])).toEqual([
        [20, 'vergangen'],
        [21, 'vielleicht'],
        [22, 'nein'],
      ]);
    },
  );
});

describe('zuordnungVorschlagen', () => {
  it('beide Formen, auch englisch und in anderer Reihenfolge', () => {
    expect(zuordnungVorschlagen(['Response', 'Date', 'Person', 'Event', 'Time'])).toEqual({
      form: 'jeZeile',
      name: 2,
      datum: 1,
      uhrzeit: 4,
      termin: 3,
      antwort: 0,
    });
    expect(zuordnungVorschlagen(['E-Mail', 'Name', '25.10.2026', 'Notiz'])).toEqual({
      form: 'jeTermin',
      name: 1,
      termine: [2],
    });
    expect(zuordnungVorschlagen(['Name', 'Antwort'])).toBeNull();
  });
  it('nicht gelesene Spalten werden genannt', () => {
    expect(vorschau('Name;25.10.2026;Notiz\nJörg Muster;Ja;x').ignorierteSpalten).toEqual([
      'Notiz',
    ]);
  });
});

describe('Regeln der Vorschau', () => {
  it('neu, ändert sich, gleich', () => {
    expect(arten(eine('Jörg Muster', 'Ja'))).toEqual(['neu']);
    expect(arten(eine('=Anna "A" Test', 'Ja', '24.10.2026'))).toEqual(['vielleicht>ja']);
    expect(arten(eine('=Anna "A" Test', 'no'))).toEqual(['gleich']);
  });
  it('eine leere Zelle kommt nicht vor – sie löscht nie', () => {
    expect(arten('Name;24.10.2026;25.10.2026\n=Anna "A" Test;;  ')).toEqual([]);
  });
  describe('leer, obwohl etwas eingetragen ist', () => {
    const leer = (text: string) => vorschau(text).leer.map((e) => [e.personId, e.terminId, e.wert]);
    it('nennt, was stehen bleibt – in beiden Formen', () => {
      expect(leer('Name;24.10.2026;25.10.2026\n=Anna "A" Test;;  ')).toEqual([
        [1, 21, 'vielleicht'],
        [1, 22, 'nein'],
      ]);
      expect(leer(eine('=Anna "A" Test', ''))).toEqual([[1, 22, 'nein']]);
    });
    it('nicht, wo nichts eingetragen ist, der Termin vorbei oder der Name unklar ist', () => {
      expect(leer(eine('Jörg Muster', ''))).toEqual([]);
      expect(leer(eine('=Anna "A" Test', '', '04.10.2026'))).toEqual([]);
      expect(leer(eine('Unbekannt', ''))).toEqual([]);
    });
    it('nicht, wenn eine andere Zeile dafür eine Antwort hat; zwei leere zählen einmal', () => {
      const a = '=Anna "A" Test';
      expect(leer(zeilen([a, '25.10.2026', '', ''], [a, '25.10.2026', '', 'no']))).toEqual([]);
      expect(leer(zeilen([a, '25.10.2026', '', ''], [a, '25.10.2026', '', '']))).toHaveLength(1);
    });
  });
  it.each([
    ['name-unklar', eine('Unbekannt', 'Ja')],
    ['termin-nicht-gefunden', eine('Jörg Muster', 'Ja', '26.10.2026')],
    ['termin-nicht-gefunden', eine('Jörg Muster', 'Ja', 'irgendwann')],
    ['wort-unbekannt', eine('Jörg Muster', 'klar')],
    ['abgesagt', eine('Jörg Muster', 'Ja', '28.10.2026')],
    ['vergangen', eine('Jörg Muster', 'Ja', '04.10.2026')],
    ['abwesend', eine('=Anna "A" Test', 'Ja')],
    ['abwesend', eine('=Anna "A" Test', 'Vielleicht')],
  ])('%s', (grund, datei) => {
    expect(arten(datei)).toEqual([grund]);
  });
  it('heute ist nicht vergangen', () => {
    expect(arten(eine('Jörg Muster', 'Ja'), { heute: '2026-10-25' })).toEqual(['neu']);
  });
  it('„Kann nicht“ braucht das Recht auf Abwesenheiten', () => {
    expect(arten(eine('Jörg Muster', 'Kann nicht'), { darfAbwesenheiten: false })).toEqual([
      'kein-recht',
    ]);
    expect(arten(eine('Jörg Muster', 'Kann nicht'))).toEqual(['neu']);
    expect(arten(eine('Jörg Muster', 'Ja'), { darfAbwesenheiten: false })).toEqual(['neu']);
  });
  it('„Nur abwesend“: Ja und Vielleicht gehen nicht, „Kann nicht“ schon', () => {
    const mehr = { nurAbwesend: true };
    expect(arten(eine('Jörg Muster', 'Ja'), mehr)).toEqual(['nur-abwesend']);
    expect(arten(eine('Jörg Muster', 'maybe'), mehr)).toEqual(['nur-abwesend']);
    expect(arten(eine('Jörg Muster', 'no'), mehr)).toEqual(['neu']);
  });
  it('gilt die Antwort nur für andere Dienste, geht nichts – auch nicht „schon so“ oder „Kann nicht“', () => {
    const s = structuredClone(LEER);
    s.personen[1].andereDienste = new Set([22]);
    for (const wort of ['Ja', 'Vielleicht', 'Kann nicht'])
      expect(arten(eine('Jörg Muster', wort), { stand: s })).toEqual(['andere-dienste']);
    expect(arten(eine('Jörg Muster', 'Ja', '18.10.2026'), { stand: s })).not.toContain(
      'andere-dienste',
    );
  });
  it('ohne geladenen Stand wird nichts als „neu“ ausgegeben', () => {
    const ohne = { ...stand(), termine: [] };
    expect(arten(eine('Jörg Muster', 'Ja'), { stand: ohne })).toEqual(['stand-fehlt']);
  });
  it('verschieden doppelt = Widerspruch, auch über zwei Schreibweisen des Namens', () => {
    const e = vorschau(
      zeilen(
        ['Jörg Muster', '25.10.2026', '', 'Ja'],
        ['Muster, Jörg', '25.10.2026', '10:00', 'Nein'],
      ),
    ).eintraege;
    expect(e.map(kurz)).toEqual(['widerspruch']);
    expect(e[0]).toMatchObject({ zeilen: [2, 3], wortText: 'Ja / Nein' });
    expect(
      arten(
        zeilen(['Jörg Muster', '25.10.2026', '', 'Ja'], ['Jörg Muster', '25.10.26', '', 'klar']),
      ),
    ).toEqual(['widerspruch']);
  });
  it('gleich doppelt ist ein Eintrag, leer daneben kein Widerspruch', () => {
    expect(
      arten(
        zeilen(
          ['Jörg Muster', '25.10.2026', '', 'Ja'],
          ['jörg muster', '25.10.2026', '', 'yes'],
          ['Jörg Muster', '25.10.2026', '', ''],
        ),
      ),
    ).toEqual(['neu']);
  });
  it('von Hand ausgesuchte Person und Termin', () => {
    const datei = eine('J. Muster', 'Ja', '26.10.2026');
    const wahl = {
      namen: new Map([[2, 2]]),
      termine: new Map([['26.10.2026', 22]]),
    };
    expect(vorschau(datei, { wahl }).eintraege).toMatchObject([
      { art: 'neu', personId: 2, terminId: 22 },
    ]);
    // Eine ID außerhalb der Gruppe gilt nicht.
    expect(arten(datei, { wahl: { namen: new Map([[2, 99]]) } })).toEqual(['name-unklar']);
  });
  it('zwei Gleichnamige: jede Zeile bekommt ihre eigene Wahl', () => {
    const doppelt = stand([
      ['', '', ''],
      ['', '', ''],
    ]);
    doppelt.personen = doppelt.personen.map((p) => ({ ...p, name: 'Chris Muster' }));
    const datei = 'Name;24.10.2026;25.10.2026\nChris Muster;Ja;\nChris Muster;;Nein';
    const wahl = {
      namen: new Map([
        [2, 1],
        [3, 2],
      ]),
    };
    expect(vorschau(datei, { stand: doppelt, wahl }).eintraege).toMatchObject([
      { art: 'neu', personId: 1, terminId: 21 },
      { art: 'neu', personId: 2, terminId: 22 },
    ]);
  });
  it('gleiche Überschrift über zwei Spalten: die Termin-Wahl gilt nicht', () => {
    const wahl = { termine: new Map([['26.10.2026', 22]]) };
    expect(arten('Name;26.10.2026;26.10.2026\nJörg Muster;Ja;Nein', { wahl })).toEqual([
      'termin-nicht-gefunden',
      'termin-nicht-gefunden',
    ]);
  });
});
