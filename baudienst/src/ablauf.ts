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
 * - **Angehalten (W5-4b-1):** Meldet das Hochladen `angehalten` (Marke auf dem Webspace), ist das kein Fehler (Exit 0); der Status
 *   `angehalten` geht mit der Zeit aus der Marke hinaus.
 * - **Wunsch der Leitung (W5-4b-2):** Mit SFTP und `wunsch` wird **vor dem Bauen** der Wunsch gelesen und ausgeführt (`wunsch.ts`) –
 *   auch wenn der Bau danach abbricht. Erledigt → die Quittung geht mit JEDER Statusmeldung dieses Laufs hinaus, der Lauf geht normal
 *   weiter (nach „Fortsetzen“ lädt er in demselben Durchgang hoch; nach „Zurückschalten“ meldet das Hochladen `angehalten`) und ist
 *   **nie ruhig**. Vorübergehend gescheitert → nichts quittiert, **nichts gebaut oder hochgeladen**, Exit 1 (der Takt wartet wie nach
 *   jedem Fehler); der Status sagt `abgebrochen` mit dem Grund.
 * - **Ruhig (W5-4b-1):** `ablaufErgebnis` sagt zusätzlich, ob der Lauf „ruhig“ war (nichts geändert, keine Status-Hinweiszeile; die Bau-Hinweise gehen als `hinweise` mit, der Takt vergleicht sie) – der Takt
 *   (`takt.ts`) schreibt solche Läufe nicht in die Konsole. `ablauf` bleibt der Einzellauf mit dem Exit-Code.
 */
import type { HochladenErgebnis } from './hochladen';
import type { LaufErgebnis } from './lauf';
import type { StatusMeldung } from './status';
import type { WunschAusgang } from './wunsch';

/** Was ein Lauf für den Takt hinterlässt. */
export interface AblaufAusgang {
  /** Exit-Code: 1, wenn irgendein Schritt abgebrochen hat, sonst 0. */
  code: number;
  /**
   * `unveraendert`: lokal und online unverändert. `angehalten`: lokal unverändert, Hochladen angehalten. Hinweise stehen in
   * `hinweise` (der Takt entscheidet über sie). Sonst `null` – der Lauf hat etwas getan oder etwas zu sagen.
   */
  ruhig: 'unveraendert' | 'angehalten' | null;
  /** Seit wann angehalten (aus der Marke), falls gemeldet. */
  angehaltenSeit?: string;
  /**
   * Die Hinweise des Laufs (Bau + Hochladen). Sie machen einen Lauf **nicht** von selbst laut – der Takt vergleicht sie mit denen des
   * zuletzt ausgegebenen Laufs: Nur neue oder geänderte Hinweise kommen in die Konsole. Sonst stünden dauerhafte Hinweise („Menü nicht
   * veröffentlicht“) alle 3 Minuten da – eine Warnung, die immer leuchtet, liest niemand (Abnahme 14.12.).
   */
  hinweise?: string[];
  /** Die Zeitzone der Gemeinde laut Lauf (`LaufErgebnis.zeitzone`). */
  zeitzone?: string;
  /**
   * Das Ergebnis des **lokalen Baus**. Der Takt trägt den erzwungenen Neubau des Tages ein, sobald der lokale Bau nicht abbrach – ein
   * Fehler beim Hochladen ändert daran nichts (erzwungen wird nur der lokale Bau; ihn bei jedem Wiederholversuch zu wiederholen hieße,
   * bei einem Dauerfehler alle 30 Minuten alle Bilder neu zu holen).
   */
  lokal: LaufErgebnis['ergebnis'];
}

export interface AblaufUmgebung {
  /** `erzwingen`: täglicher Neubau ohne Stand-Vergleich (nur der Takt setzt es). */
  lauf: (erzwingen: boolean) => Promise<LaufErgebnis>;
  /** `null` = kein SFTP eingestellt, nur lokal bauen. */
  hochladen: ((fingerabdruck: string) => Promise<HochladenErgebnis>) | null;
  ausgabe: (text: string, fehler?: boolean) => void;
  /** Den Wunsch der Leitung lesen und ausführen (W5-4b-2, `wunsch.ts`); wirft nie. Fehlt oder ohne `hochladen`: kein Wunsch. */
  wunsch?: () => Promise<WunschAusgang>;
  /** Die Rückmeldung (W5-4a); `laufStart` = Beginn des Laufs in ms. Fehlt: keine Rückmeldung. */
  status?: (meldung: StatusMeldung, laufStart: number) => Promise<boolean | void>;
  jetzt?: () => number;
}

/** Ein Einzellauf: Exit-Code. */
export async function ablauf(u: AblaufUmgebung): Promise<number> {
  return (await ablaufErgebnis(u, false)).code;
}

