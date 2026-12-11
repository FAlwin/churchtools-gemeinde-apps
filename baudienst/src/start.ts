/**
 * **Start des Bau-Dienstes** (W5-2/W5-3, lokal): ein Lauf – bauen, dann (wenn SFTP eingestellt ist) hochladen –, eine kurze
 * Zusammenfassung in der Konsole, Exit-Code ≠ 0 bei „abgebrochen“. Keine Logik hier – alles Testbare steht in `ablauf.ts`,
 * `lauf.ts`, `hochladen.ts` und `einstellungen.ts`.
 *
 * Start: `npm run lokal --workspace=baudienst` (Werte aus `baudienst/.env.lokal`, Vorlage `.env.lokal.example`) oder mit
 * gesetzter Umgebung `npm start --workspace=baudienst`.
 */
import { join } from 'node:path';
import { ctVerbindung } from '@shared/ct/ctVerbindung';
import { ablauf } from './ablauf';
import { einstellungenAus } from './einstellungen';
import { hochladen } from './hochladen';
import { lauf, standardQuellen } from './lauf';
import { opensshPort } from './sftp';
import { AKTUELL } from './ziel';

const geheim: string[] = [];
/** Eine Zeile in die Konsole – Schlüssel und Passwort nie im Klartext (auch nicht, wenn einer in einer Meldung auftauchte). */
const ausgabe = (text: string, fehler = false): void => {
  const t = geheim.reduce((z, g) => z.split(g).join('***'), text);
  (fehler ? console.error : console.log)(t);
};

async function main(): Promise<number> {
  const e = einstellungenAus(process.env);
  geheim.push(e.schluessel);
  if (e.sftp) geheim.push(e.sftp.passwort);
  const ct = ctVerbindung({ basis: e.basis, token: e.schluessel, log: ausgabe });
  const quellen = await standardQuellen();
  const sftp = e.sftp;
  return ablauf({
    lauf: () => lauf({ einstellungen: e, ct, ...quellen, log: ausgabe }),
    hochladen: sftp
      ? (fingerabdruck) =>
          hochladen({
            sftp: opensshPort(sftp),
            aktuellOrdner: join(e.zielOrdner, AKTUELL),
            fingerabdruck,
            websiteAdresse: sftp.websiteAdresse,
            log: ausgabe,
          })
      : null,
    ausgabe,
  });
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    ausgabe(`Fehler: ${e instanceof Error ? e.message : 'unbekannt'}`, true);
    process.exit(1);
  },
);
