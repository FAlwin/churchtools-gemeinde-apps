// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import type { SetlistSong, SongVersion } from '@shared/types/index';
import { blattSignatur } from './blattSignatur';
import { pdfOptionsForSong } from './chartPdfOptions';
import { DEFAULT_SETTINGS } from './chartSettings';

/**
 * **Leiste und Blatt zeigen dieselbe Tonart** (#1240, Alwin 02.12.2026: Leiste „D“, Blatt in C). Das Blatt wird nur
 * bei neuer Signatur gezeichnet; die Signatur muss sich also ändern, wann immer sich ändert, was aufs Blatt kommt.
 *
 * Gegenprobe (02.12.2026): die alte Signatur (nur Textlängen) eingesetzt → 10 von 11 rot, nur „gleiches Lied“ bleibt
 * grün.
 */
const version = (over: Partial<SongVersion> = {}): SongVersion => ({
  key: 'akustik',
  name: 'Akustik',
  text: '[D]Text',
  writtenKey: 'D',
  ...over,
});

const lied = (over: Partial<SetlistSong> = {}): SetlistSong =>
  ({
    id: 7,
    arrangementId: 70,
    title: 'Treu',
    author: 'Autor',
    originalKey: 'D',
    targetKey: 'D',
    timeSig: '3/4',
    bpm: 100,
    ccli: '1234567',
    chordpro: '{key: D}\n[D]Treu [G]du',
    versions: [version()],
    documents: [],
    ...over,
  }) as unknown as SetlistSong;

const sig = (s: SetlistSong) => blattSignatur([s]);

describe('blattSignatur (#1240)', () => {
  it('gleiches Lied → gleiche Signatur (sonst würde bei jedem Abgleich neu gezeichnet)', () => {
    expect(sig(lied())).toBe(sig(lied()));
  });

  it('neue Tonart des Arrangements: das Blatt rechnet anders – also neue Signatur', () => {
    const vorher = lied();
    const nachher = lied({ targetKey: 'C' });
    // Der Erzeuger des Blatts sieht den Unterschied …
    expect(pdfOptionsForSong(nachher, DEFAULT_SETTINGS).semitones).not.toBe(
      pdfOptionsForSong(vorher, DEFAULT_SETTINGS).semitones,
    );
    // … dann muss ihn auch die Signatur sehen.
    expect(sig(nachher)).not.toBe(sig(vorher));
  });

  it('Text von D nach C umgeschrieben – gleiche Länge, trotzdem neue Signatur', () => {
    const vorher = lied();
    const nachher = lied({ chordpro: '{key: C}\n[C]Treu [F]du', originalKey: 'C' });
    expect(nachher.chordpro.length).toBe(vorher.chordpro.length);
    expect(sig(nachher)).not.toBe(sig(vorher));
    // Auch nur der Text, ohne andere Felder.
    expect(sig(lied({ chordpro: '{key: D}\n[E]Treu [G]du' }))).not.toBe(sig(vorher));
  });

  it('Versionstext gleicher Länge und notierte Tonart der Version', () => {
    expect(sig(lied({ versions: [version({ text: '[C]Text' })] }))).not.toBe(sig(lied()));
    expect(sig(lied({ versions: [version({ writtenKey: 'C' })] }))).not.toBe(sig(lied()));
  });

  it.each([
    ['title', 'Treu (neu)'],
    ['author', 'Anderer'],
    ['originalKey', 'E'],
    ['timeSig', '4/4'],
    ['bpm', 120],
    ['ccli', '7654321'],
    ['arrangementId', 71],
  ] as const)('Kopfangabe %s geändert → neue Signatur', (feld, wert) => {
    expect(sig(lied({ [feld]: wert }))).not.toBe(sig(lied()));
  });
});
