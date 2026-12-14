/**
 * **Die Rückmeldung des Bau-Dienstes** (Bauplan Website W5-4a, E-W39): Nach seinen Läufen schreibt der Dienst EINEN Wert
 * `website-baustatus` in die Kategorie `baudienst-g<ID>` (`einrichten.ts`); der Reiter „Freigaben“ liest ihn und zeigt **eine
 * Zeile** – kein Alarm, keine Mail. Hier stehen nur die reinen Regeln: Form des Werts, Lesen/Schreiben mit den vorhandenen
 * Bausteinen (`modulDaten.ts`), die jüngste Freigabe und die Zeile selbst (`statusZeile`). Wann der Dienst schreibt, steht in
 * `baudienst/src/status.ts`.
 *
 * **Der Wert** (schlichte JSON-Form wie `website-bilder`, nicht das Stück-Format der Seiten):
 * - `zeit` – Beginn des Laufs, der den Status geschrieben hat (Uhr des Dienstes);
 * - `ergebnis` – `hochgeladen` | `online-unveraendert` | `abgebrochen` | `angehalten` (W5-4b-1: die Marke `.angehalten` liegt auf dem Webspace, `angehaltenSeit` nennt ihre Zeit);
 * - `onlineSeit` – Zeit des letzten **erfolgreichen** Umschaltens. Bleibt bei „unverändert“ und bei Fehlern erhalten, damit die
 *   Zeile auch nach einem Fehler weiß, was online ist;
 * - `freigabeZeit` – die jüngste Freigabe (`juengsteFreigabe`), die der Lauf gesehen hat. **Der Vergleich „wartet noch eine
 *   Freigabe?“ rechnet damit statt mit `zeit`:** Die Zeit einer Freigabe kommt aus der Uhr eines Browsers, `zeit` aus der des
 *   Dienstes – gegeneinander gerechnet gäbe jede Abweichung der Uhren einen falschen „wird gerade online gestellt“-Alarm.
 *
 * - `wunschZeit` / `wunschMeldung` (W5-4b-2): die Quittung für den Wunsch der Leitung (`bauWunsch.ts`);
 * - `zweiterSchreiber` (W5-4d-1): ein anderer Bau-Dienst hat binnen einer Stunde auf denselben Webspace geschrieben (Kennung, Zeit) –
 *   der Reiter zeigt es in Warnfarbe (`schreiberHinweis`). Optional, `fassung` bleibt 1;
 *
 * Mehrere Werte (Doppelanlage): es gilt der mit der kleinsten ID, wie überall.
 */
import { z } from 'zod';
import {
  inhaltAus,
  wertAendern,
  wertAnlegen,
  werteLesen,
  wertDerArt,
  type ModulPort,
  type Wert,
} from '../ct/modulDaten';
import { tagMonat } from '../ct/datum';
import { ortszeitAus } from '../ct/zeit';

export const BAUSTATUS_ART = 'website-baustatus';
/** Länge der Meldung im Status – längere Texte werden vom Dienst gekürzt. */
export const MELDUNG_MAX = 300;
/** Eine Freigabe, die so lange nicht online ist, gilt als „Dienst meldet sich nicht“. */
export const WARTEN_MS = 15 * 60_000;
/** Ein Status, der so alt ist, gilt als „Dienst meldet sich nicht“. */
export const VERALTET_MS = 24 * 3_600_000;

export const zeitText = z
  .string()
  .max(40)
  .refine((s) => !Number.isNaN(Date.parse(s)), 'keine Zeit');

export const bauStatusSchema = z.object({
  art: z.literal(BAUSTATUS_ART),
  fassung: z.literal(1),
  zeit: zeitText,
  ergebnis: z.enum(['hochgeladen', 'online-unveraendert', 'abgebrochen', 'angehalten']),
  version: z.number().int().nonnegative().optional(),
  meldung: z.string().max(MELDUNG_MAX).optional(),
  fingerabdruck: z.string().max(100).optional(),
  onlineSeit: zeitText.optional(),
  freigabeZeit: zeitText.optional(),
  /** Nur bei `angehalten`: seit wann (Zeit aus der Marke `.angehalten` auf dem Webspace). */
  angehaltenSeit: zeitText.optional(),
  /**
   * W5-4b-2: die `zeit` des **Wunsches** (`website-bauwunsch`, `bauWunsch.ts`), den der Dienst zuletzt quittiert hat – ausgeführt
   * oder endgültig abgelehnt. Ein Wunsch mit späterer `zeit` ist noch offen. Bleibt von Status zu Status erhalten (der Dienst
   * übernimmt ihn aus dem alten Wert); verschwände er, würde derselbe Wunsch noch einmal ausgeführt.
   */
  wunschZeit: zeitText.optional(),
  /** Nur wenn der Wunsch **endgültig** nicht ausführbar war (z. B. keine ältere Version): warum. Gehört zu `wunschZeit`. */
  wunschMeldung: z.string().max(MELDUNG_MAX).optional(),
  /**
   * W5-4d-1: Ein **anderer** Bau-Dienst (nicht die eigene Kennung, nie die Befehle vom Mac) hat binnen einer Stunde auf denselben
   * Webspace geschrieben – etwa ein vergessener Takt auf dem Mac neben dem NAS. Nur, was der schreibende Lauf gesehen hat.
   */
  zweiterSchreiber: z
    .object({ kennung: z.string().regex(/^[A-Za-z0-9._-]{1,63}$/), zeit: zeitText })
    .optional(),
});
export type BauStatus = z.infer<typeof bauStatusSchema>;
export type BauErgebnis = BauStatus['ergebnis'];

