import { describe, expect, it } from 'vitest';
import {
  austragenRueckfrage,
  loeschGrundText,
  loeschHinweisText,
  loeschStartText,
  loeschStichtag,
  loeschVorschlag,
  zuletztNachVorn,
} from './nachweisLoeschen';

const HEUTE = '2026-12-09';
const leer = { eingetragenAm: null, zuletzt: null, behalten: null };

describe('Stichtag (N5b) – das späteste von zuletzt dabei, eingetragen am, behalten', () => {
  it('ohne „eingetragen am“ kein Stichtag – auch nicht mit „zuletzt dabei“ (im Zweifel kein Vorschlag)', () => {
    expect(loeschStichtag(leer)).toBeNull();
    expect(
      loeschStichtag({ ...leer, zuletzt: { tag: '2020-01-01', veranstaltung: 'Freizeit' } }),
    ).toBeNull();
    expect(loeschVorschlag({ ...leer, behalten: '2020-01-01' }, HEUTE)).toBeNull();
  });

  it('nur eingetragen: der Eintrag', () => {
    expect(loeschStichtag({ ...leer, eingetragenAm: '2025-03-01' })).toEqual({
      art: 'eingetragen',
      tag: '2025-03-01',
    });
  });

  it('jeweils das späteste gewinnt – jede Reihenfolge', () => {
    const z = { tag: '2025-08-14', veranstaltung: 'Kinderfreizeit' };
    expect(
      loeschStichtag({ eingetragenAm: '2024-01-01', zuletzt: z, behalten: '2025-01-01' }),
    ).toEqual({
      art: 'zuletzt',
      ...z,
    });
    expect(
      loeschStichtag({ eingetragenAm: '2024-01-01', zuletzt: z, behalten: '2025-10-01' }),
    ).toEqual({ art: 'behalten', tag: '2025-10-01' });
    expect(
      loeschStichtag({ eingetragenAm: '2025-11-01', zuletzt: z, behalten: '2025-10-01' }),
    ).toEqual({ art: 'eingetragen', tag: '2025-11-01' });
  });

  it('gleicher Tag: zuletzt vor behalten vor eingetragen', () => {
    const t = '2025-05-05';
    expect(
      loeschStichtag({ eingetragenAm: t, zuletzt: { tag: t, veranstaltung: 'V' }, behalten: t })
        ?.art,
    ).toBe('zuletzt');
    expect(loeschStichtag({ eingetragenAm: t, zuletzt: null, behalten: t })?.art).toBe('behalten');
  });
});

describe('Vorschlag – genau ab 12 Monaten', () => {
  it('heute vor genau einem Jahr: Vorschlag; einen Tag später: keiner', () => {
    expect(loeschVorschlag({ ...leer, eingetragenAm: '2025-12-09' }, HEUTE)).not.toBeNull();
    expect(loeschVorschlag({ ...leer, eingetragenAm: '2025-12-10' }, HEUTE)).toBeNull();
  });

  it('„Behalten“ schiebt den Vorschlag um 12 Monate', () => {
    const p = { ...leer, eingetragenAm: '2020-01-01' };
    expect(loeschVorschlag(p, HEUTE)).not.toBeNull();
    expect(loeschVorschlag({ ...p, behalten: HEUTE }, HEUTE)).toBeNull();
    expect(loeschVorschlag({ ...p, behalten: HEUTE }, '2027-12-09')).toEqual({
      art: 'behalten',
      tag: HEUTE,
    });
  });

  it('eine Veranstaltung in den letzten 12 Monaten: kein Vorschlag', () => {
    const p = {
      eingetragenAm: '2020-01-01',
      zuletzt: { tag: '2026-08-01', veranstaltung: 'Zeltlager' },
      behalten: null,
    };
    expect(loeschVorschlag(p, HEUTE)).toBeNull();
  });
});

describe('„Zuletzt dabei“ nur nach vorn', () => {
  const a = { tag: '2026-08-01', veranstaltung: 'Zeltlager' };
  const b = { tag: '2025-08-01', veranstaltung: 'Freizeit' };
  it('später gewinnt, früher überschreibt nie, gleicher Tag lässt das Alte', () => {
    expect(zuletztNachVorn(null, b)).toBe(b);
    expect(zuletztNachVorn(b, a)).toBe(a);
    expect(zuletztNachVorn(a, b)).toBe(a);
    expect(zuletztNachVorn(a, { ...a, veranstaltung: 'Anders' })).toBe(a);
  });
});

describe('Texte wie im Entwurf n5b-loeschen-v1', () => {
  it('Grund, Hinweis, Startseite, Rückfrage', () => {
    expect(
      loeschGrundText({ art: 'zuletzt', tag: '2025-08-14', veranstaltung: 'Kinderfreizeit' }),
    ).toBe('zuletzt dabei: Kinderfreizeit, bis 14.08.2025');
    expect(loeschGrundText({ art: 'eingetragen', tag: '2025-03-02' })).toBe(
      'eingetragen am 02.03.2025, seitdem keine Veranstaltung',
    );
    expect(loeschHinweisText(2)).toMatch(/^2 Personen waren seit 12 Monaten/);
    expect(loeschHinweisText(1)).toMatch(/^1 Person war seit 12 Monaten/);
    expect(loeschStartText('Führungszeugnis', 2)).toBe(
      'Führungszeugnis: 2 Personen seit 12 Monaten ohne Einsatz – Angaben löschen?',
    );
    expect(austragenRueckfrage(true, 'Nachweis: FZ')).toContain('„Nachweis: FZ“');
    expect(austragenRueckfrage(false, 'X')).toMatch(/^Ihre Angaben/);
  });
});
