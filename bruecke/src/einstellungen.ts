/**
 * **Einstellungen der Brücke** (A17-2b) – eine Datei `einstellungen.json` in ihrem Ordner, dazu der Anmelde-Schlüssel in
 * einer eigenen Datei `token` (nur für den eigenen Benutzer lesbar). Seit A17-5c schreibt beide die Einrichtungsseite
 * (`einrichtungSchreiben`, `tokenSchreiben` – atomar über eine Hilfsdatei, danach nachgelesen); von Hand geht weiter.
 *
 * Seit A17-5 startet die Brücke auch ohne beide Dateien: Dann zeigt nur die Einrichtungsseite, was fehlt (`Fehlt`). Ihr
 * Port steht als `port` in derselben Datei (`seitenPortAus` liest ihn auch dann, wenn der Rest der Datei nicht passt).
 *
 * Beim ersten Start legt die Brücke ihre **eigene Kennung** an und schreibt sie in die Datei (Entscheidung Alwin
 * 09.12.2026): Unter ihr stehen Lebenszeichen und Merkliste in ChurchTools; der Name des Rechners ist nur Anzeige.
 */
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import { hostname, homedir } from 'node:os';
import { join, posix, win32 } from 'node:path';
import { z } from 'zod';
import { istKennung, neueKennung } from '@shared/propresenter/ablage';
import { INSTANZ_MELDUNG, instanzAus } from '@shared/propresenter/einrichten';
import { STANDARD_PORT } from './seite/server';

/** Name des Ordners der Brücke im Datenordner des Systems (A17-6b). */
export const ORDNER_NAME = 'ProPresenter-Bruecke';

/**
 * **Der Ordner der Brücke** (A17-6b): Mac `~/Library/Application Support/ProPresenter-Bruecke`, Windows
 * `%LOCALAPPDATA%\ProPresenter-Bruecke` (fehlt die Variable: `<Benutzer>\AppData\Local`), sonst
 * `$XDG_DATA_HOME/ProPresenter-Bruecke` bzw. `~/.local/share/…`. Darin liegen `einstellungen.json`, `token`,
 * `merkliste.json`, `laeuft.json` und `protokoll.txt`. Der frühere Ordner `~/propresenter-bruecke` (bis A17-6a) wird
 * weder angefasst noch übernommen – er geht weiter mit `--ordner`.
 */
export function standardOrdner(
  system: NodeJS.Platform = process.platform,
  umgebung: NodeJS.ProcessEnv = process.env,
  heim: string = homedir(),
): string {
  if (system === 'darwin') return posix.join(heim, 'Library', 'Application Support', ORDNER_NAME);
  if (system === 'win32') {
    const lokal = umgebung.LOCALAPPDATA || win32.join(heim, 'AppData', 'Local');
    return win32.join(lokal, ORDNER_NAME);
  }
  const daten = umgebung.XDG_DATA_HOME || posix.join(heim, '.local', 'share');
  return posix.join(daten, ORDNER_NAME);
}
/** Erlaubte Ports der Einrichtungsseite – unter 1024 braucht es Administrator-Rechte. */
export const PORT_MIN = 1024;
export const PORT_MAX = 65535;

/** Eine Datei der Einrichtung fehlt – das ist „noch nicht eingerichtet“, kein Fehler. */
export class Fehlt extends Error {
  constructor(meldung: string) {
    super(meldung);
    this.name = 'Fehlt';
  }
}

const portSchema = z.number().int().min(PORT_MIN).max(PORT_MAX);

/** Zugangsdaten in der Adresse (`http://name:passwort@…`) braucht ProPresenter nicht – sie stünden sonst in Datei und Protokoll. */
function ohneZugangsdaten(adresse: string): boolean {
  try {
    const u = new URL(adresse);
    return !u.username && !u.password;
  } catch {
    return false;
  }
}

