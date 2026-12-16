/**
 * **Start der ProPresenter-Brücke** (A17-2b/2c, seit A17-5 mit Einrichtungsseite). Zuerst startet immer die
 * Einrichtungsseite (`seite/server.ts`, nur `127.0.0.1`); der Betrieb (`betrieb.ts`: abgleichen, mitschalten) läuft
 * nur, wenn `einstellungen.json` und `token` da sind. Fehlt eine, heißt das „noch nicht eingerichtet“ – die Seite sagt
 * es, die Brücke beendet sich nicht.
 *
 * Start: `npm start -w bruecke -- [--ordner <pfad>]` – im Ordner (Standard `~/propresenter-bruecke`) liegen
 * `einstellungen.json` und `token`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { geraeteZeitzone, uhrText } from '@shared/ct/zeit';
import { betriebStarten, type Betrieb } from './betrieb';
import {
  einstellungenLaden,
  Fehlt,
  seitenPortAus,
  STANDARD_ORDNER,
  tokenLesen,
} from './einstellungen';
import { protokoll } from './protokoll';
import { SEITE_CSS, SEITE_HTML, SEITE_JS } from './seite/inhalt';
import { seitenServer, type Route, type SeitenServer } from './seite/server';
import { gesamtEtikett, standZeilen } from './seite/stand';

const version = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string;
  }
).version;

const i = process.argv.indexOf('--ordner');
const ordner = i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : STANDARD_ORDNER;

let zone = geraeteZeitzone();
/** Jede Zeile mit Uhrzeit der Gemeinde – in die Konsole und in den Ringpuffer der Seite, Geheimnisse geschwärzt. */
const p = protokoll({
  zeile: (t) => `${uhrText(new Date(), zone)}  ${t}`,
  ausgabe: (z) => console.log(z),
});
const log = p.log;

let betrieb: Betrieb | null = null;
let seite: SeitenServer | null = null;
/** Ein Problem, das die Seite oben zeigt (z. B. kaputte einstellungen.json) – `null`: keins. */
let hinweis: string | null = null;

function dateiText(name: string): string | null {
  try {
    return readFileSync(join(ordner, name), 'utf8');
  } catch {
    return null;
  }
}

/** Den Betrieb starten, wenn alles da ist; sonst sagen, was fehlt. */
function einrichtungPruefen(): void {
  try {
    const e = einstellungenLaden(ordner, log);
    const token = tokenLesen(ordner);
    p.geheim(token);
    hinweis = null;
    betrieb = betriebStarten({
      e,
      token,
      version,
      log,
      zone: { lesen: () => zone, setzen: (z) => (zone = z) },
    });
  } catch (f) {
    if (f instanceof Fehlt) {
      log(`Noch nicht eingerichtet: ${f.message}`);
    } else {
      hinweis = (f as Error).message;
      log(hinweis);
    }
  }
}

const routen: Route[] = [
  { methode: 'GET', pfad: '/', tu: () => ({ text: SEITE_HTML, typ: 'html' }) },
  { methode: 'GET', pfad: '/seite.js', tu: () => ({ text: SEITE_JS, typ: 'js' }) },
  { methode: 'GET', pfad: '/seite.css', tu: () => ({ text: SEITE_CSS, typ: 'css' }) },
  {
    methode: 'GET',
    pfad: '/zustand',
    tu: () => {
      const zeilen = betrieb ? standZeilen(betrieb.stand(), zone) : [];
      return {
        json: {
          phase: betrieb ? 'laeuft' : 'nicht-eingerichtet',
          etikett: betrieb ? gesamtEtikett(zeilen) : { text: 'nicht eingerichtet', farbe: 'grau' },
          hinweis,
          zeilen,
          protokoll: p.zeilen(),
          version,
          adresse: seite?.adresse() ?? '',
        },
      };
    },
  },
];

// Kein `await` auf oberster Ebene: In der Einzeldatei (CommonJS, A17-6) gibt es das nicht (Messung A17-0 (c)).
async function main(): Promise<void> {
  const { port, fest } = seitenPortAus(dateiText('einstellungen.json'));
  seite = await seitenServer({ port, ausweichen: !fest, routen, log });
  log(`Einrichtungsseite: ${seite.adresse()}`);
  einrichtungPruefen();

  const ende = (): void => {
    log('Brücke beendet');
    void Promise.all([betrieb?.stoppen(), seite?.schliessen()]).then(() => process.exit(0));
  };
  process.on('SIGINT', ende);
  process.on('SIGTERM', ende);
}

main().catch((f: unknown) => {
  log((f as Error).message);
  process.exit(1);
});
