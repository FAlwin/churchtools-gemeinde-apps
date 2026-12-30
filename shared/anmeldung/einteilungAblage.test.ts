import { describe, expect, it } from 'vitest';
import { KAT, MODUL } from '../dienstplan/entwuerfe.testutil';
import { Fehler } from '../dienstplan/einteilen.testutil';
import { ablage } from './einteilung.testutil';
import {
  einteilungArt,
  einteilungenAus,
  einteilungenEntfernen,
  einteilungenLesen,
  einteilungenSpeichern,
  standAus,
  wertAus,
  type EinteilungWert,
} from './einteilungAblage';

const G = 165;
const MIN = { feld: 50, gruppen: { '800': { farbe: 1 } } };
const eins = (x: object) => einteilungenAus({ einteilungen: [{ ...MIN, ...x }] });
const erste = (x: object) => eins(x)!.einteilungen[0];
const OPTIONEN = [
  { id: '800', name: 'Blau' },
  { id: '801', name: 'Rot' },
];

describe('einteilungenAus', () => {
  it.each([
    ['leiter', []],
    ['zusammen', []],
    ['wuensche', {}],
    ['regeln', { wer: 'tn', gross: 'stehen' }],
    [
      'personen',
      { mitarbeiter: null, wunschFelder: [], angaben: ['alter', 'geschlecht', 'wuensche'] },
    ],
    ['zweite', null],
  ])('fehlt %s → Vorgabe', (teil, vorgabe) => {
    expect(erste({})[teil as keyof EinteilungWert]).toEqual(vorgabe);
  });

  it('fehlt „für wen“ einer Gruppe → alle; Teile in regeln werden ergänzt; Blöcke geordnet', () => {
    expect(erste({}).gruppen['800']).toEqual({ farbe: 1, fuer: 'alle' });
    expect(erste({ regeln: { wer: 'ma' } }).regeln).toEqual({ wer: 'ma', gross: 'stehen' });
    expect(erste({ zusammen: [[2, 1], [2, 3], [9]] }).zusammen).toEqual([[1, 2, 3]]);
  });

  it.each([
    { gruppen: { '800': { farbe: 1, fuer: 'neu' } } },
    { gruppen: { '800': {} } },
    { regeln: { gross: 'xyz' } },
    { regeln: { wer: 'xyz' } },
    { regeln: null },
    { personen: { mitarbeiter: { feld: 'a', antworten: [] } } },
    { personen: { angaben: [1] } },
    { leiter: ['1'] },
    { zusammen: [1] },
    { wuensche: { a: 'x' } },
    { zweite: { veranstaltung: 1 } },
    { feld: '50' },
  ])('unbekannt oder kaputt %j → null', (x) => {
    expect(eins(x)).toBeNull();
  });

  it('kaputte Form und doppeltes Feld → null', () => {
    for (const roh of [null, [], {}, { einteilungen: 1 }, { einteilungen: [MIN, MIN] }])
      expect(einteilungenAus(roh)).toBeNull();
  });
});

describe('standAus / wertAus', () => {
  it('Antwort ohne Eintrag: alle und die erste freie Farbe, danach reihum', () => {
    const wert = erste({ gruppen: { '801': { farbe: 0, fuer: 'w' } } });
    expect(standAus(OPTIONEN, wert, {}).gruppen).toEqual([
      { key: '800', name: 'Blau', farbe: 1, fuer: 'alle' },
      { key: '801', name: 'Rot', farbe: 0, fuer: 'w' },
    ]);
    const viele = Array.from({ length: 10 }, (_, i) => ({ id: String(i), name: String(i) }));
    expect(standAus(viele, null, {}).gruppen.map((x) => x.farbe)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 0, 1,
    ]);
    expect(standAus(OPTIONEN, null, { 1: '800', 2: '999' }).zu).toEqual({ 1: '800' });
  });

  it('Einträge zu verschwundenen Antworten fallen weg; neu-… ist ein Fehler', () => {
    const wert = erste({ gruppen: { '999': { farbe: 3 }, '800': { farbe: 1 } } });
    const stand = standAus(OPTIONEN, wert, {});
    expect(Object.keys(wertAus(stand, wert, 50).gruppen)).toEqual(['800', '801']);
    const neu = {
      ...stand,
      gruppen: [{ key: 'neu-1', name: 'x', farbe: 0, fuer: 'alle' as const }],
    };
    expect(() => wertAus(neu, wert, 50)).toThrow();
  });
});

