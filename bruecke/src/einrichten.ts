/**
 * **Die Brücke über die Einrichtungsseite anmelden** (Dienstplaner A17-5c). Ein Mensch tippt Benutzername und Passwort des
 * Kontos „ProPresenter“ (bei Zwei-Faktor dazu den Code); die Brücke holt damit den Anmelde-Schlüssel und legt ihn ab.
 *
 * **Die Reihenfolge ist der Beleg, nicht die 200** (Entwurf, Zustand „Wird eingerichtet“):
 * 0. **Rückfrage** (`pruefen`, A17-6f): Adresse prüfen, ohne Anmeldung nach dem Namen der Gemeinde fragen (`GET /api/info`) und
 *    ihn zeigen. Dafür gibt es eine Bestätigung mit zufälliger Kennung – für genau diese Adresse, höchstens
 *    `BESTAETIGT_MS` und für **eine** Anmeldung.
 * 1. Adresse prüfen (`instanzPruefen`), die Einstellungen planen und die Bestätigung einlösen – **bevor** das Passwort ins
 *    Netz geht. Ohne passende Bestätigung wird nichts gesendet.
 * 2. `POST /api/login` – 400/401/403 heißt abgelehnt (`anmeldungAbgelehnt`), eine 200 sagt in `data.status`, ob ein Code
 *    fehlt (`loginSchritt`). Bei `totp` bleibt die halbe Sitzung höchstens `HALB_MS` im Speicher, das Passwort nie.
 * 3. `GET /persons/{id}/logintoken` – liefert den vorhandenen Schlüssel (legt nur einen an, wenn es keinen gibt). Nie
 *    `DELETE` auf diesen Pfad: das widerriefe ihn für alle, die ihn nutzen.
 * 4. Mit dem Schlüssel neu anmelden (`ctVerbindung`, derselbe Weg wie im Betrieb) und **dieselbe Person** sehen.
 * 5. `einstellungen.json` und `token` schreiben (atomar, 0600), beide nachlesen. Scheitert das Schlüssel-Schreiben, kommt die
 *    vorige `einstellungen.json` zurück – es bleibt keine halbe Einrichtung. Beim Wechsel der Instanz liegt nie ein
 *    Schlüssel neben der Adresse der anderen: Der alte geht vorher weg, bei einem Fehler auch der neue.
 *
 * Nichts hier wirft: Jeder Fehler wird **hier** ins Protokoll geschrieben – solange das Passwort noch als Geheimnis
 * angemeldet ist – und als Ergebnis zurückgegeben. Benutzername und Passwort stehen in keiner Zeile.
 *
 * Eigene Bremse gegen Durchprobieren: Nach `BREMSE_VERSUCHE` Ablehnungen (falsches Passwort, falscher Code) eine Minute
 * Pause. Netzfehler, 429 und 5xx zählen nicht – vorübergehend ist nicht falsch.
 */
import { randomBytes } from 'node:crypto';
import { anmeldungAbgelehnt, loginSchritt, schluesselAus } from '@shared/ct/anmeldung';
import { ctVerbindung } from '@shared/ct/ctVerbindung';
import { gemeindeNameAus } from '@shared/ct/info';
import { sitzungsCookieAus } from '@shared/ct/sitzungCookie';
import { whoamiId } from '@shared/ct/whoami';
import {
  andereInstanz,
  einrichtungPlanen,
  einstellungenLaden,
  einstellungenSchreiben,
  einstellungenText,
  instanzPruefen,
  ordnerAnlegen,
  tokenLesen,
  tokenLoeschen,
  tokenSchreiben,
  type Einrichtung,
} from './einstellungen';

/** So lange wartet eine Anmeldung mit Zwei-Faktor auf den Code. */
export const HALB_MS = 5 * 60_000;
/** So lange gilt das Ja zur Rückfrage „Passwort geht an …“. */
export const BESTAETIGT_MS = 5 * 60_000;
/** Länger wird der Name der Gemeinde in der Rückfrage nicht. */
export const NAME_MAX = 120;
/** Nach so vielen Ablehnungen in Folge … */
export const BREMSE_VERSUCHE = 5;
/** … so lange Pause. */
export const BREMSE_MS = 60_000;
/** Zeitgrenze je Anfrage an ChurchTools. */
export const ANMELDE_ZEIT_MS = 15_000;

