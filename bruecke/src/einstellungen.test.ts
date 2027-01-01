import {
  chmodSync,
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
import { INSTANZ_MELDUNG } from '@shared/propresenter/einrichten';
import {
  andereInstanz,
  einstellungenAus,
  einstellungenLaden,
  einrichtungPlanen,
  Fehlt,
  instanzPruefen,
  portSpeichern,
  standardOrdner,
  seitenPortAus,
  tokenLesen,
  tokenLoeschen,
  tokenResteLoeschen,
  tokenSchreiben,
} from './einstellungen';
import { STANDARD_PORT } from './seite/server';

/** Schon eingerichtete Brücken stehen auf dieser Adresse – sie muss weiter gelten. */
const TEST_INSTANZ = 'https://test-ecg-donrath.church.tools';
const GRUND = { churchtools: TEST_INSTANZ, propresenter: 'http://127.0.0.1:64375' };
const KENNUNG = '0f8c2a6e-1b2c-4d5e-8f90-123456789abc';

describe('einstellungenAus', () => {
  it('ergänzt Vorgaben und legt beim ersten Start die Kennung an', () => {
    const r = einstellungenAus(JSON.stringify(GRUND), () => KENNUNG, 'Mac mini');
    expect(r.e).toEqual({
      churchtools: TEST_INSTANZ,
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

  it('nur passende Adressen; kaputte Kennung und kaputtes JSON mit verständlicher Meldung', () => {
    expect(() =>
      einstellungenAus(
        JSON.stringify({ ...GRUND, churchtools: 'https://ct.eure-gemeinde.example' }),
      ),
    ).toThrow(INSTANZ_MELDUNG);
    expect(() => einstellungenAus(JSON.stringify({ ...GRUND, kennung: 'X!' }))).toThrow(/kennung/);
    expect(() => einstellungenAus('{')).toThrow(/kein gültiges JSON/);
    expect(() => einstellungenAus(JSON.stringify({ churchtools: TEST_INSTANZ }))).toThrow(
      /propresenter/,
    );
  });
});

describe('ProPresenter-Adresse mit Zugangsdaten', () => {
  it.each(['http://name:geheim@127.0.0.1:64375', 'http://name@127.0.0.1:64375'])(
    '%s wird abgelehnt, die Meldung nennt sie nicht',
    (propresenter) => {
      const lesen = () => einstellungenAus(JSON.stringify({ ...GRUND, propresenter }));
      expect(lesen).toThrow(/Zugangsdaten/);
      expect(lesen).not.toThrow(/geheim|name@/);
    },
  );
});

describe('Dateien im Ordner', () => {
  it('tokenResteLoeschen nimmt nur die eigenen Hilfsdateien des Schlüssels', () => {
    const bleibt = [
      'einstellungen.json',
      'einstellungen.json.neu-0123abcd',
      'token',
      'token.neu-0123abc',
      'token.neu-0123abcde',
      'token.neu-0123abcg',
      'x-token.neu-0123abcd',
    ];
    for (const n of [...bleibt, 'token.neu-0123abcd', 'token.neu-ffffffff'])
      writeFileSync(join(ordner, n), 'x');
    // Ein Ordner dieses Namens bleibt – und hält das Übrige nicht auf.
    mkdirSync(join(ordner, 'token.neu-00000000'));
    expect(tokenResteLoeschen(ordner)).toBe(2);
    expect(readdirSync(ordner).sort()).toEqual([...bleibt, 'token.neu-00000000'].sort());
    expect(tokenResteLoeschen(join(ordner, 'gibt-es-nicht'))).toBe(0);
  });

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

describe('Schreiben von der Einrichtungsseite (A17-5c)', () => {
  let ordner: string;
  beforeEach(() => {
    ordner = mkdtempSync(join(tmpdir(), 'bruecke-'));
  });
  afterEach(() => rmSync(ordner, { recursive: true, force: true }));

  it('instanzPruefen: passende Adresse ohne Schrägstrich, sonst die Meldung – ohne die Eingabe zu wiederholen', () => {
    expect(instanzPruefen(` ${TEST_INSTANZ}/ `)).toBe(TEST_INSTANZ);
    expect(instanzPruefen('https://ecg-donrath.church.tools')).toBe(
      'https://ecg-donrath.church.tools',
    );
    expect(() => instanzPruefen('https://ich:geheim@boese.example')).toThrow(
      new Error(INSTANZ_MELDUNG),
    );
    // dieselbe Regel in der Datei
    expect(() =>
      einstellungenAus(JSON.stringify({ ...GRUND, churchtools: 'https://boese.example' })),
    ).toThrow(INSTANZ_MELDUNG);
  });

  it('einrichtungPlanen: andere Instanz → neue Kennung, Modul weg; Name und Mitschalten bleiben', () => {
    const vorher = JSON.stringify({
      ...GRUND,
      kennung: KENNUNG,
      name: 'Regie',
      modul: 'dienstplaner-test',
      mitschalten: false,
    });
    const churchtools = 'https://ecg-donrath.church.tools';
    const neu = JSON.parse(einrichtungPlanen(vorher, { ...GRUND, churchtools })) as Record<
      string,
      unknown
    >;
    expect(neu).toMatchObject({ churchtools, name: 'Regie', mitschalten: false });
    expect(neu.modul).toBeUndefined();
    expect(typeof neu.kennung).toBe('string');
    expect(neu.kennung).not.toBe(KENNUNG);
  });

  it('andereInstanz: Schreibweise zählt nicht, keine Datei oder keine Adresse heißt nein', () => {
    const datei = (churchtools: string) => JSON.stringify({ churchtools });
    expect(andereInstanz(datei('https://TEST-ecg-donrath.church.tools/'), TEST_INSTANZ)).toBe(
      false,
    );
    expect(andereInstanz(null, TEST_INSTANZ)).toBe(false);
    expect(andereInstanz('{}', TEST_INSTANZ)).toBe(false);
    expect(andereInstanz(datei('https://a.church.tools'), TEST_INSTANZ)).toBe(true);
    expect(andereInstanz(datei('https://ct.eure-gemeinde.example'), TEST_INSTANZ)).toBe(true);
  });

  it('einrichtungPlanen: setzt Adressen und Port, behält alles andere, legt fehlende Kennung an', () => {
    const vorher = JSON.stringify({
      ...GRUND,
      kennung: KENNUNG,
      name: 'Regie',
      mitschalten: false,
    });
    const neu = JSON.parse(
      einrichtungPlanen(vorher, { ...GRUND, propresenter: 'http://10.0.0.5:1025', port: 47900 }),
    ) as Record<string, unknown>;
    expect(neu).toEqual({
      ...GRUND,
      propresenter: 'http://10.0.0.5:1025',
      kennung: KENNUNG,
      name: 'Regie',
      mitschalten: false,
      port: 47900,
    });
    const frisch = JSON.parse(einrichtungPlanen(null, GRUND)) as Record<string, unknown>;
    expect(typeof frisch.kennung).toBe('string');
    expect(frisch.port).toBeUndefined();
    expect(() => einrichtungPlanen(null, { ...GRUND, propresenter: 'nix' })).toThrow();
    expect(() => einrichtungPlanen(null, { ...GRUND, port: 80 })).toThrow();
  });

  it('tokenSchreiben: 0600, keine Hilfsdatei bleibt, tokenLesen liest ihn; tokenLoeschen auch ohne Datei', () => {
    tokenSchreiben(ordner, 'x'.repeat(40));
    expect(tokenLesen(ordner)).toBe('x'.repeat(40));
    if (process.platform !== 'win32') {
      expect(statSync(join(ordner, 'token')).mode & 0o777).toBe(0o600);
    }
    expect(readdirSync(ordner)).toEqual(['token']);
    tokenLoeschen(ordner);
    expect(() => tokenLesen(ordner)).toThrow(Fehlt);
    expect(() => tokenLoeschen(ordner)).not.toThrow();
  });

  it('portSpeichern: nur in eine gültige Datei, alles andere bleibt', () => {
    expect(() => portSpeichern(ordner, 47900)).toThrow(Fehlt);
    writeFileSync(
      join(ordner, 'einstellungen.json'),
      JSON.stringify({ ...GRUND, kennung: KENNUNG }),
    );
    portSpeichern(ordner, 47900);
    expect(JSON.parse(readFileSync(join(ordner, 'einstellungen.json'), 'utf8'))).toEqual({
      ...GRUND,
      kennung: KENNUNG,
      port: 47900,
    });
    expect(() => portSpeichern(ordner, 80)).toThrow();
  });
});

describe('standardOrdner – der Ordner der Brücke je System (A17-6b)', () => {
  it('Mac: Application Support', () => {
    expect(standardOrdner('darwin', {}, '/Users/anna')).toBe(
      '/Users/anna/Library/Application Support/ProPresenter-Bruecke',
    );
  });

  it('Windows: LOCALAPPDATA, ohne die Variable AppData\\Local im Benutzerordner', () => {
    expect(
      standardOrdner(
        'win32',
        { LOCALAPPDATA: 'C:\\Users\\anna\\AppData\\Local' },
        'C:\\Users\\anna',
      ),
    ).toBe('C:\\Users\\anna\\AppData\\Local\\ProPresenter-Bruecke');
    expect(standardOrdner('win32', {}, 'C:\\Users\\anna')).toBe(
      'C:\\Users\\anna\\AppData\\Local\\ProPresenter-Bruecke',
    );
  });

  it('sonst (Linux, CI): XDG_DATA_HOME bzw. ~/.local/share – nie mehr ~/propresenter-bruecke', () => {
    expect(standardOrdner('linux', { XDG_DATA_HOME: '/daten' }, '/home/anna')).toBe(
      '/daten/ProPresenter-Bruecke',
    );
    expect(standardOrdner('linux', {}, '/home/anna')).toBe(
      '/home/anna/.local/share/ProPresenter-Bruecke',
    );
    for (const s of ['darwin', 'win32', 'linux'] as const) {
      expect(standardOrdner(s, {}, '/h')).not.toContain('propresenter-bruecke');
    }
  });
});
