import { describe, expect, it } from 'vitest';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import type { OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { OHNE_EIGENEN_TEXT } from '@shared/anmeldung/ablaeufe';
import type { AblaufStand } from './ablaeufe';
import { schritteBisZurFreigabe } from './schritte';
import {
  ersterOffener,
  mailsUndDatenschutzFertig,
  vorbereitenSchritte,
  type VorbereitenStand,
} from './vorbereitenSchritte';

const ZONE = 'Europe/Berlin';
const TERMIN = { beginn: '2026-11-15T10:00', ende: null, ort: 'Gemeindehaus', terminId: 1 };
const AB = '2026-10-01T22:00:00Z';

const einfach = neueEinstellungen('einfach');
const kostenlos = (x: Partial<OeffentlicheEinstellungen> = {}): OeffentlicheEinstellungen => ({
  ...einfach,
  ...x,
});
const kostet = (iban: string): OeffentlicheEinstellungen => ({
  ...einfach,
  termin: TERMIN,
  preis: { ...einfach.preis, grundpreis: { ...einfach.preis.grundpreis, betragCent: 1000 } },
  bezahlung: { ...einfach.bezahlung, iban },
});

const ablauf = (x: Partial<AblaufStand> = {}): AblaufStand => ({
  platz: true,
  warte: true,
  standardMail: false,
  absender: null,
  absenderId: null,
  eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
  qr: false,
  loeschDatum: '2027-02-15',
  anmeldeschluss: null,
  erinnerungen: [],
  zweite: null,
  vorlage: null,
  ...x,
});

const stand = (x: Partial<VorbereitenStand> = {}): VorbereitenStand => ({
  e: kostenlos({ termin: TERMIN }),
  a: { ab: AB, bis: null, maxPlaetze: null },
  zeitzone: ZONE,
  entwurf: true,
  ablauf: null,
  anfragen: false,
  hinweise: null,
  ...x,
});

const fertig = (s: VorbereitenStand) =>
  Object.fromEntries(vorbereitenSchritte(s).map((x) => [x.id, x.fertig]));

describe('Schritte von „Vorbereiten“ (A4): erledigt', () => {
  it('fünf Schritte in fester Reihenfolge', () => {
    expect(vorbereitenSchritte(stand()).map((x) => x.titel)).toEqual([
      'Was & wann',
      'Formular',
      'Preis & Bezahlen',
      'Mails & Datenschutz',
      'Prüfen & Freigeben',
    ]);
  });

  it('1 Was & wann: erst mit Termin UND Anmeldebeginn – dieselbe Regel wie das Band „Nächster Schritt“', () => {
    for (const [e, ab] of [
      [kostenlos({ termin: TERMIN }), AB],
      [kostenlos({ termin: TERMIN }), null],
      [kostenlos({ termin: null }), AB],
      [kostenlos({ termin: null }), null],
    ] as const) {
      const roh = schritteBisZurFreigabe(e, { ab, bis: null }, ZONE);
      const soll =
        roh.find((x) => x.id === 'termin')!.fertig && roh.find((x) => x.id === 'anmeldung')!.fertig;
      expect(fertig(stand({ e, a: { ab, bis: null, maxPlaetze: null } })).wann).toBe(soll);
    }
    expect(fertig(stand()).wann).toBe(true);
    expect(fertig(stand({ e: kostenlos({ termin: null }) })).wann).toBe(false);
    expect(fertig(stand({ a: { ab: null, bis: null, maxPlaetze: null } })).wann).toBe(false);
  });

  it('1 Was & wann: die Zeile nennt Termin, Anmeldung und Plätze – oder was fehlt', () => {
    const [voll] = vorbereitenSchritte(
      stand({ a: { ab: AB, bis: '2026-11-10T22:00:00Z', maxPlaetze: 20 } }),
    );
    expect(voll.summe).toMatch(/Gemeindehaus/);
    expect(voll.summe).toMatch(/Anmeldung ab .*02\.10\.2026.* bis .*10\.11\.2026/);
    expect(voll.summe).toMatch(/20 Plätze/);
    const [leer] = vorbereitenSchritte(
      stand({ e: kostenlos({ termin: null }), a: { ab: null, bis: null, maxPlaetze: null } }),
    );
    expect(leer.summe).toBe('noch kein Termin · Anmeldung Beginn fehlt');
  });

  it('2 Formular: gilt immer als erledigt (feste Felder), wie im Band', () => {
    expect(fertig(stand()).formular).toBe(true);
  });

  it('3 Preis & Bezahlen: kostenlos erledigt; mit Preis erst mit Bankverbindung', () => {
    expect(fertig(stand()).preis).toBe(true);
    expect(fertig(stand({ e: kostet('') })).preis).toBe(false);
    expect(fertig(stand({ e: kostet('DE02120300000000202051') })).preis).toBe(true);
    expect(vorbereitenSchritte(stand())[2].summe).toBe('kostenlos – keine Bezahlung nötig');
    expect(vorbereitenSchritte(stand({ e: kostet('') }))[2].summe).toMatch(/fehlt/);
  });

  it('4 Mails & Datenschutz im Entwurf: nichts einzurichten – nur ohne Termin gibt es kein Löschdatum', () => {
    expect(fertig(stand()).mails).toBe(true);
    expect(fertig(stand({ e: kostenlos({ termin: null }) })).mails).toBe(false);
  });

  it('4 Mails & Datenschutz freigegeben: beide Mails und das Löschdatum in ChurchTools', () => {
    const frei = (x: Partial<VorbereitenStand>) => fertig(stand({ entwurf: false, ...x })).mails;
    expect(frei({ ablauf: ablauf() })).toBe(true);
    // Zweige einzeln: lädt noch, ließ sich nicht lesen, eine der Mails fehlt, Datum fehlt, Datum erreicht aber nicht eingetragen.
    expect(frei({ ablauf: null })).toBe(false);
    expect(frei({ ablauf: 'fehler' })).toBe(false);
    expect(frei({ ablauf: ablauf({ platz: false }) })).toBe(false);
    expect(frei({ ablauf: ablauf({ warte: false }) })).toBe(false);
    expect(frei({ ablauf: ablauf({ loeschDatum: null }) })).toBe(false);
    expect(frei({ ablauf: ablauf({ loeschenOffen: '2026-12-01' }) })).toBe(false);
    // Ohne Termin wird nicht gelöscht – das ist kein Mangel.
    expect(frei({ e: kostenlos({ termin: null }), ablauf: ablauf({ loeschDatum: null }) })).toBe(
      true,
    );
    expect(mailsUndDatenschutzFertig({ termin: TERMIN }, false, ablauf(), false)).toBe(true);
    // H3: Bestätigt die Leitung jede Anmeldung, gehört „Anfrage“ dazu.
    expect(frei({ ablauf: ablauf(), anfragen: true })).toBe(false);
    expect(frei({ ablauf: ablauf({ anfrage: true }), anfragen: true })).toBe(true);
  });

  it('5 Prüfen & Freigeben: im Entwurf nie erledigt; danach, wenn die Nachprüfung nichts findet', () => {
    expect(fertig(stand({ hinweise: 0 })).pruefen).toBe(false);
    const frei = (hinweise: number | null) => fertig(stand({ entwurf: false, hinweise })).pruefen;
    expect(frei(0)).toBe(true);
    expect(frei(2)).toBe(false);
    expect(frei(null)).toBe(false);
  });

  it('5 Prüfen & Freigeben: die Zeile nennt die Zahl der Hinweise', () => {
    const zeile = (hinweise: number | null) =>
      vorbereitenSchritte(stand({ entwurf: false, hinweise }))[4].summe;
    expect(zeile(0)).toBe('Alles in Ordnung');
    expect(zeile(1)).toBe('1 Hinweis bei der Nachprüfung');
    expect(zeile(3)).toBe('3 Hinweise bei der Nachprüfung');
    expect(zeile(null)).toBe('Wird geprüft …');
  });

  it('4 Mails: nennt „Anfrage“ nur, wenn die Leitung jede Anmeldung bestätigt (H3)', () => {
    const zeile = (x: Partial<AblaufStand>, anfragen: boolean) =>
      vorbereitenSchritte(stand({ entwurf: false, ablauf: ablauf(x), anfragen }))[3].summe;
    expect(zeile({}, false)).toMatch(/^Bestätigung und Warteliste ·/);
    expect(zeile({ anfrage: true }, true)).toMatch(/^Anfrage, Bestätigung und Warteliste ·/);
    // Ausgeschaltet bleibt der Ablauf für offene Anfragen da – neue Anmeldungen bekommen gleich die Bestätigung.
    expect(zeile({ anfrage: true }, false)).toMatch(/^Bestätigung und Warteliste ·/);
    expect(zeile({}, true)).toMatch(/^Mails noch nicht eingerichtet/);
  });

  it('ersterOffener: der erste nicht erledigte; sind alle erledigt, der letzte', () => {
    expect(ersterOffener(vorbereitenSchritte(stand({ e: kostenlos({ termin: null }) })))).toBe(
      'wann',
    );
    expect(ersterOffener(vorbereitenSchritte(stand({ e: kostet('') })))).toBe('preis');
    expect(ersterOffener(vorbereitenSchritte(stand()))).toBe('pruefen');
    expect(
      ersterOffener(vorbereitenSchritte(stand({ entwurf: false, ablauf: ablauf(), hinweise: 0 }))),
    ).toBe('pruefen');
  });
});
