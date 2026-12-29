import { describe, it, expect } from 'vitest';
import { arrangementAnsicht } from '@shared/ct/liedVerwaltung';
import {
  arrangementOptionen,
  baueLied,
  liedBibliothek,
  liedBlatt,
  type CtLeser,
} from '@shared/ct/setlistKern';
import { arrangementTonart, type CtArrangement, type CtSong } from '@shared/ct/typen';

/** Die Tonart eines Arrangements: EINE Regel (`key` vor `keyOfArrangement`), an jeder Lesestelle. */
const arr = (key: string | null, keyOfArrangement: string | null): CtArrangement => ({
  id: 70,
  name: 'Standard',
  key,
  keyOfArrangement,
  bpm: null,
  beat: null,
  isDefault: true,
  files: [],
});

const lied = (a: CtArrangement): CtSong => ({
  id: 7,
  name: 'Treu',
  author: null,
  ccli: null,
  arrangements: [a],
});

function leser(a: CtArrangement, datei = ''): CtLeser {
  const mitDatei = {
    ...a,
    files: datei ? [{ name: 'Treu.chordpro', fileUrl: 'https://ct.test/?id=1' }] : [],
  };
  return {
    song: () => Promise.resolve(lied(mitDatei)),
    alleLieder: () => Promise.resolve([lied(mitDatei)]),
    dateiText: () => Promise.resolve(datei),
    fehler: (status: number, meldung: string) => Object.assign(new Error(meldung), { status }),
  } as unknown as CtLeser;
}

describe('arrangementTonart', () => {
  it.each([
    ['nur `key`', 'D', null, 'D'],
    ['nur der Alias', null, 'G', 'G'],
    ['beide verschieden', 'D', 'G', 'D'],
    ['`key` leer', '', 'G', 'G'],
    ['`key` nur Leerzeichen', '  ', 'G', 'G'],
    ['beide leer', '', ' ', null],
    ['beide fehlen', null, null, null],
  ])('%s', (_, key, alias, erwartet) => {
    expect(arrangementTonart(arr(key, alias))).toBe(erwartet);
  });

  it('ohne Felder und ohne Arrangement → null', () => {
    expect(arrangementTonart({})).toBeNull();
    expect(arrangementTonart(undefined)).toBeNull();
  });
});

describe('Lesestellen bei zwei verschiedenen Werten', () => {
  const a = arr('D', 'G');

  it('Auswahl „Zu Ablauf hinzufügen“', () => {
    expect(arrangementOptionen(lied(a))[0].key).toBe('D');
  });

  it('Liederliste', async () => {
    expect((await liedBibliothek(leser(a)))[0].key).toBe('D');
  });

  it('Arrangement-Verwaltung', () => {
    expect(arrangementAnsicht(a).key).toBe('D');
  });

  it('Liedblatt aus der Liederliste: Arrangement-Tonart ist das Ziel', async () => {
    expect((await liedBlatt(leser(a, '{key: C}\n[C]Zeile'), 7)).targetKey).toBe('D');
  });

  const punkt = (key: string | null) => ({
    songId: 7,
    arrangementId: 70,
    title: 'Treu',
    arrangement: 'Standard',
    key,
    bpm: null,
  });

  it('Original-Tonart ohne `{key}` in der Datei; die Ablauf-Tonart bleibt das Ziel', async () => {
    const blatt = await baueLied(leser(a, '[D]Zeile'), punkt('A'));
    expect(blatt.originalKey).toBe('D');
    expect(blatt.targetKey).toBe('A');
  });

  it('Ziel-Tonart ohne Ablauf-Tonart: auch nur der Alias zählt, die Datei bleibt Original', async () => {
    const blatt = await baueLied(leser(arr(null, 'G'), '{key: C}\n[C]Zeile'), punkt(null));
    expect(blatt.originalKey).toBe('C');
    expect(blatt.targetKey).toBe('G');
  });
});
