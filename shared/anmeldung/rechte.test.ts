import { describe, expect, it } from 'vitest';
import {
  darfAblaeufe,
  darfAnlegen,
  darfBearbeiten,
  darfEinladen,
  darfEinrichten,
  darfVerschiebenUndLoeschen,
  siehtAnmeldungenDerGruppe,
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

describe('darfBearbeiten (Mitarbeiter, 31.12.2026)', () => {
  // Die Rechte eines Mitarbeiters, wie `/permissions/internal/groups/{id}` sie meldete (A2, 12.10.2026).
  const mitarbeiter = {
    '+see persons': 3,
    '+edit group member fields': 3,
    '+edit groupmemberstatus': true,
    '+add person': true,
    '+remove from group': true,
    '+edit group infos': false,
    '+edit group basic settings': false,
  };
  it('Mitarbeiter: bearbeiten ja, einrichten nein', () => {
    expect([darfBearbeiten(mitarbeiter, {}), darfEinrichten(mitarbeiter, {})]).toEqual([
      true,
      false,
    ]);
  });
  it('der andere Name für „Gruppenmitgliedschaften bearbeiten“ zählt genauso', () => {
    const { '+edit groupmemberstatus': _weg, ...ohne } = mitarbeiter;
    expect(darfBearbeiten(ohne, {})).toBe(false);
    expect(darfBearbeiten({ ...ohne, '+edit basic group memberships': true }, {})).toBe(true);
  });
  it.each([
    '+see persons',
    '+edit group member fields',
    '+edit groupmemberstatus',
    '+add person',
    '+remove from group',
  ])('ohne %s nicht – halbe Rechte ließen eine Absage halb stehen', (recht) => {
    expect(darfBearbeiten({ ...mitarbeiter, [recht]: 0 }, {})).toBe(false);
  });
  it('Felder nur bis Stufe 2: nein – Kontakt und Unterschrift liegen auf Stufe 3', () => {
    expect(darfBearbeiten({ ...mitarbeiter, '+edit group member fields': 2 }, {})).toBe(false);
  });
  it('wer einrichten darf oder Gruppen verwaltet, darf immer; ohne Angaben niemand', () => {
    expect(
      darfBearbeiten({ '+edit group infos': true, '+edit group basic settings': true }, {}),
    ).toBe(true);
    expect(darfBearbeiten({}, { 'administer groups': true })).toBe(true);
    expect(darfBearbeiten(null, null)).toBe(false);
  });
});

describe('siehtAnmeldungenDerGruppe (G3)', () => {
  it('Mitglieder ab Stufe 1 UND Felder da, oder Gruppen-Admin – im Zweifel nein', () => {
    // So stand es bei einem Team-Mitglied (gemessen A2) – „Felder sehen“ kommt dort nicht vor und darf nicht sperren.
    const team = { '+see persons': 3, '+edit group member fields': 3, '+add person': true };
    expect(siehtAnmeldungenDerGruppe(team, {}, true)).toBe(true);
    expect(siehtAnmeldungenDerGruppe({ '+see persons': 1 }, {}, true)).toBe(true);
    expect(siehtAnmeldungenDerGruppe({ ...team, '+see persons': 0 }, {}, true)).toBe(false);
    expect(siehtAnmeldungenDerGruppe(team, {}, false)).toBe(false);
    expect(siehtAnmeldungenDerGruppe({ '+edit group basic settings': true }, {}, true)).toBe(false);
    expect(siehtAnmeldungenDerGruppe(null, null, true)).toBe(false);
    // Beim Admin steht dort 0 (gemessen M11) – für ihn zählt „Gruppen verwalten“.
    expect(
      siehtAnmeldungenDerGruppe({ '+see persons': 0 }, { 'administer groups': true }, false),
    ).toBe(true);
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
