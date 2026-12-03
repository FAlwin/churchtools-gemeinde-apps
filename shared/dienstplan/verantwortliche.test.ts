import { describe, expect, it } from 'vitest';
import {
  darfStammdaten,
  gleicheMenge,
  personOhneName,
  verantwortlicheGeaendert,
  verantwortlicheUebernommen,
  verantwortlicheZusammenfuehren,
} from './verantwortliche';

describe('darfStammdaten (churchservice „edit masterdata“)', () => {
  it('nur ein eindeutiges true zählt', () => {
    expect(darfStammdaten({ churchservice: { 'edit masterdata': true } })).toBe(true);
    expect(darfStammdaten({ churchservice: { 'edit masterdata': false } })).toBe(false);
    expect(darfStammdaten({ churchservice: { 'edit masterdata': [1] } })).toBe(false);
    expect(darfStammdaten({ churchservice: { 'edit masterdata': 'true' } })).toBe(false);
    expect(darfStammdaten({ churchservice: {} })).toBe(false);
    expect(darfStammdaten({ churchcal: { 'edit masterdata': true } })).toBe(false);
    expect(darfStammdaten(null)).toBe(false);
    expect(darfStammdaten(undefined)).toBe(false);
  });
});

describe('Vergleich: Reihenfolge und Doppelte egal', () => {
  it('gleicheMenge / verantwortlicheGeaendert / verantwortlicheUebernommen', () => {
    expect(gleicheMenge([1, 19], [19, 1])).toBe(true);
    expect(gleicheMenge([1, 1], [1])).toBe(true);
    expect(gleicheMenge([1], [1, 19])).toBe(false);
    expect(gleicheMenge([], [])).toBe(true);
    expect(verantwortlicheGeaendert([1, 19], [19, 1])).toBe(false);
    expect(verantwortlicheGeaendert([1], [1, 19])).toBe(true);
    expect(verantwortlicheUebernommen([19, 1], [1, 19])).toBe(true);
    expect(verantwortlicheUebernommen([1], [1, 19])).toBe(false);
  });
});

describe('verantwortlicheZusammenfuehren (gesehen, frisch, gewollt)', () => {
  it('nichts geändert: der frische Stand bleibt, auch wenn jemand anders etwas geändert hat', () => {
    expect(verantwortlicheZusammenfuehren([1], [1, 19], [1])).toEqual([1, 19]);
  });
  it('entfernt: raus; hinzugefügt: rein; Fremdes bleibt', () => {
    // Beim Öffnen 1 und 19; ich entferne 19 und füge 46 hinzu; inzwischen kam 52 dazu.
    expect(verantwortlicheZusammenfuehren([1, 19], [1, 19, 52], [1, 46])).toEqual([1, 52, 46]);
  });
  it('wer inzwischen schon woanders entfernt wurde, bleibt draußen', () => {
    expect(verantwortlicheZusammenfuehren([1, 19], [1], [1, 19])).toEqual([1]);
  });
  it('wer inzwischen schon woanders hinzukam, steht nicht doppelt', () => {
    expect(verantwortlicheZusammenfuehren([1], [1, 46], [1, 46])).toEqual([1, 46]);
  });
  it('alle entfernt: leere Liste (nur die selbst Entfernten)', () => {
    expect(verantwortlicheZusammenfuehren([1, 19], [1, 19], [])).toEqual([]);
  });
});

it('personOhneName behält die Nummer', () => {
  expect(personOhneName(19)).toBe('Person 19');
});
