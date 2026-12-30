import { describe, expect, it } from 'vitest';
import {
  anmeldungenAus,
  mitgliederstandAus,
  type CtGruppenfeld,
  type ListenAnmeldung,
  type MitgliedRoh,
} from './liste';
import { FELDER, PERSONEN, STICHTAG, e, mitglieder } from './liste.testdaten';
import {
  SYSTEMFELDER,
  einstellungenAlsText,
  einstellungenLesen,
  type OeffentlicheEinstellungen,
} from './formular';
import { STUFE_ANTWORTEN, feldDefinition } from './felder';
import { bausteinFeld } from './baukasten';
import {
  aufGelesenen,
  eigeneZeilen,
  istEigeneSpalte,
  mitEigenenFeldern,
  ohneAusgeblendeteEigene,
} from './eigeneFelder';
import {
  druckWahlFuer,
  fragen,
  teilnehmerSpalten,
  teilnehmerTabelle,
  zaehlbareFragen,
} from './druckliste';
import {
  mitSpaltenWahl,
  personSumme,
  personZeilen,
  personZellText,
  personenSortiert,
  sortiert,
  spalteZeigen,
  spaltenKatalog,
  spaltenWahl,
  summe,
  vorgabeWahl,
  wahlAusSpalten,
  zellText,
} from './tabelle';
import {
  filterAntworten,
  filterArt,
  filterBereinigt,
  filterName,
  gefilterteListe,
  passtAnmeldung,
} from './tabellenFilter';
import { ansichtSpalten, ansichtenAus, mitAnsichtSpalten, mitNeuerAnsicht } from './ansichten';
import { alsVorlage } from './vorlagenAblage';

/**
 * Eigene Felder der Gemeinde (H2): Felder, die jemand in ChurchTools von Hand an die Gruppe gehängt hat. Die Werte laufen
 * durch dieselben Erzeuger wie im Reiter (`mitgliederstandAus`, `anmeldungenAus`), die Felder sehen aus wie aus
 * `/groups/{id}/memberfields`.
 */
const STAMM: CtGruppenfeld = {
  id: 9001,
  name: 'Stamm',
  fieldTypeCode: 'select',
  options: [
    { id: 1, name: 'Füchse' },
    { id: 2, name: 'Adler' },
  ],
};
const EIGENE: CtGruppenfeld[] = [
  STAMM,
  {
    id: 9002,
    name: 'AGs',
    fieldTypeCode: 'multiselect',
    options: [
      { id: 11, name: 'Holz' },
      { id: 12, name: 'Fr, Kanu' },
    ],
  },
  { id: 9003, name: 'Schwimmt', fieldTypeCode: 'checkbox' },
  { id: 9004, name: 'Impfung am', fieldTypeCode: 'date' },
  { id: 9005, name: 'Zeltnummer', fieldTypeCode: 'number' },
  { id: 9006, name: 'Notiz', fieldTypeCode: 'text' },
];
const WERTE: Record<number, [number, unknown][]> = {
  10: [
    [9001, '1'],
    [9002, ['11', '12']],
    [9003, '1'],
    [9004, '2026-02-10'],
    [9005, '12'],
    [9006, 'braucht Bett unten'],
  ],
  11: [
    [9001, '2'],
    [9002, []],
    [9003, '0'],
    [9004, '2025-11-30'],
    [9005, '3'],
    [9006, ''],
  ],
};
const gelesen = (felder: CtGruppenfeld[] = EIGENE, werte = WERTE) => {
  const roh: MitgliedRoh[] = mitglieder('AAAAAA', [true, true], 10).map((m) => ({
    ...m,
    fields: [
      ...(m.fields ?? []),
      ...(werte[m.personId!] ?? []).map(([id, value]) => ({ id, value })),
    ],
  }));
  const alle = new Map([...FELDER, ...felder.map((f) => [f.id, f] as const)]);
  return {
    ...mitgliederstandAus(roh, [], alle, new Set([35]), PERSONEN),
    felder: alle as ReadonlyMap<number, CtGruppenfeld>,
  };
};
const namen = (x: OeffentlicheEinstellungen) => (x.eigeneFelder ?? []).map((f) => f.frage);
const liste = (x: OeffentlicheEinstellungen): ListenAnmeldung[] =>
  anmeldungenAus(x, gelesen(), STICHTAG);
