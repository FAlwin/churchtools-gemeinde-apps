import { describe, expect, it } from 'vitest';
import {
  aenderungen,
  aenderungsZeilen,
  darfKalenderBearbeiten,
  endeVorBeginn,
  felderAusFenster,
  felderFehler,
  fensterFelder,
  graueFelderSatz,
  serienInfo,
  serienOptionen,
  standVonEvent,
  terminRechte,
  uebernommen,
  zusammenfuehren,
  type TerminFelder,
} from './terminAendern';

const ZEITZONE = 'Europe/Berlin';
// 14.02.2027, 10:00–11:30 Uhr Berlin (Winterzeit = UTC+1).
const ALT: TerminFelder = {
  titel: 'Gottesdienst',
  beginn: '2027-02-14T09:00:00Z',
  ende: '2027-02-14T10:30:00Z',
  kalender: 2,
};

describe('standVonEvent', () => {
  const ev = {
    name: 'Gottesdienst',
    startDate: ALT.beginn,
    endDate: ALT.ende,
    appointmentId: 77,
    calendar: { domainIdentifier: '2', title: 'Gottesdienste' },
  };
  it('liest Titel, Zeit, Kalender und Eintrag', () => {
    expect(standVonEvent(ev)).toEqual({ appointmentId: 77, felder: ALT });
  });
  it('ohne Kalendereintrag oder Kalender: null – dann gibt es nichts zu ändern', () => {
    expect(standVonEvent({ ...ev, appointmentId: undefined })).toBeNull();
    expect(standVonEvent({ ...ev, calendar: undefined })).toBeNull();
    expect(standVonEvent(null)).toBeNull();
  });
  it('ohne Ende gilt der Beginn', () => {
    expect(standVonEvent({ ...ev, endDate: undefined })?.felder.ende).toBe(ALT.beginn);
  });
});

describe('Fenster-Felder und zurück', () => {
  it('Ortszeit der Gemeinde, nicht UTC', () => {
    expect(fensterFelder(ALT, ZEITZONE)).toEqual({
      titel: 'Gottesdienst',
      tag: '2027-02-14',
      von: '10:00',
      bis: '11:30',
      kalender: 2,
    });
  });
  it('Rundreise ohne Änderung ergibt dieselben Zeitpunkte (auch in der Sommerzeit)', () => {
    for (const f of [
      ALT,
      { ...ALT, beginn: '2027-07-04T08:00:00Z', ende: '2027-07-04T09:30:00Z' },
    ]) {
      expect(felderAusFenster(fensterFelder(f, ZEITZONE), f, ZEITZONE)).toEqual(f);
    }
  });
  it('anderes Datum und andere Zeit', () => {
    const w = { ...fensterFelder(ALT, ZEITZONE), tag: '2027-02-15', von: '10:30', bis: '12:00' };
    expect(felderAusFenster(w, ALT, ZEITZONE)).toMatchObject({
      beginn: '2027-02-15T09:30:00Z',
      ende: '2027-02-15T11:00:00Z',
    });
  });
  it('ein Termin über Mitternacht behält seinen Tagesabstand zwischen Beginn und Ende', () => {
    const nacht = { ...ALT, beginn: '2027-02-14T21:00:00Z', ende: '2027-02-14T23:30:00Z' }; // 22:00 – 00:30 Uhr
    const w = { ...fensterFelder(nacht, ZEITZONE), tag: '2027-02-20' };
    expect(felderAusFenster(w, nacht, ZEITZONE)).toMatchObject({
      beginn: '2027-02-20T21:00:00Z',
      ende: '2027-02-20T23:30:00Z',
    });
    expect(w.bis).toBe('00:30');
  });
});

