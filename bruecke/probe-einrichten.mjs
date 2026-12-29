/**
 * **Probe: Einrichten, Aktualisieren und Entfernen auf einem echten Rechner** (A17-6c, Bauplan A17-6 Punkt 8). Läuft im
 * Release-Workflow auf den Runnern Mac Apple, Mac Intel und Windows – **nie auf einem Rechner, auf dem eine echte Brücke
 * läuft**: Die Probe richtet im echten Standardordner ein, schreibt den Autostart und entfernt am Ende alles samt Daten.
 *
 *   node bruecke/probe-einrichten.mjs --neu <ordner> --version <V> --vorher <ordner> --version-vorher <V0>
 *
 * `--neu`/`--vorher`: je ein Ordner mit den Archiven und SHA256SUMS aus `paket.mjs` (zwei Versionen, damit Aktualisieren
 * wirklich eine andere Version einsetzt). Die Skripte laufen wie bei einer Gemeinde: Mac `cat einrichten.sh | bash -s --`
 * (die Eingabe ist das Skript), Windows `& ([scriptblock]::Create(…))` in Windows PowerShell 5.1.
 *
 * Geprüft (jede Stufe mit Ende-Code, laufender Brücke, Version auf der Seite, Autostart, unberührten Daten):
 *  1. Signatur von Node im Paket (Mac `codesign`, Windows Authenticode) – das Packen hat die Datei nicht verändert.
 *  2. Einrichten der vorigen Version.
 *  3. Falsche Prüfsumme → Abbruch vor dem Tausch, DIESELBE Brücke (Lauf-Kennung) läuft weiter.
 *  4. Archiv mit falscher `--version` → Abbruch vor dem Tausch, dieselbe Brücke läuft weiter.
 *  5. Aktualisieren auf die neue Version; Einstellungen, Schlüssel, Merkliste Byte für Byte gleich.
 *  6. Noch einmal einrichten (gleiche Version).
 *  7. Neue Brücke meldet sich nicht → die vorige kommt zurück.
 *  8. Entfernen (Daten behalten), zweimal.
 *  9. Eine von woanders gestartete Brücke hält den Ordner → Einrichten bricht ab, sie läuft weiter.
 * 10. Danach (hart beendet, laeuft.json bleibt) einrichten → übernimmt den Ordner; Entfernen mit Daten → Ordner weg.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRUEFSUMMEN, ZIELE, pruefsummenText, sha256 } from './paket.mjs';

const HIER = dirname(fileURLToPath(import.meta.url));
const WINDOWS = process.platform === 'win32';
const MAC = process.platform === 'darwin';
if (!WINDOWS && !MAC) throw new Error('Die Probe läuft nur auf Mac und Windows.');

const wert = (n) => {
  const i = process.argv.indexOf(n);
  if (i < 0 || !process.argv[i + 1]) throw new Error(`Angabe ${n} fehlt.`);
  return process.argv[i + 1];
};
const NEU = resolve(wert('--neu'));
const V = wert('--version');
const VORHER = resolve(wert('--vorher'));
const V0 = wert('--version-vorher');

const ORDNER = WINDOWS
  ? join(process.env.LOCALAPPDATA, 'ProPresenter-Bruecke')
  : join(homedir(), 'Library', 'Application Support', 'ProPresenter-Bruecke');
const PROGRAMM_NODE = join(ORDNER, 'programm', WINDOWS ? 'node.exe' : 'node');
const LABEL = 'io.github.falwin.propresenter-bruecke';
const PLIST = join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);
const LNK = WINDOWS
  ? join(
      process.env.APPDATA,
      'Microsoft',
      'Windows',
      'Start Menu',
      'Programs',
      'ProPresenter-Brücke.lnk',
    )
  : '';
const ARCHIV = ZIELE.find((z) =>
  WINDOWS
    ? z.node === 'win-x64'
    : z.node === `darwin-${process.arch === 'arm64' ? 'arm64' : 'x64'}`,
).name;
const TAR = WINDOWS ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';

const arbeit = mkdtempSync(join(tmpdir(), 'bruecke-einrichten-'));
let gescheitert = false;
const fremde = [];

function pruefe(bedingung, text) {
  if (!bedingung) throw new Error(`Probe gescheitert: ${text}`);
  console.log(`  ok – ${text}`);
}

/**
 * Windows PowerShell 5.1 wie bei einer Gemeinde: Läuft die Probe unter `pwsh` (Runner), erbte sie dessen `PSModulePath`
 * und fände Module wie Microsoft.PowerShell.Security nicht (Trockenlauf 21.12.2026).
 */
