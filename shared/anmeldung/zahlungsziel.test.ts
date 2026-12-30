import { describe, expect, it } from 'vitest';
import { STANDARD_BEZAHLUNG, type Bezahlung } from './bezahlung';
import { bezahlungSchema } from './bezahlungSchema';
import {
  fristAmProblem,
  fristAn,
  fristText,
  ohneFristAm,
  schlussTag,
  ueberweisenAbsatz,
  ueberweisenNachBestaetigung,
  ueberweisenSatz,
} from './zahlungsziel';

const tage = (n: number): Bezahlung => ({ ...STANDARD_BEZAHLUNG, fristTage: n });
const datum = (fristAm: string): Bezahlung => ({ ...STANDARD_BEZAHLUNG, fristTage: 0, fristAm });

describe('Festes Zahlungsziel gegen den Anmeldeschluss', () => {
  it('am selben Tag oder danach passt, davor nicht – der Satz nennt beide Tage', () => {
    expect(fristAmProblem(datum('2027-05-01'), '2027-05-01')).toBeNull();
    expect(fristAmProblem(datum('2027-05-02'), '2027-05-01')).toBeNull();
    expect(fristAmProblem(datum('2027-04-30'), '2027-05-01')).toMatch(
      /30\.04\.2027.*vor dem Anmeldeschluss.*01\.05\.2027/,
    );
  });

  it('ohne Anmeldeschluss gibt es kein festes Datum; Tage gehen immer', () => {
    expect(fristAmProblem(datum('2027-05-01'), null)).toMatch(/nur mit Anmeldeschluss/);
    expect(fristAmProblem(tage(14), null)).toBeNull();
    expect(fristAmProblem(tage(0), null)).toBeNull();
  });

  it('der Anmeldeschluss zählt als Tag in der Zeitzone der Gemeinde', () => {
    // 30.04. 22:30 UTC ist in Berlin schon der 1. Mai.
    expect(schlussTag('2027-04-30T22:30:00Z', 'Europe/Berlin')).toBe('2027-05-01');
    expect(schlussTag(null, 'Europe/Berlin')).toBeNull();
  });
});

describe('Wortlaut', () => {
  it('Karte', () => {
    expect(fristText(tage(0))).toBe('keine');
    expect(fristText(tage(14))).toBe('14 Tage nach der Anmeldung');
    expect(fristText(datum('2027-05-01'))).toMatch(/^bis .*01\.05\.2027$/);
  });

  it('an einem bestimmten Tag: bis zum Datum, am Tag selbst noch, danach „gleich“', () => {
    expect(fristAn(datum('2027-05-01'), '2027-04-01')).toBe(' bis zum 01.05.2027');
    expect(fristAn(datum('2027-05-01'), '2027-05-01')).toBe(' bis zum 01.05.2027');
    expect(fristAn(datum('2027-05-01'), '2027-05-02')).toBe(' gleich');
    expect(fristAn(tage(14), '2027-05-02')).toBe('');
  });

  it('„Deine Anmeldung“: nach dem Datum bleibt es stehen, „gleich“ gilt nur, wenn noch nicht überwiesen ist', () => {
    const start = 'Bitte überweise den Betrag aus deiner Anmeldung';
    expect(ueberweisenSatz(datum('2027-05-01'), '2027-05-01')).toBe(`${start} bis zum 01.05.2027.`);
    expect(ueberweisenSatz(datum('2027-05-01'), '2027-05-02')).toBe(
      `${start} bis zum 01.05.2027. Hast du noch nicht überwiesen, dann bitte gleich.`,
    );
    expect(ueberweisenSatz(tage(14), '2027-05-02')).toBe(
      `${start} bis 14 Tage nach der Anmeldung.`,
    );
    expect(ueberweisenSatz(tage(0), '2027-05-02')).toBe(`${start}.`);
  });

  it('„Deine Anmeldung“, wenn die Leitung bestätigt (H3): nie ohne die Bedingung', () => {
    const start = 'Bitte überweise erst, wenn die Bestätigung da ist';
    expect(ueberweisenNachBestaetigung(tage(14), '2027-05-02')).toBe(
      `${start}, dann innerhalb von 14 Tagen.`,
    );
    expect(ueberweisenNachBestaetigung(datum('2027-05-01'), '2027-05-01')).toBe(
      `${start}, dann bis zum 01.05.2027.`,
    );
    expect(ueberweisenNachBestaetigung(datum('2027-05-01'), '2027-05-02')).toBe(
      `${start}, dann gleich.`,
    );
    expect(ueberweisenNachBestaetigung(tage(0), '2027-05-02')).toBe(`${start}.`);
  });

  it('automatische Bestätigung: Datum mit dem Satz für Nachrücker; Tage und keine Frist wie bisher', () => {
    expect(ueberweisenAbsatz(datum('2027-05-01'))).toBe(
      '<p>Bitte überweise ihn bis zum 01.05.2027 an:<br>§bank§</p><p>Ist dieser Tag schon vorbei, überweise bitte gleich.</p>',
    );
    expect(ueberweisenAbsatz(tage(14))).toBe(
      '<p>Bitte überweise ihn innerhalb von 14 Tagen an:<br>§bank§</p>',
    );
    expect(ueberweisenAbsatz(tage(0))).toBe('<p>Bitte überweise ihn an:<br>§bank§</p>');
  });
});

describe('Speichern und Weitergeben', () => {
  it('Kopie und Vorlage: ohne Datum, mit der üblichen Frist statt der 0; Tage bleiben', () => {
    const ohne = ohneFristAm(datum('2027-05-01'));
    expect('fristAm' in ohne).toBe(false);
    expect(ohne.fristTage).toBe(STANDARD_BEZAHLUNG.fristTage);
    expect(ohneFristAm(tage(30))).toEqual(tage(30));
  });

  it('Schema: Datum bleibt beim Lesen erhalten, eine kaputte Angabe zählt als keine, alte Einstellungen bleiben gleich', () => {
    expect(bezahlungSchema.parse(datum('2027-05-01'))).toEqual(datum('2027-05-01'));
    expect(bezahlungSchema.parse(datum('irgendwann')).fristAm).toBeUndefined();
    expect(bezahlungSchema.parse(tage(14))).toEqual(tage(14));
    expect(bezahlungSchema.parse(undefined)).toEqual(STANDARD_BEZAHLUNG);
  });
});
