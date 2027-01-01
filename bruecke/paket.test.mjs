import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ORDNER_NAME } from './src/einstellungen';
import {
  ZIELE,
  istVorab,
  nodeAngabenPruefen,
  nodeQuelle,
  pruefsummeAus,
  pruefsummenText,
  versionAusTag,
} from './paket.mjs';

const HIER = dirname(fileURLToPath(import.meta.url));
const lies = (...p) => readFileSync(join(HIER, ...p), 'utf8');
const NODE_JSON = JSON.parse(lies('node.json'));
const H = (z) => z.repeat(64);

describe('Paket der ProPresenter-Brücke (A17-6c)', () => {
  it('nimmt die Version aus dem Tag – nur bruecke-vX.Y.Z[-zusatz]', () => {
    expect(versionAusTag('bruecke-v1.0.0')).toBe('1.0.0');
    expect(versionAusTag('bruecke-v1.0.0-rc1')).toBe('1.0.0-rc1');
    expect(() => versionAusTag('dienstplan-v1.0.0')).toThrow(/bruecke-v/);
    expect(() => versionAusTag('bruecke-v1.0')).toThrow(/X\.Y\.Z/);
    expect(() => versionAusTag('bruecke-v1.0.0/../x')).toThrow(/X\.Y\.Z/);
  });

  it('eine Version mit Zusatz ist eine Vorabversion', () => {
    expect(istVorab('1.0.0-rc1')).toBe(true);
    expect(istVorab('1.0.0')).toBe(false);
  });

  it('node.json im Repo: Node 26 und je System eine SHA-256', () => {
    expect(() => nodeAngabenPruefen(NODE_JSON)).not.toThrow();
    expect(() => nodeAngabenPruefen({ ...NODE_JSON, version: '24.14.0' })).toThrow(/Node 26/);
    const ohne = { ...NODE_JSON, sha256: { ...NODE_JSON.sha256, 'win-x64': 'abc' } };
    expect(() => nodeAngabenPruefen(ohne)).toThrow(/win-x64/);
  });

  it('weiß, woher Node kommt und welche Datei daraus ins Paket geht', () => {
    const a = { version: '26.15.1', sha256: { 'darwin-arm64': H('a'), 'win-x64': H('b') } };
    expect(nodeQuelle(a, ZIELE[0])).toEqual({
      url: 'https://nodejs.org/dist/v26.15.1/node-v26.15.1-darwin-arm64.tar.gz',
      archiv: 'node-v26.15.1-darwin-arm64.tar.gz',
      sha256: H('a'),
      programm: 'node-v26.15.1-darwin-arm64/bin/node',
      lizenz: 'node-v26.15.1-darwin-arm64/LICENSE',
    });
    const win = nodeQuelle(a, ZIELE[2]);
    expect(win.url).toBe('https://nodejs.org/dist/v26.15.1/node-v26.15.1-win-x64.zip');
    expect(win.programm).toBe('node-v26.15.1-win-x64/node.exe');
  });

  it('SHA256SUMS im Format von shasum – und genau eine Zeile je Datei zählt', () => {
    const text = pruefsummenText([
      { name: 'b.zip', sha256: H('1') },
      { name: 'a.tar.gz', sha256: H('2') },
    ]);
    expect(text).toBe(`${H('2')}  a.tar.gz\n${H('1')}  b.zip\n`);
    expect(pruefsummeAus(text, 'b.zip')).toBe(H('1'));
    expect(pruefsummeAus(`${H('A')} *x.zip\r\n`, 'x.zip')).toBe(H('a'));
    expect(pruefsummeAus(text, 'c.zip')).toBeNull();
    expect(pruefsummeAus(`${text}${H('3')}  b.zip\n`, 'b.zip')).toBeNull();
    expect(() => pruefsummenText([{ name: 'x', sha256: 'kurz' }])).toThrow();
  });
});