const schema = z.object({
  churchtools: z.string(),
  propresenter: z.url({ protocol: /^https?$/ }).refine(ohneZugangsdaten, {
    message: 'die Adresse darf keine Zugangsdaten enthalten (nichts mit „@“)',
  }),
  /** Kürzel der Erweiterung in ChurchTools (`shorty`) – in der Test-Instanz womöglich anders. */
  modul: z.string().min(1).default('dienstplaner'),
  /** Anzeigename des Rechners im Dienstplaner – hat Vorrang vor dem Namen aus ProPresenter (Entscheidung Alwin 11.12.2026). */
  name: z.string().min(1).max(200).optional(),
  /**
   * Ein Klick auf einen Ablaufpunkt in ProPresenter schaltet die Live-Ansicht mit (A17-2c). Seit A17-3 gibt es dazu den
   * Planer-Schalter im Dienstplaner – mitgeschaltet wird nur, wenn beide an sind.
   */
  mitschalten: z.boolean().default(true),
  kennung: z.string().optional(),
  /** Port der Einrichtungsseite (A17-5) – ohne Angabe `STANDARD_PORT`. */
  port: portSchema.optional(),
});

export interface Einstellungen {
  churchtools: string;
  propresenter: string;
  modul: string;
  /** Der Name aus der Datei – `null`: nicht eingetragen, dann gilt der Name aus ProPresenter, zuletzt `rechner`. */
  name: string | null;
  /** Der Name des Rechners im Betriebssystem. */
  rechner: string;
  mitschalten: boolean;
  kennung: string;
}

/**
 * Die Adresse von ChurchTools prüfen und vereinheitlichen (Regel `instanzAus`, dieselbe wie im Dienstplaner). Gilt für die
 * Datei und die Einrichtungsseite – dort läuft sie, bevor das Passwort irgendwohin geschickt wird.
 */
export function instanzPruefen(adresse: string): string {
  const a = instanzAus(adresse);
  if (!a) throw new Error(INSTANZ_MELDUNG);
  return a;
}

/**
 * Den Port der Einrichtungsseite aus dem Dateiinhalt (`null`: keine Datei). `fest`: jemand hat ihn eingetragen – dann
 * weicht die Seite bei belegtem Port nicht aus. Ein ungültiger Eintrag gilt als nicht eingetragen (die Einstellungen
 * selbst melden ihn).
 */
export function seitenPortAus(text: string | null): { port: number; fest: boolean } {
  try {
    const p = portSchema.safeParse((JSON.parse(text ?? '') as { port?: unknown } | null)?.port);
    if (p.success) return { port: p.data, fest: true };
  } catch {
    // keine oder kaputte Datei – Standard
  }
  return { port: STANDARD_PORT, fest: false };
}

/**
 * Liest die Einstellungen aus dem Dateiinhalt. Wirft mit einer verständlichen Meldung. `neu` ist gesetzt, wenn die
 * Kennung gerade erst angelegt wurde – dann muss der Aufrufer `roh` zurückschreiben.
 */
export function einstellungenAus(
  text: string,
  machKennung: () => string = neueKennung,
  rechner: string = hostname(),
): { e: Einstellungen; neu: boolean; roh: Record<string, unknown> } {
  let roh: Record<string, unknown>;
  try {
    roh = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('einstellungen.json ist kein gültiges JSON.');
  }
  const r = schema.safeParse(roh);
  if (!r.success) {
    throw new Error(
      `einstellungen.json: ${r.error.issues.map((i) => `${i.path.join('.') || '(ganz)'} – ${i.message}`).join('; ')}`,
    );
  }
  const churchtools = instanzPruefen(r.data.churchtools);
  if (r.data.kennung !== undefined && !istKennung(r.data.kennung)) {
    throw new Error(
      'einstellungen.json: „kennung“ ist ungültig – Zeile löschen, dann legt die Brücke eine neue an.',
    );
  }
  const neu = r.data.kennung === undefined;
  const kennung = r.data.kennung ?? machKennung();
  return {
    e: {
      churchtools,
      propresenter: r.data.propresenter.replace(/\/+$/, ''),
      modul: r.data.modul,
      name: r.data.name ?? null,
      rechner,
      mitschalten: r.data.mitschalten,
      kennung,
    },
    neu,
    roh: neu ? { ...roh, kennung } : roh,
  };
}

