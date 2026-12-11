/**
 * **Der SFTP-Anschluss** (Bauplan Website W5-3, Entscheidung E-W41): das Programm `sftp` von OpenSSH, aufgerufen mit `spawn` – ohne
 * Shell, ohne neue Abhängigkeit. Der Rest des Dienstes kennt nur die schmale Schnittstelle `SftpPort`, damit Tests mit einer Attrappe
 * laufen (kein echter Aufruf).
 *
 * **Das Passwort** steht nie in Argumenten, Meldungen oder Dateien. Es geht als Umgebungsvariable `SFTP_PASSWORT` an den Kindprozess,
 * `ssh` holt es über `SSH_ASKPASS` (`baudienst/askpass.sh`, enthält kein Passwort) mit `SSH_ASKPASS_REQUIRE=force`. Der Kindprozess
 * bekommt sonst nur `PATH` und `HOME`.
 *
 * **Fallstrick `-b`:** `sftp -b -` setzt `BatchMode=yes` und schaltet damit die Passwort-Abfrage ab. `ssh` nimmt bei doppelten
 * `-o`-Optionen die ERSTE – `-oBatchMode=no` muss deshalb VOR `-b` stehen (nachgemessen mit `sftp -S`, siehe Test).
 *
 * **Abbruch:** Im Batch-Modus bricht `sftp` beim ersten fehlgeschlagenen Befehl ab (Exit ≠ 0), außer der Befehl beginnt mit `-`.
 *
 * **Nur sichere Namen:** Jeder Pfad in einem Befehl muss `sicherPfad` bestehen (`A-Z a-z 0-9 . _ / -`, kein `..`), sonst läuft
 * nichts. Lokale Pfade sind relativ zu `lokalerOrdner` (der Kindprozess startet dort) – so stören Leerzeichen im Ordner des
 * Rechners nicht.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sicherPfad, type Eintrag } from './webspace';

export interface SftpPort {
  /** Der Inhalt eines Ordners auf dem Webspace (mit `.` und `..`, wenn der Server sie liefert). Wirft, wenn es ihn nicht gibt. */
  liste(ordner: string): Promise<Eintrag[]>;
  /** Ein Batch: Die Befehle laufen der Reihe nach, der erste Fehler bricht ab (Exception). */
  ausfuehren(befehle: string[], optionen?: AusfuehrenOptionen): Promise<void>;
  /** Der Inhalt einer Datei auf dem Webspace. Wirft, wenn es sie nicht gibt. */
  holen(datei: string): Promise<Buffer>;
}

export interface AusfuehrenOptionen {
  /** Lokaler Ordner, auf den sich die lokalen Pfade (`put`) beziehen. */
  lokalerOrdner?: string;
  /** Zeitgrenze (Standard `ZEIT_KURZ_MS`). */
  zeitMs?: number;
}

export const ZEIT_KURZ_MS = 60_000;
export const ZEIT_HOCHLADEN_MS = 5 * 60_000;

export interface SftpEinstellungen {
  host: string;
  port: number;
  user: string;
  passwort: string;
  knownHosts: string;
}

export interface StartErgebnis {
  code: number | null;
  stdout: string;
  stderr: string;
  zeitUeberschreitung: boolean;
}

export interface StartOptionen {
  cwd?: string;
  env: Record<string, string>;
  stdin: string;
  zeitMs: number;
}

/** Startet ein Programm (Standard: `spawn`, ohne Shell). Austauschbar für Tests – nur die Argumente und die Umgebung zählen dort. */
export type Starter = (
  programm: string,
  args: string[],
  optionen: StartOptionen,
) => Promise<StartErgebnis>;

const AUSGABE_MAX = 4 * 1024 * 1024;

