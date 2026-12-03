import { describe, expect, it } from 'vitest';
import { nachbau } from './einteilen.testutil';
import {
  ABSAGE_LOESCHEN_SATZ,
  absageKnopf,
  absageMailSatz,
  absageMeldung,
  absageStand,
  absageTitel,
  mailEmpfaenger,
  mailGeht,
} from './terminAbsagen';
import type { RohPlatz, RohTermin } from './termine';

/**
 * Die Plätze kommen aus dem Nachbau von ChurchTools (`nachbau`, wie `GET /events/{id}?include=eventServices` sie liefert) –
 * nicht aus handgeschriebenen Literalen: Zugesagt, nur angefragt, freier Name (Gast) und ganz frei stehen so da wie dort.
 */
const PLAETZE: RohPlatz[] = [
  { id: 1, serviceId: 6, index: null, personId: 1, name: 'Alwin', isAccepted: true },
  { id: 2, serviceId: 9, index: 1, personId: 19, name: 'Spike', isAccepted: false },
  { id: 3, serviceId: 9, index: 2, personId: null, name: 'Gast Müller', isAccepted: false },
  { id: 4, serviceId: 7, index: null, personId: null, name: null, isAccepted: false },
];
const lies = async (plaetze: RohPlatz[]): Promise<RohTermin> => nachbau(plaetze).port.termin(12);

describe('mailEmpfaenger', () => {
  it('zählt Zugesagte UND Angefragte, nicht Gäste und freie Plätze (gemessen 02.12.2026, § 8)', async () => {
    expect(mailEmpfaenger((await lies(PLAETZE)).eventServices)).toBe(2);
  });
  it('nach einem „Absagen“ des Platzes durch die Person zählt der leere Platz nicht mehr', async () => {
    const { port } = nachbau(PLAETZE);
    await port.schreibe('/events/12/servicerequests/2/decline', { method: 'POST', json: null });
    expect(mailEmpfaenger((await port.termin(12)).eventServices)).toBe(1);
  });
  it('eine Person auf zwei Plätzen bekommt eine Mail', () => {
    const doppelt = [
      PLAETZE[0],
      { ...PLAETZE[0], id: 9, serviceId: 9, index: null },
    ] satisfies RohPlatz[];
    expect(mailEmpfaenger(doppelt)).toBe(1);
  });
  it('ungültige Plätze zählen nicht', () => {
    expect(mailEmpfaenger([{ ...PLAETZE[0], isValid: false }])).toBe(0);
  });
  it('ohne Plätze 0', () => {
    expect(mailEmpfaenger(null)).toBe(0);
    expect(mailEmpfaenger(undefined)).toBe(0);
    expect(mailEmpfaenger([])).toBe(0);
  });
});

describe('absageStand und mailGeht', () => {
  it('liest „schon abgesagt“ und die Zahl', async () => {
    const roh = await lies(PLAETZE);
    expect(absageStand(roh)).toEqual({ abgesagt: false, empfaenger: 2 });
    expect(absageStand({ ...roh, isCanceled: true })).toEqual({ abgesagt: true, empfaenger: 2 });
  });
  it('Mail geht nur mit Haken, ohne frühere Absage und mit Empfängern', () => {
    expect(mailGeht({ abgesagt: false, empfaenger: 2 }, true)).toBe(true);
    expect(mailGeht({ abgesagt: false, empfaenger: 2 }, false)).toBe(false);
    expect(mailGeht({ abgesagt: true, empfaenger: 2 }, true)).toBe(false);
    expect(mailGeht({ abgesagt: false, empfaenger: 0 }, true)).toBe(false);
  });
});

describe('Sätze', () => {
  const q = { titel: 'Gottesdienst', tag: '2027-02-14' };
  it('Mail an mehrere, an eine Person', () => {
    expect(
      absageMailSatz({ ...q, stand: { abgesagt: false, empfaenger: 3 }, informieren: true }),
    ).toBe('3 eingeteilte Personen bekommen die Mail „Absage von Gottesdienst am 14.02.2027“.');
    expect(
      absageMailSatz({ ...q, stand: { abgesagt: false, empfaenger: 1 }, informieren: true }),
    ).toBe('Eine eingeteilte Person bekommt die Mail „Absage von Gottesdienst am 14.02.2027“.');
  });
  it('ohne Haken, ohne Eingeteilte, schon abgesagt', () => {
    expect(
      absageMailSatz({ ...q, stand: { abgesagt: false, empfaenger: 3 }, informieren: false }),
    ).toBe('Es geht keine Mail raus.');
    expect(
      absageMailSatz({ ...q, stand: { abgesagt: false, empfaenger: 0 }, informieren: true }),
    ).toBe('Niemand ist eingeteilt – es geht keine Mail raus.');
    expect(
      absageMailSatz({ ...q, stand: { abgesagt: true, empfaenger: 3 }, informieren: true }),
    ).toBe('Dieser Termin ist schon abgesagt – es geht keine Mail raus.');
  });
  it('Titel, Knopf, Löschen-Satz, Meldung', () => {
    expect(absageTitel('2027-02-14')).toBe('Termin am 14.02. absagen');
    expect(absageKnopf(false)).toBe('Absagen');
    expect(absageKnopf(true)).toBe('Absagen und löschen');
    expect(ABSAGE_LOESCHEN_SATZ).toContain('Der Eintrag im Kalender bleibt');
    expect(absageMeldung('2027-02-14', 0, false)).toBe('Termin am 14.02. abgesagt');
    expect(absageMeldung('2027-02-14', 1, false)).toBe(
      'Termin am 14.02. abgesagt – 1 Mail verschickt',
    );
    expect(absageMeldung('2027-02-14', 3, true)).toBe(
      'Termin am 14.02. abgesagt und gelöscht – 3 Mails verschickt',
    );
  });
});
