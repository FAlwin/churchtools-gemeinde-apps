import { describe, expect, it } from 'vitest';
import { ablaufKuerzel, kuerzelFuer } from './ablaufKuerzel';

describe('kuerzelFuer (#1221)', () => {
  it('kennt die üblichen Teile – deutsch und englisch, mit Nummer', () => {
    expect(
      [
        'Intro',
        'Vers 1',
        'Verse 2',
        'Strophe',
        'Pre-Chorus',
        'Prechorus',
        'Chorus 2',
        'Refrain',
        'Bridge',
        'Outro',
      ].map(kuerzelFuer),
    ).toEqual(['I', 'V1', 'V2', 'V', 'Pc', 'Pc', 'C2', 'Rf', 'B', 'O']);
  });

  it('Groß-/Kleinschreibung und Leerzeichen spielen keine Rolle', () => {
    expect(kuerzelFuer('  CHORUS ')).toBe('C');
    expect(kuerzelFuer('post chorus')).toBe('Po');
  });

  it('Unbekanntes bleibt ausgeschrieben – lieber lang als falsch', () => {
    expect(kuerzelFuer('Gebet')).toBe('Gebet');
    expect(kuerzelFuer('Chorus Ende')).toBe('Chorus Ende');
  });
});

describe('ablaufKuerzel (#1221)', () => {
  it('fasst direkt Wiederholtes zusammen, sonst nicht', () => {
    expect(ablaufKuerzel(['Vers', 'Chorus', 'Vers', 'Chorus', 'Chorus'])).toEqual([
      { text: 'V', mal: 1 },
      { text: 'C', mal: 1 },
      { text: 'V', mal: 1 },
      { text: 'C', mal: 2 },
    ]);
  });

  it('verschiedene Nummern sind verschiedene Teile', () => {
    expect(ablaufKuerzel(['Vers 1', 'Vers 2']).map((e) => e.text)).toEqual(['V1', 'V2']);
  });

  it('leerer Ablauf → leere Zeile', () => {
    expect(ablaufKuerzel([])).toEqual([]);
  });
});
