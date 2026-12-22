// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SetlistSong } from '@shared/types/index';
import { SETTINGS_KEY_RE } from '@shared/keys/index';
import {
  setStilKonto,
  setStilLied,
  stilAbonnieren,
  stilFarbenFuer,
  stilKonto,
  stilLied,
  stilStand,
} from './blattStil';
import { setEigeneFarben } from './eigeneFarben';
import { pdfOptionsForSong } from './chartPdfOptions';
import { DEFAULT_SETTINGS } from './chartSettings';
import { einstellungenMitnehmen } from './songVersions';

/** „Größen und Farben“ (OS4) – der Speicher: je Lied-Version und fürs Konto, gelesen über `pdfOptionsForSong`. */
beforeEach(() => localStorage.clear());

const LIED = { id: 12, originalKey: 'G', targetKey: 'G', versions: [] } as unknown as SetlistSong;

describe('blattStil – Speicher', () => {
  it('„Dieses Lied“ je Version, „Alle Lieder“ als Konto-Wert – beide im Konto-Abgleich', () => {
    setStilLied(12, 'original', { farben: { akkorde: 'Blau' } });
    setStilKonto({ farben: { titel: 'Rot' } });
    expect(localStorage.getItem('worship_stil_12_original')).toBe('{"farben":{"akkorde":"Blau"}}');
    expect(localStorage.getItem('worship_stil_0')).toBe('{"farben":{"titel":"Rot"}}');
    expect(SETTINGS_KEY_RE.test('worship_stil_12_original')).toBe(true);
    expect(SETTINGS_KEY_RE.test('worship_stil_0')).toBe(true);
    expect(stilLied(12, 'original')).toEqual({ farben: { akkorde: 'Blau' } });
    expect(stilLied(12, 'akustik')).toEqual({});
    expect(stilKonto()).toEqual({ farben: { titel: 'Rot' } });
  });

  it('leere Werte entfernen den Eintrag', () => {
    setStilLied(12, 'original', { farben: { akkorde: 'Blau' } });
    setStilLied(12, 'original', {});
    expect(localStorage.getItem('worship_stil_12_original')).toBeNull();
  });

  it('pdfOptionsForSong: ohne Werte keine Farben (Blatt wie heute), sonst Lied vor Konto', () => {
    const st = { ...DEFAULT_SETTINGS };
    expect(pdfOptionsForSong(LIED, st).farben).toBeUndefined();
    setStilKonto({ farben: { akkorde: 'Blau', teil: 'Grün' } });
    setStilLied(12, 'original', { farben: { akkorde: 'Rot' } });
    expect(pdfOptionsForSong(LIED, st).farben).toEqual({ akkorde: 'Rot', teil: 'Grün' });
    expect(stilFarbenFuer(99, 'original')).toEqual({ akkorde: 'Blau', teil: 'Grün' });
  });

  it('meldet Änderungen – auch wenn sich eine eigene Farbe ändert', () => {
    const h = vi.fn();
    const weg = stilAbonnieren(h);
    const vorher = stilStand();
    setStilKonto({ farben: { titel: 'Rot' } });
    setEigeneFarben([{ id: 'e1', hex: '#ffd21e', dunkel: false }]);
    weg();
    setStilKonto({});
    expect(h).toHaveBeenCalledTimes(2);
    expect(stilStand()).toBeGreaterThan(vorher);
  });

  it('eine neue Version bekommt die Werte ihrer Herkunft mit (wie Schrift und Spalten)', () => {
    setStilLied(12, 'original', { farben: { akkorde: 'Blau' } });
    einstellungenMitnehmen(12, 'original', 'akustik', 'neu');
    expect(stilLied(12, 'akustik')).toEqual({ farben: { akkorde: 'Blau' } });
  });
});
