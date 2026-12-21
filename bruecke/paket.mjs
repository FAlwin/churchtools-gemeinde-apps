/**
 * **Das Paket der ProPresenter-Brücke** (A17-6c). Je System ein Archiv aus dem **offiziellen Node 26, unverändert** (Signatur
 * bleibt gültig, auch Intel-Macs gehen) und unserem Bündel `bruecke.cjs` – Entscheidung Alwin 17.12.2026:
 *
 *   bruecke-mac-arm64.tar.gz · bruecke-mac-x64.tar.gz · bruecke-windows-x64.zip · SHA256SUMS
 *
 * Jedes Archiv enthält genau einen Ordner `programm/` mit `node` (Windows `node.exe`), `bruecke.cjs` und `LICENSE-node.txt`.
 * Die Einrichtung (`einrichten.sh`/`einrichten.ps1`) tauscht diesen Ordner aus; alles andere im Ordner der Brücke bleibt.
 *
 * Node kommt von nodejs.org. **Version und SHA-256 stehen im Repo** (`node.json`) – stimmt eine Prüfsumme nicht, bricht das
 * Paket ab. Gebündelt wird nur über `buendeln()` (die EINE Stelle für esbuild), mit der Version aus dem Tag.
 *
 *   node bruecke/paket.mjs --version 1.0.0-rc1 [--ziel bruecke/dist/paket] [--zwischenspeicher bruecke/dist/node]
 *   node bruecke/paket.mjs --tag bruecke-v1.0.0-rc1
 *
 * Braucht `tar`, `unzip` und `zip` (Ubuntu-Runner und Mac haben sie).
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buendeln } from './buendeln.mjs';

const HIER = dirname(fileURLToPath(import.meta.url));

export const TAG_PRAEFIX = 'bruecke-v';

/**
 * Die drei Archive. `name` steht so auch in den Einrichtungs-Skripten (Wächter `paket.test.mjs`); `node` ist der
 * Systemname bei nodejs.org, `programm` die Node-Datei im Archiv.
 */
export const ZIELE = [
  { name: 'bruecke-mac-arm64.tar.gz', node: 'darwin-arm64', art: 'tar.gz', programm: 'node' },
  { name: 'bruecke-mac-x64.tar.gz', node: 'darwin-x64', art: 'tar.gz', programm: 'node' },
  { name: 'bruecke-windows-x64.zip', node: 'win-x64', art: 'zip', programm: 'node.exe' },
];

export const PRUEFSUMMEN = 'SHA256SUMS';

const VERSION_MUSTER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

/** Gültige Version der Brücke (`1.0.0`, `1.0.0-rc1`, `0.0.0-trocken.7`) – sie steht in Dateinamen und Adressen. */
export function versionPruefen(version) {
  if (typeof version !== 'string' || !VERSION_MUSTER.test(version))
    throw new Error(`Version „${version}“ ist nicht X.Y.Z oder X.Y.Z-zusatz.`);
  return version;
}

/** `bruecke-v1.0.0-rc1` → `1.0.0-rc1`. Ein anderer Tag ist ein Fehler, kein stilles Weiter. */
export function versionAusTag(tag) {
  if (typeof tag !== 'string' || !tag.startsWith(TAG_PRAEFIX))
    throw new Error(`Tag „${tag}“ beginnt nicht mit ${TAG_PRAEFIX}.`);
  return versionPruefen(tag.slice(TAG_PRAEFIX.length));
}

/** Vorabversion (rc, trocken …) = Version mit Zusatz – so markiert sie auch der Release. */
export const istVorab = (version) => versionPruefen(version).includes('-');

const HEX64 = /^[0-9a-f]{64}$/;

/** `node.json` prüfen: Node 26 (Entscheidung Alwin) und je Ziel eine SHA-256. Wirft mit dem, was fehlt. */
export function nodeAngabenPruefen(j) {
  if (!j || typeof j !== 'object') throw new Error('node.json: kein Objekt.');
  if (typeof j.version !== 'string' || !/^26\.\d+\.\d+$/.test(j.version))
    throw new Error(`node.json: Version „${j.version}“ ist kein Node 26.x.y.`);
  for (const z of ZIELE) {
    const h = j.sha256?.[z.node];
    if (typeof h !== 'string' || !HEX64.test(h))
      throw new Error(`node.json: SHA-256 für ${z.node} fehlt oder ist ungültig.`);
  }
  return j;
}

/** Woher Node für ein Ziel kommt und was daraus ins Paket geht. */
export function nodeQuelle(angaben, ziel) {
  const v = angaben.version;
  const ordner = `node-v${v}-${ziel.node}`;
  const archiv = `${ordner}.${ziel.art}`;
  return {
    url: `https://nodejs.org/dist/v${v}/${archiv}`,
    archiv,
    sha256: angaben.sha256[ziel.node],
    // Im Archiv von nodejs.org: Mac `bin/node`, Windows `node.exe` direkt im Ordner; LICENSE liegt immer oben.
    programm: ziel.art === 'zip' ? `${ordner}/node.exe` : `${ordner}/bin/node`,
    lizenz: `${ordner}/LICENSE`,
  };
}

export const sha256 = (daten) => createHash('sha256').update(daten).digest('hex');

