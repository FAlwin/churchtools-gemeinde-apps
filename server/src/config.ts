import 'dotenv/config';
import { STANDARD_ADMIN_RECHT } from '@shared/ct/rechte';

/**
 * Zentrale, validierte Konfiguration aus Umgebungsvariablen.
 * Wirft beim Start einen Fehler, wenn Pflichtwerte fehlen.
 */
function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined || value === '') {
    throw new Error(`Umgebungsvariable ${name} fehlt. Bitte in .env setzen (siehe .env.example).`);
  }
  return value;
}

const isProductionEnv = (process.env.NODE_ENV ?? 'development') === 'production';

/** Kürzeste Länge, die für ein Sitzungs-Geheimnis in Produktion durchgeht (`openssl rand -hex 32` = 64). */
export const SESSION_SECRET_MIN_LAENGE = 32;

/**
 * Werte, die **niemals** ein Geheimnis sein dürfen: die Vorlage aus `.env.example` und der
 * Entwicklungs-Rückfall. Sie sind öffentlich bekannt – wer sie in Produktion stehen lässt, hat
 * fälschbare Sitzungs-Cookies, und das darin verschlüsselte ChurchTools-Cookie ist lesbar.
 */
const VERBOTENE_GEHEIMNISSE = new Set([
  'bitte-langen-zufallsstring-eintragen',
  // Der frühere Platzhalter der Vorlage (bis 2026) – steht in alten `.env`-Kopien noch (#849).
  'hier-langen-zufallsstring-eintragen',
  'dev-only-insecure-secret',
  'change-me',
  'changeme',
  'secret',
]);

/**
 * Prüft das Sitzungs-Geheimnis – **nur in Produktion**, und dort mit Absicht mit einem Abbruch.
 *
 * Bis zum 21.09.2026 wurde nur auf „nicht leer" geprüft (Code-Check): Die Vorlage aus `.env.example`
 * ist 36 Zeichen lang und wäre damit anstandslos durchgegangen. In der Entwicklung bleibt der
 * Komfort-Rückfall erlaubt, sonst könnte niemand mehr ohne `.env` starten.
 *
 * Der Abbruch ist bewusst: Ein Start mit bekanntem Geheimnis wäre schlimmer als ein Start, der
 * nicht stattfindet – und die Meldung sagt, was zu tun ist.
 */
export function pruefeSessionSecret(wert: string, produktion: boolean): string {
  if (!produktion) return wert;
  const nackt = wert.trim();
  if (VERBOTENE_GEHEIMNISSE.has(nackt.toLowerCase())) {
    throw new Error(
      'SESSION_SECRET ist noch der Beispielwert aus .env.example. Bitte ein eigenes Geheimnis ' +
        'erzeugen: openssl rand -hex 32',
    );
  }
  if (nackt.length < SESSION_SECRET_MIN_LAENGE) {
    throw new Error(
      `SESSION_SECRET ist zu kurz (${nackt.length} Zeichen, mindestens ` +
        `${SESSION_SECRET_MIN_LAENGE}). Neues Geheimnis erzeugen: openssl rand -hex 32`,
    );
  }
  return wert;
}

/**
 * **Höhere Limits nur für Tests** (`API_LIMIT_TEST`, `LOGIN_LIMIT_TEST`): Die e2e-Tests laufen alle von
 * EINER Adresse; unangemeldet zählen ihre Anfragen auf denselben Schlüssel – bei 600 Anfragen in 15
 * Minuten scheiterten die letzten Tests, und von den 50 Anmeldungen brauchte ein Lauf schon 45 (OSN N4b,
 * 22.12.2026). In Produktion wird der Wert IGNORIERT: die Limits sind ein Schutz. Ohne gültigen Eintrag
 * `undefined` = der Standard der jeweiligen Bremse.
 */
export function pruefeTestLimit(wert: string | undefined, produktion: boolean): number | undefined {
  if (produktion || !wert?.trim()) return undefined;
  const zahl = Number(wert.trim());
  return Number.isInteger(zahl) && zahl > 0 ? zahl : undefined;
}

