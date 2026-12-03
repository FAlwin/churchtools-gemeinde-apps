import { describe, expect, it } from 'vitest';
import {
  ersterDerSerie,
  nochInSerie,
  serienWeg,
  teilRumpf,
  terminRumpf,
  terminSperre,
  verschoben,
  type TerminRoh,
} from './terminSerie';

/** Die Regeln für Kalendertermine und Serien (seit Dienstplaner T3a gemeinsam mit den Protokollen). */
const ZEITZONE = 'Europe/Berlin';
const SERIE: TerminRoh = {
  title: 'Gottesdienst',
  description: 'Infos',
  startDate: '2027-02-07T09:00:00Z',
  endDate: '2027-02-07T10:30:00Z',
  repeatId: 7,
  repeatFrequency: 1,
  repeatUntil: '2027-02-28',
  exceptions: [],
  additionals: [],
};
const NEU = { titel: 'Neu', beginn: '2027-02-14T10:00:00Z', ende: '2027-02-14T11:00:00Z' };

describe('serienWeg', () => {
  it('ohne Änderung kein Weg', () => {
    expect(serienWeg({ titel: false, zeit: false }, 'diese', false)).toBeNull();
    expect(serienWeg({ titel: false, zeit: false, kalender: false }, 'serie', false)).toBeNull();
  });
  it('nur der Kalender ändert sich: auch das braucht einen Weg', () => {
    expect(serienWeg({ titel: false, zeit: false, kalender: true }, 'diese', false)).toBe(
      'teilen-diese',
    );
  });
  it('nur diese → teilen; ab dieser → teilen, am ersten Termin die ganze Serie; „serie“ immer die ganze', () => {
    const a = { titel: true, zeit: false };
    expect(serienWeg(a, 'diese', true)).toBe('teilen-diese');
    expect(serienWeg(a, 'ab', false)).toBe('teilen-ab');
    expect(serienWeg(a, 'ab', true)).toBe('serie');
    expect(serienWeg(a, 'serie', false)).toBe('serie');
  });
});

describe('Rumpf', () => {
  it('terminRumpf: alles wie gelesen, nur Titel und Zeit neu', () => {
    expect(terminRumpf(SERIE, NEU)).toMatchObject({
      title: 'Neu',
      description: 'Infos',
      repeatId: 7,
      startDate: NEU.beginn,
      endDate: NEU.ende,
      isInternal: false,
    });
  });
  it('teilRumpf „nur diese“: Einzeltermin mit splitDate; „ab dieser“: Serie bleibt', () => {
    expect(teilRumpf(SERIE, NEU, 'diese', '2027-02-14')).toMatchObject({
      repeatId: 0,
      splitDate: '2027-02-14',
      splitUntilEnd: false,
    });
    expect(teilRumpf(SERIE, NEU, 'ab', '2027-02-14')).toMatchObject({
      repeatId: 7,
      splitUntilEnd: true,
    });
  });
});

describe('Serien-Fragen', () => {
  it('Sperre: Anmeldung vor Serie', () => {
    expect(terminSperre({ ...SERIE, signup: {} })).toBe('anmeldung');
    expect(terminSperre(SERIE)).toBe('serie');
    expect(terminSperre({ ...SERIE, repeatId: 0 })).toBeNull();
  });
  it('erster Termin, noch in der Serie', () => {
    expect(ersterDerSerie(SERIE, '2027-02-07T09:00:00Z', ZEITZONE)).toBe(true);
    expect(ersterDerSerie(SERIE, '2027-02-14T09:00:00Z', ZEITZONE)).toBe(false);
    expect(nochInSerie(SERIE, '2027-02-14', ZEITZONE)).toBe(true);
    expect(
      nochInSerie({ ...SERIE, exceptions: [{ date: '2027-02-14' }] }, '2027-02-14', ZEITZONE),
    ).toBe(false);
  });
  it('verschoben: gleich viele Tage weiter, neue Uhrzeit und Dauer', () => {
    // Der 14.02. rückt auf 15.02. 11:00 Uhr (10:00Z) und dauert eine Stunde – der 21.02. folgt auf den 22.02.
    expect(
      verschoben(
        '2027-02-21T09:00:00Z',
        {
          alt: '2027-02-14T09:00:00Z',
          neu: { beginn: '2027-02-15T10:00:00Z', ende: '2027-02-15T11:00:00Z' },
        },
        ZEITZONE,
      ),
    ).toEqual({ beginn: '2027-02-22T10:00:00Z', ende: '2027-02-22T11:00:00Z' });
  });
});
