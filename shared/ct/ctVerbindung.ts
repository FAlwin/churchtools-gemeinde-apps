/**
 * **Anschluss an ChurchTools ohne Browser** (A17-2b; seit W5-2 in `shared/`, damit die ProPresenter-Brücke und der
 * Bau-Dienst der Website EINEN Client teilen). Er läuft als Node-Programm und meldet sich mit dem persönlichen
 * Anmelde-Schlüssel eines eigenen Kontos an. Er bietet dieselben Anschlüsse wie der Browser (`ModulPort`/`VersionPort`
 * für den Speicher, `AltAnfragePort` für die alte Schnittstelle), damit die Regeln in `shared/` unverändert laufen.
 * Dazu drei lesende Hilfen für den Bau-Dienst: `roh` (eine Antwort ohne `data`-Hülle, z. B. `/api/config`), `datei`
 * (eine Datei der eigenen Instanz mit der Sitzung laden) und `oeffentlich` (W5-5-3, siehe unten).
 *
 * Regeln, alle aus dem Browser bzw. dem Server übernommen – nicht nachgebaut:
 * - **Anmelden** über `GET /api/whoami?login_token=…` – der gemessene Weg (A17-0 §13 b/k): Die alte Schnittstelle nimmt
 *   den Schlüssel im Kopf nicht, sie braucht die Sitzung (Cookie nach #381, `sitzungsCookieAus`) samt CSRF-Token; auch
 *   die 24 Stunden sind an dieser Sitzung gemessen. Die Person kommt über `whoamiId`. Weil der Schlüssel in der Adresse
 *   steht, trägt keine Meldung und kein Protokoll die Adresse (Test „Schlüssel in keiner Meldung“).
 * - **Die Sitzung lebt genau 24 Stunden**, Benutzen verlängert sie nicht (gemessen A17-0). Deshalb meldet sich die
 *   Brücke nach `ERNEUERN_MS` von selbst neu an – gerechnet mit der Uhr (`jetzt`), nicht mit einem Timer: Timer stehen
 *   im Ruhezustand still. Schlägt das Erneuern fehl, bleibt die alte Sitzung, solange sie noch lebt.
 * - **Ein 401 heißt nicht „abgemeldet“** (`fehlerAus` im Browser, #381, §2a): ChurchTools meldet auch ein fehlendes
 *   Recht am Speicher mit 401. Erst `whoami` mit dem Cookie entscheidet: Person → kein Recht (403), niemand → neu
 *   anmelden und einmal wiederholen, unklar → vorübergehend (503). Ein vorübergehender Fehler zerstört die Sitzung nicht.
 * - **Höchstens eine Anmeldung je Minute** – auch wenn ChurchTools gerade jede Sitzung ablehnt.
 * - **Nach 429 geht gar nichts mehr raus**, bis `Retry-After` (sonst `STANDARD_SPERRE_MS`) um ist (#300) – auch für `oeffentlich`,
 *   und eine 429 auf `oeffentlich` sperrt auch `daten` (EINE Sperre, EINE Zeitgrenze: beides läuft über `rufen`).
 * - **`oeffentlich` meldet nie an und trägt nie etwas von der Sitzung** (W5-5-3): kein Cookie, kein Schlüssel, kein `whoami`,
 *   nur `Accept`. Was ChurchTools OHNE Anmeldung herausgibt, ist genau das, was die Website zeigen darf – wer es mit der
 *   Sitzung des Lese-Kontos holte, bekäme auch Internes. Ein 401 oder 403 mit ChurchTools-Rumpf heißt dort „nicht öffentlich“
 *   (403); ein 403 ohne Rumpf (Proxy) ist vorübergehend (502); eine Weiterleitung ist ein Fehler, nie „leer“.
 * - **Die Uhr von ChurchTools** kommt aus dem `Date`-Kopf jeder Antwort (`ctJetzt`) – das Lebenszeichen trägt die Zeit
 *   von ChurchTools, damit „verbunden“ im Browser nicht an einer falsch gehenden Rechner-Uhr hängt.
 */
import {
  ajaxMeldungen,
  ajaxNutzlast,
  type AjaxMeldungen,
  type AltAnfragePort,
} from './altSchnittstelle';
import { parseRetryAfter, STANDARD_SPERRE_MS } from './bremse';
import { sitzungsCookieAus } from './sitzungCookie';
import { istCtVerbot } from './verbot';
import type { VersionPort } from './versionierterWert';
import { whoamiId } from './whoami';

