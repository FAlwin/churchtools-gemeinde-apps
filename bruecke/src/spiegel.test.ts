import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { dateiSpiegel, SPIEGEL_DATEI } from './spiegel';

let ordner: string;
beforeEach(() => {
  ordner = mkdtempSync(join(tmpdir(), 'bruecke-spiegel-'));
});
afterEach(() => rmSync(ordner, { recursive: true, force: true }));

const MERK = {
  terminId: 397,
  kennung: 'a1b2c3d4-0000-4000-8000-000000000001',
  playlist: 'PL-1',
  eintraege: [{ uuid: 'E-1', key: 'p:1' as const, gesendet: 'placeholder' }],
};

describe('merkliste.json', () => {
  it('liest, was es schreibt – nur für den eigenen Benutzer lesbar', () => {
    const log: string[] = [];
    const s = dateiSpiegel(ordner, (t) => log.push(t));
    s.schreiben({ merk: MERK, sendung: null });
    expect(s.lesen()).toEqual({ merk: MERK, sendung: null });
    if (process.platform !== 'win32') {
      expect(statSync(join(ordner, SPIEGEL_DATEI)).mode & 0o777).toBe(0o600);
    }
    expect(log).toEqual([]);
  });

  it('ohne Datei: `null`, still – beim ersten Start gibt es noch keine', () => {
    const log: string[] = [];
    expect(dateiSpiegel(ordner, (t) => log.push(t)).lesen()).toBeNull();
    expect(log).toEqual([]);
  });

  it('kaputte Datei: `null` und eine Meldung, kein Absturz', () => {
    const log: string[] = [];
    writeFileSync(join(ordner, SPIEGEL_DATEI), '{"art":"bruecke-merkliste",');
    expect(dateiSpiegel(ordner, (t) => log.push(t)).lesen()).toBeNull();
    expect(log).toEqual(['merkliste.json ist nicht in unserer Form – es gilt die Ablage']);
  });

  it('eine bleibend kaputte Datei steht nur einmal da – dann die Entwarnung', () => {
    const log: string[] = [];
    const s = dateiSpiegel(ordner, (t) => log.push(t));
    writeFileSync(join(ordner, SPIEGEL_DATEI), '{');
    s.lesen();
    s.lesen();
    expect(log).toHaveLength(1);
    s.schreiben({ merk: MERK, sendung: null });
    s.lesen();
    expect(log.at(-1)).toBe('merkliste.json wieder lesbar');
  });

  it('auch eine nicht lesbare Datei steht nur einmal da', () => {
    const log: string[] = [];
    const s = dateiSpiegel(ordner, (t) => log.push(t));
    mkdirSync(join(ordner, SPIEGEL_DATEI)); // ein Ordner statt der Datei → Lesefehler, nicht „fehlt“
    s.lesen();
    s.lesen();
    expect(log).toHaveLength(1);
    expect(log[0]).toContain('nicht lesbar');
  });

  it('ersetzt die Datei als Ganzes und lässt keine Hilfsdatei liegen', () => {
    const s = dateiSpiegel(ordner, () => undefined);
    s.schreiben({ merk: MERK, sendung: null });
    s.schreiben({ merk: null, sendung: null });
    expect(JSON.parse(readFileSync(join(ordner, SPIEGEL_DATEI), 'utf8'))).toMatchObject({
      merk: null,
    });
    expect(readFileSync(join(ordner, SPIEGEL_DATEI), 'utf8').endsWith('\n')).toBe(true);
    expect(readdirSync(ordner)).toEqual([SPIEGEL_DATEI]);
  });
});
