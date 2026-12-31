// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { OHNE_EIGENEN_TEXT } from '@shared/anmeldung/ablaeufe';
import type { AblaufStand } from './ablaeufe';
import { anfrageMailAn } from './useBestaetigung';
import { MailsKarte } from './VorbereitenKarten';

/** Karte „Mails“, wenn die Leitung jede Anmeldung bestätigt (H3) – und wann „Anfrage eingegangen“ überhaupt kommt. */
const STAND: AblaufStand = {
  platz: true,
  warte: true,
  standardMail: false,
  absender: 'Anna Leitung',
  absenderId: 7,
  eigen: { platz: OHNE_EIGENEN_TEXT, warte: OHNE_EIGENEN_TEXT, erinnerung: OHNE_EIGENEN_TEXT },
  qr: false,
  loeschDatum: null,
  anmeldeschluss: null,
  erinnerungen: [],
  zweite: null,
  vorlage: null,
};
const MIT: AblaufStand = {
  ...STAND,
  anfrage: true,
  eigen: { ...STAND.eigen, anfrage: { ...OHNE_EIGENEN_TEXT, absatz: 'Wir rufen an.' } },
};
const karte = (stand: AblaufStand) =>
  render(<MailsKarte stand={stand} kostet heute="2026-11-04" />).container.textContent ?? '';

describe('MailsKarte', () => {
  it('erst die Anfrage, die Bestätigung nach dem Bestätigen', () => {
    expect(karte(MIT)).toMatch(
      /Nach dem Anmelden✓ „Anfrage eingegangen“ mit Link.*Nach dem Bestätigen✓ Bestätigung mit Betrag/,
    );
    expect(karte(MIT)).toMatch(/Eigener TextAnfrage$/);
  });

  it('ohne wie bisher', () => {
    expect(karte(STAND)).toMatch(/Nach dem Anmelden✓ Bestätigung mit Betrag/);
    expect(karte(STAND)).not.toMatch(/Anfrage|Nach dem Bestätigen/);
  });
});

describe('anfrageMailAn', () => {
  it('sagt der Ablauf; wer ihn nicht lesen darf, für den gilt der Stand der Bestätigung', () => {
    expect(anfrageMailAn(MIT, true)).toBe(true);
    expect(anfrageMailAn(STAND, true)).toBe(false);
    expect(anfrageMailAn(null, true)).toBe(false);
    expect([anfrageMailAn('fehler', true), anfrageMailAn('fehler', false)]).toEqual([true, false]);
  });
});