describe('Skripte und Paket nennen dasselbe (Wächter A17-6c)', () => {
  const sh = lies('einrichten.sh');
  const ps1 = lies('einrichten.ps1');
  const probe = lies('probe-einrichten.mjs');
  const workflow = lies('..', '.github', 'workflows', 'bruecke-release.yml');
  const feld = (text, muster) => muster.exec(text)?.[1];

  it('dieselbe Version in einrichten.sh und einrichten.ps1', () => {
    const v = feld(sh, /^BRUECKE_VERSION="([^"]+)"/m);
    expect(v).toMatch(/^\d+\.\d+\.\d+/);
    expect(feld(ps1, /^\$BRUECKE_VERSION = '([^']+)'/m)).toBe(v);
  });

  it('derselbe Ordner wie standardOrdner() der Brücke', () => {
    expect(feld(sh, /^ORDNER_NAME="([^"]+)"/m)).toBe(ORDNER_NAME);
    expect(feld(ps1, /^\$ORDNER_NAME = '([^']+)'/m)).toBe(ORDNER_NAME);
    expect(probe).toContain(`'${ORDNER_NAME}'`);
  });

  it('dieselben Archivnamen wie paket.mjs – im Skript, in der Probe und im Release', () => {
    for (const z of ZIELE.filter((z) => z.node.startsWith('darwin'))) expect(sh).toContain(z.name);
    expect(feld(ps1, /^\$ARCHIV = '([^']+)'/m)).toBe(ZIELE.find((z) => z.node === 'win-x64').name);
    for (const z of ZIELE) expect(workflow).toContain(`dist/paket/${z.name}`);
  });

  it('einrichten.ps1 hat keine typografischen Anführungszeichen außerhalb von Kommentaren', () => {
    // PowerShell liest „ “ ” ‚ ‘ ’ als Anführungszeichen – im Text beendeten sie die Zeichenkette (Trockenlauf 21.12.2026).
    const zeilen = ps1
      .split('\n')
      .map((z, i) => [i + 1, z.replace(/#.*$/, '')])
      .filter(([, z]) => /[\u2018-\u201F]/.test(z));
    expect(zeilen).toEqual([]);
  });

  it('„Bisherige Brücke beenden“ steht nur da, wenn es schon eine gibt', () => {
    expect(sh).toMatch(
      /if \[ -d "\$PROGRAMM" \]; then\s+sag " {2}Bisherige Brücke beenden und tauschen …"\s+else/,
    );
    expect(ps1).toMatch(
      /if \(Test-Path -LiteralPath \$Programm\) \{\s+Sag ' {2}Bisherige Brücke beenden und tauschen …'\s+\} else/,
    );
  });

  it('falsche Prüfsumme: die Meldung stimmt auch beim ersten Mal', () => {
    for (const skript of [sh, ps1]) {
      expect(skript).toContain(
        'Die Prüfsumme von $ARCHIV stimmt nicht – es wurde nichts geändert.',
      );
      expect(skript).not.toContain('bisherige Brücke läuft weiter');
    }
  });

  it('derselbe Autostart-Name in Skript und Probe', () => {
    const label = feld(sh, /^LABEL="([^"]+)"/m);
    expect(probe).toContain(`'${label}'`);
    expect(probe).toContain(`'${feld(ps1, /^\$RUN_NAME = '([^']+)'/m)}'`);
  });
});

describe('Quelle der Einrichtungs-Skripte', () => {
  it.skipIf(process.platform === 'win32').each([
    ['http://127.0.0.1:9', true],
    ['HTTP://127.0.0.1:9', true],
    ['ftp://beispiel.example', true],
    ['/gibt/es/nicht', false],
  ])(
    'einrichten.sh --quelle %s: abgelehnt = %s, bevor etwas angelegt wird',
    (quelle, abgelehnt) => {
      const heim = mkdtempSync(join(tmpdir(), 'bruecke-quelle-'));
      try {
        const skript = [join(HIER, 'einrichten.sh'), '--nicht-oeffnen', '--quelle', quelle];
        // Ein eigenes HOME: Der echte Ordner der Brücke bleibt außen vor.
        const r = spawnSync('/bin/bash', skript, {
          encoding: 'utf8',
          env: { ...process.env, HOME: heim },
        });
        expect(r.status).toBe(1);
        expect(/nur eine Adresse mit https/.test(r.stderr)).toBe(abgelehnt);
        if (abgelehnt) expect(existsSync(join(heim, 'Library'))).toBe(false);
      } finally {
        rmSync(heim, { recursive: true, force: true });
      }
    },
  );

  it('einrichten.ps1 hat dieselbe Prüfung und lädt nur über https', () => {
    const ps = lies('einrichten.ps1');
    expect(ps).toContain("if ($Quelle -match '://' -and $Quelle -notmatch '^https://') {");
    expect(ps).toMatch(/function Einrichten \{\s+Quelle-Pruefen/);
    expect(ps).not.toContain('^https?://');
  });
});
