import { describe, expect, it } from 'vitest';
import { CSV_BOM, csvText } from './csv';
import { CSV_MAX_SPALTEN, CSV_MAX_ZEICHEN, CSV_MAX_ZEILEN, csvLesen } from './csvLesen';

const lesen = (text: string) => {
  const r = csvLesen(text);
  if (!r.ok) throw new Error(r.fehler);
  return r;
};
const fehler = (text: string) => {
  const r = csvLesen(text);
  return r.ok ? 'ok' : r.fehler;
};

describe('csvLesen', () => {
  it('liest den eigenen Export zurück: BOM, Anführungszeichen, Zeilenumbruch, Formel-Schutz', () => {
    const zeilen = [
      ['Name', 'So, 18.10.2026 10:00 Gottesdienst, "Taufe"'],
      ['=Anna "A" Test', 'a;b\r\nc'],
      ['-Ben Test', ''],
    ];
    const r = lesen(csvText(zeilen));
    expect(r.trennzeichen).toBe(';');
    expect([r.kopf, ...r.zeilen.map((z) => z.felder)]).toEqual(zeilen);
    expect(r.zeilen.map((z) => z.nr)).toEqual([2, 4]);
  });
  it('erkennt Komma und Tab, LF und CR, überspringt leere Zeilen', () => {
    const komma = lesen('Name,Datum\n"Test, Anna",18.10.2026\n\n,\nBen,19.10.2026\n');
    expect(komma.trennzeichen).toBe(',');
    expect(komma.zeilen.map((z) => [z.nr, z.felder])).toEqual([
      [2, ['Test, Anna', '18.10.2026']],
      [5, ['Ben', '19.10.2026']],
    ]);
    expect(lesen('Name\tA, B\rAnna\tJa').trennzeichen).toBe('\t');
  });
  it('mehr Kommas als Semikolons in der Überschrift ändern nichts', () => {
    const r = lesen('Name;So, 18.10.2026 A, B, C\r\nAnna;Ja\r\n');
    expect(r.trennzeichen).toBe(';');
    expect(r.zeilen[0].felder).toEqual(['Anna', 'Ja']);
  });
  it('ein Semikolon in einer Überschrift der Komma-Datei täuscht nicht', () => {
    expect(lesen('Name,Lob; Preis\nAnna,Ja').trennzeichen).toBe(',');
  });
  it('ein früh abbrechendes falsches Trennzeichen macht eine gültige Datei nicht „beschädigt“', () => {
    const r = lesen('Name;So, 18.10.2026 10:00 A\n"Test; Anna";Ja\nBen');
    expect(r.trennzeichen).toBe(';');
    expect(r.zeilen.map((z) => z.felder)).toEqual([
      ['Test; Anna', 'Ja'],
      ['Ben', ''],
    ]);
  });
  it('fehlende Felder am Ende sind leer', () => {
    expect(lesen('Name;A;B\nAnna\nBen;1;2').zeilen.map((z) => z.felder)).toEqual([
      ['Anna', '', ''],
      ['Ben', '1', '2'],
    ]);
  });
  it('Trennzeichen am Ende jeder Zeile, auch der Überschrift (Excel, Numbers), stören nicht', () => {
    expect(lesen('Name;A;;\nAnna;1;;\nBen;2;;').zeilen.map((z) => z.felder.slice(0, 2))).toEqual([
      ['Anna', '1'],
      ['Ben', '2'],
    ]);
  });
  it.each([
    ['ein leeres Feld mehr als die Überschrift', 'Name;A;B\nAnna;Ja;Nein\nBen;;Ja;'],
    ['ein Wert hinter der letzten benannten Spalte', 'Name;A;B;\nAnna;Ja;Nein;\nBen;;Ja;Nein'],
    ['auch bei einer Überschrift mit Zeilenumbruch', 'Name;"A\n09:00";B;\nBen;;Ja;Nein'],
  ])('verrutschte Spalten kommen nie durch: %s', (_, text) => {
    expect(csvLesen(text)).toMatchObject({ ok: false });
  });
  it('nimmt das Hochkomma nur vor einer Formel weg', () => {
    expect(lesen("Name;A\n'=1;'s Haus").zeilen[0].felder).toEqual(['=1', "'s Haus"]);
  });
  it.each([
    ['leer', ''],
    ['leer', `${CSV_BOM}\r\n  \r\n`],
    ['anfuehrung', 'Name;A\nAnna;Ja\nBen;"Ja\nCem;Nein'],
    ['anfuehrung', 'Name;A\n"Anna"x;Ja'],
    ['anfuehrung', '"Name;A'],
    ['anfuehrung', 'Name;So, 18.10.2026 A\nAnna;"Ja'],
    ['keine-spalten', 'Name\nAnna'],
    ['spalten', 'Name;A\nAnna;Ja;Nein'],
    ['kein-text', 'N\u0000a\u0000;\u0000'],
  ])('Fehler „%s“', (art, text) => {
    expect(fehler(text)).toBe(art);
  });
  it('hat Grenzen', () => {
    expect(fehler(`Name;A\n${'x'.repeat(CSV_MAX_ZEICHEN)}`)).toBe('zu-gross');
    expect(fehler(`Name;A\n${'x;y\n'.repeat(CSV_MAX_ZEILEN)}`)).toBe('zu-gross');
    expect(fehler(`${'a;'.repeat(CSV_MAX_SPALTEN)}a`)).toBe('zu-gross');
  });
  it('meldet Ersatzzeichen (nicht UTF-8)', () => {
    expect(lesen('Name;A\nJ\uFFFDrg;Ja').nichtUtf8).toBe(true);
    expect(lesen('Name;A\nJörg;Ja').nichtUtf8).toBe(false);
  });
});