/** Der gültige Status – kleinste Wert-ID unter allen Werten dieser Art; ein beschädigter Wert zählt als „kein Status“. */
export function bauStatusAusWerten(werte: readonly Wert[]): BauStatus | null {
  const erster = wertDerArt(werte, BAUSTATUS_ART);
  if (!erster) return null;
  const roh = inhaltAus<unknown>(erster, BAUSTATUS_ART, 1);
  const r = bauStatusSchema.safeParse(roh);
  return r.success ? r.data : null;
}

/** Den Status lesen – `null`, wenn keiner da ist. Ein Lesefehler wird geworfen. */
export async function bauStatusLesen(
  p: ModulPort,
  modul: number,
  kategorie: number,
): Promise<BauStatus | null> {
  return bauStatusAusWerten(await werteLesen(p, modul, kategorie));
}

const VERWEIGERT = 'Das Bau-Konto darf den Status nicht schreiben.';

/**
 * **Den Status schreiben:** frisch lesen, den vorhandenen Wert ändern (kleinste ID) oder einen neuen anlegen, **nachlesen** – ein
 * `200` ist kein Beleg. Wirft bei jedem Fehler; ein Fehler ändert den bisherigen Wert nicht und löscht nichts.
 */
export async function bauStatusSchreiben(
  p: ModulPort,
  modul: number,
  kategorie: number,
  status: BauStatus,
): Promise<void> {
  const text = JSON.stringify(bauStatusSchema.parse(status));
  const vorher = await werteLesen(p, modul, kategorie);
  const da = wertDerArt(vorher, BAUSTATUS_ART);
  if (da) await wertAendern(p, modul, kategorie, da.id, text, VERWEIGERT);
  else await wertAnlegen(p, modul, kategorie, text, VERWEIGERT);
  const jetzt = await bauStatusLesen(p, modul, kategorie);
  // Verglichen wird mit dem GEPARSTEN Text (Schlüsselfolge des Schemas), nicht mit dem Objekt des Aufrufers: Dessen Schlüsselfolge
  // ist beliebig, und jede Abweichung ließe das Nachlesen mit 502 scheitern.
  if (JSON.stringify(jetzt) !== text)
    throw p.fehler(502, 'ChurchTools hat den Status des Bau-Dienstes nicht übernommen.');
}

/**
 * **Die jüngste Freigabe** aus den Köpfen der Veröffentlicht-Kategorien (`zeit` im Kopf = Zeit der letzten Freigabe der Einheit):
 * die EINE Regel für den Dienst (`lauf.ts`) und den Reiter „Freigaben“. `null`, wenn es keine lesbare Zeit gibt.
 */
export function juengsteFreigabe(staende: readonly { zeit: string }[]): string | null {
  let beste: { zeit: string; ms: number } | null = null;
  for (const s of staende) {
    const ms = Date.parse(s.zeit);
    if (!Number.isNaN(ms) && (!beste || ms > beste.ms)) beste = { zeit: s.zeit, ms };
  }
  return beste?.zeit ?? null;
}

/** Die eine Zeile im Reiter: `ruhig` (Textfarbe) oder `warnung` (Warnfarbe, nie rot). */
export interface StatusZeile {
  text: string;
  ton: 'ruhig' | 'warnung';
}

/** „14.12., 10:02“ – in der Uhr der Gemeinde. */
export function datumUhr(iso: string, zeitzone: string): string {
  const lokal = ortszeitAus(iso, zeitzone);
  return `${tagMonat(lokal)}, ${lokal.slice(11, 16)}`;
}

/**
 * **Ein zweiter Bau-Dienst** (W5-4d-1): „Ein zweiter Bau-Dienst (<Kennung>) schreibt auf diesen Webspace.“ in Warnfarbe – unter der
 * Zeile von `statusZeile`. Nichts, wenn der Status kein `zweiterSchreiber` trägt oder älter als 24 Stunden ist (dann sagt er nichts
 * mehr über jetzt). Die Zeit im Feld wird **nicht** gegen eine Stunde gerechnet: Der Dienst schreibt sie bewusst nicht bei jedem Lauf neu
 * (Sparregel) – ob es den zweiten Schreiber noch gibt, hat er schon entschieden.
 */