/** Zeitzone, wenn `ZEITZONE` nicht gesetzt ist – die der ECG und aller deutschen Gemeinden. */
export const STANDARD_ZEITZONE = 'Europe/Berlin';

/**
 * Prüft die Zeitzone der Gemeinde (#414) – beim Start und mit Abbruch.
 *
 * Ein Tippfehler (`Europe/Berln`) ließe `Intl` erst beim ersten Termin werfen, also mitten im
 * Betrieb und bei jedem Aufruf. Beim Start fällt er dagegen sofort auf, und die Meldung sagt, was
 * gemeint ist.
 */
export function pruefeZeitzone(wert: string | undefined): string {
  const zone = (wert ?? '').trim() || STANDARD_ZEITZONE;
  try {
    new Intl.DateTimeFormat('de-DE', { timeZone: zone });
  } catch {
    throw new Error(
      `ZEITZONE „${zone}" ist keine gültige Zeitzone. Beispiel: ${STANDARD_ZEITZONE}.`,
    );
  }
  return zone;
}

/**
 * **Wem die App die Absender-Adresse glaubt** (`TRUST_PROXY`, #849) – davon hängt das Login-Limit ab.
 *
 * - `an` (Vorgabe, wie bisher): dem eigenen Reverse-Proxy, dem Docker-Gateway oder einem Tunnel
 *   (`utils/vertrauterProxy.ts`). Richtig hinter einem Reverse-Proxy (Prod, Staging).
 * - `aus`: niemandem. Richtig OHNE Reverse-Proxy (die einfache Vorlage `deploy/docker-compose.yml`, Port im LAN): Dort
 *   ist jedes Gerät im WLAN selbst der „private Nachbar“, dem `an` vertraut – es könnte eine erfundene Adresse in
 *   `X-Forwarded-For` schreiben und so das Login-Limit umgehen.
 *
 * Ein unbekannter Wert bricht den Start ab: Ein Tippfehler darf nicht still eine der beiden Regeln wählen.
 */
export function pruefeTrustProxy(wert: string | undefined): boolean {
  const w = (wert ?? '').trim().toLowerCase();
  if (w === '' || w === 'an' || w === 'true' || w === '1') return true;
  if (w === 'aus' || w === 'false' || w === '0') return false;
  throw new Error(
    `TRUST_PROXY „${wert}" verstehe ich nicht – „an" (hinter einem Reverse-Proxy) oder „aus".`,
  );
}

