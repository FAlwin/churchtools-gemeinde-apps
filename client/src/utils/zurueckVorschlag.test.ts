// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  VORSCHLAG_FOLGE_MS,
  vorschlagBeantworten,
  vorschlagOffen,
  vorschlagVergessen,
  zurueckGetippt,
  zurueckZaehlen,
} from './zurueckVorschlag';
import {
  getDoppeltippSchliesst,
  getZurueckVorschlagErledigt,
  setDoppeltippSchliesst,
} from './devicePrefs';

afterEach(() => {
  localStorage.clear();
  vorschlagVergessen();
});

const MIN = 60 * 1000;

describe('zurueckZaehlen', () => {
  it('vergisst, was älter als die Folge ist', () => {
    expect(zurueckZaehlen([0, 5 * MIN], 12 * MIN)).toEqual([5 * MIN, 12 * MIN]);
  });
});

describe('Vorschlag „Schneller zurück“', () => {
  it('erscheint beim dritten „← Ablauf“ innerhalb von 10 Minuten', () => {
    zurueckGetippt(0);
    zurueckGetippt(3 * MIN);
    expect(vorschlagOffen()).toBe(false);
    zurueckGetippt(9 * MIN);
    expect(vorschlagOffen()).toBe(true);
  });

  it('erscheint nicht, wenn die drei weiter auseinander liegen', () => {
    zurueckGetippt(0);
    zurueckGetippt(6 * MIN);
    zurueckGetippt(VORSCHLAG_FOLGE_MS + 1);
    expect(vorschlagOffen()).toBe(false);
  });

  it('übersteht einen Neustart (die Zeiten liegen im Gerät)', () => {
    zurueckGetippt(0);
    zurueckGetippt(MIN);
    vorschlagVergessen(); // App neu geöffnet
    zurueckGetippt(2 * MIN);
    expect(vorschlagOffen()).toBe(true);
  });

  it('„Einschalten“ schaltet ein und fragt nie wieder', () => {
    zurueckGetippt(0);
    zurueckGetippt(MIN);
    zurueckGetippt(2 * MIN);
    vorschlagBeantworten(true);
    expect(vorschlagOffen()).toBe(false);
    expect(getDoppeltippSchliesst()).toBe(true);
    expect(getZurueckVorschlagErledigt()).toBe(true);
  });

  it('„Nein danke“ lässt es aus und fragt nie wieder', () => {
    zurueckGetippt(0);
    zurueckGetippt(MIN);
    zurueckGetippt(2 * MIN);
    vorschlagBeantworten(false);
    expect(getDoppeltippSchliesst()).toBe(false);
    zurueckGetippt(3 * MIN);
    zurueckGetippt(4 * MIN);
    zurueckGetippt(5 * MIN);
    expect(vorschlagOffen()).toBe(false);
  });

  it('kommt nicht, wenn der Doppeltipp schon an ist', () => {
    setDoppeltippSchliesst(true);
    zurueckGetippt(0);
    zurueckGetippt(MIN);
    zurueckGetippt(2 * MIN);
    expect(vorschlagOffen()).toBe(false);
  });

  it('verschwindet, wenn jemand den Doppeltipp von Hand einschaltet', () => {
    zurueckGetippt(0);
    zurueckGetippt(MIN);
    zurueckGetippt(2 * MIN);
    expect(vorschlagOffen()).toBe(true);
    setDoppeltippSchliesst(true);
    expect(vorschlagOffen()).toBe(false);
  });
});
