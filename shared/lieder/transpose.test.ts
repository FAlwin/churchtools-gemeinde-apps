import { describe, it, expect } from 'vitest';
import {
  inTonartUmschreiben,
  istTonart,
  gleicheTonart,
  transposeChord,
  getSemitoneOffset,
  shiftKey,
  ALL_KEYS_MAJOR,
  ALL_KEYS_MINOR,
  transposeChordpro,
  mitTonart,
  akkordLesen,
  akkordTeile,
  tonartAkkorde,
  mitB,
  tonartFuersBlatt,
  GAENGIG_DUR,
  GAENGIG_MOLL,
} from './transpose';

describe('transposeChord', () => {
  it('transponiert einen einfachen Dur-Akkord', () => {
    expect(transposeChord('C', 2)).toBe('D');
    expect(transposeChord('G', 5)).toBe('C');
  });

  it('lässt bei 0 Halbtönen den Akkord unverändert', () => {
    expect(transposeChord('Am', 0)).toBe('Am');
  });

  it('erhält Suffixe wie m7 / sus4', () => {
    expect(transposeChord('Cm7', 2)).toBe('Dm7');
    expect(transposeChord('Dsus4', 2)).toBe('Esus4');
  });

  it('transponiert Bass-Akkorde (Root und Bass)', () => {
    expect(transposeChord('E/G#', 1)).toBe('F/A');
    expect(transposeChord('C/E', 5)).toBe('F/A');
  });

  it('nutzt b-Schreibweise, wenn flat=true', () => {
    expect(transposeChord('C', 1, true)).toBe('Db');
    expect(transposeChord('C', 1, false)).toBe('C#');
    expect(transposeChord('C/E', 1, true)).toBe('Db/F');
  });

  it('behandelt optionale Akkorde in Klammern (SongSelect)', () => {
    expect(transposeChord('(E)', 2)).toBe('(F#)');
    expect(transposeChord('(Am7)', 0)).toBe('(Am7)');
  });

  it('wickelt über die Oktave hinaus korrekt um', () => {
    expect(transposeChord('B', 1)).toBe('C');
    expect(transposeChord('A', 3)).toBe('C');
  });

  it('lässt leere Eingaben und unbekannte Roots unverändert', () => {
    expect(transposeChord('', 2)).toBe('');
    expect(transposeChord('   ', 2)).toBe('   ');
    // 'H' ist deutsche Notation, nicht im chromatischen Set -> unverändert
    expect(transposeChord('H', 2)).toBe('H');
  });
});

describe('E#, B#, Fb, Cb', () => {
  it('transponiert sie als Grundton – auch mit Art und in Klammern', () => {
    expect(['E#', 'B#', 'Fb', 'Cb'].map((c) => transposeChord(c, 1))).toEqual([
      'F#',
      'C#',
      'F',
      'C',
    ]);
    expect(transposeChord('E#m7', 1)).toBe('F#m7');
    expect(transposeChord('(B#sus4)', 2)).toBe('(Dsus4)');
  });

  it('transponiert sie als Bass – nie still zu C', () => {
    expect(transposeChord('C#/E#', 1)).toBe('D/F#');
    expect(transposeChord('C#/B#', 1)).toBe('D/C#');
    expect(transposeChord('Db/Fb', 2, true)).toBe('Eb/Gb');
    expect(transposeChord('Ab/Cb', 1)).toBe('A/C');
  });

  it('kennt jeden Ton, den die Akkord-Regel durchlässt – Grundton und Bass gleich', () => {
    for (const ton of [...'ABCDEFG'].flatMap((b) => [b, `${b}#`, `${b}b`])) {
      const hoeher = transposeChord(ton, 1);
      expect(hoeher, ton).not.toBe(ton);
      expect(transposeChord(`C/${ton}`, 1), ton).toBe(`C#/${hoeher}`);
    }
  });

  it('gilt auch für Tonarten und getippte Akkorde', () => {
    expect([istTonart('E#'), istTonart('B#m')]).toEqual([true, true]);
    expect(gleicheTonart('E#', 'F')).toBe(true);
    expect(getSemitoneOffset('E#', 'G')).toBe(2);
    expect(shiftKey('B#m', 2)).toBe('Dm');
    expect(akkordLesen('c#/e#')).toBe('C#/E#');
  });
});

