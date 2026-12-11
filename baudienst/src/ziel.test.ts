import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { aufraeumen, fremdeNamen, pfadUnter, tauschen } from './ziel';

let ordner: string[] = [];
afterEach(async () => {
  for (const o of ordner) await rm(o, { recursive: true, force: true });
  ordner = [];
});
const neuerOrdner = async () => {
  const o = await mkdtemp(join(tmpdir(), 'ziel-test-'));
  ordner.push(o);
  return o;
};

describe('fremdeNamen – die reine Regel (auch für den Webspace, W5-3)', () => {
  it('nur aktuell, .baudienst.json, .neu-* und .alt-* sind eigen', () => {
    expect(
      fremdeNamen(['aktuell', '.baudienst.json', '.neu-1765', '.alt-1765', '.neu-stand']),
    ).toEqual([]);
  });

  it('alles andere ist fremd – sortiert; auch Ähnliches (wp-config, aktuell2, .neu ohne Zeit, .neu-/x)', () => {
    expect(
      fremdeNamen([
        'wp-content',
        'aktuell',
        'index.php',
        'aktuell2',
        '.neu',
        '.neu-',
        '.alt-a/b',
        '.DS_Store',
        'Aktuell',
      ]),
    ).toEqual([
      '.DS_Store',
      '.alt-a/b',
      '.neu',
      '.neu-',
      'Aktuell',
      'aktuell2',
      'index.php',
      'wp-content',
    ]);
  });

  it('eine leere Liste ist in Ordnung', () => {
    expect(fremdeNamen([])).toEqual([]);
  });
});

describe('pfadUnter', () => {
  it('gibt Pfade unter der Wurzel zurück und weist Ausbrüche ab', () => {
    expect(pfadUnter('/w', 'a/b.html')).toBe('/w/a/b.html');
    for (const schlecht of ['../x', 'a/../../x', '/etc/passwd', '..', '']) {
      expect(() => pfadUnter('/w', schlecht), schlecht).toThrow(/Unzulässiger Pfad/);
    }
  });
});

describe('tauschen', () => {
  it('ersetzt aktuell durch neu und räumt .alt weg', async () => {
    const z = await neuerOrdner();
    await mkdir(join(z, 'aktuell'));
    await writeFile(join(z, 'aktuell/alt.txt'), 'alt');
    await mkdir(join(z, '.neu-1'));
    await writeFile(join(z, '.neu-1/neu.txt'), 'neu');
    await tauschen(z, join(z, '.neu-1'), 1);
    expect(await readdir(z)).toEqual(['aktuell']);
    expect(await readFile(join(z, 'aktuell/neu.txt'), 'utf8')).toBe('neu');
  });

  it('der erste Lauf (noch kein aktuell) geht ohne .alt', async () => {
    const z = await neuerOrdner();
    await mkdir(join(z, '.neu-1'));
    await tauschen(z, join(z, '.neu-1'), 1);
    expect(await readdir(z)).toEqual(['aktuell']);
  });

  it('scheitert das zweite Umbenennen, kommt der alte Stand zurück', async () => {
    const z = await neuerOrdner();
    await mkdir(join(z, 'aktuell'));
    await writeFile(join(z, 'aktuell/alt.txt'), 'alt');
    await expect(tauschen(z, join(z, '.neu-gibt-es-nicht'), 1)).rejects.toThrow();
    expect(await readdir(z)).toEqual(['aktuell']);
    expect(await readFile(join(z, 'aktuell/alt.txt'), 'utf8')).toBe('alt');
  });
});

describe('aufraeumen', () => {
  it('löscht übrige .neu-*; ein ganzer aktuell bleibt, .alt-* daneben wird gelöscht', async () => {
    const z = await neuerOrdner();
    for (const n of ['aktuell', '.neu-1', '.alt-1']) await mkdir(join(z, n));
    await aufraeumen(z);
    expect(await readdir(z)).toEqual(['aktuell']);
  });

  it('fehlt aktuell (Abbruch zwischen den Umbenennungen), kommt der jüngste .alt-* zurück', async () => {
    const z = await neuerOrdner();
    await mkdir(join(z, '.alt-1'));
    await mkdir(join(z, '.alt-2'));
    await writeFile(join(z, '.alt-2/x'), 'stand');
    await aufraeumen(z);
    expect(await readdir(z)).toEqual(['aktuell']);
    expect(await readFile(join(z, 'aktuell/x'), 'utf8')).toBe('stand');
  });

  it('ein fehlender Ordner ist kein Fehler', async () => {
    await expect(aufraeumen('/gibt/es/nicht')).resolves.toBeUndefined();
  });
});
