/**
 * **Start des Bau-Dienstes** (W5-2/W5-3/W5-4b-1): bauen, dann (wenn SFTP eingestellt ist) hochladen. Keine Logik hier – alles
 * Testbare steht in `ablauf.ts`, `lauf.ts`, `hochladen.ts`, `takt.ts` und `einstellungen.ts`.
 *
 * - **Einzellauf:** `npm run lokal --workspace=baudienst` (Werte aus `baudienst/.env.lokal`, Vorlage `.env.lokal.example`): ein Lauf,
 *   eine kurze Zusammenfassung in der Konsole, Exit-Code ≠ 0 bei „abgebrochen“.
 * - **Wunsch der Leitung (W5-4b-2):** `wunsch.ts` – vor jedem Lauf gelesen und ausgeführt (Zurückschalten/Fortsetzen wie die Befehle).
 * - **Lauf-Sperre (W5-4d-1):** `sperre.ts` – Kennung `BAUDIENST_NAME` oder der Rechnername, Art `takt` bzw. `einzel`, Startzeit und
 *   Gedächtnis einmal je Prozess.
 * - **Takt (dauerhaft):** `npm start --workspace=baudienst` (mit gesetzter Umgebung; bzw. `start.ts --takt` oder `BAU_TAKT=ja`),
 *   lokal `npm run lokal --workspace=baudienst -- --takt`. Läuft, bis SIGTERM/SIGINT kommt: im Leerlauf sofort Exit 0, während
 *   eines Laufs erst nach dessen Ende (`takt.ts`).
 */
import { hostname } from 'node:os';
import { join } from 'node:path';
import { ctVerbindung } from '@shared/ct/ctVerbindung';
import { ablaufErgebnis, type AblaufUmgebung } from './ablauf';
import { einstellungenAus } from './einstellungen';
import { hochladen } from './hochladen';
import { MODUL_KUERZEL, lauf, standardQuellen } from './lauf';
import { opensshPort } from './sftp';
import { kennungAus, sperreNehmen, type SperrGedaechtnis } from './sperre';
import { statusMelden, wunschLesen, type StatusUmgebung } from './status';
import { takt, taktGewuenscht, type Ausgabe } from './takt';
import { weiterMachen } from './weiter';
import { wunschAusfuehren } from './wunsch';
import { AKTUELL } from './ziel';
import { zurueckschalten } from './zurueck';

const geheim: string[] = [];
/** Host und Benutzer des Webspace: nicht in den Status (sie sind keine Geheimnisse der Konsole, aber auch nichts für ChurchTools). */
const kennungen: string[] = [];
/** Eine Zeile in die Konsole – Schlüssel und Passwort nie im Klartext (auch nicht, wenn einer in einer Meldung auftauchte). */
const ausgabe = (text: string, fehler = false): void => {
  const t = geheim.reduce((z, g) => z.split(g).join('***'), text);
  (fehler ? console.error : console.log)(t);
};

/** Startzeit des Prozesses – für die Regel „eigener toter Vorgänger“ der Lauf-Sperre. */
const PROZESS_START = Date.now();

async function main(): Promise<number> {
  const e = einstellungenAus(process.env);
  const imTakt = taktGewuenscht(process.argv.slice(2), process.env);
  const ich = {
    ...kennungAus(e.name, hostname()),
    art: imTakt ? ('takt' as const) : ('einzel' as const),
    prozessStart: PROZESS_START,
  };
  /** Einmal je Prozess: seit wann eine Sperre ohne lesbares `wer` gesehen wird. */
  const gedaechtnis: SperrGedaechtnis = {};
  geheim.push(e.schluessel);
  if (e.sftp) {
    geheim.push(e.sftp.passwort);
    kennungen.push(e.sftp.host, e.sftp.user);
  }
  const ct = ctVerbindung({ basis: e.basis, token: e.schluessel, log: ausgabe });
  const quellen = await standardQuellen();
  const sftp = e.sftp;
  /** Der Anschluss für Status und Wunsch (Bau-Konto); `aus` nimmt die Hinweiszeilen. */
  const statusUmgebung = (aus: Ausgabe): StatusUmgebung => ({
    port: ct.modulPort(MODUL_KUERZEL),
    gruppe: e.gruppe,
    geheim,
    kennungen,
    log: aus,
  });
  /** Die Verkabelung eines Laufs; `aus` nimmt alle Zeilen (im Takt der Puffer dieses Laufs). */
  const umgebung = (aus: Ausgabe): AblaufUmgebung => ({
    lauf: (erzwingen) =>
      lauf({ einstellungen: e, ct, ...quellen, ...(erzwingen ? { erzwingen } : {}), log: aus }),
    hochladen: sftp
      ? (fingerabdruck, vorUmschalten) =>
          hochladen({
            sftp: opensshPort(sftp),
            aktuellOrdner: join(e.zielOrdner, AKTUELL),
            fingerabdruck,
            websiteAdresse: sftp.websiteAdresse,
            freieOrdner: e.freieOrdner,
            log: aus,
            ...(vorUmschalten ? { vorUmschalten } : {}),
          })
      : null,
    // Der Wunsch der Leitung (Knopf in „Freigaben“, W5-4b-2): derselbe Weg wie `npm run zurueck` / `npm run weiter`.
    ...(sftp
      ? {
          sperre: () =>
            sperreNehmen({ sftp: opensshPort(sftp), ich, gedaechtnis, freieOrdner: e.freieOrdner }),
          wunsch: (vorUmschalten) =>
            wunschAusfuehren({
              sftp: opensshPort(sftp),
              lesen: () => wunschLesen(statusUmgebung(aus)),
              zurueck: () =>
                zurueckschalten({
                  sftp: opensshPort(sftp),
                  websiteAdresse: sftp.websiteAdresse,
                  grund: 'zurückgeschaltet per Knopf',
                  freieOrdner: e.freieOrdner,
                  log: aus,
                  ...(vorUmschalten ? { vorUmschalten } : {}),
                }),
              weiter: () =>
                weiterMachen({ sftp: opensshPort(sftp), freieOrdner: e.freieOrdner, log: aus }),
            }),
        }
      : {}),
    ausgabe: aus,
    status: (meldung, laufStart) => statusMelden(statusUmgebung(aus), meldung, laufStart),
  });

  if (!imTakt) return (await ablaufErgebnis(umgebung(ausgabe), false)).code;

  ausgabe(`Bau-Dienst ${process.env.APP_VERSION ?? 'dev'} läuft im Takt.`);
  const beenden = new AbortController();
  for (const signal of ['SIGTERM', 'SIGINT'] as const)
    process.on(signal, () => {
      ausgabe(
        `${signal} empfangen – der Dienst beendet sich, sobald ein laufender Lauf fertig ist.`,
      );
      beenden.abort();
    });
  await takt(
    { einLauf: (erzwingen, aus) => ablaufErgebnis(umgebung(aus), erzwingen), ausgabe },
    beenden.signal,
  );
  return 0;
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    ausgabe(`Fehler: ${e instanceof Error ? e.message : 'unbekannt'}`, true);
    process.exit(1);
  },
);