/** Nach so langer Zeit meldet sich die Brücke neu an – eine Stunde vor dem Ende der 24-Stunden-Sitzung. */
export const ERNEUERN_MS = 23 * 60 * 60 * 1000;
/** Höchstens ein Anmeldeversuch je Minute. */
export const ANMELDE_ABSTAND_MS = 60 * 1000;
/** Zeitgrenze je Anfrage. */
export const ZEIT_MS = 15 * 1000;

/**
 * Ein Fehler von ChurchTools. `status` trennt wie im Browser: 401 abgemeldet (Anmeldung scheitert), 403 kein Recht,
 * 404 nicht gefunden, 503 vorübergehend (Bremse, unklare Antwort), 504 Zeitgrenze, 502 sonst.
 */
export class CtFehler extends Error {
  constructor(
    public status: number,
    meldung: string,
  ) {
    super(meldung);
    this.name = 'CtFehler';
  }
}

export interface CtUmgebung {
  /** Adresse der Instanz, ohne Schrägstrich am Ende. */
  basis: string;
  /** Persönlicher Anmelde-Schlüssel (Login-Token) – wird nie geloggt und steht nie in einer Adresse. */
  token: string;
  fetch?: typeof fetch;
  jetzt?: () => number;
  log?: (text: string) => void;
}

type Pruefen = 'nein' | 'ja';

