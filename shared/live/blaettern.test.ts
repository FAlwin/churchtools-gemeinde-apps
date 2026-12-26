import { describe, expect, it } from 'vitest';
import { liveListe, type LiveStand } from '../ct/liveAgenda';
import { blaetternZiel, blattSicht, hierherZiel } from './blaettern';
import { ablauf, PUNKT, T0, TERMIN } from './gegenstelle.testutil';

/** Die Regeln des Blätterns, gerechnet über die echte Live-Liste. Lied B hat keine Dauer und hängt an Lied A. */
const TAG = 24 * 60 * 60_000;
const liste = (weg: number[] = []) =>
  liveListe(
    ablauf().map((p) => (weg.includes(p.id) ? { ...p, startTimes: { [TERMIN]: null } } : p)),
    TERMIN,
  );
const sicht = (
  stelle: number | null,
  o: { l?: ReturnType<typeof liste>; seit?: number; jetzt?: number } = {},
) => {
  const jetzt = o.jetzt ?? T0 + 60_000;
  const stand: LiveStand = {
    stelle,
    seit: stelle === null ? null : (o.seit ?? T0),
    zusatzSek: 0,
    serverZeit: jetzt,
  };
  return blattSicht({
    liste: o.l ?? liste(),
    stand,
    betriebsart: 'bis-beginn',
    jetzt,
    tag: '2026-12-13',
    zeitzone: 'Europe/Berlin',
  });
};
const ziel = (stelle: number | null, von: number, nach: number | null, l = liste()) =>
  blaetternZiel(l, sicht(stelle, { l }), von, nach)?.id ?? null;

describe('blattSicht', () => {
  it('läuft: Punkt, was daran hängt, und wohin „Weiter“ führt', () => {
    const s = sicht(2);
    expect(s.art).toBe('laeuft');
    expect(s.jetzt?.id).toBe(PUNKT.liedA);
    expect(s.dazu).toEqual([PUNKT.liedA, PUNKT.liedB]);
    expect(s.weiter?.id).toBe(PUNKT.liedC);
  });
  it('beim letzten Punkt kein „Weiter“ – „Ende“ gibt es nur im Dienstplaner', () => {
    expect(sicht(5)).toMatchObject({ art: 'laeuft', weiter: null });
  });
  it('nicht gestartet, zu früh, alter Start, Ende', () => {
    expect(sicht(null)).toMatchObject({ art: 'nicht-gestartet', jetzt: null });
    expect(sicht(0).art).toBe('nicht-gestartet');
    expect(sicht(null, { jetzt: T0 - TAG }).art).toBe('zu-frueh');
    expect(sicht(2, { seit: T0 - TAG }).art).toBe('alter-start');
    expect(sicht(6).art).toBe('ende');
  });
});

describe('blaetternZiel', () => {
  it('schaltet, wenn das laufende Lied verlassen wird', () => {
    expect(ziel(2, PUNKT.liedB, PUNKT.liedC)).toBe(PUNKT.liedC);
  });
  it('schaltet nicht innerhalb dessen, was gerade dran ist', () => {
    expect(ziel(2, PUNKT.liedA, PUNKT.liedB)).toBeNull();
  });
  it('schaltet nicht, wenn das verlassene Lied nicht läuft', () => {
    expect(ziel(1, PUNKT.liedB, PUNKT.liedC)).toBeNull();
    expect(ziel(5, PUNKT.liedB, PUNKT.liedC)).toBeNull();
  });
  it('zurückblättern schaltet nie', () => {
    expect(ziel(4, PUNKT.liedC, PUNKT.liedB)).toBeNull();
  });
  it('nach dem letzten Lied auf den Punkt danach', () => {
    expect(ziel(4, PUNKT.liedC, null)).toBe(PUNKT.segen);
  });
  it('startet nie und schiebt keinen alten Start weiter', () => {
    expect(ziel(null, PUNKT.liedB, PUNKT.liedC)).toBeNull();
    const alt = sicht(2, { seit: T0 - TAG });
    expect(blaetternZiel(liste(), alt, PUNKT.liedB, PUNKT.liedC)).toBeNull();
  });
  it('überspringt Weggelassenes', () => {
    expect(ziel(2, PUNKT.liedB, PUNKT.segen, liste([PUNKT.liedC]))).toBe(PUNKT.segen);
  });
});

describe('hierherZiel', () => {
  it('das Lied selbst; ohne Dauer der Punkt davor; weggelassen oder unbekannt nichts', () => {
    expect(hierherZiel(liste(), PUNKT.liedC)?.id).toBe(PUNKT.liedC);
    expect(hierherZiel(liste(), PUNKT.liedB)?.id).toBe(PUNKT.liedA);
    expect(hierherZiel(liste([PUNKT.liedC]), PUNKT.liedC)).toBeNull();
    expect(hierherZiel(liste(), 999)).toBeNull();
  });
});