export const config = {
  port: Number(process.env.PORT ?? 3001),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  // Pflichtfeld ohne Default: jede Instanz MUSS ihre eigene ChurchTools-URL setzen.
  // Verhindert, dass eine fehlkonfigurierte Instanz still mit einem fremden ChurchTools redet.
  churchtoolsBaseUrl: required('CHURCHTOOLS_BASE_URL'),
  // In Produktion ist ein echtes Secret PFLICHT (kein unsicherer Fallback – sonst wären
  // die signierten Session-Cookies fälschbar). Nur in der Entwicklung gibt es einen Komfort-Default.
  sessionSecret: pruefeSessionSecret(
    isProductionEnv
      ? required('SESSION_SECRET')
      : required('SESSION_SECRET', 'dev-only-insecure-secret'),
    isProductionEnv,
  ),
  // Session-Cookie nur dann mit `secure` ausliefern, wenn die Instanz AUSSCHLIESSLICH über HTTPS
  // läuft (Reverse Proxy/Cloudflare). Im reinen LAN-HTTP-Betrieb MUSS es aus bleiben, sonst
  // speichert der Browser das Cookie nicht → „nicht angemeldet". Standard: aus (unverändertes Verhalten).
  cookieSecure: (process.env.COOKIE_SECURE ?? 'false').toLowerCase() === 'true',
  /**
   * ChurchTools-Abwesenheitsgrund, den die App beim Eintragen setzt (#177). Bei der ECG ist `1` =
   * „Abwesend" (gemessen). Andere Instanzen können die Gründe anders nummeriert haben – deshalb Env.
   */
  absenceReasonId: Number(process.env.CHURCHTOOLS_ABSENCE_REASON_ID ?? 1),
  /**
   * **Zeitzone der Gemeinde** (#414): Nach ihr bestimmt der Server, an welchem TAG ein Termin
   * stattfindet. ChurchTools liefert Zeitpunkte in UTC (`…Z`); ein Gottesdienst um 0:30 Uhr stünde
   * sonst am Vortag. Ohne Eintrag gilt Europe/Berlin.
   */
  zeitzone: pruefeZeitzone(process.env.ZEITZONE),
  // Wem die Absender-Adresse geglaubt wird (#849) – siehe `pruefeTrustProxy`.
  trustProxy: pruefeTrustProxy(process.env.TRUST_PROXY),
  /** Nur Tests: höheres API- und Anmelde-Limit, in Produktion ignoriert – siehe `pruefeTestLimit`. */
  apiLimitTest: pruefeTestLimit(process.env.API_LIMIT_TEST, isProductionEnv),
  loginLimitTest: pruefeTestLimit(process.env.LOGIN_LIMIT_TEST, isProductionEnv),
  /** Ablageort der Laufzeit-Branding-Datei (persistentes Docker-Volume). */
  siteConfigPath: process.env.SITE_CONFIG_PATH ?? './data/site.json',
  /** Ablageordner der kontobezogenen Anmerkungen (eine JSON-Datei je ChurchTools-Konto). */
  annotationsPath: process.env.ANNOTATIONS_PATH ?? './data/annotations',
  /**
   * Ablageort des Rechte-Caches (persistentes Docker-Volume). Merkt sich pro Konto die zuletzt
   * gültigen ChurchTools-Rechte, um sporadische CT-Aussetzer (leere Rechte-Antwort) zu überbrücken.
   */
  capabilitiesCachePath: process.env.CAPABILITIES_CACHE_PATH ?? './data/capabilities-cache.json',
  /**
   * Ablageort der „zuletzt gesehenen Setlist-Stände" je Konto (#143, persistentes Volume). Merkt
   * pro Konto+Termin den zuletzt angeschauten Setlist-Fingerabdruck → „geändert"-Badge.
   */
  seenSetlistsPath: process.env.SEEN_SETLISTS_PATH ?? './data/seen-setlists.json',
  /**
   * **Umzug der alten Ablage nach ChurchTools** (09.10.2026): Ziehen die Anmerkungen, Einstellungen,
   * „gesehen" und Teilen eines Kontos vom Daten-Volume in seine Personen-Dateien um? Standard: ja – außer
   * auf Staging (Version `staging-…`): Staging hängt bei der ECG am echten ChurchTools, und seine
   * NAS-Notizen sind Testreste, die nicht in die echten Personen-Dateien gehören (Alwin, 09.10.2026).
   * `ABLAGE_UMZUG=an`/`aus` übersteuert das.
   */
  ablageUmzug: process.env.ABLAGE_UMZUG
    ? process.env.ABLAGE_UMZUG.toLowerCase() !== 'aus'
    : !(process.env.APP_VERSION ?? '').startsWith('staging-'),
  /**
   * Kürzel der ChurchTools-Erweiterung dieser Gemeinde (`/ccm/<kürzel>/`). Über ihre Daten teilen App
   * und Erweiterung das Verzeichnis „Wer teilt" der Team-Notizen. Gibt es das Modul nicht, nimmt der
   * Server seine eigene Liste auf dem Daten-Volume.
   */
  erweiterungKuerzel: process.env.ERWEITERUNG_KUERZEL ?? 'musik-app',
  /**
   * ChurchTools-Recht, das als „Administrator" gilt (steuert Zugriff auf die
   * Branding-Einstellungen). Form `modul:recht`. Default deckt Voll-Admins ab;
   * je nach Instanz ggf. anpassen.
   */
  adminPermission: process.env.ADMIN_PERMISSION ?? STANDARD_ADMIN_RECHT,
  get isProduction() {
    return this.nodeEnv === 'production';
  },
};
