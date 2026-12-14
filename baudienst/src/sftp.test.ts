import { readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ASKPASS,
  standardStarter,
  batchText,
  lsAuswerten,
  lsPruefen,
  opensshPort,
  sftpArgumente,
  type StartErgebnis,
  type StartOptionen,
  type Starter,
} from './sftp';

const PASSWORT = 'sehr-geheimes-passwort-0815';
const EINSTELLUNG = {
  host: 'www622.your-server.de',
  port: 22,
  user: 'whebde_3',
  passwort: PASSWORT,
  knownHosts: '/Users/test/.ssh/known_hosts',
};

/** Die Beispielausgabe aus der Messung von W5-0 – samt der Zeile `sftp> ls -la`, die der Batch mitdruckt. */
const MESSUNG = `sftp> ls -la
drwx---r-x    4 whebde_3 users        4096 Dec 11 14:39 .
drwx---r-x    4 whebde_3 users        4096 Dec 11 14:39 ..
-rw-r--r--    1 whebde_3 whebde        136 Dec 11 14:39 .htaccess
-rw-r--r--    1 whebde_3 whebde          2 Dec 11 14:39 b.txt
drwxr-xr-x    2 whebde_3 whebde       4096 Dec 11 14:39 v1
`;

describe('lsAuswerten', () => {
  it('liest die Messung aus W5-0 (und überspringt die Zeile „sftp> ls -la“)', () => {
    expect(lsAuswerten(MESSUNG)).toEqual([
      { name: '.', ordner: true, groesse: 4096 },
      { name: '..', ordner: true, groesse: 4096 },
      { name: '.htaccess', ordner: false, groesse: 136 },
      { name: 'b.txt', ordner: false, groesse: 2 },
      { name: 'v1', ordner: true, groesse: 4096 },
    ]);
  });
  it('Jahr statt Uhrzeit, Windows-Zeilenenden, Namen mit Leerzeichen, Symlink-Ziel', () => {
    const t =
      'drwxr-xr-x    2 a b       4096 Jan  5  2025 alt\r\n-rw-r--r--    1 a b 7 Dec 11 4:39 mit leerzeichen.txt\r\nlrwxrwxrwx 1 a b 3 Dec 11 14:39 link -> ziel\r\n';
    expect(lsAuswerten(t).map((e) => [e.name, e.ordner])).toEqual([
      ['alt', true],
      ['mit leerzeichen.txt', false],
      ['link', false],
    ]);
  });
  it('gemessen mit OpenSSH internal-sftp: Linkzähler „?“ und Namen mit Ordner davor', () => {
    const t = `sftp> ls -la .
drwxr-xr-x    ? alwin    wheel          96 Dec 11 16:24 ./.
drwxr-xr-x    ? alwin    wheel         608 Dec 11 16:24 ./..
-rw-r--r--    ? alwin    wheel        1242 Dec 11 16:24 ./.htaccess
drwxr-xr-x    ? alwin    wheel         288 Dec 11 16:24 ./v1
`;
    expect(lsAuswerten(t)).toEqual([
      { name: '.', ordner: true, groesse: 96 },
      { name: '..', ordner: true, groesse: 608 },
      { name: '.htaccess', ordner: false, groesse: 1242 },
      { name: 'v1', ordner: true, groesse: 288 },
    ]);
  });
  it('Leeres und Fehlermeldungen ergeben keine Einträge', () => {
    expect(lsAuswerten('')).toEqual([]);
    expect(lsAuswerten("Couldn't stat remote file: No such file or directory\n")).toEqual([]);
  });
});

