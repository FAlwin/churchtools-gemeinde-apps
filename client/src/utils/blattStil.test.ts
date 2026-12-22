// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SetlistSong } from '@shared/types/index';
import { SETTINGS_KEY_RE } from '@shared/keys/index';
import {
  eigeneWerteEntfernen,
  setStilKonto,
  setStilLied,
  stilAbonnieren,
  stilKonto,
  stilLied,
  stilStand,
} from './blattStil';
import { setEigeneFarben } from './eigeneFarben';
import { pdfOptionsForSong } from './chartPdfOptions';
import { loadSettings, settingsForLevel } from './chartSettings';
import { einstellungenMitnehmen, lsVersion, setLsVersion } from './songVersions';

/** „Größen und Farben“ (OS4) – der Speicher: je Lied-Version und fürs Konto, gelesen über `pdfOptionsForSong`. */
beforeEach(() => localStorage.clear());

const LIED = {
  id: 12,
  originalKey: 'G',
  targetKey: 'G',
  versions: [],
  documents: [],
  arrangementCount: 1,
} as unknown as SetlistSong;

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

  it('pdfOptionsForSong: ohne Werte alles wie heute (undefined), sonst Lied vor Konto – über loadSettings', () => {
    let o = pdfOptionsForSong(LIED, loadSettings(LIED));
    expect([o.farben, o.groessen, o.ausblenden, o.fontPt]).toEqual([
      undefined,
      undefined,
      undefined,
      12,
    ]);
    setStilKonto({
      farben: { akkorde: 'Blau', teil: 'Grün' },
      zeigen: { angaben: false },
      text: 24,
    });
    setStilLied(12, 'original', { farben: { akkorde: 'Rot' }, groessen: { titel: 12 } });
    o = pdfOptionsForSong(LIED, loadSettings(LIED));
    expect(o.farben).toEqual({ akkorde: 'Rot', teil: 'Grün' });
    expect(o.ausblenden).toEqual({ angaben: true });
    // Schrift 24 aus „Alle Lieder“ (das Lied hat keine eigene) → Text 14 pt, Titel 24 + 12 = 36 → 21,6 pt.
    expect(o.fontPt).toBe(14);
    expect(o.groessen).toEqual({ titel: 21.6 });
    // Eine eigene Schrift des Lieds schlägt die Vorgabe.
    setLsVersion('fs', 12, 'original', '20');
    expect(pdfOptionsForSong(LIED, loadSettings(LIED)).fontPt).toBe(12);
  });

  it('fremde Notizen ansehen: nur der Wert des Lieds der Person, nicht das eigene „Alle Lieder“', () => {
    setStilKonto({ groessen: { titel: 20 }, text: 30 });
    const st = settingsForLevel(
      LIED,
      { worship_stil_12_original: '{"groessen":{"akkorde":0}}' },
      'original',
      false,
    );
    expect(st.stil).toEqual({ groessen: { akkorde: 0 } });
    expect(st.fontSize).toBe(20);
  });

  it('„Eigene Werte entfernen“ nimmt Stil, Schrift und Nur Text – auch unter alten Schlüsseln', () => {
    setStilLied(12, 'original', { farben: { teil: 'Rot' } });
    setLsVersion('fs', 12, 'original', '26');
    localStorage.setItem('worship_lyrics_12', '1'); // alter Schlüssel ohne Version
    eigeneWerteEntfernen(12, 'original');
    expect(stilLied(12, 'original')).toEqual({});
    expect(lsVersion('fs', 12, 'original')).toBeNull();
    expect(lsVersion('lyrics', 12, 'original')).toBeNull();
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