describe('im Speicher', () => {
  const INHALT = {
    oben: 1,
    einteilungen: [
      {
        ...MIN,
        je: 2,
        gruppen: { '800': { farbe: 1, fuer: 'alle', ingruppe: 3 } },
        regeln: { wer: 'tn', gross: 'stehen', inregeln: 4 },
        personen: {
          mitarbeiter: { feld: 1, antworten: [], inma: 5 },
          wunschFelder: [],
          angaben: [],
          inpersonen: 6,
        },
        zweite: { veranstaltung: 2, feld: 3, paare: {}, inzweite: 7 },
      },
      { feld: 51, gruppen: {}, andere: 8 },
    ],
  };

  it('lesen, ändern, zurückschreiben: Unbekanntes und andere Einteilungen bleiben auf jeder Ebene', async () => {
    const { s, p } = ablage();
    expect(await einteilungenSpeichern(p, MODUL, G, INHALT as never, 7, null)).toBe('gespeichert');
    const l = await einteilungenLesen(p, MODUL, G);
    if (l.art !== 'gespeichert') throw new Error(l.art);
    const [alt, andere] = l.inhalt.einteilungen;
    const stand = standAus(OPTIONEN, alt, {});
    const geaendert = {
      ...stand,
      regeln: { ...stand.regeln, wer: 'ma' as const },
      personen: { ...stand.personen, mitarbeiter: { feld: 9, antworten: ['a'] } },
    };
    await einteilungenSpeichern(
      p,
      MODUL,
      G,
      { ...l.inhalt, einteilungen: [wertAus(geaendert, alt, 50), andere] },
      7,
      l.version,
    );
    const { inhalt } = JSON.parse(s.werte[0].value);
    expect(inhalt.oben).toBe(1);
    expect(inhalt.einteilungen[0]).toMatchObject({
      je: 2,
      gruppen: { '800': { ingruppe: 3 }, '801': { fuer: 'alle' } },
      regeln: { wer: 'ma', inregeln: 4 },
      personen: { mitarbeiter: { feld: 9, inma: 5 }, inpersonen: 6 },
      zweite: { inzweite: 7 },
    });
    expect(inhalt.einteilungen[1]).toMatchObject({ feld: 51, andere: 8 });
  });

  it('keine / gleich → unveraendert / veraltete Version → 409 / entfernen', async () => {
    const { s, p } = ablage();
    expect(await einteilungenLesen(p, MODUL, G)).toEqual({ art: 'keine' });
    const inhalt = einteilungenAus({ einteilungen: [MIN] })!;
    await einteilungenSpeichern(p, MODUL, G, inhalt, 7, null);
    expect(await einteilungenSpeichern(p, MODUL, G, inhalt, 7, 1)).toBe('unveraendert');
    await expect(
      einteilungenSpeichern(p, MODUL, G, { einteilungen: [] }, 7, null),
    ).rejects.toMatchObject({ status: 409 });
    expect(s.schreibvorgaenge).toHaveLength(1);
    await einteilungenEntfernen(p, MODUL, G);
    expect(s.werte).toHaveLength(0);
    await einteilungenEntfernen(p, MODUL, G);
  });

  it('unlesbar wird gemeldet und nicht überschrieben; 403 → keine; 503 wirft', async () => {
    const { s, p } = ablage();
    s.werte.push({
      id: 1,
      dataCategoryId: KAT,
      value: JSON.stringify({
        ...einteilungArt(G),
        version: 2,
        zeit: 'x',
        von: { personId: 1, name: '' },
        inhalt: { einteilungen: [{ ...MIN, regeln: { gross: 'xyz' } }] },
      }),
    });
    expect(await einteilungenLesen(p, MODUL, G)).toEqual({ art: 'unlesbar' });
    await expect(
      einteilungenSpeichern(p, MODUL, G, { einteilungen: [] }, 7, 2),
    ).rejects.toMatchObject({ status: 422 });
    expect(s.schreibvorgaenge).toEqual([]);
    s.lesenWirft = new Fehler(403);
    expect(await einteilungenLesen(p, MODUL, G)).toEqual({ art: 'keine' });
    s.lesenWirft = new Fehler(503);
    await expect(einteilungenLesen(p, MODUL, G)).rejects.toMatchObject({ status: 503 });
  });

  it('200 Personen, 8 Gruppen, 30 Blöcke, 100 Wünsche bleiben unter 10.000 Zeichen', async () => {
    const { s, p } = ablage();
    const nr = (i: number) => 100_000 + i;
    const wert = erste({
      gruppen: Object.fromEntries(
        Array.from({ length: 8 }, (_, i) => [String(8000 + i), { farbe: i, fuer: 'alle' }]),
      ),
      leiter: Array.from({ length: 16 }, (_, i) => nr(i)),
      zusammen: Array.from({ length: 30 }, (_, i) => [nr(i * 3), nr(i * 3 + 1), nr(i * 3 + 2)]),
      wuensche: Object.fromEntries(
        Array.from({ length: 100 }, (_, i) => [`${nr(i)}:12345:fff`, nr(199 - i)]),
      ),
    });
    await einteilungenSpeichern(p, MODUL, G, { einteilungen: [wert] }, 7, null);
    expect(s.werte[0].value.length).toBeLessThan(10_000);
  });
});
