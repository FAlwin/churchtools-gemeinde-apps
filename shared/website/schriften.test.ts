import { describe, expect, it } from 'vitest';
import {
  EIGENE_DATEI_MUSTER,
  eigeneFamilie,
  istSichererSchriftname,
  schriftNameAusDatei,
  schriftSchluessel,
} from './schriften';

describe('Eigene Schriften: Schlüssel, interne Familie, Namensvorschlag (W4-3b)', () => {
  it('der Schlüssel ist die Dateinummer als Zeichenfolge und besteht das Muster', () => {
    expect(schriftSchluessel(2563)).toBe('2563');
    expect(EIGENE_DATEI_MUSTER.test(schriftSchluessel(2563))).toBe(true);
  });

  it('die interne Familie hängt an der Datei, nicht am Namen – und nur eine Dateinummer bekommt eine', () => {
    expect(eigeneFamilie('2563')).toBe('w-eigen-2563');
    for (const nicht of ['', '0', 'a', "2563'", 'x.woff2', '2563;}'])
      expect(eigeneFamilie(nicht)).toBeNull();
  });

  it('der Namensvorschlag: .woff2 weg, _ und . zu Leerzeichen, Unerlaubtes weg, höchstens 60 Zeichen', () => {
    expect(schriftNameAusDatei('Meine_Schrift.woff2')).toBe('Meine Schrift');
    expect(schriftNameAusDatei('Quicksand.WOFF2')).toBe('Quicksand');
    expect(schriftNameAusDatei('Open.Sans_Bold-Italic.woff2')).toBe('Open Sans Bold-Italic');
    expect(schriftNameAusDatei('Größe (neu)!.woff2')).toBe('Größe neu');
    expect(schriftNameAusDatei('  __a__b__ .woff2')).toBe('a b');
    expect(schriftNameAusDatei('-x.woff2')).toBe('x');
    expect(schriftNameAusDatei('a'.repeat(80) + '.woff2')).toBe('a'.repeat(60));
    // das Kürzen lässt kein Leerzeichen am Ende zurück
    expect(schriftNameAusDatei('a'.repeat(59) + '_bbb.woff2')).toBe('a'.repeat(59));
  });

  it('der Vorschlag besteht, wenn er nicht leer ist, die Namensprüfung der Schrift', () => {
    for (const d of [
      'Meine_Schrift.woff2',
      'Öl & Wasser: 2.woff2',
      'x\u0000y.woff2',
      'a;}b.woff2',
      '"><s>.woff2',
    ]) {
      const n = schriftNameAusDatei(d);
      if (n !== '') expect(istSichererSchriftname(n), d).toBe(true);
    }
    expect(schriftNameAusDatei('###.woff2')).toBe('');
  });
});
