/**
 * **Start der ProPresenter-Brücke** (A17-2b/2c, seit A17-5 mit Einrichtungsseite). Zuerst startet immer die
 * Einrichtungsseite (`seite/server.ts`, nur `127.0.0.1`); der Betrieb (`betrieb.ts`: abgleichen, mitschalten) läuft
 * nur, wenn `einstellungen.json` und `token` da sind. Fehlt eine, heißt das „noch nicht eingerichtet“ – die Seite zeigt
 * dann das Anmeldeformular (A17-5c, `einrichten.ts`), die Brücke beendet sich nicht.
 *
 * Wege der Seite (schreibende nur mit eigenem `Origin` und JSON, siehe `seite/wache.ts`): `GET /zustand`,
 * `POST /einrichten` (Passwort), `/code` (Zwei-Faktor), `/abbrechen`, `/pp-suchen`, `/port`, `/abmelden`.
 *
 * Start: `npm start -w bruecke -- [--ordner <pfad>]` – im Ordner (Standard `~/propresenter-bruecke`) liegen
 * `einstellungen.json` und `token`.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { geraeteZeitzone, uhrText } from '@shared/ct/zeit';
import { betriebStarten, type Betrieb } from './betrieb';
import { einrichten, type EinrichtenErgebnis } from './einrichten';
import {
  ERLAUBTE_INSTANZ,
  einstellungenLaden,
  einstellungenText,
  Fehlt,
  PORT_MAX,
  PORT_MIN,
  portSpeichern,
  seitenPortAus,
  STANDARD_ORDNER,
  tokenLesen,
  tokenLoeschen,
} from './einstellungen';
import { ppSuchen } from './ppSuchen';
import { protokoll } from './protokoll';
import { SEITE_CSS, SEITE_HTML, SEITE_JS } from './seite/inhalt';
import { seitenServer, type Antwort, type Route, type SeitenServer } from './seite/server';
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
/** Läuft gerade eine Anmeldung oder ein Portwechsel? Dann wird kein zweiter angenommen. */
let beschaeftigt = false;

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

async function betriebAnhalten(): Promise<void> {
  const b = betrieb;
  betrieb = null;
  await b?.stoppen();
}

/** Die Seite auf einen anderen Port legen: neu öffnen, dann erst den alten schließen (nach der Antwort). */
async function seiteOeffnen(port: number): Promise<SeitenServer> {
  return seitenServer({ port, ausweichen: false, routen, log });
}
function seiteTauschen(neu: SeitenServer): void {
  const alt = seite;
  seite = neu;
  log(`Einrichtungsseite jetzt unter ${neu.adresse()}`);
  // Die alte Seite beantwortet noch diese Anfrage und leitet dann um – erst danach schließen.
  setTimeout(() => void alt?.schliessen(), 1500);
}

const portSchema = z.number().int().min(PORT_MIN).max(PORT_MAX);
const einrichtenSchema = z.object({
  churchtools: z.string().min(1).max(300),
  benutzer: z.string().min(1).max(200),
  passwort: z.string().min(1).max(1000),
  propresenter: z.string().min(1).max(300),
  port: portSchema.optional(),
});
const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

const ungueltig = (text: string): Antwort => ({ status: 400, json: { art: 'fehler', text } });
const antwort = (e: EinrichtenErgebnis, extra: Record<string, unknown> = {}): Antwort => ({
  json: { ...e, ...extra },
});

/** Nach gelungener Anmeldung: den Betrieb (neu) starten – ein abgelehnter alter Betrieb wird vorher angehalten. */
async function nachAnmeldung(e: EinrichtenErgebnis): Promise<void> {
  if (e.art !== 'fertig') return;
  await betriebAnhalten();
  einrichtungPruefen();
}

/** Darf gerade neu angemeldet werden? Nur ohne Betrieb oder wenn ChurchTools den Schlüssel abgelehnt hat. */
const darfAnmelden = (): boolean => !betrieb || betrieb.stand().ct.abgelehnt;

function zustand(): unknown {
  const stand = betrieb?.stand() ?? null;
  const zeilen = stand ? standZeilen(stand, zone) : [];
  const phase = anmeldung.wartetAufCode()
    ? 'code'
    : !stand
      ? 'neu'
      : stand.ct.abgelehnt
        ? 'abgelehnt'
        : 'laeuft';
  let vorschlag: { churchtools: string; propresenter: string | null } = {
    churchtools: ERLAUBTE_INSTANZ,
    propresenter: null,
  };
  try {
    const roh = JSON.parse(einstellungenText(ordner) ?? '') as Record<string, unknown>;
    vorschlag = {
      churchtools: typeof roh.churchtools === 'string' ? roh.churchtools : ERLAUBTE_INSTANZ,
      propresenter: typeof roh.propresenter === 'string' ? roh.propresenter : null,
    };
  } catch {
    // keine oder kaputte Datei – Vorgabe
  }
  return {
    phase,
    etikett:
      phase === 'laeuft' || phase === 'abgelehnt'
        ? gesamtEtikett(zeilen)
        : { text: 'nicht eingerichtet', farbe: 'grau' },
    hinweis,
    zeilen,
    protokoll: p.zeilen(),
    version,
    adresse: seite?.adresse() ?? '',
    port: seite?.port() ?? null,
    vorschlag,
  };
}