/** Den Anmelde-Schlüssel lesen. Unter macOS/Linux muss die Datei nur für den eigenen Benutzer lesbar sein. */
export function tokenLesen(ordner: string, windows = process.platform === 'win32'): string {
  const datei = join(ordner, 'token');
  let modus: number;
  try {
    modus = statSync(datei).mode;
  } catch {
    throw new Fehlt(
      `Datei „token“ fehlt in ${ordner} (Anmelde-Schlüssel des Brücken-Kontos hineinlegen, chmod 600).`,
    );
  }
  // Windows kennt diese Rechte nicht – dort schützt das Benutzerkonto.
  if (!windows && modus & 0o077)
    throw new Error('„token“ ist für andere lesbar – bitte: chmod 600 token');
  const token = readFileSync(datei, 'utf8').trim();
  if (!token) throw new Error('„token“ ist leer.');
  return token;
}

/** Einstellungen aus dem Ordner laden; beim ersten Start die Kennung anlegen und zurückschreiben. */
export function einstellungenLaden(ordner: string, log: (t: string) => void): Einstellungen {
  const datei = join(ordner, 'einstellungen.json');
  let text: string;
  try {
    text = readFileSync(datei, 'utf8');
  } catch {
    throw new Fehlt(`${datei} fehlt.`);
  }
  const { e, neu, roh } = einstellungenAus(text);
  if (neu) {
    writeFileSync(datei, JSON.stringify(roh, null, 2) + '\n');
    log(`Eigene Kennung angelegt: ${e.kennung}`);
  }
  return e;
}

/**
 * Eine Datei atomar schreiben: erst eine Hilfsdatei daneben (neu angelegt, `wx`, mit den Rechten `modus`), dann umbenennen.
 * So steht nie eine halbe Datei da, und der Schlüssel ist keinen Augenblick für andere lesbar.
 */
export function atomarSchreiben(datei: string, text: string, modus: number): void {
  const hilfe = `${datei}.neu-${randomBytes(4).toString('hex')}`;
  try {
    writeFileSync(hilfe, text, { mode: modus, flag: 'wx' });
    renameSync(hilfe, datei);
  } catch (f) {
    rmSync(hilfe, { force: true });
    throw f;
  }
}

/** Die Werte, die die Einrichtungsseite in `einstellungen.json` setzt – alles andere in der Datei bleibt. */
export interface Einrichtung {
  churchtools: string;
  propresenter: string;
  port?: number;
}

/** Der Inhalt einer vorhandenen `einstellungen.json` – leer, wenn es keine gibt oder sie kaputt ist. */
function rohAus(text: string | null): Record<string, unknown> {
  try {
    const roh = JSON.parse(text ?? '') as unknown;
    if (roh && typeof roh === 'object' && !Array.isArray(roh))
      return roh as Record<string, unknown>;
  } catch {
    // keine oder kaputte Datei
  }
  return {};
}

/** Gehört die vorhandene Datei zu einer anderen Instanz als `churchtools`? Ohne (lesbare) Adresse darin: nein. */
export function andereInstanz(vorher: string | null, churchtools: string): boolean {
  const alt = rohAus(vorher).churchtools;
  return typeof alt === 'string' && instanzAus(alt) !== instanzAus(churchtools);
}

/**
 * Die Einrichtung mit der vorhandenen Datei zusammenführen und prüfen, ohne zu schreiben. Kennung, Name, Modul und
 * Mitschalten bleiben; fehlt die Kennung, wird sie hier angelegt. Wirft wie `einstellungenAus`.
 *
 * Bei einer **anderen Instanz** fallen Kennung und Modul weg: Beide gelten nur dort. Mit der alten Kennung hielte die Brücke
 * ihren Spiegel `merkliste.json` für passend, sobald ein Termin zufällig dieselbe Nummer hat.
 */
