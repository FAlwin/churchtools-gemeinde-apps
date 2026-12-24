import { describe, expect, it } from 'vitest';
import { ablaufKuerzel, kuerzelFuer, kuerzelZumLesen } from './ablaufKuerzel';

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
  });

  it('„Zwischenspiel“ heißt „Zw“, „Interlude“ bleibt „It“; gelesen wird für „Zwischenspiel“ auch das frühere „It“', () => {
    expect(['Zwischenspiel', 'Zwischenspiel 2', 'Interlude'].map(kuerzelFuer)).toEqual([
      'Zw',
      'Zw2',
      'It',
    ]);
    expect(kuerzelZumLesen('Zwischenspiel 2')).toEqual(['Zw2', 'It2']);
    expect(kuerzelZumLesen('Interlude')).toEqual(['It']);
  });

  it('mehrere Wörter bleiben ausgeschrieben', () => {
    expect(kuerzelFuer('Chorus Ende')).toBe('Chorus Ende');
  });
});

/** Liedteile in der Form von `teileImFlow().ablauf`. */
const teile = (...namen: string[]) => namen.map((name, teil) => ({ name, teil }));

describe('ablaufKuerzel (#1221)', () => {
  it('fasst direkt Wiederholtes zusammen, sonst nicht', () => {
    expect(ablaufKuerzel(teile('Vers', 'Chorus', 'Vers', 'Chorus', 'Chorus'))).toEqual([
      { text: 'V', mal: 1, eigen: false },
      { text: 'C', mal: 1, eigen: false },
      { text: 'V', mal: 1, eigen: false },
      { text: 'C', mal: 2, eigen: false },
    ]);
  });

  it('verschiedene Nummern sind verschiedene Teile', () => {
    expect(ablaufKuerzel(teile('Vers 1', 'Vers 2')).map((e) => e.text)).toEqual(['V1', 'V2']);
  });

  it('ein eigener Eintrag verschmilzt nie mit einem Liedteil gleichen Kürzels, mit seinesgleichen schon', () => {
    const eigen = { name: 'Ending', teil: null };
    expect(ablaufKuerzel([{ name: 'Schluss', teil: 0 }, eigen, eigen])).toEqual([
      { text: 'E', mal: 1, eigen: false },
      { text: 'E', mal: 2, eigen: true },
    ]);
  });

  it('leerer Ablauf → leere Zeile', () => {
    expect(ablaufKuerzel([])).toEqual([]);
  });
});
