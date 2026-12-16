import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  einstellungenAus,
  einstellungenLaden,
  ERLAUBTE_INSTANZ,
  Fehlt,
  seitenPortAus,
  tokenLesen,
} from './einstellungen';
import { STANDARD_PORT } from './seite/server';

const GRUND = { churchtools: ERLAUBTE_INSTANZ, propresenter: 'http://127.0.0.1:64375' };
const KENNUNG = '0f8c2a6e-1b2c-4d5e-8f90-123456789abc';

describe('einstellungenAus', () => {
  it('ergänzt Vorgaben und legt beim ersten Start die Kennung an', () => {
    const r = einstellungenAus(JSON.stringify(GRUND), () => KENNUNG, 'Mac mini');
    expect(r.e).toEqual({
      churchtools: ERLAUBTE_INSTANZ,
      propresenter: 'http://127.0.0.1:64375',
      modul: 'dienstplaner',
      name: null,
      rechner: 'Mac mini',
      mitschalten: true,
      kennung: KENNUNG,
    });
    expect(r.neu).toBe(true);
    expect(r.roh).toEqual({ ...GRUND, kennung: KENNUNG });
  });

  it('eine vorhandene Kennung bleibt', () => {
    const r = einstellungenAus(JSON.stringify({ ...GRUND, kennung: KENNUNG }), () => 'anders-1234');
    expect(r.neu).toBe(false);
    expect(r.e.kennung).toBe(KENNUNG);
  });

  it('nur die Test-Instanz; kaputte Kennung und kaputtes JSON mit verständlicher Meldung', () => {
    expect(() =>
      einstellungenAus(
        JSON.stringify({ ...GRUND, churchtools: 'https://ecg-donrath.church.tools' }),
      ),
    ).toThrow(/nur/);
    expect(() => einstellungenAus(JSON.stringify({ ...GRUND, kennung: 'X!' }))).toThrow(/kennung/);
    expect(() => einstellungenAus('{')).toThrow(/kein gültiges JSON/);
    expect(() => einstellungenAus(JSON.stringify({ churchtools: ERLAUBTE_INSTANZ }))).toThrow(
      /propresenter/,
    );
  });
});

describe('Dateien im Ordner', () => {
  let ordner: string;
  beforeEach(() => {
    ordner = mkdtempSync(join(tmpdir(), 'bruecke-'));
  });
  afterEach(() => {
    rmSync(ordner, { recursive: true });
  });

  it('schreibt die neue Kennung zurück – beim zweiten Start dieselbe', () => {
    writeFileSync(join(ordner, 'einstellungen.json'), JSON.stringify(GRUND));
    const log: string[] = [];
    const erst = einstellungenLaden(ordner, (x) => log.push(x));
    const datei = JSON.parse(readFileSync(join(ordner, 'einstellungen.json'), 'utf8')) as {
      kennung: string;
    };
    expect(datei.kennung).toBe(erst.kennung);
    expect(einstellungenLaden(ordner, (x) => log.push(x)).kennung).toBe(erst.kennung);
    expect(log).toHaveLength(1);
  });

  it('der Schlüssel muss nur für den eigenen Benutzer lesbar sein (außer unter Windows)', () => {
    expect(() => tokenLesen(ordner, false)).toThrow(Fehlt);
    const datei = join(ordner, 'token');
    writeFileSync(datei, ' abc \n');
    chmodSync(datei, 0o644);
    expect(() => tokenLesen(ordner, false)).toThrow(/chmod 600/);
    expect(() => tokenLesen(ordner, false)).not.toThrow(Fehlt);
    expect(tokenLesen(ordner, true)).toBe('abc');
    chmodSync(datei, 0o600);
    expect(tokenLesen(ordner, false)).toBe('abc');
  });
});

describe('Noch nicht eingerichtet (A17-5)', () => {
  it('fehlt einstellungen.json, ist das „Fehlt“ – kein Fehler, die Seite zeigt es nur', () => {
    const ordner = mkdtempSync(join(tmpdir(), 'bruecke-'));
    try {
      expect(() => einstellungenLaden(ordner, () => undefined)).toThrow(Fehlt);
    } finally {
      rmSync(ordner, { recursive: true });
    }
  });

  it('eine kaputte Datei ist dagegen ein Fehler mit Meldung, kein „Fehlt“', () => {
    expect(() => einstellungenAus('{kaputt')).toThrow(/kein gültiges JSON/);
    expect(() => einstellungenAus('{kaputt')).not.toThrow(Fehlt);
  });
});

describe('seitenPortAus – Port der Einrichtungsseite', () => {
  it('ohne Datei oder ohne Eintrag: Standard, nicht fest (darf ausweichen)', () => {
    expect(seitenPortAus(null)).toEqual({ port: STANDARD_PORT, fest: false });
    expect(seitenPortAus(JSON.stringify(GRUND))).toEqual({ port: STANDARD_PORT, fest: false });
  });

  it('eingetragen: dieser Port, fest – auch wenn der Rest der Datei nicht passt', () => {
    expect(seitenPortAus(JSON.stringify({ port: 48000 }))).toEqual({ port: 48000, fest: true });
  });

  it('ungültige Ports zählen nicht (unter 1024, über 65535, keine ganze Zahl, Text)', () => {
    for (const port of [80, 70000, 4.5, '48000']) {
      expect(seitenPortAus(JSON.stringify({ port }))).toEqual({ port: STANDARD_PORT, fest: false });
    }
    expect(seitenPortAus('{kaputt')).toEqual({ port: STANDARD_PORT, fest: false });
  });

  it('einstellungenAus meldet einen ungültigen Port', () => {
    expect(() => einstellungenAus(JSON.stringify({ ...GRUND, port: 80 }))).toThrow(/port/);
  });
});