export function einrichtungPlanen(vorher: string | null, w: Einrichtung): string {
  const alt = rohAus(vorher);
  if (andereInstanz(vorher, w.churchtools)) {
    delete alt.kennung;
    delete alt.modul;
  }
  const neu: Record<string, unknown> = {
    ...alt,
    churchtools: w.churchtools,
    propresenter: w.propresenter,
  };
  if (w.port !== undefined) neu.port = w.port;
  return JSON.stringify(einstellungenAus(JSON.stringify(neu)).roh, null, 2) + '\n';
}

/** Den Ordner der Brücke anlegen, falls er fehlt (nur für den eigenen Benutzer). */
export function ordnerAnlegen(ordner: string): void {
  mkdirSync(ordner, { recursive: true, mode: 0o700 });
}

/** Text von `einstellungen.json` – `null`, wenn es die Datei nicht gibt. */
export function einstellungenText(ordner: string): string | null {
  try {
    return readFileSync(join(ordner, 'einstellungen.json'), 'utf8');
  } catch {
    return null;
  }
}

/** `einstellungen.json` atomar schreiben (Text aus `einrichtungPlanen`) – oder mit `null` löschen. */
export function einstellungenSchreiben(ordner: string, text: string | null): void {
  const datei = join(ordner, 'einstellungen.json');
  if (text === null) rmSync(datei, { force: true });
  else atomarSchreiben(datei, text, 0o600);
}

/** Den Anmelde-Schlüssel atomar ablegen – nur für den eigenen Benutzer lesbar (0600). */
export function tokenSchreiben(ordner: string, token: string): void {
  atomarSchreiben(join(ordner, 'token'), token + '\n', 0o600);
}

/** Den Anmelde-Schlüssel auf diesem Rechner löschen (Abmelden). Fehlt er schon, ist das kein Fehler. */
export function tokenLoeschen(ordner: string): void {
  try {
    unlinkSync(join(ordner, 'token'));
  } catch (f) {
    if ((f as NodeJS.ErrnoException).code !== 'ENOENT') throw f;
  }
}

/** Die Hilfsdatei von `tokenSchreiben` (`atomarSchreiben`) – dasselbe Muster in einrichten.sh und einrichten.ps1. */
const TOKEN_REST = /^token\.neu-[0-9a-f]{8}$/;

/**
 * Hilfsdateien des Schlüssels wegräumen, die nach einem harten Ende (Strom weg) liegen geblieben sind. Nur aufrufen, wenn diese
 * Brücke den Ordner hält – sonst könnte eine andere gerade eine schreiben. Liefert, wie viele weg sind; wirft nie.
 */
export function tokenResteLoeschen(ordner: string): number {
  let weg = 0;
  try {
    for (const name of readdirSync(ordner)) {
      if (!TOKEN_REST.test(name)) continue;
      try {
        unlinkSync(join(ordner, name));
        weg++;
      } catch {
        // z. B. ein Ordner dieses Namens oder kurz gesperrt – beim nächsten Start wieder
      }
    }
  } catch {
    // Ordner nicht lesbar – das meldet schon das Laden der Einstellungen
  }
  return weg;
}

/**
 * Den Port der Einrichtungsseite in die vorhandene `einstellungen.json` schreiben (Seite → „Port ändern“). Nur für eine
 * eingerichtete Brücke: Die Datei muss gültig sein, sonst wirft es – vor dem Einrichten gehört der Port ins Formular.
 */
export function portSpeichern(ordner: string, port: number): void {
  const text = einstellungenText(ordner);
  if (text === null) throw new Fehlt('Erst einrichten – der Port gehört dann ins Formular.');
  const roh = einstellungenAus(text).roh;
  const p = portSchema.parse(port);
  einstellungenSchreiben(ordner, JSON.stringify({ ...roh, port: p }, null, 2) + '\n');
}