const mit = (x = e()) => mitEigenenFeldern(x, gelesen());
const SPALTE = (id: number) => `frage:ct-${id}`;

describe('Welche Felder der Gemeinde gehören', () => {
  it('nur die fremden – nichts, was in `ctFelder` steht (auch ausgeblendete Fragen und weitere Spalten)', () => {
    expect(namen(mit())).toEqual(EIGENE.map((f) => f.name));
    // Eine ausgeschaltete Frage behält ihre Spalte: Sie gehört weiter der Erweiterung.
    const x = e();
    x.formular.person = x.formular.person.map((f) => ({ ...f, zustand: 'aus' }));
    expect(namen(mit(x))).toEqual(EIGENE.map((f) => f.name));
    // Gegenprobe: Ohne die Zuordnung wäre dieselbe Spalte fremd – sie entscheidet, nicht der Name.
    const ohne = { ...e(), ctFelder: { ...e().ctFelder } };
    delete ohne.ctFelder.foto;
    expect(namen(mit(ohne))).toHaveLength(EIGENE.length + 1);
  });

  it('Systemfelder nie, auch wenn ihre Zuordnung fehlt – „Betrag“ und der Anmelde-Schlüssel stehen nicht zur Wahl', () => {
    const doppelt = SYSTEMFELDER.map((f, i) => ({
      id: 9100 + i,
      name: i % 2 ? f.name.toUpperCase() : `${f.name} `,
      fieldTypeCode: f.fieldTypeCode,
    }));
    expect(namen(mitEigenenFeldern(e(), gelesen([STAMM, ...doppelt])))).toEqual(['Stamm']);
  });

  it('die leere Spalte einer zurückgenommenen Frage nicht – mit einem Wert darin schon', () => {
    const waise: CtGruppenfeld = {
      ...feldDefinition(bausteinFeld('text', 'neu'), 'person', 'Lieblingsfarbe')!,
      id: 9200,
      options: undefined,
    };
    expect(waise.securityLevel).toBe(STUFE_ANTWORTEN);
    expect(namen(mitEigenenFeldern(e(), gelesen([STAMM, waise])))).toEqual(['Stamm']);
    expect(
      namen(mitEigenenFeldern(e(), gelesen([STAMM, waise], { 10: [[9200, 'blau']] }))),
    ).toEqual(['Stamm', 'Lieblingsfarbe']);
    // Ein eigenes Feld ohne einen einzigen Wert steht dagegen schon zur Wahl.
    expect(namen(mitEigenenFeldern(e(), gelesen([STAMM], {})))).toEqual(['Stamm']);
  });

  it('Felder nicht lesbar (403) oder keine eigenen: die Einstellungen bleiben dieselben', () => {
    const x = e();
    expect(mitEigenenFeldern(x, null)).toBe(x);
    expect(mitEigenenFeldern(x, { ...gelesen(), felder: undefined })).toBe(x);
    expect(mitEigenenFeldern(x, { ...gelesen(), felder: new Map() })).toBe(x);
    expect(mitEigenenFeldern(x, gelesen([]))).toBe(x);
  });

  it('nur zur Laufzeit: nie gespeichert, nie in einer Vorlage; Mails und Nachweise kennen sie nicht', () => {
    const x = { ...mit(), termin: null };
    expect(einstellungenAlsText(x)).toBe(einstellungenAlsText({ ...e(), termin: null }));
    expect('eigeneFelder' in alsVorlage(x)).toBe(false);
    expect(fragen(x)).toEqual(fragen(e()));
  });
});

