/**
 * **Die Bühnenseite bauen** (A17-6g): dieselbe React-Fläche wie `#/buehne` im Dienstplaner (`ui/buehne/`), hier mit esbuild zu
 * einer Seite aus Skript, Stil und Schrift – ohne Netz, ohne Vite. Zwei Aufrufer: `buendeln.mjs` setzt das Ergebnis fest ins
 * Programm ein; aus dem Repo (`npm start -w bruecke`) baut `src/buehneSeite.ts` sie beim ersten Aufruf.
 */
import { build } from 'esbuild';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'sass';

const UI = join(dirname(fileURLToPath(import.meta.url)), '..', 'ui');

/** SCSS wie in den Apps: `*.module.scss` mit eigenen Klassennamen, alles andere wie es dasteht. */
const scss = {
  name: 'scss',
  setup(b) {
    b.onLoad({ filter: /\.scss$/ }, ({ path }) => {
      const { css, loadedUrls } = compile(path);
      return {
        contents: css,
        loader: path.endsWith('.module.scss') ? 'local-css' : 'css',
        resolveDir: dirname(path),
        watchFiles: loadedUrls.map((u) => fileURLToPath(u)),
      };
    });
  },
};

/** Liefert die Dateien der Seite: Name → Inhalt, base64 (so passen auch die Schriften in das Programm). */
export async function buehneBauen() {
  const { outputFiles } = await build({
    entryPoints: { seite: join(UI, 'buehne', 'brueckenSeite.tsx') },
    outdir: '/buehne',
    assetNames: '[name]',
    write: false,
    bundle: true,
    minify: true,
    format: 'iife',
    // Web-Füllung = WebKit; so alt wie das älteste macOS, auf dem ProPresenter 7 läuft.
    target: 'safari16',
    tsconfig: join(UI, 'tsconfig.json'),
    define: { 'process.env.NODE_ENV': '"production"' },
    loader: { '.woff2': 'file' },
    plugins: [scss],
    legalComments: 'none',
    logLevel: 'error',
  });
  return Object.fromEntries(
    outputFiles.map((d) => [basename(d.path), Buffer.from(d.contents).toString('base64')]),
  );
}