export function ctVerbindung(u: CtUmgebung) {
  const holen = u.fetch ?? fetch;
  const jetzt = u.jetzt ?? Date.now;
  const log = u.log ?? (() => undefined);

  let cookie: string | null = null;
  let csrf: string | null = null;
  let angemeldetUm = 0;
  let letzterVersuch = -Infinity;
  let gesperrtBis = 0;
  let versatz = 0;
  let person = 0;
  /** Hat ChurchTools den Schlüssel bei der letzten Anmeldung abgelehnt (401/403)? Erst eine Anmeldung danach setzt es zurück. */
  let abgelehnt = false;

  function pruefeBremse(): void {
    const rest = gesperrtBis - jetzt();
    if (rest > 0) {
      throw new CtFehler(
        503,
        `ChurchTools bremst gerade – nächster Versuch in ${Math.ceil(rest / 1000)} s.`,
      );
    }
  }

  /** Eine Anfrage mit Zeitgrenze; merkt die Uhr von ChurchTools und die Bremse. */
  async function rufen(adresse: string, init: RequestInit): Promise<Response> {
    pruefeBremse();
    let res: Response;
    try {
      res = await holen(adresse, {
        ...init,
        redirect: 'manual',
        signal: AbortSignal.timeout(ZEIT_MS),
      });
    } catch (e) {
      if (e instanceof Error && e.name === 'TimeoutError') {
        throw new CtFehler(504, 'ChurchTools antwortet nicht (Zeitgrenze).');
      }
      throw new CtFehler(502, 'ChurchTools nicht erreichbar (Internet?).');
    }
    const datum = Date.parse(res.headers.get('date') ?? '');
    if (!Number.isNaN(datum)) versatz = datum - jetzt();
    if (res.status === 429) {
      gesperrtBis =
        jetzt() + (parseRetryAfter(res.headers.get('retry-after'), jetzt()) ?? STANDARD_SPERRE_MS);
      log(`ChurchTools bremst (429) – Pause ${Math.round((gesperrtBis - jetzt()) / 1000)} s`);
      throw new CtFehler(503, 'ChurchTools bremst gerade (zu viele Anfragen).');
    }
    return res;
  }

  async function anmelden(): Promise<void> {
    pruefeBremse();
    if (jetzt() - letzterVersuch < ANMELDE_ABSTAND_MS) {
      throw new CtFehler(
        503,
        'Neuanmeldung erst vor kurzem versucht – nächster Versuch in einer Minute.',
      );
    }
    letzterVersuch = jetzt();
    const res = await rufen(`${u.basis}/api/whoami?login_token=${encodeURIComponent(u.token)}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.status === 401 || res.status === 403) {
      abgelehnt = true;
      throw new CtFehler(401, 'ChurchTools lehnt den Anmelde-Schlüssel ab – bitte prüfen.');
    }
    if (!res.ok)
      throw new CtFehler(502, `ChurchTools-Anmeldung fehlgeschlagen (HTTP ${res.status}).`);
    const neu = sitzungsCookieAus(res.headers.getSetCookie());
    const id = whoamiId(((await res.json().catch(() => null)) as { data?: unknown } | null)?.data);
    if (!neu || !id) throw new CtFehler(502, 'ChurchTools hat keine Sitzung geliefert.');
    cookie = neu;
    csrf = null;
    abgelehnt = false;
    angemeldetUm = jetzt();
    if (id !== person) log(`ChurchTools: angemeldet (Person ${id})`);
    person = id;
  }

  /** Sorgt für eine Sitzung; erneuert sie rechtzeitig vor dem Ablauf. */
  async function sitzung(): Promise<string> {
    if (!cookie) {
      await anmelden();
    } else if (
      jetzt() - angemeldetUm >= ERNEUERN_MS &&
      jetzt() - letzterVersuch >= ANMELDE_ABSTAND_MS
    ) {
      try {
        await anmelden();
      } catch (e) {
        // Vorübergehend ist nicht ungültig: die alte Sitzung weiter benutzen, solange sie lebt.
        log(
          `ChurchTools: Erneuern der Sitzung gescheitert (${(e as Error).message}) – weiter mit der alten`,
        );
      }
    }
    return cookie as string;
  }

  /** Wer ist mit dem Cookie angemeldet? Person, `0` = niemand, `null` = unklar. Wirft nur bei Bremse. */
  async function wer(): Promise<number | null> {
    try {
      const res = await rufen(`${u.basis}/api/whoami`, {
        headers: { Cookie: cookie ?? '', Accept: 'application/json' },
      });
      if (!res.ok) return null;
      return whoamiId(((await res.json()) as { data?: unknown }).data);
    } catch (e) {
      if (e instanceof CtFehler && e.status === 503 && gesperrtBis > jetzt()) throw e;
      return null;
    }
  }

  /**
   * Eine Anfrage mit Sitzung. `tu` liefert die Antwort und sagt, ob sie nach einer toten Sitzung aussieht – dann
   * entscheidet `whoami` (siehe oben). Höchstens einmal wird nach einer Neuanmeldung wiederholt.
   */
  async function mitSitzung<T>(
    tu: (cookie: string) => Promise<{ pruefen: Pruefen; wert?: T; fehler?: CtFehler }>,
    verweigert: string,
  ): Promise<T> {
    for (let versuch = 0; ; versuch++) {
      const c = await sitzung();
      const r = await tu(c);
      if (r.pruefen === 'nein') {
        if (r.fehler) throw r.fehler;
        return r.wert as T;
      }
      const p = await wer();
      if (p === null) throw new CtFehler(503, 'ChurchTools antwortet gerade nicht eindeutig.');
      if (p > 0) throw new CtFehler(403, verweigert);
      cookie = null;
      csrf = null;
      if (versuch > 0) throw new CtFehler(401, 'Bei ChurchTools nicht mehr angemeldet.');
      log('ChurchTools: Sitzung abgelaufen – neu anmelden');
    }
  }

  async function holeCsrf(c: string): Promise<{ token: string } | { pruefen: true }> {
    if (csrf) return { token: csrf };
    const res = await rufen(`${u.basis}/api/csrftoken`, {
      headers: { Cookie: c, Accept: 'application/json' },
    });
    if (res.status === 401) return { pruefen: true };
    if (!res.ok) throw new CtFehler(502, `CSRF-Token nicht erhalten (HTTP ${res.status}).`);
    const t = ((await res.json()) as { data?: unknown }).data;
    if (typeof t !== 'string' || !t) throw new CtFehler(502, 'CSRF-Token unlesbar.');
    csrf = t;
    return { token: t };
  }

  async function rumpfAus(res: Response): Promise<unknown> {
    return res.json().catch(() => null);
  }

  function meldungAus(body: unknown, status: number): string {
    const m = (body as { message?: unknown } | null)?.message;
    return typeof m === 'string' && m ? m : `ChurchTools antwortet mit HTTP ${status}.`;
  }

  /** Bewertet eine Antwort der neuen Schnittstelle. */
  async function bewerten<T>(
    res: Response,
    lesen: (body: unknown) => T,
    ohneSitzung = false,
  ): Promise<{ pruefen: Pruefen; wert?: T; fehler?: CtFehler }> {
    const body = await rumpfAus(res);
    if (res.status === 401 || (res.status === 403 && istCtVerbot(body))) {
      if (!ohneSitzung) csrf = null; // eine anonyme Antwort sagt nichts über die Sitzung
      return { pruefen: 'ja' };
    }
    if (res.status === 404)
      return { pruefen: 'nein', fehler: new CtFehler(404, meldungAus(body, 404)) };
    if (!res.ok) {
      // Ein 403 ohne ChurchTools-Rumpf (Proxy, Firewall) ist kein fehlendes Recht – vorübergehend, also 502.
      const status = res.status >= 500 || res.status === 403 ? 502 : res.status;
      return { pruefen: 'nein', fehler: new CtFehler(status, meldungAus(body, res.status)) };
    }
    return { pruefen: 'nein', wert: lesen(body) };
  }

  /** `GET /api<pfad>`, `data` ausgepackt. */
  function daten<T>(pfad: string, verweigert = 'Keine Berechtigung in ChurchTools.'): Promise<T> {
    return mitSitzung<T>(async (c) => {
      const res = await rufen(`${u.basis}/api${pfad}`, {
        headers: { Cookie: c, Accept: 'application/json' },
      });
      return bewerten(res, (b) => (b as { data?: unknown } | null)?.data as T);
    }, verweigert);
  }

  /**
   * `GET /api<pfad>`, `data` ausgepackt, **ohne Anmeldung** (W5-5-3: Beiträge und Termine der Website). Weder Cookie noch
   * Schlüssel, keine Sitzung, kein `whoami` – nur `Accept`. Nicht öffentlich (401 oder 403 mit ChurchTools-Rumpf) → `CtFehler`
   * 403 mit `verweigert`; 403 ohne Rumpf → 502; Weiterleitung → 502 (nie „leer“).
   */
  async function oeffentlich<T>(
    pfad: string,
    verweigert = `ChurchTools gibt „${pfad.split('?')[0]}“ nicht ohne Anmeldung heraus.`,
  ): Promise<T> {
    const res = await rufen(`${u.basis}/api${pfad}`, { headers: { Accept: 'application/json' } });
    if (res.status >= 300 && res.status < 400)
      throw new CtFehler(502, `ChurchTools leitet weiter (HTTP ${res.status}).`);
    const r = await bewerten(res, (b) => (b as { data?: unknown } | null)?.data as T, true);
    if (r.pruefen === 'ja') throw new CtFehler(403, verweigert);
    if (r.fehler) throw r.fehler;
    return r.wert as T;
  }

  /** Schreibender Aufruf der neuen Schnittstelle mit JSON-Rumpf. */
  function schreibe(
    pfad: string,
    auftrag: { method: 'POST' | 'PUT' | 'DELETE' | 'PATCH'; json?: unknown; verweigert: string },
  ): Promise<void> {
    return mitSitzung<void>(async (c) => {
      const t = await holeCsrf(c);
      if ('pruefen' in t) return { pruefen: 'ja' };
      const res = await rufen(`${u.basis}/api${pfad}`, {
        method: auftrag.method,
        headers: {
          Cookie: c,
          'CSRF-Token': t.token,
          Accept: 'application/json',
          ...(auftrag.json === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: auftrag.json === undefined ? undefined : JSON.stringify(auftrag.json),
      });
      return bewerten(res, () => undefined);
    }, auftrag.verweigert);
  }

  /** Die alte Schnittstelle (`index.php?q=churchservice/ajax`) – nur mit Cookie und CSRF-Token (gemessen A17-0). */
  function alt(
    func: string,
    felder: Record<string, string>,
    meldungen: AjaxMeldungen = {},
  ): Promise<unknown> {
    const m = ajaxMeldungen(meldungen);
    return mitSitzung<unknown>(async (c) => {
      const t = await holeCsrf(c);
      if ('pruefen' in t) return { pruefen: 'ja' };
      const res = await rufen(`${u.basis}/index.php?q=churchservice/ajax`, {
        method: 'POST',
        headers: {
          Cookie: c,
          'CSRF-Token': t.token,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          // Ohne diesen Kopf antwortet die alte Schnittstelle mit einer HTML-Seite statt JSON.
          'X-Requested-With': 'XMLHttpRequest',
          Accept: 'application/json',
        },
        body: new URLSearchParams({ func, ...felder }).toString(),
      });
      // Eine Weiterleitung (meist zur Anmeldeseite) kann eine tote Sitzung sein – `whoami` entscheidet.
      if (res.status >= 300 && res.status < 400) return { pruefen: 'ja' };
      const text = await res.text();
      if (res.status === 401 || res.status === 403) {
        let body: unknown = null;
        try {
          body = JSON.parse(text);
        } catch {
          /* kein JSON */
        }
        if (res.status === 401 || istCtVerbot(body)) {
          csrf = null;
          return { pruefen: 'ja' };
        }
      }
      if (!res.ok)
        return { pruefen: 'nein', fehler: new CtFehler(502, `${m.abgelehnt} (${res.status}).`) };
      let unlesbar = false;
      try {
        const wert = ajaxNutzlast(text, m, (status, meldung, art) => {
          unlesbar = art === 'unlesbar';
          return new CtFehler(status, meldung);
        });
        return { pruefen: 'nein', wert };
      } catch (e) {
        // Eine HTML-Seite statt JSON ist meist die Anmeldeseite einer toten Sitzung – `whoami` entscheidet.
        if (unlesbar) return { pruefen: 'ja' };
        return { pruefen: 'nein', fehler: e as CtFehler };
      }
    }, m.verweigert);
  }

  /** `GET /api<pfad>` ohne Auspacken von `data` (z. B. `/config`). */
  function roh(pfad: string, verweigert = 'Keine Berechtigung in ChurchTools.'): Promise<unknown> {
    return mitSitzung<unknown>(async (c) => {
      const res = await rufen(`${u.basis}/api${pfad}`, {
        headers: { Cookie: c, Accept: 'application/json' },
      });
      return bewerten(res, (b) => b);
    }, verweigert);
  }

  /**
   * Eine Datei **der eigenen Instanz** laden (`fileUrl` aus `/api/files/<nr>/meta`) – nur mit dem Sitzungs-Cookie (ein
   * Anmelde-Schlüssel im Kopf allein endet in einer Weiterleitung, gemessen 07.10.2026, wie `ctDatei` im Browser). Die
   * Adresse kommt aus ChurchTools-DATEN: Gehört sie nicht zur eigenen Instanz, geht die Sitzung nirgendwohin (Fehler 502).
   * Gibt die rohe Antwort zurück; der Aufrufer prüft Inhaltstyp und Inhalt (eine Anmeldeseite kommt als 200 `text/html`).
   */
  async function datei(adresse: string): Promise<Response> {
    if (!adresse.startsWith(`${u.basis}/`)) {
      throw new CtFehler(
        502,
        'Datei-Download abgelehnt: Adresse gehört nicht zur ChurchTools-Instanz.',
      );
    }
    const c = await sitzung();
    const res = await rufen(adresse, { headers: { Cookie: c } });
    if (res.status >= 500 || res.status === 403)
      throw new CtFehler(502, `ChurchTools liefert die Datei nicht (HTTP ${res.status}).`);
    return res;
  }

  return {
    /** Jetzt nach der Uhr von ChurchTools (Millisekunden). */
    ctJetzt: () => jetzt() + versatz,
    /** Die angemeldete Person (0 vor der ersten Anmeldung). */
    person: () => person,
    /**
     * Hat ChurchTools den Schlüssel zuletzt abgelehnt? Für die Einrichtungsseite der Brücke (A17-5c): Sie bietet dann neu
     * anmelden an. Ein Netz- oder Serverfehler setzt das nicht – vorübergehend ist nicht abgelehnt.
     */
    schluesselAbgelehnt: () => abgelehnt,
    anmelden: () => sitzung().then(() => person),
    daten,
    oeffentlich,
    roh,
    datei,
    schreibe,
    alt,
    /** Der Anschluss an den Speicher der Erweiterung – wie `versionPortFuer` im Browser. */
    modulPort(kuerzel: string): VersionPort {
      return {
        kuerzel: () => kuerzel,
        daten: (pfad) => daten(pfad),
        schreibe: (pfad, auftrag) => schreibe(pfad, auftrag),
        fehler: (status, meldung) => new CtFehler(status, meldung),
        istKeinRecht: (e) => e instanceof CtFehler && e.status === 403,
        istNichtGefunden: (e) => e instanceof CtFehler && e.status === 404,
        istAbgemeldet: (e) => e instanceof CtFehler && e.status === 401,
        jetzt: () => new Date(jetzt() + versatz).toISOString(),
      };
    },
    /** Der Anschluss an die alte Schnittstelle – wie `altPort` im Dienstplaner. */
    altPort(verweigert: string): AltAnfragePort {
      return {
        anfrage: (func, felder) => alt(func, felder, { verweigert }),
        status: (e) => (e instanceof CtFehler ? e.status : null),
      };
    },
  };
}

export type CtVerbindung = ReturnType<typeof ctVerbindung>;