describe('In der Tabelle', () => {
  it('ganz hinten zur Wahl, zuerst ausgeblendet – vorhandene Listen sehen aus wie vorher', () => {
    const x = mit();
    expect(
      spaltenKatalog(x, 'person')
        .slice(-EIGENE.length)
        .map((s) => s.titel),
    ).toEqual(EIGENE.map((f) => f.name));
    expect(vorgabeWahl(x, 'person').aus).toEqual(
      expect.arrayContaining(EIGENE.map((f) => SPALTE(f.id))),
    );
    const sichtbar = (y: OeffentlicheEinstellungen) => {
      const w = spaltenWahl(y, 'person');
      return w.reihe.filter((k) => !w.aus.includes(k));
    };
    expect(sichtbar(x)).toEqual(sichtbar(e()));
    // Auch eine schon gemerkte Wahl bekommt sie nur zum Anhaken dazu.
    const alt = mitSpaltenWahl(e(), 'person', wahlAusSpalten(e(), 'person', ['alter']));
    expect(sichtbar(mit(alt))).toEqual(sichtbar(alt));
    expect(spaltenWahl(mit(alt), 'person').aus).toContain(SPALTE(9001));
  });

  it('„Je Anmeldung“ nur bei Einzelpersonen – dort gibt es „Je Person“ nicht', () => {
    const da = (x: OeffentlicheEinstellungen) =>
      spaltenKatalog(x, 'anmeldung').some((s) => s.schluessel === SPALTE(9001));
    expect(da(mit())).toBe(false);
    const einzeln = mit({ ...e(), wer: 'einzeln' });
    expect(da(einzeln)).toBe(true);
    expect(vorgabeWahl(einzeln, 'anmeldung').aus).toContain(SPALTE(9001));
    const [x] = liste(einzeln);
    const allein = { ...x, personen: x.personen.slice(0, 1) };
    expect(zellText(einzeln, SPALTE(9001), allein)).toBe('Füchse');
    expect(summe(einzeln, SPALTE(9001), [allein])?.text).toBe('Füchse 1');
    // Mehrere Personen: lieber leer als die Angabe von irgendeiner.
    expect(zellText(einzeln, SPALTE(9001), x)).toBe('');
    // Sortieren nach dem Datum, nicht nach dem Text „10.02.2026“.
    const zweite = { ...x, personen: x.personen.slice(1) };
    const s = { schluessel: SPALTE(9004), absteigend: false };
    expect(sortiert(einzeln, [allein, zweite], s)).toEqual([zweite, allein]);
  });

  it('jede Feldart lesbar', () => {
    const x = mit();
    const [jonas, lena] = personZeilen(liste(x));
    const zeile = (z: typeof jonas) => EIGENE.map((f) => personZellText(x, SPALTE(f.id), z));
    expect(zeile(jonas)).toEqual([
      'Füchse',
      'Holz · Fr, Kanu',
      'ja',
      '10.02.2026',
      '12',
      'braucht Bett unten',
    ]);
    expect(zeile(lena)).toEqual(['Adler', '', '', '30.11.2025', '3', '']);
  });

  it('Sortieren: Zahl als Zahl, Datum nach dem Tag, sonst nach dem Text; Summe je Antwort', () => {
    const x = mit();
    const zeilen = personZeilen(liste(x));
    const reihe = (id: number) =>
      personenSortiert(x, zeilen, { schluessel: SPALTE(id), absteigend: false }).map(
        (z) => z.p.vor,
      );
    expect(reihe(9005)).toEqual(['Lena', 'Jonas']);
    expect(reihe(9004)).toEqual(['Lena', 'Jonas']);
    expect(reihe(9001)).toEqual(['Lena', 'Jonas']);
    expect(personSumme(x, SPALTE(9001), zeilen)).toEqual({
      text: 'Füchse 1 · Adler 1',
      klein: 'Personen je Antwort',
    });
    expect(personSumme(x, SPALTE(9005), zeilen)?.text).toBe('15');
  });
});