describe('getSemitoneOffset', () => {
  it('berechnet den Halbton-Abstand zweier Tonarten', () => {
    expect(getSemitoneOffset('C', 'D')).toBe(2);
    expect(getSemitoneOffset('A', 'C')).toBe(3);
  });

  it('wickelt aufwärts um (kein negativer Abstand)', () => {
    expect(getSemitoneOffset('B', 'C')).toBe(1);
    expect(getSemitoneOffset('G', 'C')).toBe(5);
  });

  it('ignoriert das Moll-Suffix bei der Differenz', () => {
    expect(getSemitoneOffset('Am', 'Cm')).toBe(3);
  });

  it('gibt 0 bei unbekannter Tonart zurück', () => {
    expect(getSemitoneOffset('H', 'C')).toBe(0);
  });
});

describe('shiftKey', () => {
  it('verschiebt eine Dur-Tonart', () => {
    expect(shiftKey('C', 2)).toBe('D');
  });

  it('erhält das Moll-Suffix', () => {
    expect(shiftKey('Am', 3)).toBe('Cm');
  });

  it('lässt unbekannte Tonarten unverändert', () => {
    expect(shiftKey('H', 2)).toBe('H');
  });
});

describe('Tonart-Listen', () => {
  it('liefert 12 Dur- und 12 Moll-Tonarten', () => {
    expect(ALL_KEYS_MAJOR).toHaveLength(12);
    expect(ALL_KEYS_MINOR).toHaveLength(12);
    expect(ALL_KEYS_MINOR.every((k) => k.endsWith('m'))).toBe(true);
  });
});

/**
 * #398: Der Editor zeigt den Text in der Tonart des Blatts – dafür muss ein GANZER Text
 * transponiert werden, nicht nur ein Akkord bei der Anzeige. Die Regel für den einzelnen Akkord
 * bleibt `transposeChord`; hier geht es darum, WAS angefasst wird und was nicht.
 */
describe('transposeChordpro', () => {
  it('verschiebt alle Akkorde in eckigen Klammern', () => {
    expect(transposeChordpro('[G]Herr, [D]du bist [Em]gut', 2)).toBe(
      '[A]Herr, [E]du bist [F#m]gut',
    );
  });

  it('zieht die {key}-Zeile mit – Kopf und Akkorde dürfen nie auseinanderlaufen', () => {
    expect(transposeChordpro('{key: G}\n[G]Text', 7)).toBe('{key: D}\n[D]Text');
  });

  it('lässt andere Direktiven in Ruhe – in einem Kommentar steht kein Akkord', () => {
    const t = '{title: Am Anfang}\n{comment: Bridge}\n[A]Text';
    expect(transposeChordpro(t, 2)).toBe('{title: Am Anfang}\n{comment: Bridge}\n[B]Text');
  });

  it('gibt bei 0 Halbtönen den Text BUCHSTÄBLICH zurück – keine Schreibweise wird angefasst', () => {
    const t = '{key: Bb}\n[Bb]Text [Eb/G]mehr';
    expect(transposeChordpro(t, 0)).toBe(t);
  });

  it('nimmt Bass-Töne und Klammer-Akkorde mit – dieselbe Regel wie die Anzeige', () => {
    expect(transposeChordpro('[D/F#]Text [(A)]leise', 2)).toBe('[E/G#]Text [(B)]leise');
  });

  it('verträgt eine leere {key: }-Zeile, ohne sie zu erfinden', () => {
    expect(transposeChordpro('{key: }\n[C]Text', 2)).toBe('{key: }\n[D]Text');
  });
});

/**
 * Eine gespeicherte Version muss ihre Tonart SELBST nennen (#398): Ohne `{key}`-Zeile nähme die App
 * die Tonart des Originals an – genau der Fehler, der Alwin einen Abend gekostet hat.
 */
