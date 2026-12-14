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
 * - **Lauf-Sperre (W5-4d-1):** Mit SFTP und `sperre` wird die Sperre auf dem Webspace (`sperre.ts`) **vor dem Wunsch** genommen und am
 *   Ende **immer** freigegeben (`finally` – auch nach Abbruch und Ausnahme). Belegt → Ergebnis `belegt`: Exit 0, kein Status, nichts
 *   gebaut, eine Zeile „Lauf – BELEGT: …“ (der Takt wartet den normalen Abstand). Scheitert das Nehmen (Fremdes, Netz) → Abbruch wie
 *   jeder SFTP-Fehler (Exit 1, Status `abgebrochen` mit dem Grund). Die Sperre ist **außen**, nicht in `zurueckschalten`/`weiterMachen`:
 *   Der Wunsch-Weg ruft beide innerhalb dieses gesperrten Laufs auf. Hochladen und Zurückschalten bekommen `vorUmschalten` (Erneuern).
 *   Ein zweiter Schreiber (`zweiterSchreiber`) geht als Hinweis und mit **jeder** Statusmeldung dieses Laufs hinaus.
 * - **Ruhig (W5-4b-1):** `ablaufErgebnis` sagt zusätzlich, ob der Lauf „ruhig“ war (nichts geändert, keine Status-Hinweiszeile; die Bau-Hinweise gehen als `hinweise` mit, der Takt vergleicht sie) – der Takt
 *   (`takt.ts`) schreibt solche Läufe nicht in die Konsole. `ablauf` bleibt der Einzellauf mit dem Exit-Code.
 */
import type { HochladenErgebnis } from './hochladen';
import type { LaufErgebnis } from './lauf';
import type { GehalteneSperre, NehmenErgebnis } from './sperre';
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
   * Belegt (W5-4d-1): Ein anderer Bau-Dienst hält die Lauf-Sperre – seine Kennung. Dann ist nichts geschehen (`code` 0, `lokal`
   * `abgebrochen` = kein lokaler Bau, der erzwungene Neubau des Tages gilt nicht als erledigt).
   */
  belegt?: string;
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
  /** `null` = kein SFTP eingestellt, nur lokal bauen. `vorUmschalten`: das Erneuern der Lauf-Sperre (W5-4d-1), falls gehalten. */
  hochladen:
    | ((fingerabdruck: string, vorUmschalten?: () => Promise<void>) => Promise<HochladenErgebnis>)
    | null;
  ausgabe: (text: string, fehler?: boolean) => void;
  /** Den Wunsch der Leitung lesen und ausführen (W5-4b-2, `wunsch.ts`); wirft nie. Fehlt oder ohne `hochladen`: kein Wunsch. */
  wunsch?: (vorUmschalten?: () => Promise<void>) => Promise<WunschAusgang>;
  /** Die Lauf-Sperre nehmen (W5-4d-1, `sperreNehmen`); wirft bei Fremdem/vorübergehenden Fehlern. Fehlt oder ohne `hochladen`: keine Sperre. */
  sperre?: () => Promise<NehmenErgebnis>;
  /** Die Rückmeldung (W5-4a); `laufStart` = Beginn des Laufs in ms. Fehlt: keine Rückmeldung. */
  status?: (meldung: StatusMeldung, laufStart: number) => Promise<boolean | void>;
  jetzt?: () => number;
}

/** Ein Einzellauf: Exit-Code. */
export async function ablauf(u: AblaufUmgebung): Promise<number> {
  return (await ablaufErgebnis(u, false)).code;
}

/** Was die Sperre dem Rest des Laufs mitgibt. */
interface SperrLage {
  sperre: GehalteneSperre | null;
}

export async function ablaufErgebnis(
  u: AblaufUmgebung,
  erzwingen: boolean,
): Promise<AblaufAusgang> {
  const start = (u.jetzt ?? Date.now)();
  /** Hat die Rückmeldung eine Hinweiszeile geschrieben? Dann ist der Lauf nicht „ruhig“. */
  const zustand = { statusHinweis: false };
  /** Der zweite Schreiber dieses Laufs (W5-4d-1) – geht wie die Quittung mit jeder Statusmeldung hinaus. */
  let zweiter: Pick<StatusMeldung, 'zweiterSchreiber'> = {};
  let quittung: Pick<StatusMeldung, 'wunschZeit' | 'wunschMeldung'> = {};
  const melden = async (m: StatusMeldung): Promise<void> => {
    if (!u.status) return;
    try {
      if ((await u.status({ ...m, ...quittung, ...zweiter }, start)) === false)
        zustand.statusHinweis = true;
    } catch {
      zustand.statusHinweis = true;
      u.ausgabe('  Hinweis: Der Status des Bau-Dienstes konnte nicht gemeldet werden.');
    }
  };

  // Die Lauf-Sperre (W5-4d-1): vor allem anderen, was den Webspace anfasst – auch vor dem Wunsch.
  const lage: SperrLage = { sperre: null };
  const sperrHinweise: string[] = [];
  if (u.hochladen && u.sperre) {
    let s: NehmenErgebnis;
    try {
      s = await u.sperre();
    } catch (e) {
      const meldung = e instanceof Error ? e.message : 'Die Lauf-Sperre ließ sich nicht nehmen.';
      u.ausgabe(`Sperre – ABGEBROCHEN: ${meldung}`, true);
      await melden({ ergebnis: 'abgebrochen', meldung });
      return { code: 1, ruhig: null, lokal: 'abgebrochen' };
    }
    if (s.art === 'belegt') {
      u.ausgabe(
        `Lauf – BELEGT: Ein Bau-Dienst (${s.kennung}) arbeitet gerade – nächster Versuch im normalen Takt.`,
      );
      return { code: 0, ruhig: null, lokal: 'abgebrochen', belegt: s.kennung };
    }
    lage.sperre = s.sperre;
    if (s.zweiterSchreiber) zweiter = { zweiterSchreiber: s.zweiterSchreiber };
    sperrHinweise.push(...s.hinweise);
    for (const h of s.hinweise) u.ausgabe(`  Hinweis: ${h}`);
  }

  let a: AblaufAusgang;
  let freiHinweise: string[] = [];
  try {
    a = await gesperrt(u, erzwingen, lage, melden, zustand, (q) => (quittung = q));
  } finally {
    if (lage.sperre) {
      freiHinweise = await lage.sperre.freigeben();
      for (const h of freiHinweise) u.ausgabe(`  Hinweis: ${h}`);
    }
  }
  const hinweise = [...sperrHinweise, ...(a.hinweise ?? []), ...freiHinweise];
  return { ...a, ...(hinweise.length ? { hinweise } : {}) };
}

/** Der Lauf unter der Sperre (oder ohne, wenn keine eingestellt ist). */
async function gesperrt(
  u: AblaufUmgebung,
  erzwingen: boolean,
  lage: SperrLage,
  melden: (m: StatusMeldung) => Promise<void>,
  zustand: { statusHinweis: boolean },
  quittieren: (q: Pick<StatusMeldung, 'wunschZeit' | 'wunschMeldung'>) => void,
): Promise<AblaufAusgang> {
  const vorUmschalten = lage.sperre?.erneuern;
  let wunschGetan = false;
  if (u.hochladen && u.wunsch) {
    let w: WunschAusgang;
    try {
      w = await u.wunsch(vorUmschalten);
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
      quittieren(w.quittung);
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
  const h = await u.hochladen(r.fingerabdruck, vorUmschalten);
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
    !zustand.statusHinweis && !wunschGetan && r.ergebnis === 'unveraendert'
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
