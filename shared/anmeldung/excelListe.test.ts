import { describe, expect, it } from 'vitest';
import { STICHTAG, e, mitglieder, stand } from './liste.testdaten';
import { antworten } from './senden.testdaten';
import { anmeldungenAus, type ListenAnmeldung } from './liste';
import { listeDaten, listeLesbar, type ListeEinstellung } from './zeilenListe';
import { druckTabelle, DRUCK_STANDARD, type ListenArt } from './druckliste';
import { personZeilen, spaltenKatalog, type TabellenModus } from './tabelle';
import { druckExcel, tabelleExcel, type ExcelZeile } from './excelListe';
import type { Feld, OeffentlicheEinstellungen } from './formular';

const ORT = { liste: 'Teilnehmer', titel: 'Gemeinde · Freizeit', stand: 'Stand heute' };

const frage = (typ: Feld['typ']): Feld => ({
  id: typ,
  art: 'eigen',
  typ,
  frage: typ,
  hilfe: '',
  zustand: 'freiwillig',
  antworten: [],
});

/** Zwei Anmeldungen: eine bezahlte mit Platz, eine, die ganz wartet. */
const liste = (x: OeffentlicheEinstellungen): ListenAnmeldung[] => {
  const a = antworten();
  a.anmeldung.tel = '01067';
  return anmeldungenAus(
    x,
    stand([
      ...mitglieder('012345', [true, true], 10, { bezahlt: true, antworten: a }),
      ...mitglieder('BBBBBB', [false, false], 20),
    ]),
    STICHTAG,
  );
};
const druck = (art: ListenArt, spalten: string[], mitWarteliste = false, x = e()) => {
  const t = druckTabelle(art, x, liste(x), { ...DRUCK_STANDARD, spalten }, mitWarteliste, true);
  return { t, b: druckExcel(x, t, ORT) };
};

describe('Druckliste als Excel', () => {
  it('dieselben Spalten und Werte wie im PDF – Alter als Zahl, Geburtsdatum als Tag, Telefon und Nr. als Text', () => {
    const { t, b } = druck('teilnehmer', ['alter', 'geburtstag', 'nr', 'frage:tel', 'frage:foto']);
    expect(b.kopf).toEqual(t.kopf);
    expect(t.zeilen[0]).toMatchObject({
      zellen: ['Beispiel, Jonas', '9', '01.05.2017', '012345', 'Ja', '01067'],
    });
    expect(b.zeilen[0]).toEqual([
      'Beispiel, Jonas',
      { zahl: 9 },
      { tag: '2017-05-01' },
      '012345',
      'Ja',
      '01067',
    ]);
    expect(b.zeilen).toHaveLength(t.zeilen.length);
    // Summe, Zählung und Stand unter der Tabelle – „gedruckt“ steht nur im PDF.
    expect(t.summe).toBe('2 mit Platz · 2 auf der Warteliste (nicht gedruckt)');
    expect(b.notizen).toEqual([
      '2 mit Platz · 2 auf der Warteliste (nicht in dieser Liste)',
      `${t.zaehlung![0].titel}: ${t.zaehlung![0].zahlen.join(' · ')}`,
      ORT.titel,
      ORT.stand,
    ]);
  });

  it('eine Datumsfrage kommt aus dem Rohwert; getippter Text, der nur wie ein Tag aussieht, bleibt Text', () => {
    const x = e();
    x.eigeneFelder = [
      { ...frage('date'), id: 'ct-9004' },
      { ...frage('text'), id: 'ct-9006' },
    ];
    const l = liste(x);
    l[0].personen[0].werte = { ...l[0].personen[0].werte, 9004: '2027-05-14', 9006: '14.05.2027' };
    const wahl = { ...DRUCK_STANDARD, spalten: ['frage:ct-9004', 'frage:ct-9006'] };
    const t = druckTabelle('teilnehmer', x, l, wahl, false);
    expect(t.zeilen[0]).toMatchObject({ zellen: ['Beispiel, Jonas', '14.05.2027', '14.05.2027'] });
    const b = druckExcel(x, t, ORT);
    expect(b.zeilen[0]).toEqual(['Beispiel, Jonas', { tag: '2027-05-14' }, '14.05.2027']);
    // Ohne Angabe bleibt die Zelle leer.
    expect(b.zeilen[1]).toEqual(['Beispiel, Lena', '', '']);
  });

  it('die Zwischenüberschrift „Warteliste“ wird eine Spalte, keine Zeile', () => {
    const { b } = druck('teilnehmer', ['alter'], true);
    expect(b.kopf).toEqual(['Name', 'Alter', 'Abschnitt']);
    expect(b.zeilen.map((z) => z[2])).toEqual(['', '', 'Warteliste', 'Warteliste']);
    expect(b.notizen![0]).toBe('2 mit Platz · 2 auf der Warteliste');
  });

  it('niemand auf der Liste: der Satz steht unter der leeren Tabelle', () => {
    const x = e();
    const t = druckTabelle('teilnehmer', x, [], DRUCK_STANDARD, false);
    const b = druckExcel(x, t, ORT);
    expect(b.zeilen).toEqual([]);
    expect(b.kopf).toEqual(t.kopf);
    expect(b.notizen![0]).toMatch(/^Niemand mit Platz/);
  });

  it('Küche: Alter als Zahl, die Zahlen von oben als Notiz · Zahlungen: Betrag als Zahl', () => {
    const kueche = druck('kueche', []);
    expect(kueche.b.zeilen[0]).toEqual(['Beispiel, Jonas', { zahl: 9 }, 'Nüsse']);
    expect(kueche.b.notizen![0]).toBe(kueche.t.oben);
    const { b } = druck('zahlungen', []);
    expect(b.zeilen[0].slice(2)).toEqual([{ euro: 12 }, '18.10.2026 · Bar']);
  });
});