const PS_UMGEBUNG = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'),
);

function ps(befehl) {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', befehl], {
    encoding: 'utf8',
    env: PS_UMGEBUNG,
  }).trim();
}

/** Das Skript so aufrufen, wie es eine Gemeinde tut. `a`: { aktion, version, quelle, wartezeit, daten: 'ja'|'behalten' } */
function skript(a) {
  let r;
  if (WINDOWS) {
    const q = (s) => `'${String(s).replaceAll("'", "''")}'`;
    const teile = [a.aktion ?? 'einrichten', '-NichtOeffnen'];
    if (a.version) teile.push('-Version', q(a.version));
    if (a.quelle) teile.push('-Quelle', q(a.quelle));
    if (a.wartezeit) teile.push('-Wartezeit', String(a.wartezeit));
    if (a.daten === 'ja') teile.push('-Ja');
    if (a.daten === 'behalten') teile.push('-Behalten');
    const pfad = join(HIER, 'einrichten.ps1');
    const befehl = `& ([scriptblock]::Create([IO.File]::ReadAllText(${q(pfad)}, [Text.Encoding]::UTF8))) ${teile.join(' ')}`;
    r = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', befehl],
      { encoding: 'utf8', timeout: 240_000, env: PS_UMGEBUNG },
    );
  } else {
    const teile = [a.aktion ?? 'einrichten', '--nicht-oeffnen'];
    if (a.version) teile.push('--version', a.version);
    if (a.quelle) teile.push('--quelle', a.quelle);
    if (a.wartezeit) teile.push('--wartezeit', String(a.wartezeit));
    if (a.daten === 'ja') teile.push('--ja');
    if (a.daten === 'behalten') teile.push('--behalten');
    // Wie `curl … | bash -s -- …`: Die Eingabe der Shell ist das Skript selbst. Ausdrücklich /bin/bash (3.2, wie bei
    // einer Gemeinde ohne Homebrew) und nur die Werkzeuge des Systems im PATH.
    r = spawnSync(
      '/bin/bash',
      ['-c', 'cat "$0" | /bin/bash -s -- "$@"', join(HIER, 'einrichten.sh'), ...teile],
      {
        encoding: 'utf8',
        timeout: 240_000,
        env: { ...process.env, PATH: '/usr/bin:/bin:/usr/sbin:/sbin' },
      },
    );
  }
  const ausgabe = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  console.log(
    ausgabe
      .split(/\r?\n/)
      .filter(Boolean)
      .map((z) => `      | ${z}`)
      .join('\n'),
  );
  return { code: r.status, ausgabe };
}

const lauf = () => {
  try {
    return JSON.parse(readFileSync(join(ORDNER, 'laeuft.json'), 'utf8'));
  } catch {
    return null;
  }
};

function prozessPfad(pid) {
  try {
    if (WINDOWS)
      return ps(`(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").ExecutablePath`);
    return execFileSync('ps', ['-ww', '-p', String(pid), '-o', 'command='], {
      encoding: 'utf8',
    }).trim();
  } catch {
    return '';
  }
}

function lebt(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (f) {
    return f.code === 'EPERM';
  }
}

/** Die Brücke, die gerade im Ordner läuft: laeuft.json + Antwort der Seite mit derselben Kennung – sonst `null`. */
async function brueckeJetzt() {
  const l = lauf();
  if (!l || !lebt(l.pid)) return null;
  try {
    const r = await fetch(`http://127.0.0.1:${l.port}/programm`, {
      signal: AbortSignal.timeout(2000),
    });
    const j = await r.json();
    return j.id === l.id ? { ...l, version: j.version } : null;
  } catch (f) {
    letzterFehler = f instanceof Error ? `${f.message} ${f.cause ?? ''}` : String(f);
    return null;
  }
}
let letzterFehler = '';

