// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stricheSchreiben, strichLageLesen, umzugVormerken, type UmzugSeite } from './annotations';
import { strichLageAus } from '@ui/lied/strichLage';
import type { Satzplan } from '@ui/lied/rollenAbbildung';

/**
 * Umzug beim ersten Schreiben (OSN N7b, Regeln 2 und 3): Zeigt eine Seite umgerechnete Striche, zieht das erste
 * Speichern vorher alle Seiten des Lieds um – ganz oder gar nicht. Geprüft am Gerätespeicher und an dem, was zum Konto
 * geht (`push`).
 */
const DRAW = 'worship_docdraw_';
const LAGE_NS = 'worship_doclage_';
const PR = DRAW + 'song7_voriginal_';
const SATZ = (seiten: number): Satzplan => ({
  stuecke: [
    { teil: 0, original: 0, vorkommen: 0, seite: 0, spalte: 0, x: 15, y0: 30, y1: 80, imTeil: 0 },
  ],
  weiterschalten: [],
  kopfEnde: 30,
  spalten: 1,
  seiten,
});
const ALT = { satz: SATZ(1), lage: 'ALT' };
const NEU = { satz: SATZ(2), lage: 'NEU' };
const bild = (s: string) => `data:image/png;base64,${btoa(s)}`;

/** Eine gespeicherte Seite im alten Satz. */
function gespeichert(seite: number, b: string) {
  localStorage.setItem(PR + seite, b);
  localStorage.setItem(
    LAGE_NS + PR.slice(DRAW.length) + seite,
    JSON.stringify(strichLageAus(ALT.satz, ALT.lage, b)),
  );
}
/** Das Ergebnis des Lesers: Seite 0 abgegeben, Seite 1 bekommt alles. */
function umgerechnet(): UmzugSeite[] {
  const b = bild('beides');
  return [
    { key: PR + 0, bild: null, lage: null },
    { key: PR + 1, bild: b, lage: strichLageAus(NEU.satz, NEU.lage, b) },
  ];
}

beforeEach(() => {
  localStorage.clear();
  umzugVormerken(PR, null);
});
afterEach(() => {
  umzugVormerken(PR, null);
  vi.restoreAllMocks();
});

describe('Umzug beim ersten Schreiben', () => {
  it('der erste Strich zieht alle Seiten um, dann schreibt er seine Seite – mit der neuen Lage', () => {
    gespeichert(0, bild('a'));
    const fertig = vi.fn();
    umzugVormerken(PR, { lage: NEU.lage, seiten: umgerechnet(), fertig });
    const push = vi.fn();
    const mitStrich = bild('beides+neu');
    stricheSchreiben(PR + 1, mitStrich, NEU, push);
    expect(localStorage.getItem(PR + 0)).toBeNull();
    expect(localStorage.getItem(PR + 1)).toBe(mitStrich);
    expect(strichLageLesen(PR + 1)?.lage).toBe('NEU');
    expect(fertig).toHaveBeenCalledTimes(1);
    // Zum Konto: erst der Umzug (Seite 0 leer, Seite 1 umgerechnet), dann der Strich.
    expect(push.mock.calls.filter((c) => c[1] === 'strokes').map((c) => [c[0], c[2]])).toEqual([
      [PR + 0, null],
      [PR + 1, bild('beides')],
      [PR + 1, mitStrich],
    ]);
  });

  it('nur einmal: der zweite Strich zieht nicht noch einmal um', () => {
    gespeichert(0, bild('a'));
    umzugVormerken(PR, { lage: NEU.lage, seiten: umgerechnet() });
    stricheSchreiben(PR + 1, bild('x'), NEU, vi.fn());
    stricheSchreiben(PR + 1, bild('y'), NEU, vi.fn());
    localStorage.setItem(PR + 0, bild('später'));
    const push = vi.fn();
    stricheSchreiben(PR + 1, bild('z'), NEU, push);
    expect(localStorage.getItem(PR + 0)).toBe(bild('später'));
    expect(push.mock.calls.map((c) => c[0])).toEqual([PR + 1, PR + 1]);
  });

  it('auch der Papierkorb zieht vorher um – sonst kämen die gewanderten Striche zurück', () => {
    gespeichert(0, bild('a'));
    umzugVormerken(PR, { lage: NEU.lage, seiten: umgerechnet() });
    stricheSchreiben(PR + 1, null, NEU, vi.fn());
    expect(localStorage.getItem(PR + 0)).toBeNull();
    expect(localStorage.getItem(PR + 1)).toBeNull();
  });

  it('ein Speichern aus dem alten Satz (z. B. verzögert) zieht nicht um', () => {
    gespeichert(0, bild('a'));
    umzugVormerken(PR, { lage: NEU.lage, seiten: umgerechnet() });
    stricheSchreiben(PR + 0, bild('a+'), ALT, vi.fn());
    expect(localStorage.getItem(PR + 1)).toBeNull();
    expect(strichLageLesen(PR + 0)?.lage).toBe('ALT');
  });

  it('wird noch gerechnet, bleibt die Seite in ihrem alten Satz (zu sehen war das Gespeicherte)', () => {
    gespeichert(0, bild('a'));
    umzugVormerken(PR, { lage: NEU.lage, seiten: null });
    stricheSchreiben(PR + 0, bild('a+'), NEU, vi.fn());
    expect(strichLageLesen(PR + 0)?.lage).toBe('ALT');
  });

  it('scheitert der Umzug im Gerät, kommt der alte Stand zurück, nichts geht zum Konto und die Seite bleibt ohne Lage', () => {
    gespeichert(0, bild('a'));
    umzugVormerken(PR, { lage: NEU.lage, seiten: umgerechnet() });
    const echt = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, v) {
      if (k === PR + 1 && v === bild('beides'))
        throw new DOMException('voll', 'QuotaExceededError');
      echt.call(this, k, v);
    });
    const push = vi.fn();
    stricheSchreiben(PR + 1, bild('beides+neu'), NEU, push);
    expect(localStorage.getItem(PR + 0)).toBe(bild('a'));
    expect(strichLageLesen(PR + 0)?.lage).toBe('ALT');
    expect(push.mock.calls.map((c) => c[0])).toEqual([PR + 1, PR + 1]);
    expect(strichLageLesen(PR + 1)).toBeNull();
  });
});