describe('Eingabe prüfen', () => {
  const w = fensterFelder(ALT, ZEITZONE);
  it('Titel, Datum, Zeiten', () => {
    expect(felderFehler(w)).toBeNull();
    expect(felderFehler({ ...w, titel: '  ' })).toMatch(/Titel/);
    expect(felderFehler({ ...w, tag: '' })).toMatch(/Datum/);
    expect(felderFehler({ ...w, von: '' })).toMatch(/Beginn und Ende/);
  });
  it('Ende vor Beginn', () => {
    expect(endeVorBeginn({ beginn: ALT.ende, ende: ALT.beginn })).toBe(true);
    expect(endeVorBeginn(ALT)).toBe(false);
  });
});

describe('aenderungen / zusammenfuehren / uebernommen', () => {
  it('erkennt Titel, Zeit und Kalender einzeln – Zeit auf die Minute', () => {
    expect(aenderungen(ALT, ALT)).toEqual({
      titel: false,
      zeit: false,
      kalender: false,
      irgendeine: false,
    });
    expect(aenderungen(ALT, { ...ALT, beginn: '2027-02-14T09:00:30Z' }).zeit).toBe(false);
    expect(aenderungen(ALT, { ...ALT, titel: ' Gottesdienst ' }).titel).toBe(false);
    expect(aenderungen(ALT, { ...ALT, ende: '2027-02-14T11:00:00Z' })).toMatchObject({
      zeit: true,
      titel: false,
      kalender: false,
    });
    expect(aenderungen(ALT, { ...ALT, kalender: 3 })).toMatchObject({
      kalender: true,
      irgendeine: true,
    });
  });

  it('nur geänderte Felder gewinnen – der Rest nimmt den frischen Wert', () => {
    const frisch = { ...ALT, titel: 'Fremd geändert', beginn: '2027-02-14T10:00:00Z', kalender: 5 };
    const gewollt = { ...ALT, ende: '2027-02-14T12:00:00Z' };
    expect(zusammenfuehren(ALT, frisch, gewollt)).toEqual({
      titel: 'Fremd geändert',
      beginn: '2027-02-14T10:00:00Z',
      ende: '2027-02-14T12:00:00Z',
      kalender: 5,
    });
  });

  it('übernommen: jedes der vier Felder zählt', () => {
    expect(uebernommen(ALT, ALT)).toBe(true);
    expect(uebernommen(ALT, { ...ALT, titel: 'x' })).toBe(false);
    expect(uebernommen(ALT, { ...ALT, beginn: '2027-02-14T09:01:00Z' })).toBe(false);
    expect(uebernommen(ALT, { ...ALT, ende: '2027-02-14T10:31:00Z' })).toBe(false);
    expect(uebernommen(ALT, { ...ALT, kalender: 9 })).toBe(false);
  });
});

describe('Rechte', () => {
  it('Kalenderrecht je Kalender; ohne Angabe oder Kalender: nein', () => {
    expect(darfKalenderBearbeiten([2, 3], 2)).toBe(true);
    expect(darfKalenderBearbeiten([2, 3], 4)).toBe(false);
    expect(darfKalenderBearbeiten(undefined, 2)).toBe(false);
    expect(darfKalenderBearbeiten([2], null)).toBe(false);
  });

  const q = { aenderbar: false, kalenderRecht: [2], kalender: 2, hatEintrag: true };
  it('nur Kalenderrecht: Stift und Felder, aber keine Infos', () => {
    expect(terminRechte(q)).toEqual({
      stift: true,
      felder: true,
      infos: false,
      verantwortlich: false,
    });
  });
  it('nur Termin-Admin (T1-Regel): Stift und Infos, Felder grau', () => {
    expect(terminRechte({ ...q, aenderbar: true, kalenderRecht: [] })).toEqual({
      stift: true,
      felder: false,
      infos: true,
      verantwortlich: false,
    });
  });
  it('beides: alles; keins: kein Stift', () => {
    expect(terminRechte({ ...q, aenderbar: true })).toEqual({
      stift: true,
      felder: true,
      infos: true,
      verantwortlich: false,
    });
    expect(terminRechte({ ...q, kalenderRecht: [] })).toEqual({
      stift: false,
      felder: false,
      infos: false,
      verantwortlich: false,
    });
  });
  it('Verantwortlich (T3c): Termin ändern UND Stammdaten – eins von beiden reicht nicht, ohne Angabe: nein', () => {
    const t = { ...q, aenderbar: true, stammdaten: true };
    expect(terminRechte(t).verantwortlich).toBe(true);
    expect(terminRechte({ ...t, stammdaten: false }).verantwortlich).toBe(false);
    expect(terminRechte({ ...t, stammdaten: undefined }).verantwortlich).toBe(false);
    // Stammdaten allein (Termin nicht ändern dürfen): ChurchTools lässt das Schreiben am Termin nicht zu.
    expect(terminRechte({ ...t, aenderbar: false }).verantwortlich).toBe(false);
  });
  it('Kalenderrecht für einen anderen Kalender zählt nicht; ohne Kalendereintrag sind die Felder grau', () => {
    expect(terminRechte({ ...q, kalenderRecht: [3] }).felder).toBe(false);
    expect(terminRechte({ ...q, hatEintrag: false })).toMatchObject({ stift: true, felder: false });
  });
  it('der Satz nennt den Kalender – oder, dass es keinen Eintrag gibt', () => {
    expect(graueFelderSatz(true, 'Gottesdienste')).toBe(
      'Titel, Zeit und Kalender darf nur ändern, wer den Kalender „Gottesdienste“ bearbeiten darf.',
    );
    expect(graueFelderSatz(false, 'Gottesdienste')).toMatch(/keinen Kalendereintrag/);
  });
});

