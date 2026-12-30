/**
 * **Start der ProPresenter-Brücke** (A17-2b/2c, seit A17-5 mit Einrichtungsseite, seit A17-6b als eigenes Programm).
 * Zuerst startet immer die Einrichtungsseite (`seite/server.ts`, nur `127.0.0.1`); der Betrieb (`betrieb.ts`:
 * abgleichen, mitschalten) läuft nur, wenn `einstellungen.json` und `token` da sind. Fehlt eine, heißt das „noch nicht
 * eingerichtet“ – die Seite zeigt dann das Anmeldeformular (A17-5c, `einrichten.ts`), die Brücke beendet sich nicht.
 *
 * Die Wege der Seite und ihre Regeln stehen in `seite/wege.ts`, die Startreihenfolge (nur eine Brücke je Ordner,
 * `laeuft.json`) in `programm.ts`; hier wird nur verdrahtet.
 *
 * Start: `npm start -w bruecke -- [--ordner <pfad>]` bzw. gebündelt `node bruecke.cjs [--ordner <pfad>]`; `--version`
 * nennt nur die Version. Der Ordner ist ohne Angabe `standardOrdner()` (Mac `~/Library/Application Support/
 * ProPresenter-Bruecke`, Windows `%LOCALAPPDATA%\ProPresenter-Bruecke`). Darin: `einstellungen.json`, `token`,
 * `merkliste.json` (Spiegel, A17-6a), `laeuft.json` und `protokoll.txt` (A17-6b).
 */
import { datumUhrText, geraeteZeitzone, uhrText } from '@shared/ct/zeit';
import { buehneDateien } from './buehneSeite';
import { betriebStarten, type Betrieb } from './betrieb';
import { einrichten } from './einrichten';
import {
  einstellungenLaden,
  einstellungenText,
  Fehlt,
  ordnerAnlegen,
  seitenPortAus,
  standardOrdner,
  tokenLesen,
  tokenResteLoeschen,
} from './einstellungen';
import { laufAendern, laufEntfernen, neueLaufId, type Lauf } from './laeuft';
import { ppSuchen } from './ppSuchen';
import { absturzHaken, programmRoute, programmStarten } from './programm';
import { protokoll } from './protokoll';
import { protokollDatei } from './protokollDatei';
import { seitenServer, type Route, type SeitenServer } from './seite/server';
import { wege } from './seite/wege';
import { VERSION } from './version';

/** Schwärzt Geheimnisse auch dort, wo das Protokoll nicht mehr mitschreibt – gesetzt, sobald es eines gibt. */
let schwaerzen = (text: string): string => text;

// Kein `await` auf oberster Ebene: Im gebündelten Programm (CommonJS, A17-6) gibt es das nicht (Messung A17-0 (c)).
async function main(): Promise<void> {
  if (process.argv.includes('--version')) {
    console.log(VERSION);
    return;
  }
  const i = process.argv.indexOf('--ordner');
  const ordner = i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : standardOrdner();
  ordnerAnlegen(ordner);

  let zone = geraeteZeitzone();
  const datei = protokollDatei({ ordner, ersatz: (t) => console.error(schwaerzen(t)) });
  /** Jede Zeile mit Uhrzeit der Gemeinde – in die Konsole, den Ringpuffer der Seite und `protokoll.txt`, geschwärzt. */
  const p = protokoll({
    zeile: (t) => `${uhrText(new Date(), zone)}  ${t}`,
    ausgabe: (z) => console.log(z),
    datei: (t) => datei.schreiben(`${datumUhrText(new Date(), zone)}  ${t}`),
  });
  schwaerzen = p.schwaerzen;
  const log = p.log;
  absturzHaken(process, log, (code) => {
    datei.freigeben();
    process.exit(code);
  });

  const id = neueLaufId();
  let lauf: Lauf | null = null;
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
        version: VERSION,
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

  const routen: Route[] = [
    ...wege({
      ordner,
      version: VERSION,
      log,
      protokoll: () => p.zeilen(),
      zone: () => zone,
      hinweis: () => hinweis,
      anmeldung,
      betrieb: {
        stand: () => betrieb?.stand() ?? null,
        buehne: () => betrieb?.buehne() ?? null,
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
          if (lauf) {
            lauf = { ...lauf, port: neu.port() };
            laufAendern(ordner, lauf);
          }
          // Die alte Seite beantwortet noch diese Anfrage und leitet dann um – erst danach schließen.
          setTimeout(() => void alt?.schliessen(), 1500);
        },
      },
      ppSuchen: () => ppSuchen(),
      buehneDateien,
    }),
    programmRoute(() => ({ id, version: VERSION })),
  ];

  log(`ProPresenter-Brücke ${VERSION} · Ordner ${ordner}`);
  let ergebnis: Awaited<ReturnType<typeof programmStarten<SeitenServer>>>;
  try {
    ergebnis = await programmStarten({
      ordner,
      lauf: { pid: process.pid, id, version: VERSION, seit: new Date().toISOString() },
      log,
      seiteOeffnen: async () => {
        const { port, fest } = seitenPortAus(einstellungenText(ordner));
        seite = await seitenServer({ port, ausweichen: !fest, routen, log });
        return seite;
      },
      betriebStarten: () => {
        datei.freigeben();
        if (tokenResteLoeschen(ordner)) log('Liegen gebliebene Hilfsdateien weggeräumt');
        log(`Einrichtungsseite: ${seite?.adresse() ?? ''}`);
        einrichtungPruefen();
      },
    });
  } catch (f) {
    // Der Start scheitert (z. B. fester Port belegt) – der Grund gehört in protokoll.txt.
    log((f as Error).message);
    datei.freigeben();
    process.exit(1);
  }
  if (ergebnis.art === 'laeuft-schon') {
    datei.verwerfen();
    return;
  }
  lauf = ergebnis.lauf;

  const ende = (): void => {
    log('Brücke beendet');
    if (lauf) laufEntfernen(ordner, lauf.id);
    void Promise.all([betrieb?.stoppen(), seite?.schliessen()]).then(() => process.exit(0));
  };
  process.on('SIGINT', ende);
  process.on('SIGTERM', ende);
}

main().catch((f: unknown) => {
  console.error(schwaerzen((f as Error).message));
  process.exit(1);
});