describe('lsPruefen (streng – für den Fremd-Schutz)', () => {
  it('liest beide gemessenen Formate (Hetzner und OpenSSH internal-sftp)', () => {
    expect(lsPruefen(MESSUNG).map((e) => e.name)).toEqual(['.', '..', '.htaccess', 'b.txt', 'v1']);
    const intern = `sftp> ls -la .\ndrwxr-xr-x    ? alwin    wheel          96 Dec 11 16:24 ./.\n-rw-r--r--    ? alwin    wheel        1242 Dec 11 16:24 ./.htaccess\n`;
    expect(lsPruefen(intern).map((e) => e.name)).toEqual(['.', '.htaccess']);
  });
  it('eine Zeile in unbekanntem Format (z. B. ISO-Datum) lässt es werfen – nie „leerer Ordner“', () => {
    const fremd = `sftp> ls -la\ndrwx---r-x    4 u g 4096 2026-12-11 14:39 .\n-rw-r--r--    1 u g 136 2026-12-11 14:39 wp-config.php\n`;
    expect(() => lsPruefen(fremd)).toThrow(/unbekanntes Format/);
  });
  it('eine Liste ohne „.“ (oder ganz ohne Einträge) wirft', () => {
    expect(() => lsPruefen('sftp> ls -la\n')).toThrow(/unbekanntes Format/);
    expect(() => lsPruefen('')).toThrow();
    expect(() => lsPruefen('-rw-r--r--    1 u g 136 Dec 11 14:39 a.txt\n')).toThrow();
  });
  it('„total N“ und das Echo stören nicht; eine Fehlerzeile schon', () => {
    expect(
      lsPruefen(`sftp> ls -la\ntotal 8\n${MESSUNG.split('\n').slice(1).join('\n')}`),
    ).toHaveLength(5);
    expect(() => lsPruefen(`${MESSUNG}Couldn't read directory\n`)).toThrow();
  });
});

describe('batchText', () => {
  it('ein Befehl je Zeile, am Ende ein Zeilenumbruch', () => {
    expect(batchText(['mkdir v1', 'put index.html v1/index.html', '-rm v1/a', 'ls -la .'])).toBe(
      'mkdir v1\nput index.html v1/index.html\n-rm v1/a\nls -la .\n',
    );
  });
  it.each([
    ['unbekannter Befehl', ['chmod 777 a']],
    ['zu viele Pfade (Leerzeichen im Pfad)', ['put a b c']],
    ['zu wenige Pfade', ['put a']],
    ['Zeilenumbruch', ['mkdir a\nrm b']],
    ['..', ['rm v1/../x']],
    ['Semikolon', ['rm a;b']],
    ['Platzhalter', ['rm v1/*']],
    ['doppeltes Leerzeichen', ['rm  a']],
    ['Befehl ohne Pfad', ['rm']],
    ['leer', []],
    ['Option an der falschen Stelle', ['rm -rf a']],
  ])('%s wird abgelehnt', (_n, befehle) => {
    expect(() => batchText(befehle)).toThrow();
  });
});

describe('sftpArgumente', () => {
  const a = sftpArgumente(EINSTELLUNG);
  it('-oBatchMode=no steht VOR -b (ssh nimmt die erste Angabe; -b setzt sonst BatchMode=yes und schaltet die Passwort-Abfrage ab)', () => {
    expect(a.indexOf('-oBatchMode=no')).toBeGreaterThanOrEqual(0);
    expect(a.indexOf('-oBatchMode=no')).toBeLessThan(a.indexOf('-b'));
  });
  it('Hostschlüssel wird geprüft: strikt, nur aus der angegebenen Datei, kein accept-new', () => {
    expect(a).toContain('-oStrictHostKeyChecking=yes');
    expect(a).toContain('-oUserKnownHostsFile=/Users/test/.ssh/known_hosts');
    expect(a).toContain('-oGlobalKnownHostsFile=/dev/null');
    expect(a.join(' ')).not.toMatch(/accept-new|StrictHostKeyChecking=no/);
  });
  it('kein Passwort in den Argumenten; Ziel user@host, Port, Batch von stdin', () => {
    expect(a.join(' ')).not.toContain(PASSWORT);
    expect(a.at(-1)).toBe('whebde_3@www622.your-server.de');
    expect(a.slice(a.indexOf('-P'), a.indexOf('-P') + 2)).toEqual(['-P', '22']);
    expect(a.slice(a.indexOf('-b'), a.indexOf('-b') + 2)).toEqual(['-b', '-']);
    expect(a).toContain('-oNumberOfPasswordPrompts=1'); // ein falsches Passwort wird nicht mehrfach probiert
  });
  it('ein Pfad mit Leerzeichen kommt in Anführungszeichen, einer mit Anführungszeichen wird abgelehnt', () => {
    expect(sftpArgumente({ ...EINSTELLUNG, knownHosts: '/Users/a b/known_hosts' })).toContain(
      '-oUserKnownHostsFile="/Users/a b/known_hosts"',
    );
    expect(() => sftpArgumente({ ...EINSTELLUNG, knownHosts: '/a"b' })).toThrow();
  });
});

