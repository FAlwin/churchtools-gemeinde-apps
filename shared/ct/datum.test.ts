import { describe, expect, it } from 'vitest';
import {
  datumText,
  monateBis,
  kachel,
  MONATE,
  MONATE_KURZ,
  tagMonatKurz,
  monatName,
  monatTitel,
  tagKurz,
  tagLang,
  tagMonat,
  tagPunkt,
  tageBis,
  alterAm,
  plusTage,
  tagPlusMonate,
  vorJahren,
} from './datum';

describe('Tage anzeigen', () => {
  it('Datum, kurzes Datum, Kachel und Monat', () => {
    expect(datumText('2026-11-14')).toBe('Sa, 14.11.2026');
    expect(tagKurz('2026-10-18')).toBe('So, 18.10.');
    expect(kachel('2026-11-04')).toEqual({ tag: '4', monat: 'NOV' });
    expect(kachel('2026-03-01')).toEqual({ tag: '1', monat: 'MÄR' });
    expect(monatTitel('2026-12-31')).toBe('Dezember 2026');
    expect(monatTitel(null)).toBe('Ohne Datum');
    expect(monatName('2026-11-08')).toBe('November');
    expect(monatName('2027-03-01')).toBe('März');
  });

  it('„TT.MM.“ an einer Stelle: tagMonat – auch aus einer Ortszeit, und Grundlage von tagKurz', () => {
    expect(tagMonat('2026-03-05')).toBe('05.03.');
    expect(tagMonat('2026-11-14T18:42')).toBe('14.11.');
    expect(tagKurz('2026-03-05')).toBe(`Do, ${tagMonat('2026-03-05')}`);
    expect(tagPunkt('2026-03-05')).toBe(`${tagMonat('2026-03-05')}2026`);
  });

  it('Tage bis – auch über die Zeitumstellung (Ende Oktober) genau', () => {
    expect(tageBis('2026-10-12', '2026-11-07')).toBe(26);
    expect(tageBis('2026-10-24', '2026-10-26')).toBe(2);
  });
});

describe('Monatsnamen – eine Quelle für alle Apps', () => {
  // So standen sie bis 14.10.2026 in vier Listen (datum, monate, Agenda, mapEvent) – die Anzeige bleibt gleich.
  const LANG =
    'Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split(' ');
  const KURZ = 'Jan Feb Mär Apr Mai Jun Jul Aug Sep Okt Nov Dez'.split(' ');
  const tag = (m: number) => `2027-${String(m + 1).padStart(2, '0')}-15`;

  it('lang und kurz, alle zwölf', () => {
    expect([...MONATE]).toEqual(LANG);
    expect([...MONATE_KURZ]).toEqual(KURZ);
  });

  it('monatName, monatTitel und die Datumskachel über alle zwölf Monate', () => {
    for (let m = 0; m < 12; m++) {
      expect(monatName(tag(m))).toBe(LANG[m]);
      expect(monatTitel(tag(m))).toBe(`${LANG[m]} 2027`);
      expect(kachel(tag(m)).monat).toBe(KURZ[m].toUpperCase());
    }
    expect(kachel('2027-03-01').monat).toBe('MÄR');
  });
});

describe('monateBis (Zauberstab E5-1)', () => {
  it('zählt nur den Monat, auch über den Jahreswechsel und rückwärts', () => {
    expect(monateBis('2026-11-30', '2026-11-01')).toBe(0);
    expect(monateBis('2026-10-31', '2026-11-01')).toBe(1);
    expect(monateBis('2026-11', '2027-01')).toBe(2);
    expect(monateBis('2027-01-15', '2026-11-15')).toBe(-2);
  });
});

describe('tagMonatKurz (E6-5a)', () => {
  it('wie die Termine der Musik-App: Tag zweistellig, Monat kurz', () => {
    expect(tagMonatKurz('2026-11-08')).toBe('08. Nov');
    expect(tagMonatKurz('2026-03-21')).toBe('21. Mär');
  });
});

describe('tagLang (Ablauf-Anzeige E6b-1)', () => {
  it('Wochentag und Monat ausgeschrieben, Tag ohne führende Null', () => {
    expect(tagLang('2026-11-01')).toBe('Sonntag, 1. November');
    expect(tagLang('2026-10-30')).toBe('Freitag, 30. Oktober');
  });
});

describe('vorJahren ist das Gegenstück zu alterAm', () => {
  it.each(['2027-09-30', '2026-12-28', '2028-03-01', '2027-01-01'])('am %s', (tag) => {
    for (const n of [1, 7, 10, 16, 18]) {
      expect(vorJahren(tag, n)).toBe(`${Number(tag.slice(0, 4)) - n}${tag.slice(4)}`);
      expect(alterAm(vorJahren(tag, n), tag)).toBe(n);
      expect(alterAm(plusTage(vorJahren(tag, n), 1), tag)).toBe(n - 1);
    }
  });
});

describe('tagPlusMonate', () => {
  it('derselbe Tag n Monate später – gibt es ihn nicht, der letzte Tag jenes Monats', () => {
    expect(tagPlusMonate('2026-12-16', 6)).toBe('2027-06-16');
    expect(tagPlusMonate('2026-08-31', 6)).toBe('2027-02-28');
    expect(tagPlusMonate('2026-08-31', 1)).toBe('2026-09-30');
  });

  it('Schaltjahr: 29.02. gibt es nur 2028', () => {
    expect(tagPlusMonate('2027-08-31', 6)).toBe('2028-02-29');
    expect(tagPlusMonate('2028-02-29', 12)).toBe('2029-02-28');
  });

  it('über den Jahreswechsel, auch mehrere Jahre', () => {
    expect(tagPlusMonate('2026-11-05', 2)).toBe('2027-01-05');
    expect(tagPlusMonate('2026-12-31', 14)).toBe('2028-02-29');
  });

  it('negativ: früher, mit demselben Rückfall auf den Monatsletzten', () => {
    expect(tagPlusMonate('2026-11-05', -3)).toBe('2026-08-05');
    expect(tagPlusMonate('2026-05-31', -3)).toBe('2026-02-28');
    expect(tagPlusMonate('2026-02-05', -3)).toBe('2025-11-05');
    expect(tagPlusMonate('2026-03-15', 0)).toBe('2026-03-15');
  });
});
