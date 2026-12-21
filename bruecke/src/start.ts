/**
 * **Start der ProPresenter-Brücke** (A17-2b/2c, seit A17-5 mit Einrichtungsseite). Zuerst startet immer die
 * Einrichtungsseite (`seite/server.ts`, nur `127.0.0.1`); der Betrieb (`betrieb.ts`: abgleichen, mitschalten) läuft
 * nur, wenn `einstellungen.json` und `token` da sind. Fehlt eine, heißt das „noch nicht eingerichtet“ – die Seite zeigt
 * dann das Anmeldeformular (A17-5c, `einrichten.ts`), die Brücke beendet sich nicht.
 *
 * Die Wege der Seite und ihre Regeln stehen in `seite/wege.ts`; hier wird nur verdrahtet.
 *
 * Start: `npm start -w bruecke -- [--ordner <pfad>]` – im Ordner (Standard `~/propresenter-bruecke`) liegen
 * `einstellungen.json` und `token`; der Betrieb legt dort `merkliste.json` an (Spiegel der Merkliste, A17-6a).
 */
import { readFileSync } from 'node:fs';
import { geraeteZeitzone, uhrText } from '@shared/ct/zeit';
import { betriebStarten, type Betrieb } from './betrieb';
import { einrichten } from './einrichten';
import {
  einstellungenLaden,
  einstellungenText,
  Fehlt,
  seitenPortAus,
  STANDARD_ORDNER,
  tokenLesen,
} from './einstellungen';
import { ppSuchen } from './ppSuchen';
import { protokoll } from './protokoll';
import { seitenServer, type Route, type SeitenServer } from './seite/server';
import { wege } from './seite/wege';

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
const anmeldung = einrichten({ ordner, log, geheim: p.geheim });

/** Den Betrieb starten, wenn alles da ist; sonst sagen, was fehlt. */
function einrichtungPruefen(): void {
  try {
    const e = einstellungenLaden(ordner, log);
    const token = tokenLesen(ordner);
    p.geheim(token);
    hinweis = null;
    betrieb = betriebStarten({
      e,
      ordner,
      token,
      version,
      log,
      zone: { lesen: () => zone, setzen: (z) => (zone = z) },
    });
  } catch (f) {
    if (f instanceof Fehlt) {
      hinweis = null;
      log(`Noch nicht eingerichtet: ${f.message}`);
    } else {
      hinweis = (f as Error).message;
      log(hinweis);
    }
  }
}

const routen: Route[] = wege({
  ordner,
  version,
  log,
  protokoll: () => p.zeilen(),
  zone: () => zone,
  hinweis: () => hinweis,
  anmeldung,
  betrieb: {
    stand: () => betrieb?.stand() ?? null,
    starten: einrichtungPruefen,
    async anhalten() {
      const b = betrieb;
      betrieb = null;
      await b?.stoppen();
    },
  },
  seite: {
    aktuell: () => seite,
    oeffnen: (port) => seitenServer({ port, ausweichen: false, routen, log }),
    tauschen(neu) {
      const alt = seite;
      seite = neu;
      log(`Einrichtungsseite jetzt unter ${neu.adresse()}`);
      // Die alte Seite beantwortet noch diese Anfrage und leitet dann um – erst danach schließen.
      setTimeout(() => void alt?.schliessen(), 1500);
    },
  },
  ppSuchen: () => ppSuchen(),
});

// Kein `await` auf oberster Ebene: In der Einzeldatei (CommonJS, A17-6) gibt es das nicht (Messung A17-0 (c)).
async function main(): Promise<void> {
  const { port, fest } = seitenPortAus(einstellungenText(ordner));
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