const routen: Route[] = [
  { methode: 'GET', pfad: '/', tu: () => ({ text: SEITE_HTML, typ: 'html' }) },
  { methode: 'GET', pfad: '/seite.js', tu: () => ({ text: SEITE_JS, typ: 'js' }) },
  { methode: 'GET', pfad: '/seite.css', tu: () => ({ text: SEITE_CSS, typ: 'css' }) },
  { methode: 'GET', pfad: '/zustand', tu: () => ({ json: zustand() }) },
  {
    methode: 'POST',
    pfad: '/einrichten',
    async tu(rumpf) {
      const d = einrichtenSchema.safeParse(rumpf);
      if (!d.success) return ungueltig('Bitte alle Felder ausfüllen.');
      if (!darfAnmelden())
        return ungueltig('Die Brücke ist schon eingerichtet – zum Wechseln erst abmelden.');
      if (beschaeftigt) return ungueltig('Es läuft schon eine Anmeldung.');
      beschaeftigt = true;
      let neueSeite: SeitenServer | null = null;
      try {
        // Ein anderer Port im Formular: erst prüfen, dass er frei ist – vor dem Passwort.
        if (d.data.port !== undefined && d.data.port !== seite?.port()) {
          try {
            neueSeite = await seiteOeffnen(d.data.port);
          } catch (f) {
            return antwort({ art: 'fehler', text: (f as Error).message });
          }
        }
        const e = await anmeldung.anmelden(d.data);
        if (e.art === 'fertig' && neueSeite) {
          seiteTauschen(neueSeite);
          neueSeite = null;
        }
        await nachAnmeldung(e);
        return antwort(e, { adresse: seite?.adresse() ?? '' });
      } finally {
        beschaeftigt = false;
        void neueSeite?.schliessen();
      }
    },
  },
  {
    methode: 'POST',
    pfad: '/code',
    async tu(rumpf) {
      const d = codeSchema.safeParse(rumpf);
      if (!d.success) return ungueltig('Der Code hat 6 Ziffern.');
      if (beschaeftigt) return ungueltig('Es läuft schon eine Anmeldung.');
      beschaeftigt = true;
      try {
        const e = await anmeldung.code(d.data.code);
        await nachAnmeldung(e);
        return antwort(e, { adresse: seite?.adresse() ?? '' });
      } finally {
        beschaeftigt = false;
      }
    },
  },
  {
    methode: 'POST',
    pfad: '/abbrechen',
    tu: () => {
      anmeldung.abbrechen();
      return { json: { art: 'ok' } };
    },
  },
  {
    methode: 'POST',
    pfad: '/pp-suchen',
    async tu() {
      return { json: { gefunden: await ppSuchen() } };
    },
  },
  {
    methode: 'POST',
    pfad: '/port',
    async tu(rumpf) {
      const d = z.object({ port: portSchema }).safeParse(rumpf);
      if (!d.success) return ungueltig(`Erlaubt sind Ports von ${PORT_MIN} bis ${PORT_MAX}.`);
      if (d.data.port === seite?.port()) return { json: { art: 'ok', adresse: seite.adresse() } };
      if (beschaeftigt) return ungueltig('Es läuft gerade etwas anderes.');
      beschaeftigt = true;
      try {
        const neu = await seiteOeffnen(d.data.port);
        try {
          portSpeichern(ordner, d.data.port);
        } catch (f) {
          await neu.schliessen();
          throw f;
        }
        seiteTauschen(neu);
        return { json: { art: 'ok', adresse: neu.adresse() } };
      } catch (f) {
        return { json: { art: 'fehler', text: (f as Error).message } };
      } finally {
        beschaeftigt = false;
      }
    },
  },
  {
    methode: 'POST',
    pfad: '/abmelden',
    async tu() {
      if (beschaeftigt) return ungueltig('Es läuft gerade etwas anderes.');
      beschaeftigt = true;
      try {
        await betriebAnhalten();
        tokenLoeschen(ordner);
        // Nachlesen: Der Schlüssel muss wirklich weg sein.
        try {
          tokenLesen(ordner);
          return {
            json: { art: 'fehler', text: 'Der Schlüssel liegt noch da – siehe Protokoll.' },
          };
        } catch (f) {
          if (!(f instanceof Fehlt)) throw f;
        }
        log('Abgemeldet – Anmelde-Schlüssel auf diesem Rechner gelöscht');
        return { json: { art: 'ok' } };
      } finally {
        beschaeftigt = false;
      }
    },
  },
];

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