export interface Anmeldedaten extends Einrichtung {
  benutzer: string;
  passwort: string;
  /** Kennung aus der Rückfrage (`pruefen`) – ohne die passende geht das Passwort nirgendwohin. */
  bestaetigung?: string;
}

/** Was die Seite zeigt: fertig, Code nötig, oder eine Meldung (`feld`: wo der Fehler sitzt). */
export type EinrichtenErgebnis =
  | { art: 'fertig'; person: number }
  | { art: 'code' }
  | { art: 'fehler'; text: string; feld?: 'churchtools' | 'propresenter' | 'passwort' | 'code' };

/** Die Rückfrage vor dem Passwort – oder warum es sie nicht gibt. */
export type PruefenErgebnis =
  | { art: 'frage'; name: string; adresse: string; bestaetigung: string }
  | (EinrichtenErgebnis & { art: 'fehler' });

/**
 * Der Name der Gemeinde kommt von außen: ohne Steuer-, Richtungs- und unsichtbare Zeichen, Leerraum zusammengezogen, höchstens
 * `NAME_MAX` Zeichen. Bleibt nichts übrig: `null`.
 */
export function nameSaeubern(name: string): string | null {
  const zeichen = [
    ...name
      .replace(/\s+/g, ' ')
      .replace(/\p{C}/gu, '')
      .trim(),
  ];
  if (!zeichen.length) return null;
  return zeichen.length > NAME_MAX
    ? `${zeichen.slice(0, NAME_MAX - 1).join('')}…`
    : zeichen.join('');
}

export interface EinrichtenUmgebung {
  ordner: string;
  log: (text: string) => void;
  /** Ein Geheimnis im Protokoll schwärzen lassen; die Rückgabe hebt das wieder auf. */
  geheim: (wert: string) => () => void;
  fetch?: typeof fetch;
  jetzt?: () => number;
  /** Mit dem Schlüssel anmelden und die Person nennen – Vorgabe: `ctVerbindung` wie im Betrieb. */
  schluesselPruefen?: (basis: string, token: string) => Promise<number>;
}

class Abbruch extends Error {
  constructor(
    public ergebnis: EinrichtenErgebnis & { art: 'fehler' },
    public zaehlt = false,
  ) {
    super(ergebnis.text);
  }
}

const NICHT_ERREICHBAR =
  'ChurchTools ist nicht erreichbar (Internet?). Bitte noch einmal versuchen.';
const KEINE_GEMEINDE =
  'Unter dieser Adresse meldet sich keine Gemeinde mit ihrem Namen. Bitte die Schreibweise prüfen – das Passwort wurde nicht verschickt.';
const NICHT_BESTAETIGT =
  'Die Bestätigung der Adresse fehlt oder ist abgelaufen – das Passwort wurde nicht verschickt. Bitte noch einmal anmelden (hilft das nicht: Seite neu laden).';

const fehler = (text: string, feld?: 'churchtools' | 'propresenter' | 'passwort' | 'code') =>
  new Abbruch({ art: 'fehler', text, ...(feld ? { feld } : {}) });

interface Halb {
  basis: string;
  cookie: string;
  personId: number;
  einstellungen: string;
  seit: number;
}

