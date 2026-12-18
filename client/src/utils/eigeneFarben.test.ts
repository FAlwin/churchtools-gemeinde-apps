// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eigeneFarben, eigeneFarbenAbonnieren, setEigeneFarben } from './eigeneFarben';
import { ohneKapo, ohneKapoAbonnieren, setOhneKapo } from './ohneKapo';

/** Die eigenen Farben des Kontos (Kasten Punkt 4) und wie „Akkord ohne Kapo“ sie auflöst. */
const GELB = { id: 'e1', hex: '#ffd21e', dunkel: false };

beforeEach(() => localStorage.clear());

describe('eigeneFarben', () => {
  it('speichert als ein Konto-Wert und liest ihn zurück; leer = kein Wert', () => {
    setEigeneFarben([GELB]);
    expect(localStorage.getItem('worship_eigenefarben_0')).toBe(JSON.stringify([GELB]));
    expect(eigeneFarben()).toEqual([GELB]);
    setEigeneFarben([]);
    expect(localStorage.getItem('worship_eigenefarben_0')).toBeNull();
    expect(eigeneFarben()).toEqual([]);
  });

  it('ein kaputter Wert aus dem Abgleich stört nicht', () => {
    localStorage.setItem('worship_eigenefarben_0', '{kaputt');
    expect(eigeneFarben()).toEqual([]);
    localStorage.setItem('worship_eigenefarben_0', '[{"id":"e1","hex":"nein"}]');
    expect(eigeneFarben()).toEqual([]);
  });

  it('meldet Änderungen', () => {
    const h = vi.fn();
    const weg = eigeneFarbenAbonnieren(h);
    setEigeneFarben([GELB]);
    weg();
    setEigeneFarben([]);
    expect(h).toHaveBeenCalledTimes(1);
  });
});

describe('Akkord ohne Kapo mit eigener Farbe', () => {
  it('die gewählte eigene Farbe kommt samt Ton heraus', () => {
    setEigeneFarben([GELB]);
    setOhneKapo({ farbe: 'e1' });
    expect(ohneKapo().farbe).toEqual(GELB);
  });

  it('entfernt → die Vorgabe (Blau), ohne dass jemand die Einstellung umschreibt', () => {
    setEigeneFarben([GELB]);
    setOhneKapo({ farbe: 'e1' });
    setEigeneFarben([]);
    expect(ohneKapo().farbe).toBe('Blau');
    expect(localStorage.getItem('worship_kapofarbe_0')).toBe('e1');
  });

  it('„Farbe ändern“ liefert ein neues Objekt (das Blatt baut neu) und meldet es den Hörern der Einstellung', () => {
    setEigeneFarben([GELB]);
    setOhneKapo({ farbe: 'e1' });
    const vorher = ohneKapo();
    expect(ohneKapo()).toBe(vorher);
    const h = vi.fn();
    const weg = ohneKapoAbonnieren(h);
    setEigeneFarben([{ ...GELB, hex: '#00aa00' }]);
    weg();
    expect(h).toHaveBeenCalled();
    expect(ohneKapo()).not.toBe(vorher);
    expect(ohneKapo().farbe).toEqual({ ...GELB, hex: '#00aa00' });
  });

  it('die Vorgabe wird nicht gespeichert', () => {
    setOhneKapo({ farbe: 'Rot' });
    setOhneKapo({ farbe: 'Blau' });
    expect(localStorage.getItem('worship_kapofarbe_0')).toBeNull();
  });
});
