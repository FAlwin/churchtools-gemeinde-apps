import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Eigene Vitest-Config (ohne PWA-Plugin).
// Standard-Environment 'node' (reine Logik); Komponenten-Tests (*.test.tsx)
// laufen in jsdom (per environmentMatchGlobs).
export default defineConfig({
  plugins: [react()],
  css: {
    preprocessorOptions: {
      scss: { api: 'modern-compiler' },
    },
  },
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
      '@ui': fileURLToPath(new URL('../ui', import.meta.url)),
      // Ohne PWA-Plugin gibt es das Modul nicht – derselbe Ersatz wie in der Erweiterung; Tests mocken es darüber.
      'virtual:pwa-register/react': fileURLToPath(
        new URL('./src/services/swOhne.ts', import.meta.url),
      ),
    },
  },
  test: {
    // Vitest macht sonst jede CSS-Datei leer – auch `…?raw`. Das Stylesheet der Website (`shared/website/website.css`) wird
    // aber als Text gebraucht (Vorschau, `website/src/vorschauHtml.ts`), und ein leeres Blatt ließe den Test dazu ins Leere laufen.
    css: { include: [/shared\/website\/website\.css/] },
    // Standard 'node' (reine Logik); Komponenten-Tests (*.test.tsx) setzen
    // ihre Umgebung per `// @vitest-environment jsdom`-Docblock selbst.
    environment: 'node',
    /**
     * **Jeder Test beginnt mit frischen Spionen** (#405, beim Wechsel auf vitest 4). vitest 4
     * ÜBERNIMMT bei einem zweiten `vi.spyOn` auf dieselbe Methode den bestehenden Spion samt seiner
     * Aufrufe (vitest 3 legte einen neuen an). Ein Test, der seine Spione nicht selbst aufräumt, las
     * dadurch die Logzeile des VORIGEN Tests – `songUsage.test.ts` fiel so auf. Schlimmer wäre der
     * andere Fall: eine fremde Zeile, die zufällig passt, und ein Test, der fälschlich grün ist.
     * Hier einmal für alle geregelt, statt es jeder Testdatei zu überlassen.
     */
    restoreMocks: true,
    // …und mit leerer Aufrufliste aller Attrappen: `restoreMocks` setzt in vitest 4 nur Spione zurück,
    // die Aufrufe von `vi.fn()` aus `vi.mock` zählten über Testgrenzen weiter (beim Schreiben der
    // Anmelde-Schlüssel-Tests am 23.09.2026 aufgefallen: „nicht aufgerufen" scheiterte an den
    // Aufrufen des vorigen Tests). Dieselbe Fehlerklasse, dieselbe Antwort: einmal hier.
    clearMocks: true,
    // ui/ (gemeinsame Bausteine, #469), shared/ (Regeln aller Apps), anmeldungen/ (#474), formular/ (das
    // öffentliche Formular, A6-1 #542), dienstplaner/, organigramm/, protokolle/, gebetsabend/, anmelden/, website/, bruecke/ (die ProPresenter-Brücke, A17-2b), baudienst/ (der Bau-Dienst der Website, W5-2) und scripts/ haben keinen eigenen Testlauf – ihre Tests laufen hier mit.
    include: [
      'src/**/*.test.{ts,tsx}',
      '../ui/**/*.test.{ts,tsx}',
      '../shared/**/*.test.ts',
      '../anmeldungen/src/**/*.test.{ts,tsx}',
      '../formular/src/**/*.test.{ts,tsx}',
      '../dienstplaner/src/**/*.test.{ts,tsx}',
      '../organigramm/src/**/*.test.{ts,tsx}',
      '../protokolle/src/**/*.test.{ts,tsx}',
      '../gebetsabend/src/**/*.test.{ts,tsx}',
      '../anmelden/src/**/*.test.{ts,tsx}',
      '../website/src/**/*.test.{ts,tsx}',
      '../bruecke/src/**/*.test.ts',
      // Paket und Einrichtungs-Skripte der Brücke (A17-6c).
      '../bruecke/*.test.mjs',
      '../baudienst/src/**/*.test.ts',
      // Werkzeuge mit eigenen Regeln (Formular hochladen, 15.10.2026).
      '../scripts/**/*.test.mjs',
    ],
    // Baut gerenderte Komponenten/Hooks nach jedem Test ab – ohne das bleiben sie samt ihrer
    // window-Listener am Leben und mischen sich in spätere Tests ein (#314).
    setupFiles: ['./src/test-setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/utils/**', 'src/components/**', 'src/hooks/**', 'src/services/**', '../ui/**'],
      reporter: ['text', 'html'],
    },
  },
});
