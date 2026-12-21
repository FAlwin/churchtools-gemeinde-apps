/**
 * **Zurückschalten per Befehl** (W5-3): `npm run zurueck --workspace=baudienst` (Werte aus `baudienst/.env.lokal`; gebraucht werden
 * die SFTP-Werte und `WEBSITE_ADRESSE`; die Datei ist dieselbe wie beim Bauen, ChurchTools wird nicht angefasst). Logik: `zurueck.ts`.
 */
import { einstellungenAus } from './einstellungen';
import { opensshPort } from './sftp';
import { befehlMitSperre } from './sperre';
import { zurueckschalten } from './zurueck';

const geheim: string[] = [];
const ausgabe = (text: string, fehler = false): void => {
  const t = geheim.reduce((z, g) => z.split(g).join('***'), text);
  (fehler ? console.error : console.log)(t);
};

async function main(): Promise<number> {
  const e = einstellungenAus(process.env);
  if (!e.sftp) throw new Error('SFTP ist nicht eingestellt (SFTP_HOST fehlt).');
  geheim.push(e.schluessel, e.sftp.passwort);
  const sftp = e.sftp;
  // Unter der Lauf-Sperre (W5-4d-1, Kennung `mac-befehl`): nie gleichzeitig mit einem laufenden Bau-Dienst.
  return befehlMitSperre(
    { sftp: opensshPort(sftp), prozessStart: Date.now(), freieOrdner: e.freieOrdner },
    async (sperre) => {
      const r = await zurueckschalten({
        sftp: opensshPort(sftp),
        websiteAdresse: sftp.websiteAdresse,
        freieOrdner: e.freieOrdner,
        log: ausgabe,
        vorUmschalten: sperre.erneuern,
      });
      ausgabe(`${r.ergebnis.toUpperCase()}: ${r.meldung}`, r.ergebnis === 'abgebrochen');
      return r.ergebnis === 'abgebrochen' ? 1 : 0;
    },
    ausgabe,
  );
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    ausgabe(`Fehler: ${e instanceof Error ? e.message : 'unbekannt'}`, true);
    process.exit(1);
  },
);
