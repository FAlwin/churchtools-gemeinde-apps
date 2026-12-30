/**
 * **Probe: läuft die gebündelte Brücke als Programm?** (A17-6b, Prüfpunkt „gebündelte Datei startet in einem fremden
 * Ordner ohne Repo mit richtiger Version“). Läuft in der CI und – ab A17-6c – auf den Runnern für Mac und Windows.
 *
 * 1. Bündeln (`buendeln.mjs`) mit einer unverwechselbaren Version in einen Ordner außerhalb des Repos.
 * 2. `--version` nennt genau diese Version.
 * 3. Start mit leerem `--ordner`: `laeuft.json` entsteht, die Seite antwortet unter ihrem Port mit derselben Lauf-Kennung
 *    und Version, `protokoll.txt` entsteht.
 *    Die Bühnenseite (A17-6g) steckt im Programm: HTML, Skript, Stil und Schrift kommen, `/buehne/stand` ist gültiges JSON.
 * 4. Ein zweiter Start auf denselben Ordner endet ohne Fehler und lässt `laeuft.json` und `protokoll.txt` in Ruhe.
 * 5. SIGTERM: Ende mit 0, `laeuft.json` weg, „Brücke beendet“ im Protokoll. (Unter Windows gibt es kein SIGTERM – dort
 *    beendet `kill` hart; geprüft wird dann nur, dass der Prozess weg ist.)
 *
 * `node bruecke/probe-programm.mjs [--version X]` – Ende 0 = bestanden.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buendeln } from './buendeln.mjs';

const i = process.argv.indexOf('--version');
const VERSION = i >= 0 ? process.argv[i + 1] : `0.0.0-probe.${Date.now()}`;
const WINDOWS = process.platform === 'win32';

const wurzel = mkdtempSync(join(tmpdir(), 'bruecke-probe-'));
const ordner = join(wurzel, 'ordner');
const kinder = [];

function pruefe(bedingung, text) {
  if (!bedingung) throw new Error(`Probe gescheitert: ${text}`);
  console.log(`  ok – ${text}`);
}

function starten(...args) {
  const kind = spawn(process.execPath, [join(wurzel, 'bruecke.cjs'), ...args], {
    cwd: wurzel,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  kinder.push(kind);
  let ausgabe = '';
  kind.stdout.on('data', (b) => (ausgabe += b));
  kind.stderr.on('data', (b) => (ausgabe += b));
  const ende = new Promise((ok) => kind.on('exit', (code, signal) => ok({ code, signal })));
  return { kind, ende, ausgabe: () => ausgabe };
}

const mitFrist = (p, ms, was) =>
  Promise.race([p, new Promise((_, f) => setTimeout(() => f(new Error(`Zeit um: ${was}`)), ms))]);

async function warten(bedingung, ms, was) {
  const bis = Date.now() + ms;
  for (;;) {
    const w = await bedingung();
    if (w) return w;
    if (Date.now() > bis) throw new Error(`Zeit um: ${was}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

const lauf = () => {
  try {
    return JSON.parse(readFileSync(join(ordner, 'laeuft.json'), 'utf8'));
  } catch {
    return null;
  }
};
const protokollText = () => {
  try {
    return readFileSync(join(ordner, 'protokoll.txt'), 'utf8');
  } catch {
    return '';
  }
};

try {
  console.log(`Probe der gebündelten Brücke, Version ${VERSION}, in ${wurzel}`);
  await buendeln({ version: VERSION, ziel: join(wurzel, 'bruecke.cjs') });

  const v = starten('--version');
  const vEnde = await mitFrist(v.ende, 15_000, '--version');
  pruefe(vEnde.code === 0 && v.ausgabe().trim() === VERSION, `--version nennt ${VERSION}`);
  pruefe(!existsSync(ordner), '--version legt keinen Ordner an');

  const a = starten('--ordner', ordner);
  const l = await warten(lauf, 20_000, 'laeuft.json der ersten Brücke');
  pruefe(l.version === VERSION && l.pid === a.kind.pid, 'laeuft.json nennt Prozess und Version');
  const antwort = await warten(
    async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${l.port}/programm`);
        return r.ok ? await r.json() : null;
      } catch {
        return null;
      }
    },
    10_000,
    'Seite der ersten Brücke',
  );
  pruefe(
    antwort.id === l.id && antwort.version === VERSION,
    'die Seite antwortet mit Lauf-Kennung und Version',
  );
  const holen = async (pfad, typ) => {
    const r = await fetch(new URL(pfad, `http://127.0.0.1:${l.port}/buehne/`));
    const inhalt = Buffer.from(await r.arrayBuffer());
    pruefe(
      r.status === 200 && (r.headers.get('content-type') ?? '').startsWith(typ) && inhalt.length > 0,
      `${pfad} kommt als ${typ}`,
    );
    return inhalt;
  };
  const html = (await holen('/buehne', 'text/html')).toString('utf8');
  await holen(/<script src="([^"]+)"/.exec(html)?.[1], 'text/javascript');
  const css = (await holen(/<link rel="stylesheet" href="([^"]+)"/.exec(html)?.[1], 'text/css')).toString('utf8');
  const schriften = [...css.matchAll(/url\("?([^")]+\.woff2)"?\)/g)].map((m) => m[1]);
  pruefe(schriften.length > 0, 'der Stil nennt Schriften');
  for (const s of schriften) {
    pruefe((await holen(s, 'font/woff2')).toString('latin1', 0, 4) === 'wOF2', `${s} ist eine Schrift`);
  }
  const stand = JSON.parse((await holen('/buehne/stand', 'application/json')).toString('utf8'));
  pruefe(stand.roh === null, '/buehne/stand ist ohne Einrichtung leer');

  await warten(
    () => protokollText().includes(`ProPresenter-Brücke ${VERSION}`),
    10_000,
    'protokoll.txt',
  );
  pruefe(true, 'protokoll.txt entsteht');

  const vorher = protokollText();
  const b = starten('--ordner', ordner);
  const bEnde = await mitFrist(b.ende, 20_000, 'zweite Brücke endet');
  pruefe(bEnde.code === 0, 'ein zweiter Start endet ohne Fehler');
  pruefe(b.ausgabe().includes('läuft in diesem Ordner schon'), 'er sagt, warum');
  pruefe(lauf()?.id === l.id, 'laeuft.json bleibt bei der ersten Brücke');
  pruefe(protokollText() === vorher, 'protokoll.txt bleibt unberührt');

  a.kind.kill('SIGTERM');
  const aEnde = await mitFrist(a.ende, 15_000, 'erste Brücke endet');
  if (WINDOWS) {
    pruefe(
      aEnde.code !== null || aEnde.signal !== null,
      'die erste Brücke ist beendet (Windows: hart)',
    );
  } else {
    pruefe(aEnde.code === 0, 'SIGTERM endet mit 0');
    pruefe(lauf() === null, 'laeuft.json ist danach weg');
    pruefe(protokollText().includes('Brücke beendet'), '„Brücke beendet“ steht in protokoll.txt');
  }
  console.log('Probe bestanden.');
} catch (f) {
  console.error(f instanceof Error ? f.message : f);
  for (const k of kinder) k.kill('SIGKILL');
  process.exitCode = 1;
} finally {
  for (const k of kinder) if (k.exitCode === null && k.signalCode === null) k.kill('SIGKILL');
  rmSync(wurzel, { recursive: true, force: true });
}