describe('Tabelle als Excel', () => {
  const alles = (x: OeffentlicheEinstellungen, modus: TabellenModus) => {
    const l = liste(x);
    const zeilen: ExcelZeile[] =
      modus === 'person' ? personZeilen(l) : l.map((y) => ({ x: y, p: null }));
    const spalten = spaltenKatalog(x, modus);
    const b = tabelleExcel(x, spalten, zeilen, { name: 'Alle', notizen: ['Stand heute'] });
    return b.zeilen.map((z) => Object.fromEntries(z.map((w, i) => [b.kopf[i], w])));
  };

  it('je Anmeldung: Personen und Bezahlt als Text, Betrag als Zahl, Angemeldet am als Tag', () => {
    const [a, b] = alles(e(), 'anmeldung');
    expect(a).toMatchObject({
      'Nr.': '012345',
      Personen: 'Jonas 9, Lena 7',
      Telefon: '01067',
      Betrag: { euro: 12 },
      Bezahlt: 'Bar 18.10.',
      'Angemeldet am': { tag: '2026-10-19' },
    });
    // Wer ganz wartet, zahlt erst beim Nachrücken – kein „0,00 €“.
    expect(b).toMatchObject({
      Personen: 'Jonas (Warteliste 1), Lena (Warteliste 1)',
      Betrag: '',
      Bezahlt: '',
    });
  });

  it('je Person: Status mit Warteplatz, Alter und Geburtsdatum', () => {
    const [a, , c] = alles(e(), 'person');
    expect(a).toMatchObject({
      Vorname: 'Jonas',
      Status: 'Platz',
      Alter: { zahl: 9 },
      Geburtsdatum: { tag: '2017-05-01' },
      'Anmelde-Nr.': '012345',
    });
    expect(c.Status).toBe('Warteliste 1');
  });

  it('Zahlen- und Datumsfragen, auch aus eigenen Feldern der Gemeinde; was sich nicht lesen lässt, bleibt Text', () => {
    const x = e();
    x.eigeneFelder = [
      { ...frage('number'), id: 'ct-9005' },
      { ...frage('date'), id: 'ct-9004' },
    ];
    const l = liste(x);
    l[0].personen[0].werte = { ...l[0].personen[0].werte, 9005: '2,5', 9004: '2027-05-14' };
    l[0].personen[1].werte = { ...l[0].personen[1].werte, 9005: 'zwei', 9004: 'Freitag' };
    const spalten = spaltenKatalog(x, 'person').filter((s) => s.schluessel.startsWith('frage:ct-'));
    const b = tabelleExcel(x, spalten, personZeilen(l).slice(0, 2), { name: 'A', notizen: [] });
    expect(b.zeilen).toEqual([
      [{ zahl: 2.5 }, { tag: '2027-05-14' }],
      ['zwei', 'Freitag'],
    ]);
  });

  it.each([
    ['€', 'Inventar – Summe Wert', { euro: 1384.5 }],
    ['kg', 'Inventar – Summe Wert (kg)', { zahl: 1384.5 }],
  ])('Liste mit Zeilen: ganz statt gekürzt, ihre Summe als Zahl (%s)', (einheit, titel, summe) => {
    const x = e();
    const einstellung: ListeEinstellung = {
      spalten: [
        { id: 'a', name: 'Was', art: 'text' },
        { id: 'b', name: 'Wert', art: 'zahl', einheit, summe: true },
      ],
      max: 5,
    };
    x.formular.anmeldung.push({
      ...frage('liste'),
      id: 'inv',
      frage: 'Inventar',
      liste: einstellung,
    });
    x.ctFelder = { ...x.ctFelder, inv: 900, 'inv.daten': 901, 'inv.summe': 902 };
    const antwort = {
      zeilen: [
        { a: 'Zelt', b: '1.380' },
        { a: 'Kocher', b: '4,5' },
      ],
    };
    const l = liste(x);
    l[0].einmal = { ...l[0].einmal, 901: listeDaten(einstellung, antwort) };
    const spalten = spaltenKatalog(x, 'anmeldung').filter((s) => s.titel.startsWith('Inventar'));
    const b = tabelleExcel(x, spalten, [{ x: l[0], p: null }], { name: 'A', notizen: [] });
    expect(b.kopf).toEqual(['Inventar', titel]);
    expect(b.zeilen).toEqual([[listeLesbar(einstellung, antwort), summe]]);
  });
});
