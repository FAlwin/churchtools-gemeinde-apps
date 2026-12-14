/**
 * **Weiter per Befehl** (W5-4b-1): `npm run weiter --workspace=baudienst` (Werte aus `baudienst/.env.lokal`; gebraucht werden die
 * SFTP-Werte, ChurchTools wird nicht angefasst) löscht die Angehalten-Marke. Logik: `weiter.ts`.
 */
import { einstellungenAus } from './einstellungen';
import { opensshPort } from './sftp';
import { weiterMachen } from './weiter';

const geheim: string[] = [];
const ausgabe = (text: string, fehler = false): void => {
  const t = geheim.reduce((z, g) => z.split(g).join('***'), text);
  (fehler ? console.error : console.log)(t);
};

async function main(): Promise<number> {
  const e = einstellungenAus(process.env);
  if (!e.sftp) throw new Error('SFTP ist nicht eingestellt (SFTP_HOST fehlt).');
  geheim.push(e.schluessel, e.sftp.passwort);
  const r = await weiterMachen({ sftp: opensshPort(e.sftp), log: ausgabe });
  ausgabe(`${r.ergebnis.toUpperCase()}: ${r.meldung}`, r.ergebnis === 'abgebrochen');
  return r.ergebnis === 'abgebrochen' ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    ausgabe(`Fehler: ${e instanceof Error ? e.message : 'unbekannt'}`, true);
    process.exit(1);
  },
);