/** Inhalt von `SHA256SUMS` – Format von `shasum -a 256` (zwei Leerzeichen), nach Namen sortiert. */
export function pruefsummenText(eintraege) {
  return (
    [...eintraege]
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .map(({ name, sha256: h }) => {
        if (!HEX64.test(h)) throw new Error(`Prüfsumme für ${name} ungültig.`);
        return `${h}  ${name}`;
      })
      .join('\n') + '\n'
  );
}

/**
 * Die Prüfsumme einer Datei aus `SHA256SUMS` – `null`, wenn sie nicht genau einmal darin steht. Dieselbe Regel lesen die
 * Einrichtungs-Skripte (Zeile = 64 Hex-Zeichen, Leerraum, optional `*`, Name); hier steht sie für die Tests.
 */
export function pruefsummeAus(text, name) {
  const treffer = text
    .split(/\r?\n/)
    .map((z) => /^([0-9a-fA-F]{64})\s+\*?(.+?)\s*$/.exec(z))
    .filter((m) => m && m[2] === name);
  return treffer.length === 1 ? treffer[0][1].toLowerCase() : null;
}

/** Node für ein Ziel holen (aus dem Zwischenspeicher, wenn dort mit passender Prüfsumme) – wirft bei falscher Prüfsumme. */
async function nodeHolen(quelle, zwischenspeicher) {
  mkdirSync(zwischenspeicher, { recursive: true });
  const datei = join(zwischenspeicher, quelle.archiv);
  if (existsSync(datei) && sha256(readFileSync(datei)) === quelle.sha256) return datei;
  console.log(`Lade ${quelle.url}`);
  const r = await fetch(quelle.url);
  if (!r.ok) throw new Error(`${quelle.url}: HTTP ${r.status}`);
  const daten = Buffer.from(await r.arrayBuffer());
  const ist = sha256(daten);
  if (ist !== quelle.sha256)
    throw new Error(`${quelle.archiv}: Prüfsumme ${ist} statt ${quelle.sha256} – abgebrochen.`);
  writeFileSync(datei, daten);
  return datei;
}

function auspacken(archiv, art, glieder, ziel) {
  if (art === 'zip') execFileSync('unzip', ['-q', '-o', archiv, ...glieder, '-d', ziel]);
  else execFileSync('tar', ['-xzf', archiv, '-C', ziel, ...glieder]);
}

/** Alle Archive + `SHA256SUMS` nach `ziel` bauen. Gibt die Liste `{ name, sha256 }` zurück. */
export async function paketBauen({
  version,
  ziel = join(HIER, 'dist', 'paket'),
  zwischenspeicher = join(HIER, 'dist', 'node'),
  angaben = nodeAngabenPruefen(JSON.parse(readFileSync(join(HIER, 'node.json'), 'utf8'))),
}) {
  versionPruefen(version);
  ziel = resolve(ziel);
  rmSync(ziel, { recursive: true, force: true });
  mkdirSync(ziel, { recursive: true });
  const arbeit = mkdtempSync(join(tmpdir(), 'bruecke-paket-'));
  try {
    const buendel = await buendeln({ version, ziel: join(arbeit, 'bruecke.cjs') });
    const eintraege = [];
    for (const z of ZIELE) {
      const quelle = nodeQuelle(angaben, z);
      const nodeArchiv = await nodeHolen(quelle, resolve(zwischenspeicher));
      const roh = join(arbeit, z.node);
      mkdirSync(roh);
      auspacken(nodeArchiv, z.art, [quelle.programm, quelle.lizenz], roh);
      const buehne = join(arbeit, `${z.node}-paket`);
      const programm = join(buehne, 'programm');
      mkdirSync(programm, { recursive: true });
      // Kopieren erhält die Datei Byte für Byte – die Signatur von Node bleibt gültig (geprüft auf den Runnern).
      copyFileSync(join(roh, quelle.programm), join(programm, z.programm));
      if (z.art !== 'zip') execFileSync('chmod', ['755', join(programm, z.programm)]);
      copyFileSync(join(roh, quelle.lizenz), join(programm, 'LICENSE-node.txt'));
      copyFileSync(buendel, join(programm, 'bruecke.cjs'));
      const datei = join(ziel, z.name);
      if (z.art === 'zip')
        execFileSync('zip', ['-q', '-r', '-X', datei, 'programm'], { cwd: buehne });
      // COPYFILE_DISABLE: Der Mac legt sonst `._`-Dateien mit Zusatzmerkmalen ins Archiv.
      else
        execFileSync('tar', ['-czf', datei, '-C', buehne, 'programm'], {
          env: { ...process.env, COPYFILE_DISABLE: '1' },
        });
      eintraege.push({ name: z.name, sha256: sha256(readFileSync(datei)) });
      console.log(`  ${z.name}`);
    }
    writeFileSync(join(ziel, PRUEFSUMMEN), pruefsummenText(eintraege));
    return eintraege;
  } finally {
    rmSync(arbeit, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wert = (n) => {
    const i = process.argv.indexOf(n);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  try {
    const tag = wert('--tag');
    const version = tag ? versionAusTag(tag) : versionPruefen(wert('--version'));
    console.log(`Paket der ProPresenter-Brücke ${version}`);
    await paketBauen({
      version,
      ziel: wert('--ziel'),
      zwischenspeicher: wert('--zwischenspeicher'),
    });
  } catch (f) {
    console.error(`Abgebrochen: ${f instanceof Error ? f.message : String(f)}`);
    process.exitCode = 1;
  }
}
