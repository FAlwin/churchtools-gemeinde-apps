/**
 * **Die Wege der Einrichtungsseite** (Dienstplaner A17-5c) – was hinter `GET /zustand` und den schreibenden `POST`-Wegen steht.
 * Aus `start.ts` herausgezogen, damit die Regeln dazwischen geprüft werden können; `start.ts` verdrahtet nur.
 *
 * - **Rückfrage** (`/pruefen`): bekommt nur die Adresse und nennt die Gemeinde dazu. Erst mit der Kennung daraus nimmt
 *   `/einrichten` ein Passwort an – die Regel selbst steht in `einrichten.ts`.
 * - **Anmelden** (`/einrichten`, `/code`) nur ohne Betrieb oder wenn ChurchTools den Schlüssel abgelehnt hat; nie zwei
 *   Vorgänge gleichzeitig (`beschaeftigt`). Ein **anderer** Port im Formular wird vor dem Passwort geöffnet (ist er belegt,
 *   geht nichts ins Netz) und erst nach gelungener Anmeldung übernommen. Ein unveränderter Port wird **nicht** festgeschrieben –
 *   sonst wiche die Seite bei belegtem Port nie mehr aus.
 * - **Port ändern** (`/port`): neu öffnen → in `einstellungen.json` speichern → umleiten → den alten erst danach schließen.
 * - **Abmelden** (`/abmelden`): Betrieb anhalten, nur `token` löschen, nachlesen.
 * - **Bühne** (`/buehne`, `/buehne/stand`, A17-6g): nur lesen. Ohne Betrieb (nicht eingerichtet, abgemeldet) heißt der Stand
 *   „abgelaufen“ – die Seite zeigt dann nichts Altes.
 */
import { z } from 'zod';
import type { BuehnenQuelle } from '../../../ui/buehne/buehnenStand';
import type { BetriebStand } from '../betrieb';
import type { SeitenDateien } from '../buehneSeite';
import type { Einrichten, EinrichtenErgebnis } from '../einrichten';
import {
  einstellungenText,
  Fehlt,
  PORT_MAX,
  PORT_MIN,
  portSpeichern,
  tokenLesen,
  tokenLoeschen,
} from '../einstellungen';
import type { PpFund } from '../ppSuchen';
import { BUEHNE_HTML, SEITE_CSS, SEITE_HTML, SEITE_JS } from './inhalt';
import { BUEHNEN_CSP, type Antwort, type Route, type SeitenServer } from './server';
import { gesamtEtikett, standZeilen } from './stand';

export interface WegeUmgebung {
  ordner: string;
  version: string;
  log: (text: string) => void;
  protokoll: () => string[];
  zone: () => string;
  /** Ein Problem, das die Seite oben zeigt (z. B. kaputte einstellungen.json). */
  hinweis: () => string | null;
  anmeldung: Pick<Einrichten, 'pruefen' | 'anmelden' | 'code' | 'wartetAufCode' | 'abbrechen'>;
  betrieb: {
    /** Stand des laufenden Betriebs – `null`: keiner. */
    stand(): BetriebStand | null;
    /** Die Rohdaten der Bühne – `null`: kein Betrieb. */
    buehne(): BuehnenQuelle | null;
    /** Den Betrieb aus den Dateien starten (oder sagen, was fehlt). */
    starten(): void;
    anhalten(): Promise<void>;
  };
  seite: {
    aktuell(): SeitenServer | null;
    /** Einen weiteren Server auf `port` öffnen (wirft, wenn belegt). */
    oeffnen(port: number): Promise<SeitenServer>;
    /** Den neuen übernehmen; der alte schließt nach der laufenden Antwort. */
    tauschen(neu: SeitenServer): void;
  };
  ppSuchen: () => Promise<PpFund | null>;
  /** Die gebauten Dateien der Bühnenseite (`buehneSeite.ts`). */
  buehneDateien: () => Promise<SeitenDateien>;
}

/** Was die Bühnenseite nachlädt (`buehneBauen.mjs`). */
export const BUEHNEN_DATEIEN = [
  'seite.js',
  'seite.css',
  'lato-latin-400-normal.woff2',
  'lato-latin-700-normal.woff2',
  'lato-latin-ext-400-normal.woff2',
  'lato-latin-ext-700-normal.woff2',
] as const;