export function schreiberHinweis(status: BauStatus | null, jetzt: Date): StatusZeile | null {
  if (!status?.zweiterSchreiber) return null;
  if (jetzt.getTime() - Date.parse(status.zeit) > VERALTET_MS) return null;
  return { text: zweiterSchreiberText(status.zweiterSchreiber.kennung), ton: 'warnung' };
}

/** Der Wortlaut – EINE Stelle für den Reiter und die Konsole des Dienstes (`sperre.ts`). */
export const zweiterSchreiberText = (kennung: string): string =>
  `Ein zweiter Bau-Dienst (${kennung}) schreibt auf diesen Webspace.`;

/**
 * **Was der Reiter „Freigaben“ über den Bau-Dienst sagt** – eine Zeile oder nichts. Reihenfolge der Fälle:
 * 1. **Kein Status** (Kategorie fehlt, kein Recht, nie gelaufen) → `null`: keine Zeile. Eine Website ohne Bau-Dienst – etwa einer
 *    anderen Gemeinde – wird nicht gewarnt.
 * 2. Status älter als 24 Stunden → „Der Bau-Dienst hat sich seit … nicht gemeldet“ (Warnfarbe) – auch ein alter Fehler ist dann
 *    keine Auskunft mehr.
 * 3. Eine Freigabe ist jünger als das, was der Lauf gesehen hat (`freigabeZeit`, sonst `zeit`): jünger als 15 Minuten →
 *    „Wird gerade online gestellt …“. Länger → bei Erfolgsstatus „… nicht gemeldet“ (der Dienst hätte inzwischen einen neuen
 *    Status geschrieben); bei `abgebrochen` bleibt es beim Fehler (der Dienst läuft und meldet ja).
 * 4. `abgebrochen` → „Online stellen gescheitert: …“ (Warnfarbe), bis ein erfolgreicher Lauf ihn ersetzt.
 * 5. `hochgeladen` / `online-unveraendert` → „Online seit 14.12., 10:02“ (aus `onlineSeit`; fehlt es, „Die Website ist online.“).
 * 6. `angehalten` → „Online-Stellen ist angehalten (seit 14.12., 15:10) – neue Freigaben gehen erst danach online.“ (Warnfarbe; ohne
 *    `angehaltenSeit` ohne Klammer). Steht **vor** dem Fall „wird gerade online gestellt“ und „abgebrochen“: Solange angehalten ist, wird
 *    nichts online gestellt – eine wartende Freigabe ist dann keine Störung des Dienstes, und eine alte Fehlermeldung nicht mehr aktuell.
 *
 * `letzteFreigabe`: `juengsteFreigabe` der Köpfe, die die Oberfläche kennt. `jetzt`: die Uhr des Geräts – gerechnet wird nur
 * gegen Zeiten aus derselben Quelle (Freigabe ↔ Freigabe) und gegen die 24 Stunden.
 */
export function statusZeile(
  status: BauStatus | null,
  jetzt: Date,
  letzteFreigabe: string | null,
  zeitzone: string,
): StatusZeile | null {
  if (!status) return null;
  const nichtGemeldet: StatusZeile = {
    text: `Der Bau-Dienst hat sich seit ${datumUhr(status.zeit, zeitzone)} nicht gemeldet`,
    ton: 'warnung',
  };
  if (jetzt.getTime() - Date.parse(status.zeit) > VERALTET_MS) return nichtGemeldet;

  if (status.ergebnis === 'angehalten')
    return {
      text: status.angehaltenSeit
        ? `Online-Stellen ist angehalten (seit ${datumUhr(status.angehaltenSeit, zeitzone)}) – neue Freigaben gehen erst danach online.`
        : 'Online-Stellen ist angehalten – neue Freigaben gehen erst danach online.',
      ton: 'warnung',
    };

  const gesehen = Date.parse(status.freigabeZeit ?? status.zeit);
  const frei = letzteFreigabe === null ? Number.NaN : Date.parse(letzteFreigabe);
  if (!Number.isNaN(frei) && frei > gesehen) {
    if (jetzt.getTime() - frei < WARTEN_MS)
      return { text: 'Wird gerade online gestellt …', ton: 'ruhig' };
    if (status.ergebnis !== 'abgebrochen') return nichtGemeldet;
  }

  if (status.ergebnis === 'abgebrochen')
    return {
      text: status.meldung
        ? `Online stellen gescheitert: ${status.meldung}`
        : 'Online stellen gescheitert',
      ton: 'warnung',
    };
  return {
    text: status.onlineSeit
      ? `Online seit ${datumUhr(status.onlineSeit, zeitzone)}`
      : 'Die Website ist online.',
    ton: 'ruhig',
  };
}