export const standardStarter: Starter = (programm, args, optionen) =>
  new Promise((fertig, fehler) => {
    const kind = spawn(programm, args, {
      cwd: optionen.cwd,
      env: optionen.env,
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: false,
    });
    let stdout = '';
    let stderr = '';
    let zeit = false;
    const sammeln = (alt: string, neu: Buffer): string =>
      alt.length < AUSGABE_MAX ? alt + neu.toString('utf8') : alt;
    kind.stdout.on('data', (d: Buffer) => (stdout = sammeln(stdout, d)));
    kind.stderr.on('data', (d: Buffer) => (stderr = sammeln(stderr, d)));
    const uhr = setTimeout(() => {
      zeit = true;
      kind.kill('SIGTERM');
      setTimeout(() => kind.kill('SIGKILL'), 3000).unref();
    }, optionen.zeitMs);
    kind.on('error', (e) => {
      clearTimeout(uhr);
      fehler(e);
    });
    kind.on('close', (code) => {
      clearTimeout(uhr);
      fertig({ code, stdout, stderr, zeitUeberschreitung: zeit });
    });
    kind.stdin.on('error', () => undefined); // Bricht `sftp` früh ab, ist die Leitung zu – der Exit-Code sagt es.
    kind.stdin.end(optionen.stdin);
  });

/** Der Hilfsskript-Pfad für `SSH_ASKPASS`. */
export const ASKPASS = fileURLToPath(new URL('../askpass.sh', import.meta.url));

/** Erlaubte Befehle und wie viele Pfade sie bekommen (ein `-` davor = Fehler ignorieren; `ls` hat zusätzlich `-la`). */
const BEFEHLE: Record<string, number> = {
  put: 2,
  get: 2,
  rename: 2,
  mkdir: 1,
  rm: 1,
  rmdir: 1,
  ls: 1,
};

/** Der Batch-Text. Wirft bei einem unbekannten Befehl, falscher Zahl von Pfaden oder einem unsicheren Pfad – bevor irgendetwas läuft. */
export function batchText(befehle: readonly string[]): string {
  if (befehle.length === 0) throw new Error('Leerer SFTP-Batch.');
  const zeilen = befehle.map((b) => {
    const [kopf, ...rest] = b.split(' ');
    const verb = kopf.startsWith('-') ? kopf.slice(1) : kopf;
    const ls = verb === 'ls' && rest[0] === '-la';
    const args = ls ? rest.slice(1) : rest;
    if (!Object.hasOwn(BEFEHLE, verb) || args.length !== BEFEHLE[verb])
      throw new Error('Unzulässiger SFTP-Befehl.');
    args.forEach(sicherPfad);
    return b;
  });
  return zeilen.join('\n') + '\n';
}

const LS_ZEILE =
  /^([-dl])[rwxsStT-]{9}[+@.]?\s+(?:\d+|\?)\s+\S+\s+\S+\s+(\d+)\s+[A-Za-z]{3}\s+\d{1,2}\s+(?:\d{1,2}:\d{2}|\d{4})\s+(.+?)\s*$/;