describe('Filter', () => {
  it('nach der Feldart, je Person', () => {
    const x = mit();
    expect(EIGENE.map((f) => filterArt(x, SPALTE(f.id)))).toEqual([
      'antworten',
      'antworten',
      'antworten',
      'text',
      'zahl',
      'text',
    ]);
    expect(filterAntworten(x, SPALTE(9001))).toEqual(['Füchse', 'Adler']);
    expect(filterName(x, SPALTE(9001))).toBe('Stamm');
    const f = [{ spalte: SPALTE(9001), werte: ['Adler'] }];
    expect(gefilterteListe(x, liste(x), f)[0].personen.map((p) => p.vor)).toEqual(['Lena']);
    // „Je Anmeldung“: eine Person genügt (E4).
    expect(passtAnmeldung(x, f, liste(x)[0])).toBe(true);
    expect(
      passtAnmeldung(x, [...f, { spalte: SPALTE(9005), ab: 10, bis: null }], liste(x)[0]),
    ).toBe(false);
  });

  it('ein gelöschtes Feld fällt aus Filter, Spalten und Druckliste; ein umbenanntes bleibt', () => {
    const f = [{ spalte: SPALTE(9001), werte: ['Adler'] }];
    const w = spalteZeigen(vorgabeWahl(mit(), 'person'), SPALTE(9001));
    const gemerkt = {
      ...mitSpaltenWahl(mit(), 'person', w),
      druck: { spalten: ['alter', SPALTE(9001)], sortierung: 'nachname' as const },
    };
    const ohne = mitEigenenFeldern({ ...gemerkt, eigeneFelder: undefined }, gelesen([EIGENE[1]]));
    expect(filterBereinigt(ohne, f)).toEqual([]);
    expect(spaltenWahl(ohne, 'person').reihe).not.toContain(SPALTE(9001));
    expect(druckWahlFuer(ohne).spalten).toEqual(['alter']);
    const neu = mitEigenenFeldern(gemerkt, gelesen([{ ...STAMM, name: 'Stammeseinteilung' }]));
    expect(filterBereinigt(neu, f)).toEqual(f);
    expect(druckWahlFuer(neu).spalten).toEqual(['alter', SPALTE(9001)]);
    expect(spaltenKatalog(neu, 'person').find((s) => s.schluessel === SPALTE(9001))?.titel).toBe(
      'Stammeseinteilung',
    );
  });
});

describe('Druckliste', () => {
  it('als Spalte wählbar, mit „Unten zählen“', () => {
    const x = mit();
    expect(teilnehmerSpalten(x).filter((s) => istEigeneSpalte(s.schluessel))).toHaveLength(
      EIGENE.length,
    );
    // Ohne Wahl steht keines auf dem Blatt.
    expect(druckWahlFuer(x).spalten.some(istEigeneSpalte)).toBe(false);
    const wahl = { spalten: [SPALTE(9001), SPALTE(9004)], sortierung: 'nachname' as const };
    const t = teilnehmerTabelle(x, liste(x), wahl, false, true);
    expect(t.kopf).toEqual(['Name', 'Stamm', 'Impfung am']);
    expect(t.zeilen).toEqual([
      { zellen: ['Beispiel, Jonas', 'Füchse', '10.02.2026'], tage: [null, null, '2026-02-10'] },
      { zellen: ['Beispiel, Lena', 'Adler', '30.11.2025'], tage: [null, null, '2025-11-30'] },
    ]);
    expect(t.zaehlung).toEqual([{ titel: 'Stamm', zahlen: ['Adler: 1', 'Füchse: 1'] }]);
    expect(zaehlbareFragen(x, wahl.spalten).map((f) => f.frage)).toEqual(['Stamm']);
  });
});