/** Läuft (noch) die Brücke mit dieser Lauf-Kennung? Bis zu 10 s – eine einzelne Abfrage kann an der Verbindung scheitern. */
async function dieselbe(id, text) {
  let b = null;
  const bis = Date.now() + 10_000;
  while (Date.now() < bis) {
    b = await brueckeJetzt();
    if (b?.id === id) break;
    await new Promise((r) => setTimeout(r, 250));
  }
  if (b?.id !== id)
    console.error(
      `      laeuft.json: ${JSON.stringify(lauf())}, Seite: ${JSON.stringify(b)}, Fehler: ${letzterFehler}`,
    );
  pruefe(b?.id === id, text);
  return b;
}

async function warten(bedingung, ms, was) {
  const bis = Date.now() + ms;
  for (;;) {
    const w = await bedingung();
    if (w) return w;
    if (Date.now() > bis) throw new Error(`Zeit um: ${was}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

const istUnser = (pid) => {
  const p = prozessPfad(pid);
  return WINDOWS
    ? p.toLowerCase() === PROGRAMM_NODE.toLowerCase()
    : p.startsWith(`${PROGRAMM_NODE} `);
};

function autostartDa() {
  if (WINDOWS) {
    const wert = ps(
      `(Get-ItemProperty -Path 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' -Name 'ProPresenter-Bruecke' -ErrorAction SilentlyContinue).'ProPresenter-Bruecke'`,
    );
    return { run: wert, lnk: existsSync(LNK) };
  }
  const geladen =
    spawnSync('launchctl', ['print', `gui/${process.getuid()}/${LABEL}`], { stdio: 'ignore' })
      .status === 0;
  return { plist: existsSync(PLIST), geladen };
}

function autostartPruefen(soll) {
  const a = autostartDa();
  if (WINDOWS) {
    if (soll) {
      pruefe(
        a.run.includes('conhost.exe" --headless') && a.run.includes(PROGRAMM_NODE),
        'Run-Eintrag startet node.exe aus programm\\ ohne Fenster (conhost --headless)',
      );
      pruefe(a.lnk, 'Startmenü-Eintrag da');
    } else {
      pruefe(a.run === '' && !a.lnk, 'Run-Eintrag und Startmenü-Eintrag weg');
    }
  } else if (soll) {
    pruefe(a.plist && a.geladen, 'LaunchAgent geschrieben und geladen');
  } else {
    pruefe(!a.plist && !a.geladen, 'LaunchAgent weg');
  }
}

const DATEN = {
  'einstellungen.json': '{ "attrappe": "von der Probe – kein gültiger Inhalt" }\n',
  token: 'attrappe-kein-schluessel\n',
  'merkliste.json': '{"attrappe":true}\n',
};
const datenGleich = () =>
  Object.entries(DATEN).every(([n, t]) => {
    try {
      return readFileSync(join(ORDNER, n), 'utf8') === t;
    } catch {
      return false;
    }
  });

async function laeuftMit(version, text) {
  const b = await warten(brueckeJetzt, 20_000, `Brücke ${version}`);
  pruefe(b.version === version, `${text}: Seite meldet ${version}`);
  pruefe(istUnser(b.pid), `${text}: Prozess ist node aus programm/`);
  return b;
}

/** Einen Paket-Ordner auf Basis des neuen Archivs bauen, dessen bruecke.cjs ersetzt ist. */
function umgebautesPaket(name, buendel) {
  const ordner = join(arbeit, name);
  const auspacken = join(arbeit, `${name}-roh`);
  mkdirSync(ordner, { recursive: true });
  mkdirSync(auspacken, { recursive: true });
  execFileSync(TAR, ['-xf', join(NEU, ARCHIV), '-C', auspacken]);
  writeFileSync(join(auspacken, 'programm', 'bruecke.cjs'), buendel);
  const ziel = join(ordner, ARCHIV);
  if (WINDOWS) execFileSync(TAR, ['-a', '-cf', ziel, 'programm'], { cwd: auspacken });
  else
    execFileSync('tar', ['-czf', ziel, '-C', auspacken, 'programm'], {
      env: { ...process.env, COPYFILE_DISABLE: '1' },
    });
  writeFileSync(
    join(ordner, PRUEFSUMMEN),
    pruefsummenText([{ name: ARCHIV, sha256: sha256(readFileSync(ziel)) }]),
  );
  return ordner;
}

try {
  console.log(`Probe Einrichten auf ${process.platform}/${process.arch}: ${ARCHIV}, ${V0} → ${V}`);
  console.log(`  Ordner ${ORDNER}`);
  if (MAC)
    console.log(
      `  ${execFileSync('/bin/bash', ['--version'], { encoding: 'utf8' }).split('\n')[0]}`,
    );

  // 1. Signatur
  const roh = join(arbeit, 'signatur');
  mkdirSync(roh);
  execFileSync(TAR, ['-xf', join(NEU, ARCHIV), '-C', roh]);
  const node = join(roh, 'programm', WINDOWS ? 'node.exe' : 'node');
  if (WINDOWS) {
    const status = ps(`(Get-AuthenticodeSignature -LiteralPath '${node}').Status`);
    pruefe(status === 'Valid', `Authenticode-Signatur von node.exe gültig (${status})`);
  } else {
    execFileSync('codesign', ['--verify', '--strict', node]);
    const info = spawnSync('codesign', ['-dvv', node], { encoding: 'utf8' }).stderr;
    pruefe(
      /Authority=Developer ID Application/.test(info),
      'codesign: Signatur gültig, Developer ID',
    );
  }

  // Sauber anfangen (ein früherer, abgebrochener Lauf auf demselben Runner).
  skript({ aktion: 'entfernen', daten: 'ja' });

  // 2. Vorige Version einrichten
  console.log('2. Einrichten der vorigen Version');
  let r = skript({ version: V0, quelle: VORHER });
  pruefe(r.code === 0, 'Einrichten endet mit 0');
  pruefe(
    !/Bisherige Brücke/.test(r.ausgabe),
    'beim ersten Mal ist nicht von einer bisherigen die Rede',
  );
  const b0 = await laeuftMit(V0, 'vorige');
  autostartPruefen(true);
  for (const [n, t] of Object.entries(DATEN)) writeFileSync(join(ORDNER, n), t);

  // 3. Falsche Prüfsumme
  console.log('3. Falsche Prüfsumme');
  const kaputt = join(arbeit, 'kaputt');
  mkdirSync(kaputt);
  copyFileSync(join(NEU, ARCHIV), join(kaputt, ARCHIV));
  writeFileSync(
    join(kaputt, PRUEFSUMMEN),
    pruefsummenText([{ name: ARCHIV, sha256: '0'.repeat(64) }]),
  );
  r = skript({ version: V, quelle: kaputt });
  pruefe(
    r.code !== 0 && /Prüfsumme/.test(r.ausgabe) && !/läuft weiter/.test(r.ausgabe),
    'Abbruch mit Hinweis auf die Prüfsumme',
  );
  let b = await dieselbe(b0.id, 'dieselbe Brücke (Lauf-Kennung) läuft weiter');
  pruefe(b.version === V0, `sie meldet weiter ${V0}`);

  // 3b. Quelle ohne https
  console.log('3b. Quelle ohne https');
  r = skript({ version: V, quelle: 'http://127.0.0.1:9' });
  pruefe(r.code !== 0 && /nur eine Adresse mit https/.test(r.ausgabe), 'Abbruch vor dem Laden');
  await dieselbe(b0.id, 'dieselbe Brücke läuft weiter');

  // 4. Falsche Version im Archiv
  console.log('4. Archiv meldet eine andere Version');
  const falsch = umgebautesPaket(
    'falsch',
    "if (process.argv.includes('--version')) console.log('9.9.9-falsch');\n",
  );
  r = skript({ version: V, quelle: falsch });
  pruefe(r.code !== 0 && /9\.9\.9-falsch/.test(r.ausgabe), 'Abbruch mit der gemeldeten Version');
  await dieselbe(b0.id, 'dieselbe Brücke läuft weiter');

  // 5. Aktualisieren
  console.log('5. Aktualisieren auf die neue Version');
  r = skript({ version: V, quelle: NEU });
  pruefe(r.code === 0, 'Aktualisieren endet mit 0');
  pruefe(
    /Bisherige Brücke beenden/.test(r.ausgabe),
    'beim Aktualisieren wird die bisherige genannt',
  );
  const b1 = await laeuftMit(V, 'neue');
  pruefe(!lebt(b0.pid), 'die vorige Brücke ist beendet');
  pruefe(datenGleich(), 'einstellungen.json, token, merkliste.json unverändert');
  pruefe(!existsSync(join(ORDNER, 'programm.alt')), 'programm.alt aufgeräumt');
  autostartPruefen(true);

  // 6. Zweimal
  console.log('6. Noch einmal einrichten');
  r = skript({ version: V, quelle: NEU });
  pruefe(r.code === 0, 'zweites Einrichten endet mit 0');
  const b2 = await laeuftMit(V, 'wieder');
  pruefe(b2.id !== b1.id, 'neu gestartet');
  pruefe(datenGleich(), 'Daten unverändert');

  // 7. Neue meldet sich nicht → die vorige kommt zurück
  console.log('7. Neue Brücke meldet sich nicht');
  const stumm = umgebautesPaket(
    'stumm',
    "if (process.argv.includes('--version')) console.log('0.0.0-stumm'); else setInterval(() => {}, 60_000);\n",
  );
  r = skript({ version: '0.0.0-stumm', quelle: stumm, wartezeit: 15 });
  pruefe(r.code !== 0 && /nicht mit Version/.test(r.ausgabe), 'Abbruch: neue meldet sich nicht');
  await laeuftMit(V, 'zurück');
  pruefe(datenGleich(), 'Daten unverändert');
  pruefe(
    !existsSync(join(ORDNER, 'programm.kaputt')) && !existsSync(join(ORDNER, 'programm.alt')),
    'keine Reste',
  );
  autostartPruefen(true);

  // 8. Entfernen, Daten behalten (zweimal)
  console.log('8. Entfernen, Daten behalten');
  for (const mal of [1, 2]) {
    r = skript({ aktion: 'entfernen', daten: 'behalten' });
    pruefe(r.code === 0, `Entfernen (${mal}.) endet mit 0`);
  }
  pruefe((await brueckeJetzt()) === null, 'keine Brücke läuft');
  pruefe(!existsSync(join(ORDNER, 'programm')), 'programm/ weg');
  autostartPruefen(false);
  pruefe(datenGleich(), 'Daten behalten');

  // 9. Eine Brücke von woanders hält den Ordner
  console.log('9. Fremde Brücke im Ordner');
  const fremd = spawn(node, [join(roh, 'programm', 'bruecke.cjs')], { stdio: 'ignore' });
  fremde.push(fremd);
  const bf = await warten(
    async () => {
      const x = await brueckeJetzt();
      return x?.pid === fremd.pid ? x : null;
    },
    20_000,
    'fremde Brücke',
  );
  r = skript({ version: V, quelle: NEU });
  pruefe(r.code !== 0 && /nicht von dieser Einrichtung/.test(r.ausgabe), 'Abbruch: fremde Brücke');
  await dieselbe(bf.id, 'die fremde Brücke läuft weiter');
  pruefe(!existsSync(join(ORDNER, 'programm')), 'nichts eingesetzt');
  fremd.kill('SIGKILL');
  await warten(() => !lebt(fremd.pid), 10_000, 'fremde Brücke endet');
  pruefe(lauf()?.id === bf.id, 'laeuft.json der hart beendeten Brücke steht noch');

  // 10. Übernehmen und alles entfernen
  console.log('10. Einrichten über einen toten Eintrag, dann alles entfernen');
  r = skript({ version: V, quelle: NEU });
  pruefe(r.code === 0, 'Einrichten endet mit 0');
  await laeuftMit(V, 'übernommen');
  // Wie nach einem harten Ende mitten im Ablegen des Schlüssels – „Ordner ganz weg“ prüft, dass es mitgeht.
  writeFileSync(join(ORDNER, 'token.neu-0123abcd'), 'x');
  r = skript({ aktion: 'entfernen', daten: 'ja' });
  pruefe(r.code === 0, 'Entfernen mit Daten endet mit 0');
  pruefe(!existsSync(ORDNER), 'Ordner ganz weg');
  autostartPruefen(false);
  console.log('Probe bestanden.');
} catch (f) {
  gescheitert = true;
  console.error(f instanceof Error ? f.message : f);
  try {
    console.error('--- protokoll.txt (Ende) ---');
    console.error(
      readFileSync(join(ORDNER, 'protokoll.txt'), 'utf8').split('\n').slice(-40).join('\n'),
    );
  } catch {
    /* keins */
  }
} finally {
  for (const k of fremde) if (k.exitCode === null && k.signalCode === null) k.kill('SIGKILL');
  if (gescheitert) skript({ aktion: 'entfernen', daten: 'ja' });
  rmSync(arbeit, { recursive: true, force: true });
  process.exitCode = gescheitert ? 1 : 0;
}