interface Aufruf {
  programm: string;
  args: string[];
  opt: StartOptionen;
}
function starterAttrappe(
  antwort: Partial<StartErgebnis> | ((a: Aufruf) => Partial<StartErgebnis>) = {},
) {
  const aufrufe: Aufruf[] = [];
  const starter: Starter = (programm, args, opt) => {
    const a = { programm, args, opt };
    aufrufe.push(a);
    const teil = typeof antwort === 'function' ? antwort(a) : antwort;
    return Promise.resolve({
      code: 0,
      stdout: '',
      stderr: '',
      zeitUeberschreitung: false,
      ...teil,
    });
  };
  return { starter, aufrufe };
}

describe('opensshPort (mit Attrappe für den Prozessstart – kein echter Aufruf)', () => {
  it('das Passwort geht nur über die Umgebung des Kindprozesses (SSH_ASKPASS), nie in ein Argument; sonst nur PATH und HOME', async () => {
    const { starter, aufrufe } = starterAttrappe({ stdout: MESSUNG });
    const port = opensshPort(EINSTELLUNG, { starter });
    await port.liste('.');
    await port.ausfuehren(['mkdir v1']);
    expect(aufrufe).toHaveLength(2);
    for (const a of aufrufe) {
      expect(a.programm).toBe('sftp');
      expect([a.programm, ...a.args, a.opt.stdin].join(' ')).not.toContain(PASSWORT);
      expect(Object.keys(a.opt.env).sort()).toEqual([
        'HOME',
        'PATH',
        'SFTP_PASSWORT',
        'SSH_ASKPASS',
        'SSH_ASKPASS_REQUIRE',
      ]);
      expect(a.opt.env.SFTP_PASSWORT).toBe(PASSWORT);
      expect(a.opt.env.SSH_ASKPASS_REQUIRE).toBe('force');
      expect(a.opt.env.SSH_ASKPASS).toBe(ASKPASS);
    }
  });

  it('liste: schickt „ls -la <Ordner>“ und wertet die Ausgabe aus', async () => {
    const { starter, aufrufe } = starterAttrappe({ stdout: MESSUNG });
    const r = await opensshPort(EINSTELLUNG, { starter }).liste('.');
    expect(aufrufe[0].opt.stdin).toBe('ls -la .\n');
    expect(r.map((e) => e.name)).toEqual(['.', '..', '.htaccess', 'b.txt', 'v1']);
  });

  it('liste wirft bei einer Ausgabe in unbekanntem Format, statt einen leeren Ordner zu melden', async () => {
    const { starter } = starterAttrappe({
      stdout: 'drwx 4 u g 4096 2026-12-11 14:39 .\n-rw 1 u g 1 2026-12-11 14:39 wp-config.php\n',
    });
    await expect(opensshPort(EINSTELLUNG, { starter }).liste('.')).rejects.toThrow(
      /unbekanntes Format/,
    );
  });

  it('Exit ≠ 0 wirft mit kurzer Meldung; steht das Passwort in der Ausgabe, wird es unkenntlich gemacht', async () => {
    const { starter } = starterAttrappe({
      code: 255,
      stderr: `Permission denied (password) ${PASSWORT}\n`,
    });
    const err = await opensshPort(EINSTELLUNG, { starter })
      .ausfuehren(['mkdir v1'])
      .catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toMatch(/Exit 255.*Permission denied/);
    expect((err as Error).message).not.toContain(PASSWORT);
  });

  it('Zeitüberschreitung wirft', async () => {
    const { starter } = starterAttrappe({ code: null, zeitUeberschreitung: true });
    await expect(opensshPort(EINSTELLUNG, { starter }).ausfuehren(['mkdir v1'])).rejects.toThrow(
      /Zeitüberschreitung/,
    );
  });

  it('die Zeitgrenze: kurz vorgegeben, beim Hochladen länger', async () => {
    const { starter, aufrufe } = starterAttrappe();
    const port = opensshPort(EINSTELLUNG, { starter });
    await port.ausfuehren(['mkdir v1']);
    await port.ausfuehren(['mkdir v2'], { zeitMs: 300_000, lokalerOrdner: '/tmp/x' });
    expect(aufrufe[0].opt.zeitMs).toBe(60_000);
    expect(aufrufe[1].opt.zeitMs).toBe(300_000);
    expect(aufrufe[1].opt.cwd).toBe('/tmp/x');
  });

  it('ein unsicherer Pfad lässt gar keinen Prozess starten', async () => {
    const { starter, aufrufe } = starterAttrappe();
    const port = opensshPort(EINSTELLUNG, { starter });
    await expect(port.ausfuehren(['put a b c'])).rejects.toThrow();
    await expect(port.liste('a b')).rejects.toThrow();
    await expect(port.holen('../x')).rejects.toThrow();
    expect(aufrufe).toHaveLength(0);
  });

  it('wenn sich das Programm nicht starten lässt, wirft es mit klarem Text (ohne Passwort)', async () => {
    const starter: Starter = () => Promise.reject(new Error(`spawn sftp ENOENT ${PASSWORT}`));
    const err = (await opensshPort(EINSTELLUNG, { starter })
      .ausfuehren(['mkdir v1'])
      .catch((e: Error) => e)) as Error;
    expect(err.message).toMatch(/konnte nicht gestartet werden/);
    expect(err.message).not.toContain(PASSWORT);
  });

  it('holen: lädt in einen eigenen temporären Ordner und liefert den Inhalt', async () => {
    const { starter, aufrufe } = starterAttrappe();
    const echt: Starter = async (p, a, o) => {
      await writeFile(join(o.cwd ?? '.', 'inhalt'), 'Hallo');
      return starter(p, a, o);
    };
    const r = await opensshPort(EINSTELLUNG, { starter: echt }).holen('v1/.dateien');
    expect(r.toString()).toBe('Hallo');
    expect(aufrufe[0].opt.stdin).toBe('get v1/.dateien inhalt\n');
    expect(aufrufe[0].opt.cwd).toContain('baudienst-');
  });
});