export async function ablaufErgebnis(
  u: AblaufUmgebung,
  erzwingen: boolean,
): Promise<AblaufAusgang> {
  const start = (u.jetzt ?? Date.now)();
  /** Hat die Rückmeldung eine Hinweiszeile geschrieben? Dann ist der Lauf nicht „ruhig“. */
  let statusHinweis = false;
  /** Die Quittung für den Wunsch dieses Laufs (W5-4b-2) – geht mit jeder Statusmeldung hinaus. */
  let quittung: Pick<StatusMeldung, 'wunschZeit' | 'wunschMeldung'> = {};
  let wunschGetan = false;
  const melden = async (m: StatusMeldung): Promise<void> => {
    if (!u.status) return;
    try {
      if ((await u.status({ ...m, ...quittung }, start)) === false) statusHinweis = true;
    } catch {
      statusHinweis = true;
      u.ausgabe('  Hinweis: Der Status des Bau-Dienstes konnte nicht gemeldet werden.');
    }
  };
  if (u.hochladen && u.wunsch) {
    let w: WunschAusgang;
    try {
      w = await u.wunsch();
    } catch (e) {
      w = {
        art: 'spaeter',
        meldung: `Der Wunsch der Leitung konnte nicht bearbeitet werden (${e instanceof Error ? e.message : 'unbekannt'}).`,
      };
    }
    if (w.art === 'spaeter') {
      u.ausgabe(`Wunsch – VERSCHOBEN: ${w.meldung}`, true);
      await melden({ ergebnis: 'abgebrochen', meldung: w.meldung });
      return { code: 1, ruhig: null, lokal: 'abgebrochen' };
    }
    if (w.art === 'erledigt') {
      u.ausgabe(`Wunsch – ${w.text}`);
      quittung = w.quittung;
      wunschGetan = true;
    }
  }
  const r = await u.lauf(erzwingen);
  const zeit = r.zeitzone ? { zeitzone: r.zeitzone } : {};
  u.ausgabe(`Bau – ${r.ergebnis.toUpperCase()}: ${r.meldung}`, r.ergebnis === 'abgebrochen');
  for (const h of r.hinweise) u.ausgabe(`  Hinweis: ${h}`);
  u.ausgabe(`${r.seiten} Seiten, ${r.bilder} Bilder, ${(r.dauerMs / 1000).toFixed(1)} s`);
  const frei = r.freigabeZeit ? { freigabeZeit: r.freigabeZeit } : {};
  if (r.ergebnis === 'abgebrochen') {
    if (u.hochladen) await melden({ ergebnis: 'abgebrochen', meldung: r.meldung, ...frei });
    return { code: 1, ruhig: null, lokal: r.ergebnis, ...zeit };
  }
  if (!u.hochladen) {
    u.ausgabe('Hochladen: nicht eingestellt (SFTP_HOST fehlt) – nur lokal gebaut.');
    return { code: 0, ruhig: null, lokal: r.ergebnis, ...zeit };
  }
  if (!r.fingerabdruck) {
    u.ausgabe('Hochladen – ABGEBROCHEN: Der Bau meldete keinen Fingerabdruck.', true);
    await melden({
      ergebnis: 'abgebrochen',
      meldung: 'Der Bau meldete keinen Fingerabdruck.',
      ...frei,
    });
    return { code: 1, ruhig: null, lokal: r.ergebnis, ...zeit };
  }
  const h = await u.hochladen(r.fingerabdruck);
  u.ausgabe(`Hochladen – ${h.ergebnis.toUpperCase()}: ${h.meldung}`, h.ergebnis === 'abgebrochen');
  for (const x of h.hinweise) u.ausgabe(`  Hinweis: ${x}`);
  u.ausgabe(`${(h.dauerMs / 1000).toFixed(1)} s`);
  await melden({
    ergebnis: h.ergebnis,
    ...(h.version === null ? {} : { version: h.version }),
    ...(h.ergebnis === 'abgebrochen' ? { meldung: h.meldung } : { fingerabdruck: r.fingerabdruck }),
    ...(h.angehaltenSeit ? { angehaltenSeit: h.angehaltenSeit } : {}),
    ...frei,
  });
  const hinweise = [...r.hinweise, ...h.hinweise];
  const ruhig =
    !statusHinweis && !wunschGetan && r.ergebnis === 'unveraendert'
      ? h.ergebnis === 'online-unveraendert'
        ? 'unveraendert'
        : h.ergebnis === 'angehalten'
          ? 'angehalten'
          : null
      : null;
  return {
    code: h.ergebnis === 'abgebrochen' ? 1 : 0,
    ruhig,
    lokal: r.ergebnis,
    ...(h.angehaltenSeit ? { angehaltenSeit: h.angehaltenSeit } : {}),
    ...(hinweise.length ? { hinweise } : {}),
    ...zeit,
  };
}