export function einrichten(u: EinrichtenUmgebung) {
  const holen = u.fetch ?? fetch;
  const jetzt = u.jetzt ?? Date.now;
  const pruefen =
    u.schluesselPruefen ??
    (async (basis: string, token: string): Promise<number> => {
      const ct = ctVerbindung({ basis, token, fetch: holen, jetzt });
      await ct.anmelden();
      return ct.person();
    });

  let halb: Halb | null = null;
  let bestaetigt: { basis: string; kennung: string; seit: number } | null = null;
  let fehlversuche = 0;
  let gesperrtBis = 0;

  function bremse(): void {
    const rest = gesperrtBis - jetzt();
    if (rest > 0) {
      throw fehler(`Zu viele Fehlversuche – bitte noch ${Math.ceil(rest / 1000)} Sekunden warten.`);
    }
  }

  /** Eine Ablehnung zählen; der Text sagt, wie viele Versuche bleiben. */
  function abgelehnt(text: string, feld: 'passwort' | 'code'): Abbruch {
    fehlversuche++;
    if (fehlversuche >= BREMSE_VERSUCHE) {
      fehlversuche = 0;
      gesperrtBis = jetzt() + BREMSE_MS;
      return new Abbruch({ art: 'fehler', text: `${text} Jetzt eine Minute Pause.`, feld }, true);
    }
    const rest = BREMSE_VERSUCHE - fehlversuche;
    return new Abbruch(
      {
        art: 'fehler',
        text: `${text} Noch ${rest} ${rest === 1 ? 'Versuch' : 'Versuche'}, dann eine Minute Pause.`,
        feld,
      },
      true,
    );
  }

  async function rufen(adresse: string, init: RequestInit): Promise<Response> {
    let res: Response;
    try {
      res = await holen(adresse, {
        ...init,
        redirect: 'manual',
        signal: AbortSignal.timeout(ANMELDE_ZEIT_MS),
      });
    } catch {
      throw fehler(NICHT_ERREICHBAR);
    }
    if (res.status === 429) {
      throw fehler('ChurchTools bremst Anmeldungen gerade – bitte in einer Minute noch einmal.');
    }
    return res;
  }

  async function datenAus(res: Response): Promise<unknown> {
    return ((await res.json().catch(() => null)) as { data?: unknown } | null)?.data;
  }

  /** Ab einer vollständigen Sitzung: Schlüssel holen, prüfen, ablegen, nachlesen. */
  async function abschliessen(
    basis: string,
    cookie: string,
    personId: number | null,
    einstellungen: string,
  ): Promise<EinrichtenErgebnis> {
    const kopf = { Cookie: cookie, Accept: 'application/json' };
    let person = personId;
    if (!person) {
      const res = await rufen(`${basis}/api/whoami`, { headers: kopf });
      person = res.ok ? whoamiId(await datenAus(res)) : null;
    }
    if (!person) throw fehler('Die Anmeldung ist nicht abgeschlossen – bitte noch einmal.');

    const res = await rufen(`${basis}/api/persons/${person}/logintoken`, { headers: kopf });
    if (res.status === 401)
      throw fehler('Die Anmeldung ist nicht abgeschlossen – bitte noch einmal.');
    if (res.status === 403) {
      throw fehler(
        'ChurchTools gibt diesem Konto seinen Anmelde-Schlüssel nicht heraus (keine Berechtigung) – siehe Anleitung, Rechte Nr. 14.',
      );
    }
    if (!res.ok) throw fehler(`Anmelde-Schlüssel nicht erhalten (HTTP ${res.status}).`);
    const token = schluesselAus(await datenAus(res));
    if (!token) throw fehler('ChurchTools hat keinen brauchbaren Anmelde-Schlüssel geliefert.');
    // Ab hier steht der Schlüssel in keiner Zeile mehr – auch nicht in Meldungen von ChurchTools.
    u.geheim(token);

    let gesehen: number;
    try {
      gesehen = await pruefen(basis, token);
    } catch (f) {
      throw fehler(`Anmelden mit dem Schlüssel gescheitert: ${(f as Error).message}`);
    }
    if (gesehen !== person) {
      throw fehler(
        `Der Schlüssel meldet Person ${gesehen || '?'} statt ${person} an – nichts gespeichert.`,
      );
    }
    u.log(`Angemeldet als Person ${person}, Anmelde-Schlüssel geholt und geprüft`);

    ordnerAnlegen(u.ordner);
    const vorher = einstellungenText(u.ordner);
    // Andere Instanz: erst den alten Schlüssel weg – bräche es hier ab, ginge er beim nächsten Start an die neue Adresse.
    const wechsel = andereInstanz(vorher, basis);
    if (wechsel) tokenLoeschen(u.ordner);
    einstellungenSchreiben(u.ordner, einstellungen);
    try {
      tokenSchreiben(u.ordner, token);
      einstellungenLaden(u.ordner, u.log);
      if (tokenLesen(u.ordner) !== token)
        throw new Error('Der abgelegte Schlüssel ist nicht derselbe.');
    } catch (f) {
      // Umgekehrt genauso: Der neue Schlüssel darf nicht neben der alten Adresse liegen bleiben.
      if (wechsel) tokenLoeschen(u.ordner);
      einstellungenSchreiben(u.ordner, vorher);
      throw fehler(`Ablegen gescheitert: ${(f as Error).message}`);
    }
    u.log('Eingerichtet – Einstellungen und Schlüssel abgelegt');
    fehlversuche = 0;
    return { art: 'fertig', person };
  }

  /** Die Adresse nach `instanzPruefen` – sonst eine Meldung am Adressfeld. */
  function basisAus(adresse: string): string {
    try {
      return instanzPruefen(adresse);
    } catch (f) {
      throw fehler((f as Error).message, 'churchtools');
    }
  }

  /** Den Namen der Gemeinde ohne Anmeldung lesen. Vorübergehendes heißt „noch einmal“, alles andere „keine Gemeinde“. */
  async function gemeindeName(basis: string): Promise<string> {
    const res = await rufen(`${basis}/api/info`, { headers: { Accept: 'application/json' } });
    if (res.status >= 500) {
      throw fehler(
        `ChurchTools antwortet gerade nicht richtig (HTTP ${res.status}). Bitte noch einmal versuchen.`,
      );
    }
    // Einen unbekannten Namen leitet church.tools weiter (302, gemessen 30.12.2026) – gefolgt wird nie.
    if (!res.ok) throw fehler(KEINE_GEMEINDE, 'churchtools');
    let text: string;
    try {
      text = await res.text();
    } catch {
      throw fehler(NICHT_ERREICHBAR);
    }
    let info: unknown = null;
    try {
      info = JSON.parse(text);
    } catch {
      // kein ChurchTools
    }
    const name = nameSaeubern(gemeindeNameAus(info) ?? '');
    if (!name) throw fehler(KEINE_GEMEINDE, 'churchtools');
    return name;
  }

  /** Die Bestätigung einlösen: Sie passt nur zu ihrer Adresse, nur kurz und nur einmal. */
  function bestaetigungEinloesen(basis: string, kennung: string | undefined): void {
    const b = bestaetigt;
    bestaetigt = null;
    if (!b || b.kennung !== kennung || b.basis !== basis || jetzt() - b.seit > BESTAETIGT_MS) {
      throw fehler(NICHT_BESTAETIGT);
    }
  }

  /** Fängt jeden Fehler, schreibt ihn ins Protokoll (solange Geheimnisse noch angemeldet sind) und gibt ihn zurück. */
  async function sicher<E>(
    tu: () => Promise<E>,
  ): Promise<E | (EinrichtenErgebnis & { art: 'fehler' })> {
    try {
      return await tu();
    } catch (f) {
      if (f instanceof Abbruch) {
        u.log(f.zaehlt ? 'Anmeldung abgelehnt' : `Einrichten: ${f.message}`);
        return f.ergebnis;
      }
      u.log(`Einrichten: ${(f as Error).message}`);
      return { art: 'fehler', text: 'Einrichten gescheitert – siehe Protokoll.' };
    }
  }

  return {
    /** Die Rückfrage: Wem gehört diese Adresse? Kennt weder Benutzername noch Passwort. */
    async pruefen(churchtools: string): Promise<PruefenErgebnis> {
      return sicher<PruefenErgebnis>(async () => {
        bremse();
        const basis = basisAus(churchtools);
        const name = await gemeindeName(basis);
        bestaetigt = { basis, kennung: randomBytes(16).toString('hex'), seit: jetzt() };
        return { art: 'frage', name, adresse: basis, bestaetigung: bestaetigt.kennung };
      });
    },

    /** Mit Benutzername und Passwort anmelden; das Passwort lebt nur für die Dauer dieses Aufrufs. */
    async anmelden(d: Anmeldedaten): Promise<EinrichtenErgebnis> {
      const frei = u.geheim(d.passwort);
      try {
        return await sicher<EinrichtenErgebnis>(async () => {
          bremse();
          const basis = basisAus(d.churchtools);
          let einstellungen: string;
          try {
            einstellungen = einrichtungPlanen(einstellungenText(u.ordner), {
              churchtools: basis,
              propresenter: d.propresenter,
              port: d.port,
            });
          } catch (f) {
            throw fehler((f as Error).message, 'propresenter');
          }
          bestaetigungEinloesen(basis, d.bestaetigung);
          halb = null;

          const res = await rufen(`${basis}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ username: d.benutzer, password: d.passwort }),
          });
          if (anmeldungAbgelehnt(res.status)) {
            throw abgelehnt(
              'Benutzername oder Passwort stimmt nicht – oder das Konto ist gesperrt.',
              'passwort',
            );
          }
          if (!res.ok) throw fehler(`ChurchTools-Anmeldung fehlgeschlagen (HTTP ${res.status}).`);
          const cookie = sitzungsCookieAus(res.headers.getSetCookie());
          if (!cookie) throw fehler('ChurchTools hat keine Sitzung geliefert.');
          const schritt = loginSchritt(await datenAus(res));
          if (schritt.art === 'code') {
            halb = { basis, cookie, personId: schritt.personId, einstellungen, seit: jetzt() };
            u.log('Zwei-Faktor-Anmeldung: Code nötig');
            return { art: 'code' };
          }
          if (schritt.art === 'einrichten') {
            throw fehler(
              'Für dieses Konto verlangt ChurchTools die Zwei-Faktor-Anmeldung, sie ist aber noch nicht eingerichtet. Bitte einmal im Browser bei ChurchTools anmelden und sie einrichten.',
            );
          }
          if (schritt.art === 'unklar') throw fehler('ChurchTools hat unerwartet geantwortet.');
          return abschliessen(basis, cookie, schritt.personId, einstellungen);
        });
      } finally {
        frei();
      }
    },

    /** Den Code aus der Authenticator-App nachreichen (dieselbe Sitzung wie das Passwort). */
    async code(code: string): Promise<EinrichtenErgebnis> {
      return sicher<EinrichtenErgebnis>(async () => {
        bremse();
        const h = halb;
        if (!h || jetzt() - h.seit > HALB_MS) {
          halb = null;
          throw fehler('Die Anmeldung ist abgelaufen – bitte noch einmal mit Passwort anmelden.');
        }
        const res = await rufen(`${h.basis}/api/login/totp`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Cookie: h.cookie,
          },
          body: JSON.stringify({ code, personId: h.personId }),
        });
        if (anmeldungAbgelehnt(res.status)) throw abgelehnt('Der Code stimmt nicht.', 'code');
        if (!res.ok) throw fehler(`Code nicht angenommen (HTTP ${res.status}).`);
        halb = null;
        const cookie = sitzungsCookieAus(res.headers.getSetCookie()) ?? h.cookie;
        return abschliessen(h.basis, cookie, h.personId, h.einstellungen);
      });
    },

    /** Wartet eine Anmeldung auf den Code? (abgelaufen = nein) */
    wartetAufCode(): boolean {
      return !!halb && jetzt() - halb.seit <= HALB_MS;
    },

    /** Die halbe Anmeldung verwerfen (Abbrechen auf der Seite). */
    abbrechen(): void {
      halb = null;
    },
  };
}

export type Einrichten = ReturnType<typeof einrichten>;