describe('Gespeichert wird nur, was gezeigt wird', () => {
  it('Spalten des Teams: ausgeblendete eigene Felder stehen nicht in der Beschreibung', () => {
    const x = { ...mit(), termin: null };
    const v = vorgabeWahl(x, 'person');
    // Zurück zur Vorgabe = nichts gemerkt – auch auf frisch gelesenen Einstellungen ohne die eigenen Felder.
    expect(mitSpaltenWahl(e(), 'person', v).tabelle).toBeUndefined();
    expect(mitSpaltenWahl(x, 'person', v).tabelle).toBeUndefined();
    const w = spalteZeigen(v, SPALTE(9001));
    const neu = mitSpaltenWahl({ ...e(), termin: null }, 'person', w);
    const da = einstellungenLesen(einstellungenAlsText(neu))!;
    expect(da.tabelle?.person?.reihe.filter(istEigeneSpalte)).toEqual([SPALTE(9001)]);
    expect(da.tabelle?.person?.aus.some(istEigeneSpalte)).toBe(false);
    // Gelesen gilt dieselbe Wahl wie vor dem Speichern.
    expect(new Set(spaltenWahl(mit(da), 'person').aus)).toEqual(new Set(w.aus));
    expect(ohneAusgeblendeteEigene(w).fest).toEqual(w.fest);
  });

  it('Ansicht: das Team zeigt „Stamm“, die Ansicht nicht – das muss sich die Ansicht merken', () => {
    const stamm = SPALTE(9001);
    const team = mitSpaltenWahl(e(), 'person', spalteZeigen(vorgabeWahl(mit(), 'person'), stamm));
    const x = mit(team);
    const stand = { filter: [], sortierung: null, jePerson: true };
    const ohneStamm = spalteZeigen(spaltenWahl(x, 'person'), stamm);
    const eigene = x.eigeneFelder;
    // Gespeichert wird auf den frisch gelesenen Einstellungen (`team`), die die eigenen Felder nicht kennen.
    const neu = aufGelesenen(eigene, (y) =>
      mitNeuerAnsicht(y, { id: 'a', name: 'A', stand, spalten: ohneStamm }),
    )(team);
    expect('eigeneFelder' in neu).toBe(false);
    expect(ansichtSpalten(mit(neu), neu.ansichten![0], 'person').aus).toContain(stamm);
    // Gleicht sie dem Team, merkt sie sich nichts – sonst folgte sie einer späteren Änderung des Teams nicht mehr.
    const wieTeam = aufGelesenen(eigene, (y) =>
      mitAnsichtSpalten(y, 'a', 'person', spaltenWahl(x, 'person')),
    )(neu);
    expect(wieTeam.ansichten![0].tabelle).toBeUndefined();
    expect(ansichtSpalten(mit(wieTeam), wieTeam.ansichten![0], 'person').aus).not.toContain(stamm);
  });

  it('Ansicht mit Filter und Sortierung nach einem eigenen Feld bleibt, solange es das Feld gibt', () => {
    const f = [{ spalte: SPALTE(9001), werte: ['Adler'] }];
    const sortierung = { schluessel: SPALTE(9005), absteigend: true };
    const x = mitNeuerAnsicht(e(), {
      id: 'a',
      name: 'Adler',
      stand: { filter: f, sortierung, jePerson: true },
    });
    expect(ansichtenAus(mit(x))[0]).toMatchObject({ filter: f, sortierung });
    expect(ansichtenAus(x)[0]).toEqual({ id: 'a', name: 'Adler', filter: [], jePerson: true });
  });
});

it('Im Fenster einer Anmeldung: nur die ausgefüllten Felder der Person', () => {
  const x = mit();
  const [jonas, lena] = liste(x)[0].personen;
  expect(eigeneZeilen(x, jonas.werte).map((z) => z.frage)).toEqual(EIGENE.map((f) => f.name));
  expect(eigeneZeilen(x, lena.werte)).toEqual([
    { frage: 'Stamm', text: 'Adler' },
    { frage: 'Impfung am', text: '30.11.2025' },
    { frage: 'Zeltnummer', text: '3' },
  ]);
  expect(eigeneZeilen(e(), jonas.werte)).toEqual([]);
});
