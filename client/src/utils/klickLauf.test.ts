// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  einzaehlKurz,
  einzaehlSatz,
  KLICK_LAUF_VORGABE as V,
  klickLaufAus,
  mitSignal,
  nachLiedwechsel,
  signalUmschalten,
  startText,
} from './klickLauf';
import {
  getKlickLauf,
  klickLaufAbonnieren,
  klickLaufFuer,
  klickLaufVergessen,
  setKlickLauf,
  setKlickLaufEigen,
} from './devicePrefs';

describe('„So läuft es“ – Texte', () => {
  it.each([
    [{}, 'Einzählen', '1 Takt, dann Stille', /auch der Puls/],
    [{ takte: 2, danach: 'weiter' }, 'Einzählen & los', '2 Takte, dann weiter', /bis du stoppst/],
    [{ takte: 0 }, 'Los', 'Aus', /läuft der Takt gleich los/],
  ] as const)('%o', (teil, start, kurz, satz) => {
    const l = { ...V, ...teil };
    expect([startText(l), einzaehlKurz(l)]).toEqual([start, kurz]);
    expect(einzaehlSatz(l)).toMatch(satz);
  });
});

describe('das letzte wirksame Signal lässt sich nicht abschalten', () => {
  const nur = (s: 'ton' | 'puls' | 'rand' | 'zahl') => ({
    ...V,
    puls: false,
    zahl: false,
    [s]: true,
  });

  it.each(['ton', 'puls', 'rand', 'zahl'] as const)('%s allein bleibt an', (s) => {
    expect(signalUmschalten(nur(s), s)).toEqual(nur(s));
  });

  it('die Zahl zählt nur, wenn eingezählt wird', () => {
    expect(signalUmschalten(V, 'puls').puls).toBe(false);
    expect(signalUmschalten({ ...V, takte: 0 }, 'puls').puls).toBe(true);
  });

  it('Einzählen aus und nur die Zahl an: Der Puls kommt dazu', () => {
    expect(mitSignal({ ...nur('zahl'), takte: 0 }).puls).toBe(true);
    expect(mitSignal(nur('zahl')).puls).toBe(false);
  });
});

describe('Lesen: Unsinn fällt auf die Vorgabe zurück', () => {
  it('Vorgabe: 1 Takt, Stille, Puls und Zahl, kein Ton, kein Start von selbst', () => {
    expect(klickLaufAus(null)).toEqual({
      takte: 1,
      danach: 'stille',
      ton: false,
      puls: true,
      rand: false,
      zahl: true,
      auto: false,
    });
  });

  it('jedes Feld einzeln', () => {
    expect(klickLaufAus({ takte: 7, danach: 'x', ton: 'ja', auto: 1 })).toEqual(V);
    expect(klickLaufAus({ takte: 2, danach: 'weiter', auto: true })).toEqual({
      ...V,
      takte: 2,
      danach: 'weiter',
      auto: true,
    });
  });

  it('ein stummer, unsichtbarer Lauf wird nie geladen', () => {
    expect(klickLaufAus({ puls: false, zahl: false }).puls).toBe(true);
  });
});

describe('gespeichert je Gerät: für alle und je Lied', () => {
  beforeEach(() => {
    localStorage.clear();
    klickLaufVergessen();
  });

  it('ohne Abweichung ändert ein Lied die Werte für alle', () => {
    setKlickLauf(5, { ...V, ton: true });
    klickLaufVergessen();
    expect(klickLaufFuer(getKlickLauf(), 99).ton).toBe(true);
    expect(Object.keys(localStorage)).toEqual(['worship:klick-lauf']);
  });

  it('„Nur für dieses Lied“ kopiert, ändert nur dieses Lied und löscht die Abweichung wieder', () => {
    setKlickLauf(5, { ...V, rand: true });
    setKlickLaufEigen(5, true);
    expect(klickLaufFuer(getKlickLauf(), 5).rand).toBe(true);
    setKlickLauf(5, { ...V, auto: true });
    klickLaufVergessen();
    expect(klickLaufFuer(getKlickLauf(), 5).auto).toBe(true);
    expect(klickLaufFuer(getKlickLauf(), 6).auto).toBe(false);
    setKlickLaufEigen(5, false);
    klickLaufVergessen();
    expect(klickLaufFuer(getKlickLauf(), 5)).toEqual({ ...V, rand: true });
    expect(getKlickLauf().lied).toEqual({});
  });

  it.each(['kaputt', '[]', '{"alle":3,"lied":[1]}', '{"lied":{"x":{}}}'])('verträgt %s', (roh) => {
    localStorage.setItem('worship:klick-lauf', roh);
    klickLaufVergessen();
    expect(getKlickLauf().alle).toEqual(V);
    expect(klickLaufFuer(getKlickLauf(), 1)).toEqual(V);
  });

  it('meldet Änderungen', () => {
    const h = vi.fn();
    const weg = klickLaufAbonnieren(h);
    setKlickLauf(1, V);
    weg();
    setKlickLauf(1, V);
    expect(h).toHaveBeenCalledTimes(1);
  });
});

describe('nachLiedwechsel', () => {
  const w = {
    von: 1,
    nach: 2,
    vonHand: true,
    gesperrt: false,
    lief: false,
    auto: true,
    spielbar: true,
  };
  it.each([
    ['vorwärts mit Schalter', {}, 'starten'],
    ['Schalter aus', { auto: false }, 'aus'],
    ['zurück', { nach: 0 }, 'aus'],
    ['dasselbe Lied', { nach: 1 }, 'aus'],
    ['Neuaufbau', { vonHand: false }, 'aus'],
    ['beim Malen', { gesperrt: true }, 'aus'],
    ['Lied ohne Tempo', { spielbar: false, lief: true }, 'aus'],
    ['laufender Takt, Schalter aus', { auto: false, lief: true }, 'weiter'],
    ['laufender Takt, zurück', { nach: 0, lief: true }, 'weiter'],
    ['laufender Takt, Schalter an: neu einzählen', { lief: true }, 'starten'],
  ] as const)('%s → %s', (_, teil, was) => {
    expect(nachLiedwechsel({ ...w, ...teil })).toBe(was);
  });
});