describe('Rückfrage bei einer Serie', () => {
  const termine = ['2027-02-07', '2027-02-14', '2027-02-21', '2027-02-28'].map(
    (t) => `${t}T09:00:00Z`,
  );
  it('Anzahl, Zeitraum und „erster“ aus den berechneten Terminen', () => {
    expect(serienInfo(termine, false, ZEITZONE)).toEqual({
      erster: false,
      anzahl: 4,
      von: '2027-02-07',
      bis: '2027-02-28',
    });
    expect(serienInfo([], true, ZEITZONE)).toEqual({
      erster: true,
      anzahl: null,
      von: null,
      bis: null,
    });
  });

  it('drei Wahlmöglichkeiten, „Nur dieser Termin“ zuerst (Vorgabe); am ersten Termin fehlt „Dieser und alle folgenden“', () => {
    const mitte = serienOptionen('2027-02-14', serienInfo(termine, false, ZEITZONE));
    expect(mitte.map((o) => o.umfang)).toEqual(['diese', 'ab', 'serie']);
    expect(mitte[0].text).toBe('Der 14.02. wird aus der Serie herausgelöst.');
    expect(mitte[1].text).toBe('Die Serie wird geteilt, ab 14.02. gilt das Neue.');
    expect(mitte[2].text).toBe('Alle 4 Termine der Serie (07.02.–28.02.2027).');
    const erster = serienOptionen('2027-02-07', serienInfo(termine, true, ZEITZONE));
    expect(erster.map((o) => o.umfang)).toEqual(['diese', 'serie']);
  });

  it('ohne Termine der Serie: „Alle Termine der Serie.“', () => {
    expect(serienOptionen('2027-02-14', serienInfo([], false, ZEITZONE)).at(-1)?.text).toBe(
      'Alle Termine der Serie.',
    );
  });

  it('die Zeilen zeigen nur, was sich ändert', () => {
    const neu = { ...ALT, titel: 'Mit Abendmahl', beginn: '2027-02-14T09:30:00Z', kalender: 3 };
    expect(aenderungsZeilen(ALT, neu, ZEITZONE, (id) => `K${id}`)).toEqual([
      { label: 'Titel', alt: 'Gottesdienst', neu: 'Mit Abendmahl' },
      { label: 'Beginn', alt: '10:00 Uhr', neu: '10:30 Uhr' },
      { label: 'Kalender', alt: 'K2', neu: 'K3' },
    ]);
    expect(aenderungsZeilen(ALT, ALT, ZEITZONE, String)).toEqual([]);
  });
});