describe('mitTonart', () => {
  it('ersetzt eine vorhandene {key}-Zeile', () => {
    expect(mitTonart('{title: X}\n{key: G}\n[G]Text', 'D')).toBe('{title: X}\n{key: D}\n[G]Text');
  });

  it('ergänzt die Zeile hinter dem Kopfblock, wenn keine da ist', () => {
    expect(mitTonart('{title: X}\n{artist: Y}\n[G]Text', 'D')).toBe(
      '{title: X}\n{artist: Y}\n{key: D}\n[G]Text',
    );
  });

  it('setzt sie ganz oben, wenn es keinen Kopfblock gibt', () => {
    expect(mitTonart('[G]Text', 'D')).toBe('{key: D}\n[G]Text');
  });

  it('erfindet keine zweite Zeile, wenn schon eine da ist – auch weiter unten', () => {
    const r = mitTonart('[G]Text\n{key: G}', 'D');
    expect(r.match(/\{key/g)).toHaveLength(1);
    expect(r).toContain('{key: D}');
  });
});

/** Lied-Editor L5 (22.10.2026): Akkorde einfügen – Leiste „Tonart …“ und „Anderer Akkord“. */
describe('tonartAkkorde', () => {
  it('Dur: I ii iii IV V vi in der Schreibweise der Tonart', () => {
    expect(tonartAkkorde('E')).toEqual(['E', 'F#m', 'G#m', 'A', 'B', 'C#m']);
    expect(tonartAkkorde('G')).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em']);
    expect(tonartAkkorde('F')).toEqual(['F', 'Gm', 'Am', 'Bb', 'C', 'Dm']);
    expect(tonartAkkorde('Eb')).toEqual(['Eb', 'Fm', 'Gm', 'Ab', 'Bb', 'Cm']);
  });
  it('Moll: i III iv v VI VII, b-Schreibweise wie die parallele Dur-Tonart', () => {
    expect(tonartAkkorde('Am')).toEqual(['Am', 'C', 'Dm', 'Em', 'F', 'G']);
    expect(tonartAkkorde('Dm')).toEqual(['Dm', 'F', 'Gm', 'Am', 'Bb', 'C']);
  });
  it('unlesbare Tonart: keine Leiste', () => {
    expect(tonartAkkorde('')).toEqual([]);
    expect(tonartAkkorde('X')).toEqual([]);
  });
});

describe('akkordLesen', () => {
  it('macht aus Getipptem einen Akkord – Grundton und Bass groß, Art wie getippt', () => {
    expect(akkordLesen('em7')).toBe('Em7');
    expect(akkordLesen(' gsus4 ')).toBe('Gsus4');
    expect(akkordLesen('d/f#')).toBe('D/F#');
    expect(akkordLesen('Bb7sus4')).toBe('Bb7sus4');
    expect(akkordLesen('C#m(maj7)')).toBe('C#m(maj7)');
  });
  it('deutsches H ist B', () => {
    expect(akkordLesen('Hm')).toBe('Bm');
    expect(akkordLesen('G/H')).toBe('G/B');
  });
  it('kein Akkord → null', () => {
    expect(akkordLesen('')).toBeNull();
    expect(akkordLesen('Vers')).toBeNull();
    expect(akkordLesen('X7')).toBeNull();
    expect(akkordLesen('C/Q')).toBeNull();
    expect(akkordLesen('[G]')).toBeNull();
  });
  it('was akkordLesen liefert, zerlegt akkordTeile wieder – dieselbe Grammatik', () => {
    for (const e of ['em7', 'd/f#', 'Hm', 'Bb7sus4']) {
      expect(akkordTeile(akkordLesen(e)!)).not.toBeNull();
    }
    expect(akkordTeile('F#m7/A')).toEqual({ grund: 'F#', art: 'm7', bass: 'A' });
  });
});

/** Tonart im Editor umstellen (#1235): Akkorde UND `{key}` wandern mit – derselbe Weg wie der Start-Text des Editors. */
describe('inTonartUmschreiben (#1235)', () => {
  it('schreibt Akkorde und {key} von E nach F um – in F mit b wie die Akkord-Leiste', () => {
    expect(inTonartUmschreiben('{title: Treu}\n{key: E}\n[E]Treu [A/C#]du', 'E', 'F')).toBe(
      '{title: Treu}\n{key: F}\n[F]Treu [Bb/D]du',
    );
  });

  it('Kreuz-Tonarten bleiben bei Kreuzen (E → F#)', () => {
    expect(inTonartUmschreiben('[E]x [A]y', 'E', 'F#')).toBe('{key: F#}\n[F#]x [B]y');
  });

  it('legt die {key}-Zeile an, wenn sie fehlt (Original ohne Kopfzeile)', () => {
    expect(inTonartUmschreiben('{title: Treu}\n[E]Treu', 'E', 'G')).toBe(
      '{title: Treu}\n{key: G}\n[G]Treu',
    );
  });

  it('nichts umzuschreiben: gleicher Grundton, unbekannte oder leere Tonart', () => {
    expect(inTonartUmschreiben('[E]x', 'E', 'E')).toBeNull();
    expect(inTonartUmschreiben('[E]x', 'E', '?')).toBeNull();
    expect(inTonartUmschreiben('[E]x', null, 'F')).toBeNull();
    expect(inTonartUmschreiben('[E]x', 'E', '')).toBeNull();
  });

  it('istTonart kennt Dur, Moll und Vorzeichen – keine freien Eingaben', () => {
    expect([istTonart('E'), istTonart('F#m'), istTonart('Bb'), istTonart(' C ')]).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect([istTonart(''), istTonart('?'), istTonart(null), istTonart('H7')]).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});

/** Schreibweise mit b (30.12.2026): Transponierte Blätter schrieben immer Kreuze – Ziel Eb ergab D#, G#, A#. */
describe('Schreibweise mit b', () => {
  it('F, Bb, Eb, Ab, Db, Gb und die Moll-Parallelen mit b, alle anderen mit Kreuz', () => {
    for (const k of ['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm'])
      expect(mitB(k), k).toBe(true);
    for (const k of [
      'C',
      'G',
      'D',
      'A',
      'E',
      'B',
      'F#',
      'Am',
      'Em',
      'Bm',
      'F#m',
      'C#m',
      'G#m',
      'D#m',
    ])
      expect(mitB(k), k).toBe(false);
    for (const k of ['', '?', 'H7']) expect(mitB(k), k).toBe(false);
  });

  it('die Akkord-Leiste schreibt nach derselben Regel', () => {
    for (const k of [...GAENGIG_DUR, ...GAENGIG_MOLL, 'Gb', 'Ebm'])
      expect(
        tonartAkkorde(k).some((a) => /^[A-G]b/.test(a)),
        k,
      ).toBe(mitB(k));
  });

  it('shiftKey nennt die gängige Tonart; F#/Gb und D#m/Ebm nach der Ausgangstonart', () => {
    expect(['C', 'G', 'F', 'A'].map((k) => shiftKey(k, 3))).toEqual(['Eb', 'Bb', 'Ab', 'C']);
    expect([shiftKey('Am', 1), shiftKey('Am', 6), shiftKey('Am', -4)]).toEqual([
      'Bbm',
      'D#m',
      'Fm',
    ]);
    expect([shiftKey('F', 1), shiftKey('G', -1), shiftKey('Dm', 1)]).toEqual(['Gb', 'F#', 'Ebm']);
    expect(shiftKey('A#', 0)).toBe('A#');
  });

  it('gleicheTonart vergleicht den Ton, nicht die Schreibweise', () => {
    expect([
      gleicheTonart('Eb', 'D#'),
      gleicheTonart('Ebm', 'D#m'),
      gleicheTonart('Gb', 'F#'),
    ]).toEqual([true, true, true]);
    expect([gleicheTonart('Eb', 'Ebm'), gleicheTonart('E', 'Eb')]).toEqual([false, false]);
  });

  it('tonartFuersBlatt: D# heißt Eb – außer der Text steht selbst in D#', () => {
    expect(['D#', 'G#', 'A#', 'A#m'].map((k) => tonartFuersBlatt(k, 'G'))).toEqual([
      'Eb',
      'Ab',
      'Bb',
      'Bbm',
    ]);
    for (const k of ['F#', 'Gb', 'C#', 'Db', 'D#m', 'Ebm', 'G'])
      expect(tonartFuersBlatt(k, 'G')).toBe(k);
    expect(tonartFuersBlatt('D#', 'D#')).toBe('D#');
  });
});
