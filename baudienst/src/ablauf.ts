/**
 * **Der ganze Lauf des Bau-Dienstes** (W5-3): erst lokal bauen (`lauf.ts`), dann – wenn SFTP eingestellt ist – hochladen
 * (`hochladen.ts`). Nur die Verkabelung, damit sie sich ohne ChurchTools und ohne Webspace testen lässt.
 *
 * - Lokal `gebaut` **oder** `unveraendert` → hochladen. Bei `unveraendert` springt der Vergleich mit dem Webspace an: Ist der schon
 *   aktuell, passiert nichts; ein abgebrochener Upload wird so beim nächsten Lauf nachgeholt.
 * - Lokal `abgebrochen` → **nichts** hochladen.
 * - Ohne SFTP-Einstellungen (`hochladen === null`) bleibt es beim lokalen Bau.
 * - Rückgabe ist der Exit-Code: 1, wenn irgendein Schritt abgebrochen hat, sonst 0.
 * - **Status (W5-4a):** Nach jedem Lauf, der etwas über „online“ sagt (Hochladen eingestellt), geht `status` hinaus (`status.ts`:
 *   sparsam, nur die eine Kategorie). Es wirft nie und ändert den Exit-Code nie – ein Fehler dort ist eine Hinweiszeile.
 *   Ohne SFTP gibt es keinen Status: „online“ ließe sich nicht behaupten.
 */
import type { HochladenErgebnis } from './hochladen';
import type { LaufErgebnis } from './lauf';
import type { StatusMeldung } from './status';

export interface AblaufUmgebung {
  lauf: () => Promise<LaufErgebnis>;
  /** `null` = kein SFTP eingestellt, nur lokal bauen. */
  hochladen: ((fingerabdruck: string) => Promise<HochladenErgebnis>) | null;
  ausgabe: (text: string, fehler?: boolean) => void;
  /** Die Rückmeldung (W5-4a); `laufStart` = Beginn des Laufs in ms. Fehlt: keine Rückmeldung. */
  status?: (meldung: StatusMeldung, laufStart: number) => Promise<void>;
  jetzt?: () => number;
}

export async function ablauf(u: AblaufUmgebung): Promise<number> {
  const start = (u.jetzt ?? Date.now)();
  const melden = async (m: StatusMeldung): Promise<void> => {
    if (!u.status) return;
    try {
      await u.status(m, start);
    } catch {
      u.ausgabe('  Hinweis: Der Status des Bau-Dienstes konnte nicht gemeldet werden.');
    }
  };
  const r = await u.lauf();
  u.ausgabe(`Bau – ${r.ergebnis.toUpperCase()}: ${r.meldung}`, r.ergebnis === 'abgebrochen');
  for (const h of r.hinweise) u.ausgabe(`  Hinweis: ${h}`);
  u.ausgabe(`${r.seiten} Seiten, ${r.bilder} Bilder, ${(r.dauerMs / 1000).toFixed(1)} s`);
  const frei = r.freigabeZeit ? { freigabeZeit: r.freigabeZeit } : {};
  if (r.ergebnis === 'abgebrochen') {
    if (u.hochladen) await melden({ ergebnis: 'abgebrochen', meldung: r.meldung, ...frei });
    return 1;
  }
  if (!u.hochladen) {
    u.ausgabe('Hochladen: nicht eingestellt (SFTP_HOST fehlt) – nur lokal gebaut.');
    return 0;
  }
  if (!r.fingerabdruck) {
    u.ausgabe('Hochladen – ABGEBROCHEN: Der Bau meldete keinen Fingerabdruck.', true);
    await melden({
      ergebnis: 'abgebrochen',
      meldung: 'Der Bau meldete keinen Fingerabdruck.',
      ...frei,
    });
    return 1;
  }
  const h = await u.hochladen(r.fingerabdruck);
  u.ausgabe(`Hochladen – ${h.ergebnis.toUpperCase()}: ${h.meldung}`, h.ergebnis === 'abgebrochen');
  for (const x of h.hinweise) u.ausgabe(`  Hinweis: ${x}`);
  u.ausgabe(`${(h.dauerMs / 1000).toFixed(1)} s`);
  await melden({
    ergebnis: h.ergebnis,
    ...(h.version === null ? {} : { version: h.version }),
    ...(h.ergebnis === 'abgebrochen' ? { meldung: h.meldung } : { fingerabdruck: r.fingerabdruck }),
    ...frei,
  });
  return h.ergebnis === 'abgebrochen' ? 1 : 0;
}