/** Die Zeilen von `ls -la` als Einträge (Linkzähler `?` und Namen mit Ordner davor kommen bei manchen Servern vor – gemessen mit OpenSSH `internal-sftp`). Zeilen wie `sftp> ls -la` (der Batch druckt sie mit) und Leeres werden übergangen. */
export function lsAuswerten(text: string): Eintrag[] {
  const eintraege: Eintrag[] = [];
  for (const zeile of text.split(/\r?\n/)) {
    const m = LS_ZEILE.exec(zeile);
    if (!m) continue;
    // Je nach Server und Aufruf steht der Name bare (`b.txt`) oder mit dem Ordner davor (`./b.txt`, `v1/b.txt`) – nur der Name zählt.
    const name = (m[1] === 'l' ? m[3].split(' -> ')[0] : m[3]).replace(/^.*\//, '');
    eintraege.push({ name, ordner: m[1] === 'd', groesse: Number(m[2]) });
  }
  return eintraege;
}

/**
 * Wie `lsAuswerten`, aber **streng** – für den Fremd-Schutz: Jede nicht leere Zeile (außer dem `sftp> `-Echo und `total N`) muss sich
 * lesen lassen, und der Eintrag `.` muss dabei sein (beide gemessenen Formate liefern ihn). Sonst wirft es. Eine Ausgabe in einem
 * unbekannten Format darf nie als „leerer Ordner“ durchgehen – dann sähe der Dienst Fremdes (WordPress!) nicht und würde schreiben.
 */
export function lsPruefen(text: string): Eintrag[] {
  const unlesbar = text
    .split(/\r?\n/)
    .filter((z) => z.trim() !== '' && !z.startsWith('sftp> ') && !/^total \d+$/.test(z.trim()))
    .filter((z) => !LS_ZEILE.test(z));
  const eintraege = lsAuswerten(text);
  if (unlesbar.length > 0 || !eintraege.some((e) => e.name === '.'))
    throw new Error(
      'SFTP: Die Ausgabe von ls hat ein unbekanntes Format – nichts geschrieben.' +
        (unlesbar.length > 0
          ? ` (Zeile: ${unlesbar[0].replace(/[^\x20-\x7e]/g, '?').slice(0, 60)})`
          : ''),
    );
  return eintraege;
}

/** Die Argumente für `sftp` (ohne Passwort – das geht nur über die Umgebung). */
export function sftpArgumente(e: Omit<SftpEinstellungen, 'passwort'>): string[] {
  if (/["\n\r]/.test(e.knownHosts)) throw new Error('Unzulässiger Pfad zur known_hosts-Datei.');
  const kh = /\s/.test(e.knownHosts) ? `"${e.knownHosts}"` : e.knownHosts;
  return [
    '-F',
    '/dev/null',
    // Vor `-b`! (siehe Kopf)
    '-oBatchMode=no',
    '-oStrictHostKeyChecking=yes',
    `-oUserKnownHostsFile=${kh}`,
    '-oGlobalKnownHostsFile=/dev/null',
    '-oVerifyHostKeyDNS=no',
    '-oPreferredAuthentications=password,keyboard-interactive',
    '-oPubkeyAuthentication=no',
    '-oNumberOfPasswordPrompts=1',
    '-oConnectTimeout=20',
    '-oServerAliveInterval=15',
    '-oServerAliveCountMax=4',
    '-P',
    String(e.port),
    '-b',
    '-',
    `${e.user}@${e.host}`,
  ];
}

/** Ein Fehlertext aus der Ausgabe von `sftp` – kurz, ohne Passwort. */
function fehlerText(r: StartErgebnis, passwort: string): string {
  if (r.zeitUeberschreitung) return 'Zeitüberschreitung';
  const roh = (r.stderr.trim() || r.stdout.trim().split('\n').slice(-2).join(' ')).replace(
    /\s+/g,
    ' ',
  );
  const sauber = passwort ? roh.split(passwort).join('***') : roh;
  return sauber ? `Exit ${String(r.code)}: ${sauber.slice(0, 300)}` : `Exit ${String(r.code)}`;
}

/** Der Anschluss mit OpenSSH. `starter` und `askpass` sind für Tests austauschbar. */
export function opensshPort(
  e: SftpEinstellungen,
  opt: { starter?: Starter; askpass?: string; programm?: string } = {},
): SftpPort {
  const starter = opt.starter ?? standardStarter;
  const programm = opt.programm ?? 'sftp';
  const args = sftpArgumente(e);
  const umgebung = (): Record<string, string> => ({
    PATH: process.env.PATH ?? '/usr/bin:/bin',
    HOME: process.env.HOME ?? '/',
    SSH_ASKPASS: opt.askpass ?? ASKPASS,
    SSH_ASKPASS_REQUIRE: 'force',
    SFTP_PASSWORT: e.passwort,
  });
  const lauf = async (
    befehle: readonly string[],
    o: AusfuehrenOptionen,
    was: string,
  ): Promise<StartErgebnis> => {
    const stdin = batchText(befehle);
    let r: StartErgebnis;
    try {
      r = await starter(programm, args, {
        cwd: o.lokalerOrdner,
        env: umgebung(),
        stdin,
        zeitMs: o.zeitMs ?? ZEIT_KURZ_MS,
      });
    } catch {
      throw new Error(`SFTP (${was}): ${programm} konnte nicht gestartet werden.`);
    }
    if (r.zeitUeberschreitung || r.code !== 0)
      throw new Error(`SFTP (${was}) fehlgeschlagen – ${fehlerText(r, e.passwort)}`);
    return r;
  };
  return {
    async liste(ordner) {
      return lsPruefen((await lauf([`ls -la ${ordner}`], {}, `Liste ${ordner}`)).stdout);
    },
    async ausfuehren(befehle, o = {}) {
      await lauf(befehle, o, `${befehle.length} Befehle`);
    },
    async holen(datei) {
      const tmp = await mkdtemp(join(tmpdir(), 'baudienst-'));
      try {
        await lauf([`get ${datei} inhalt`], { lokalerOrdner: tmp }, `Holen ${datei}`);
        return await readFile(join(tmp, 'inhalt'));
      } finally {
        await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
      }
    },
  };
}
