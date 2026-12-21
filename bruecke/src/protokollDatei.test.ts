import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PROTOKOLL_ALT, PROTOKOLL_DATEI, protokollDatei } from './protokollDatei';

let ordner: string;
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'bruecke-protokoll-'));
});
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

const lesen = (n: string) => readFileSync(join(ordner, n), 'utf8');

describe('protokoll.txt (A17-6b)', () => {
  it('schreibt UTF-8 Zeile für Zeile, nur für den eigenen Benutzer', () => {
    const d = protokollDatei({ ordner, ersatz: () => {} });
    d.freigeben();
    d.schreiben('21.12.2026 14:00  Brücke gestartet – Lied „Größer“');
    d.schreiben('zweite');
    expect(lesen(PROTOKOLL_DATEI)).toBe(
      '21.12.2026 14:00  Brücke gestartet – Lied „Größer“\nzweite\n',
    );
    if (process.platform !== 'win32') {
      expect(statSync(join(ordner, PROTOKOLL_DATEI)).mode & 0o777).toBe(0o600);
    }
  });

  it('über der Grenze wird gedreht – genau eine ältere Datei, die jüngste Zeile steht in der neuen', () => {
    const d = protokollDatei({ ordner, ersatz: () => {}, max: 30 });
    d.freigeben();
    for (const z of [
      'eins-eins-eins',
      'zwei-zwei-zwei',
      'drei-drei-drei',
      'vier-vier-vier',
      'fuenf-fuenf',
    ])
      d.schreiben(z);
    expect(readdirSync(ordner).sort()).toEqual([PROTOKOLL_ALT, PROTOKOLL_DATEI].sort());
    expect(lesen(PROTOKOLL_DATEI)).toBe('fuenf-fuenf\n');
    expect(lesen(PROTOKOLL_ALT)).toBe('drei-drei-drei\nvier-vier-vier\n');
    for (const n of readdirSync(ordner))
      expect(statSync(join(ordner, n)).size).toBeLessThanOrEqual(30);
  });

  it('eine vorhandene Datei zählt mit (Neustart)', () => {
    const erste = protokollDatei({ ordner, ersatz: () => {}, max: 30 });
    erste.freigeben();
    erste.schreiben('vorher-vorher-vorher');
    const zweite = protokollDatei({ ordner, ersatz: () => {}, max: 30 });
    zweite.freigeben();
    zweite.schreiben('danach-danach');
    expect(lesen(PROTOKOLL_ALT)).toBe('vorher-vorher-vorher\n');
    expect(lesen(PROTOKOLL_DATEI)).toBe('danach-danach\n');
  });

  it('Schreiben scheitert leise: kein Wurf, einmal gemeldet, danach geht es von selbst weiter', () => {
    const meldungen: string[] = [];
    const d = protokollDatei({ ordner, ersatz: (t) => meldungen.push(t) });
    d.freigeben();
    // protokoll.txt ist ein Ordner – Anhängen scheitert.
    mkdirSync(join(ordner, PROTOKOLL_DATEI));
    expect(() => {
      d.schreiben('a');
      d.schreiben('b');
    }).not.toThrow();
    expect(meldungen).toHaveLength(1);
    expect(meldungen[0]).toContain('protokoll.txt lässt sich nicht schreiben');
    rmSync(join(ordner, PROTOKOLL_DATEI), { recursive: true });
    d.schreiben('c');
    expect(lesen(PROTOKOLL_DATEI)).toBe('c\n');
  });

  it('vor freigeben() wird nichts geschrieben; danach kommen die zurückgehaltenen Zeilen zuerst', () => {
    const d = protokollDatei({ ordner, ersatz: () => {} });
    d.schreiben('früh');
    expect(readdirSync(ordner)).toEqual([]);
    d.freigeben();
    d.schreiben('spät');
    expect(lesen(PROTOKOLL_DATEI)).toBe('früh\nspät\n');
  });

  it('verwerfen(): ein Start, der gleich wieder endet, hinterlässt nichts – auch kein Drehen', () => {
    const erste = protokollDatei({ ordner, ersatz: () => {}, max: 20 });
    erste.freigeben();
    erste.schreiben('läuft-läuft-läuft');
    const zweite = protokollDatei({ ordner, ersatz: () => {}, max: 20 });
    zweite.schreiben('zweiter Start, gleich vorbei');
    zweite.verwerfen();
    expect(readdirSync(ordner)).toEqual([PROTOKOLL_DATEI]);
    expect(lesen(PROTOKOLL_DATEI)).toBe('läuft-läuft-läuft\n');
  });
});
