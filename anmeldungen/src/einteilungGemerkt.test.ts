// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { aendern, arbeitBeginnen, type EinteilungsStand } from '@shared/anmeldung/einteilung';
import { gemerktLesen, gemerktSchreiben } from './einteilungGemerkt';

const stand: EinteilungsStand = {
  gruppen: [{ key: '800', name: 'Rot', farbe: 0, fuer: 'alle' }],
  zu: {},
  leiter: [],
  zusammen: [],
  wuensche: {},
  regeln: { wer: 'tn', gross: 'stehen' },
  personen: { mitarbeiter: null, wunschFelder: [], angaben: [] },
};
const offen = aendern(arbeitBeginnen(stand), { ...stand, zu: { 7: '800' } });
const wo = { ich: 1, veranstaltung: 165, feld: 50 };
const SCHLUESSEL = 'anmeldungen:einteilung:1:165:50';

beforeEach(() => sessionStorage.clear());

describe('gemerkte Änderungen', () => {
  it('schreibt und liest je Person, Veranstaltung und Feld', () => {
    gemerktSchreiben(wo, offen);
    expect(gemerktLesen(wo)).toEqual(offen);
    expect(gemerktLesen({ ...wo, ich: 2 })).toBeNull();
    expect(gemerktLesen({ ...wo, veranstaltung: 1 })).toBeNull();
    expect(gemerktLesen({ ...wo, feld: 1 })).toBeNull();
  });

  it('nichts offen: Eintrag weg', () => {
    gemerktSchreiben(wo, offen);
    gemerktSchreiben(wo, arbeitBeginnen(stand));
    expect(sessionStorage.getItem(SCHLUESSEL)).toBeNull();
  });

  it.each([
    'kein json',
    '{}',
    JSON.stringify({ ...offen, jetzt: { ...stand, zu: { 7: 800 } } }),
    JSON.stringify({ ...offen, basis: { ...stand, gruppen: [{ key: '1' }] } }),
    JSON.stringify({ ...offen, verlauf: [null] }),
    JSON.stringify({ ...offen, jetzt: { ...stand, leiter: 'x' } }),
  ])('verwirft Unsinn: %s', (roh) => {
    sessionStorage.setItem(SCHLUESSEL, roh);
    expect(gemerktLesen(wo)).toBeNull();
  });

  it('ein voller oder gesperrter Speicher wirft nicht', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('voll');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt');
    });
    expect(() => gemerktSchreiben(wo, offen)).not.toThrow();
    expect(gemerktLesen(wo)).toBeNull();
  });
});