describe('standardStarter – Zeitgrenze (W5-4b-1: nichts darf hängen bleiben)', () => {
  it('ein Programm, das nicht endet, wird nach der Zeitgrenze beendet und das Ergebnis kommt trotzdem – mit zeitUeberschreitung', async () => {
    const t0 = Date.now();
    const r = await standardStarter('sleep', ['30'], {
      env: { PATH: process.env.PATH ?? '' },
      stdin: '',
      zeitMs: 150,
    });
    expect(r.zeitUeberschreitung).toBe(true);
    expect(r.code).not.toBe(0); // beendet durch SIGTERM (code null), nicht „fertig“
    expect(Date.now() - t0).toBeLessThan(10_000);
  });

  it('ein Programm, das rechtzeitig endet, ist keine Überschreitung', async () => {
    const r = await standardStarter('echo', ['hallo'], {
      env: { PATH: process.env.PATH ?? '' },
      stdin: '',
      zeitMs: 10_000,
    });
    expect(r).toMatchObject({ code: 0, zeitUeberschreitung: false });
    expect(r.stdout).toBe('hallo\n');
  });
});

describe('askpass.sh', () => {
  it('enthält kein Passwort, gibt nur die Umgebungsvariable aus und ist ausführbar', async () => {
    const text = await readFile(ASKPASS, 'utf8');
    expect(text).toContain('$SFTP_PASSWORT');
    expect(text).not.toMatch(/passwort\s*=/i);
    expect((await stat(ASKPASS)).mode & 0o111).not.toBe(0);
  });
});
