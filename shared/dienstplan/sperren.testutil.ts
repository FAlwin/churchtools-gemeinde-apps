// Test-Hilfe für die gesperrten Plätze (Z2): ein Wert für die Schublade, **wie der Schreiber ihn baut** (gleiche Art und
// Fassung aus `sperren.ts`) – eine Stelle für alle Tests, damit keiner eine handgeschriebene Endstruktur prüft.
import type { Wert } from '../ct/modulDaten';
import { SPERREN_ART, SPERREN_FASSUNG, sperrenAus, type Sperren } from './sperren';

export const sperrenRoh = (x: Partial<Sperren> = {}): Sperren => ({
  version: 1,
  zeit: '2026-12-16T10:00:00.000Z',
  termine: {},
  ...x,
});

/** Ein Wert der Schublade, wie ChurchTools ihn liefert. */
export const sperrenWert = (x: Partial<Sperren> = {}, id = 700): Wert => ({
  id,
  dataCategoryId: 30,
  value: JSON.stringify({ art: SPERREN_ART, fassung: SPERREN_FASSUNG, ...sperrenRoh(x) }),
});

/** Die Sperren, die `sperrenAus` aus einem solchen Wert liest. */
export function sperren(x: Partial<Sperren> = {}): Sperren {
  const s = sperrenAus(sperrenWert(x));
  if (s === null || s === 'unlesbar')
    throw new Error('Testsperren werden vom Leser nicht angenommen');
  return s;
}

/** Ein Wert unserer Art, den wir nicht lesen (andere Fassung). */
export const sperrenWertAndereFassung = (id = 701): Wert => ({
  id,
  dataCategoryId: 30,
  value: JSON.stringify({ art: SPERREN_ART, fassung: SPERREN_FASSUNG + 1, zukunft: true }),
});