const portSchema = z.number().int().min(PORT_MIN).max(PORT_MAX);
const einrichtenSchema = z.object({
  churchtools: z.string().min(1).max(300),
  benutzer: z.string().min(1).max(200),
  passwort: z.string().min(1).max(1000),
  propresenter: z.string().min(1).max(300),
  port: portSchema.optional(),
  bestaetigung: z.string().max(100).optional(),
});
const pruefenSchema = einrichtenSchema.pick({ churchtools: true });
const codeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

const ungueltig = (text: string): Antwort => ({ status: 400, json: { art: 'fehler', text } });

export type Phase = 'neu' | 'code' | 'laeuft' | 'abgelehnt';

export function wege(u: WegeUmgebung): Route[] {
  /** Läuft gerade eine Anmeldung, ein Portwechsel oder ein Abmelden? Dann wird nichts Zweites angenommen. */
  let beschaeftigt = false;

  async function exklusiv(tu: () => Promise<Antwort>): Promise<Antwort> {
    if (beschaeftigt) return ungueltig('Es läuft gerade schon etwas – bitte kurz warten.');
    beschaeftigt = true;
    try {
      return await tu();
    } finally {
      beschaeftigt = false;
    }
  }

  const SCHON_EINGERICHTET = 'Die Brücke ist schon eingerichtet – zum Wechseln erst abmelden.';
  const darfAnmelden = (): boolean => {
    const s = u.betrieb.stand();
    return !s || s.ct.abgelehnt;
  };

  /** Nach gelungener Anmeldung: den Betrieb (neu) starten – ein abgelehnter alter wird vorher angehalten. */
  async function nachAnmeldung(e: EinrichtenErgebnis): Promise<Antwort> {
    if (e.art === 'fertig') {
      await u.betrieb.anhalten();
      u.betrieb.starten();
    }
    return { json: { ...e, adresse: u.seite.aktuell()?.adresse() ?? '' } };
  }

  function phase(stand: BetriebStand | null): Phase {
    if (u.anmeldung.wartetAufCode()) return 'code';
    if (!stand) return 'neu';
    return stand.ct.abgelehnt ? 'abgelehnt' : 'laeuft';
  }

  function vorschlag(): { churchtools: string; propresenter: string | null } {
    try {
      const roh = JSON.parse(einstellungenText(u.ordner) ?? '') as Record<string, unknown>;
      return {
        churchtools: typeof roh.churchtools === 'string' ? roh.churchtools : '',
        propresenter: typeof roh.propresenter === 'string' ? roh.propresenter : null,
      };
    } catch {
      return { churchtools: '', propresenter: null };
    }
  }

  function zustand(): unknown {
    const stand = u.betrieb.stand();
    const zeilen = stand ? standZeilen(stand, u.zone()) : [];
    const p = phase(stand);
    const seite = u.seite.aktuell();
    return {
      phase: p,
      etikett:
        p === 'laeuft' || p === 'abgelehnt'
          ? gesamtEtikett(zeilen)
          : { text: 'nicht eingerichtet', farbe: 'grau' },
      hinweis: u.hinweis(),
      zeilen,
      protokoll: u.protokoll(),
      version: u.version,
      adresse: seite?.adresse() ?? '',
      port: seite?.port() ?? null,
      vorschlag: vorschlag(),
    };
  }

  return [
    { methode: 'GET', pfad: '/', tu: () => ({ text: SEITE_HTML, typ: 'html' }) },
    { methode: 'GET', pfad: '/seite.js', tu: () => ({ text: SEITE_JS, typ: 'js' }) },
    { methode: 'GET', pfad: '/seite.css', tu: () => ({ text: SEITE_CSS, typ: 'css' }) },
    { methode: 'GET', pfad: '/zustand', tu: () => ({ json: zustand() }) },
    {
      methode: 'GET',
      pfad: '/buehne',
      tu: () => ({ text: BUEHNE_HTML, typ: 'html', csp: BUEHNEN_CSP }),
    },
    {
      methode: 'GET',
      pfad: '/buehne/stand',
      tu: () => ({ json: u.betrieb.buehne() ?? { roh: null, verbindung: 'abgelaufen' } }),
    },
    ...BUEHNEN_DATEIEN.map(
      (name): Route => ({
        methode: 'GET',
        pfad: `/buehne/${name}`,
        tu: async () => ({
          text: Buffer.from((await u.buehneDateien())[name], 'base64'),
          typ: name.endsWith('.js') ? 'js' : name.endsWith('.css') ? 'css' : 'woff2',
        }),
      }),
    ),
    {
      methode: 'POST',
      pfad: '/pruefen',
      tu(rumpf) {
        const d = pruefenSchema.safeParse(rumpf);
        if (!d.success) return ungueltig('Bitte die Adresse eurer ChurchTools eintragen.');
        if (!darfAnmelden()) return ungueltig(SCHON_EINGERICHTET);
        return exklusiv(async () => ({ json: await u.anmeldung.pruefen(d.data.churchtools) }));
      },
    },
    {
      methode: 'POST',
      pfad: '/einrichten',
      tu(rumpf) {
        const d = einrichtenSchema.safeParse(rumpf);
        if (!d.success) return ungueltig('Bitte alle Felder ausfüllen.');
        if (!darfAnmelden()) return ungueltig(SCHON_EINGERICHTET);
        return exklusiv(async () => {
          const jetzt = u.seite.aktuell()?.port();
          const anderer = d.data.port !== undefined && d.data.port !== jetzt;
          let neu: SeitenServer | null = null;
          try {
            // Erst prüfen, dass der andere Port frei ist – vor dem Passwort.
            if (anderer) {
              try {
                neu = await u.seite.oeffnen(d.data.port as number);
              } catch (f) {
                return { json: { art: 'fehler', text: (f as Error).message } };
              }
            }
            const e = await u.anmeldung.anmelden({
              ...d.data,
              port: anderer ? d.data.port : undefined,
            });
            if (e.art === 'fertig' && neu) {
              u.seite.tauschen(neu);
              neu = null;
            }
            return await nachAnmeldung(e);
          } finally {
            if (neu) await neu.schliessen();
          }
        });
      },
    },
    {
      methode: 'POST',
      pfad: '/code',
      tu(rumpf) {
        const d = codeSchema.safeParse(rumpf);
        if (!d.success) return ungueltig('Der Code hat 6 Ziffern.');
        return exklusiv(async () => nachAnmeldung(await u.anmeldung.code(d.data.code)));
      },
    },
    {
      methode: 'POST',
      pfad: '/abbrechen',
      tu: () => {
        u.anmeldung.abbrechen();
        return { json: { art: 'ok' } };
      },
    },
    {
      methode: 'POST',
      pfad: '/pp-suchen',
      tu: async () => ({ json: { gefunden: await u.ppSuchen() } }),
    },
    {
      methode: 'POST',
      pfad: '/port',
      tu(rumpf) {
        const d = z.object({ port: portSchema }).safeParse(rumpf);
        if (!d.success) return ungueltig(`Erlaubt sind Ports von ${PORT_MIN} bis ${PORT_MAX}.`);
        const seite = u.seite.aktuell();
        if (d.data.port === seite?.port()) return { json: { art: 'ok', adresse: seite.adresse() } };
        return exklusiv(async () => {
          let neu: SeitenServer;
          try {
            neu = await u.seite.oeffnen(d.data.port);
          } catch (f) {
            return { json: { art: 'fehler', text: (f as Error).message } };
          }
          try {
            portSpeichern(u.ordner, d.data.port);
          } catch (f) {
            await neu.schliessen();
            return { json: { art: 'fehler', text: (f as Error).message } };
          }
          u.seite.tauschen(neu);
          return { json: { art: 'ok', adresse: neu.adresse() } };
        });
      },
    },
    {
      methode: 'POST',
      pfad: '/abmelden',
      tu: () =>
        exklusiv(async () => {
          await u.betrieb.anhalten();
          tokenLoeschen(u.ordner);
          // Nachlesen: Der Schlüssel muss wirklich weg sein.
          try {
            tokenLesen(u.ordner);
            return {
              json: { art: 'fehler', text: 'Der Schlüssel liegt noch da – siehe Protokoll.' },
            };
          } catch (f) {
            if (!(f instanceof Fehlt)) throw f;
          }
          u.log('Abgemeldet – Anmelde-Schlüssel auf diesem Rechner gelöscht');
          return { json: { art: 'ok' } };
        }),
    },
  ];
}
