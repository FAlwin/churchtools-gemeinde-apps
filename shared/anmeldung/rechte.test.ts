import { describe, expect, it } from 'vitest';
import {
  darfAblaeufe,
  darfAnlegen,
  darfEinladen,
  darfEinrichten,
  darfVerschiebenUndLoeschen,
  siehtAnmeldungen,
} from './rechte';

/** Antworten wie gemessen (12.10.2026, Spike in „Technik“ und Admin). */
describe('Rechte (A3, #486)', () => {
  it('anlegen: nur mit der Art „Anmeldung“ in +create group, oder als Gruppen-Admin', () => {
    expect(darfAnlegen({ '+create group': [5] }, {}, 5)).toBe(true);
    expect(darfAnlegen({ '+create group': [1, 2, 3, 4] }, {}, 5)).toBe(false);
    expect(darfAnlegen({ '+create group': 0 }, {}, 5)).toBe(false);
    expect(darfAnlegen({ '+create group': 0 }, { 'administer groups': true }, 5)).toBe(true);
    expect(darfAnlegen(null, null, 5)).toBe(false);
  });
  it('einrichten braucht beides: Infos UND Grundeinstellungen (Status hängt daran)', () => {
    expect(
      darfEinrichten({ '+edit group infos': true, '+edit group basic settings': true }, {}),
    ).toBe(true);
    expect(darfEinrichten({ '+edit group infos': true }, {})).toBe(false);
    expect(darfEinrichten({ '+see persons': 3, '+edit group member fields': 3 }, {})).toBe(false);
    expect(darfEinrichten({}, { 'administer groups': true })).toBe(true);
  });
  it('verschieben und endgültig löschen: nur Gruppen-Admins – der Organisator mit allen Gruppenrechten nicht (gemessen 13.10.)', () => {
    const organisator = {
      'edit group': [129],
      'security level person': [1],
    };
    expect(darfVerschiebenUndLoeschen(organisator)).toBe(false);
    expect(darfVerschiebenUndLoeschen(null)).toBe(false);
    expect(darfVerschiebenUndLoeschen({ 'administer groups': true })).toBe(true);
  });
});

describe('siehtAnmeldungen (G3)', () => {
  it('Mitglieder UND ihre Felder ab Stufe 1, oder Gruppen-Admin – im Zweifel nein', () => {
    const alles = { '+see persons': 3, '+see group member fields': 3 };
    expect(siehtAnmeldungen(alles, {})).toBe(true);
    expect(siehtAnmeldungen({ '+see persons': 1, '+see group member fields': 1 }, {})).toBe(true);
    expect(siehtAnmeldungen({ ...alles, '+see persons': 0 }, {})).toBe(false);
    expect(siehtAnmeldungen({ ...alles, '+see group member fields': 0 }, {})).toBe(false);
    expect(siehtAnmeldungen({ '+edit group basic settings': true }, {})).toBe(false);
    expect(siehtAnmeldungen(null, null)).toBe(false);
    // Beim Admin steht dort 0 (gemessen M11) – für ihn zählt „Gruppen verwalten“.
    expect(siehtAnmeldungen({ '+see persons': 0 }, { 'administer groups': true })).toBe(true);
  });
});

describe('darfAblaeufe (A9-1)', () => {
  it('Recht „Routinen verwalten“ in der Veranstaltung oder Gruppen-Admin – sonst nicht', () => {
    expect(darfAblaeufe({ '+admin routines': true }, {})).toBe(true);
    expect(darfAblaeufe({ '+admin routines': false }, { 'administer groups': true })).toBe(true);
    // Gemessen 24.10.2026: Leitung der Anmeldegruppe ohne das Recht → 403 beim Anlegen.
    expect(darfAblaeufe({ '+admin routines': false, '+edit group infos': true }, {})).toBe(false);
    expect(darfAblaeufe(null, null)).toBe(false);
  });
});

describe('darfEinladen (L5, E117)', () => {
  it('das gruppeninterne Recht `+invite person` genügt, oder global `invite persons`', () => {
    expect(darfEinladen({ '+invite person': true }, {})).toBe(true);
    expect(darfEinladen({}, { 'invite persons': true })).toBe(true);
  });
  it('nur ein ausdrückliches true zählt – nichts raten', () => {
    expect(darfEinladen({ '+invite person': false }, { 'invite persons': false })).toBe(false);
    expect(darfEinladen({ '+invite person': 'true' }, { 'invite persons': 1 })).toBe(false);
    expect(darfEinladen({ '+edit group infos': true }, {})).toBe(false);
    expect(darfEinladen(null, undefined)).toBe(false);
  });
});
