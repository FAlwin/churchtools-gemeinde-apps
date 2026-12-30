/**
 * **Die Brücke zu EINER Datei bündeln** (A17-6b) – `bruecke.cjs`, CommonJS, alles drin außer Node selbst (kein
 * `node_modules`, kein Repo nötig). Die EINE Stelle für die Bündel-Einstellungen: das Prüfskript `probe-programm.mjs` und
 * später das Paket (A17-6c, `paket.mjs`) rufen `buendeln()` auf, statt eigene esbuild-Einstellungen zu haben.
 *
 * Die Version wird fest eingesetzt (`__BRUECKE_VERSION__`, siehe `src/version.ts`) – im Release aus dem Tag.
 *
 * Von Hand: `node bruecke/buendeln.mjs --version 1.0.0 [--ziel bruecke/dist/bruecke.cjs]`
 */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { buehneBauen } from './buehneBauen.mjs';

const HIER = dirname(fileURLToPath(import.meta.url));
/** Node-Version, für die gebaut wird – die älteste, mit der die Brücke laufen muss (CI: 22, Paket: 26). */
export const ZIEL_NODE = 'node22';

/** Setzt die fertig gebaute Bühnenseite (A17-6g) an die Stelle von `src/buehneSeite.ts`, das sie im Repo erst baut. */
const buehneEinsetzen = {
  name: 'buehne-einsetzen',
  setup(b) {
    b.onLoad({ filter: /[\\/]bruecke[\\/]src[\\/]buehneSeite\.ts$/ }, async () => ({
      contents: `const dateien = ${JSON.stringify(await buehneBauen())};
export const buehneDateien = () => Promise.resolve(dateien);`,
      loader: 'js',
    }));
  },
};

/** Bündelt `src/start.ts` nach `ziel`. `version` ist Pflicht – ein Bündel ohne Version gibt es nicht. */
export async function buendeln({ version, ziel = join(HIER, 'dist', 'bruecke.cjs') }) {
  if (!version || typeof version !== 'string') throw new Error('buendeln: Version fehlt.');
  const ergebnis = await build({
    entryPoints: [join(HIER, 'src', 'start.ts')],
    outfile: resolve(ziel),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: ZIEL_NODE,
    tsconfig: join(HIER, 'tsconfig.json'),
    define: { __BRUECKE_VERSION__: JSON.stringify(version) },
    plugins: [buehneEinsetzen],
    legalComments: 'none',
    // Warnungen prüft der Block darunter selbst.
    logLevel: 'error',
  });
  // Im CommonJS-Bündel ist `import.meta` leer. Erlaubt ist es nur in src/version.ts – dort steht es im Rückweg ohne fest
  // eingesetzte Version und läuft im Bündel nie. Jede andere Stelle (z. B. ein `import.meta.env` aus einem geteilten Modul)
  // brach erst im Betrieb – darum hier ein Fehler beim Bauen.
  const fremd = [];
  for (const w of ergebnis.warnings) {
    const datei = (w.location?.file ?? '').replaceAll('\\', '/');
    if (w.id === 'empty-import-meta' && datei.endsWith('src/version.ts')) continue;
    if (w.id === 'empty-import-meta') fremd.push(`${datei}:${w.location?.line ?? '?'}`);
    else console.warn(`Warnung beim Bündeln: ${w.text} (${datei})`);
  }
  if (fremd.length > 0) {
    throw new Error(
      `buendeln: import.meta ist im Bündel leer – nur src/version.ts darf es nutzen: ${fremd.join(', ')}`,
    );
  }
  return resolve(ziel);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wert = (n) => {
    const i = process.argv.indexOf(n);
    return i >= 0 ? process.argv[i + 1] : undefined;
  };
  const datei = await buendeln({ version: wert('--version'), ziel: wert('--ziel') });
  console.log(datei);
}
