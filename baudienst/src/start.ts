/**
 * **Start des Bau-Dienstes** (W5-2, lokal): ein Lauf, eine kurze Zusammenfassung in der Konsole, Exit-Code ≠ 0 bei „abgebrochen“.
 * Keine Logik hier – alles Testbare steht in `lauf.ts` und `einstellungen.ts`.
 *
 * Start: `npm run lokal --workspace=baudienst` (Werte aus `baudienst/.env.lokal`, Vorlage `.env.lokal.example`) oder mit
 * gesetzter Umgebung `npm start --workspace=baudienst`.
 */
import { ctVerbindung } from '@shared/ct/ctVerbindung';
import { einstellungenAus } from './einstellungen';
import { lauf, standardQuellen } from './lauf';

let geheim = '';
/** Eine Zeile in die Konsole – der Anmelde-Schlüssel nie im Klartext (auch nicht, wenn er in einer Meldung auftauchte). */
const ausgabe = (text: string, fehler = false): void => {
  const t = geheim ? text.split(geheim).join('***') : text;
  (fehler ? console.error : console.log)(t);
};

async function main(): Promise<number> {
  const e = einstellungenAus(process.env);
  geheim = e.schluessel;
  const ct = ctVerbindung({ basis: e.basis, token: e.schluessel, log: ausgabe });
  const r = await lauf({ einstellungen: e, ct, ...(await standardQuellen()), log: ausgabe });
  ausgabe(`${r.ergebnis.toUpperCase()}: ${r.meldung}`, r.ergebnis === 'abgebrochen');
  for (const h of r.hinweise) ausgabe(`  Hinweis: ${h}`);
  ausgabe(`${r.seiten} Seiten, ${r.bilder} Bilder, ${(r.dauerMs / 1000).toFixed(1)} s`);
  return r.ergebnis === 'abgebrochen' ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    ausgabe(`Fehler: ${e instanceof Error ? e.message : 'unbekannt'}`, true);
    process.exit(1);
  },
);
