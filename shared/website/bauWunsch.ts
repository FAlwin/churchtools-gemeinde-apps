/**
 * **Der Wunsch der Leitung an den Bau-Dienst** (Bauplan Website W5-4b-2, E-W43): „Zurückschalten und anhalten“ und „Fortsetzen“ als
 * Knopf im Reiter „Freigaben“. Der Knopf **führt nichts selbst aus** – er schreibt EINEN Wert `website-bauwunsch` in die Kategorie
 * `baudienst-g<ID>`; der Dienst liest ihn bei jedem Lauf (≤ 3 Minuten), führt ihn aus und **quittiert** über seinen Status
 * (`wunschZeit`, `bauStatus.ts`). Hier stehen nur die reinen Regeln: Form des Werts, Lesen/Schreiben mit den vorhandenen
 * Bausteinen (`modulDaten.ts`) und `bauLage` – die EINE Rechnung für die Zeile im Reiter und den Zustand des Knopfes.
 *
 * **Der Wert** `{ art, fassung: 1, aktion, zeit }` – kein Name, keine Person (ChurchTools führt ohnehin, wer geändert hat).
 * Höchstens EINER: Der Knopf ersetzt den vorhandenen (PUT) statt einen zweiten anzulegen. Bei mehreren (Doppelanlage) gilt der mit
 * der kleinsten ID, wie überall; ein beschädigter Wert gilt als „kein Wunsch“ und wird beim nächsten Klick überschrieben.
 *
 * **Offen oder erledigt** (`wunschNeu`): Ein Wunsch ist offen, solange seine `zeit` **jünger** ist als `status.wunschZeit`. Beide
 * stammen aus derselben Uhr (die des Browsers, der geklickt hat – der Dienst übernimmt die Zeit unverändert), nie aus der des
 * Dienstes. Damit auch die Uhren **verschiedener** Browser den Vergleich nicht kippen, vergibt der Knopf nie eine Zeit, die nicht
 * später ist als die des vorigen Wunsches (`bauWunschSchreiben`): Ginge die Uhr einer Person nach, würde ihr Klick sonst für „schon
 * quittiert“ gehalten und nie ausgeführt.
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
import {
  VERALTET_MS,
  WARTEN_MS,
  datumUhr,
  statusZeile,
  zeitText,
  type BauStatus,
  type StatusZeile,
} from './bauStatus';

export const BAUWUNSCH_ART = 'website-bauwunsch';
export type WunschAktion = 'zurueckschalten' | 'fortsetzen';

export const bauWunschSchema = z.object({
  art: z.literal(BAUWUNSCH_ART),
  fassung: z.literal(1),
  aktion: z.enum(['zurueckschalten', 'fortsetzen']),
  zeit: zeitText,
});
export type BauWunsch = z.infer<typeof bauWunschSchema>;

/** Der gültige Wunsch – kleinste Wert-ID unter allen Werten dieser Art; ein beschädigter Wert zählt als „kein Wunsch“. */
export function bauWunschAusWerten(werte: readonly Wert[]): BauWunsch | null {
  const da = wertDerArt(werte, BAUWUNSCH_ART);
  if (!da) return null;
  const r = bauWunschSchema.safeParse(inhaltAus<unknown>(da, BAUWUNSCH_ART, 1));
  return r.success ? r.data : null;
}

/** Den Wunsch lesen – `null`, wenn keiner da ist. Ein Lesefehler wird geworfen. */
export async function bauWunschLesen(
  p: ModulPort,
  modul: number,
  kategorie: number,
): Promise<BauWunsch | null> {
  return bauWunschAusWerten(await werteLesen(p, modul, kategorie));
}

/**
 * **Ist der Wunsch noch nicht quittiert?** `quittiert` = `status.wunschZeit` (der Status, den der Dienst zuletzt geschrieben hat).
 * Die EINE Regel für den Dienst (`baudienst/src/wunsch.ts`) und die Oberfläche (`bauLage`).
 */
export function wunschNeu(wunsch: BauWunsch | null, quittiert: string | undefined): boolean {
  if (!wunsch) return false;
  if (quittiert === undefined) return true;
  return Date.parse(wunsch.zeit) > Date.parse(quittiert);
}

const VERWEIGERT = 'Dir fehlt das Recht, den Bau-Dienst anzuhalten oder fortzusetzen.';

/**
 * **Den Wunsch schreiben:** frisch lesen, den vorhandenen Wert ändern (kleinste ID, auch ein beschädigter) oder einen neuen anlegen,
 * **nachlesen** – ein `200` ist kein Beleg. Die `zeit` ist `jetzt`, aber nie früher als die des vorigen Wunsches + 1 ms (siehe oben).
 * Wirft bei jedem Fehler; ein Fehler ändert den bisherigen Wert nicht und löscht nichts.
 */
export async function bauWunschSchreiben(
  p: ModulPort,
  modul: number,
  kategorie: number,
  aktion: WunschAktion,
  jetzt: Date,
): Promise<BauWunsch> {
  const vorher = await werteLesen(p, modul, kategorie);
  const da = wertDerArt(vorher, BAUWUNSCH_ART);
  const alt = bauWunschAusWerten(vorher);
  const ms = Math.max(jetzt.getTime(), alt ? Date.parse(alt.zeit) + 1 : 0);
  const wunsch = bauWunschSchema.parse({
    art: BAUWUNSCH_ART,
    fassung: 1,
    aktion,
    zeit: new Date(ms).toISOString(),
  });
  const text = JSON.stringify(wunsch);
  if (da) await wertAendern(p, modul, kategorie, da.id, text, VERWEIGERT);
  else await wertAnlegen(p, modul, kategorie, text, VERWEIGERT);
  if (JSON.stringify(await bauWunschLesen(p, modul, kategorie)) !== text)
    throw p.fehler(502, 'ChurchTools hat den Wunsch an den Bau-Dienst nicht übernommen.');
  return wunsch;
}

/** Die Zeile im Reiter und, was der Knopf anbietet – `aktion: null` = kein Knopf. */
export interface BauLage {
  zeile: StatusZeile | null;
  aktion: WunschAktion | null;
}

const WUNSCH_WORT: Record<WunschAktion, string> = {
  zurueckschalten: 'Zurückschalten und anhalten',
  fortsetzen: 'Fortsetzen',
};

/**
 * **Was der Reiter „Freigaben“ über den Bau-Dienst sagt – und was der Knopf kann** (eine Rechnung für beides, nie zwei):
 * 1. **Kein Status** (kein Bau-Dienst, nie gelaufen, nicht lesbar) → keine Zeile, kein Knopf.
 * 2. **Ein offener Wunsch** (`wunschNeu`): „Wird angehalten …“ bzw. „Wird fortgesetzt …“ (ruhig); nach 15 Minuten ohne Quittung
 *    „Der Bau-Dienst hat den Wunsch noch nicht ausgeführt (seit 14.12., 10:02)“ in Warnfarbe. Kein Knopf, solange er offen ist.
 * 3. **Quittiert, aber nicht ausführbar** (`wunschMeldung` am Status, gehört zum jüngsten Wunsch, höchstens 24 Stunden alt):
 *    „Zurückschalten und anhalten ist nicht gelungen: …“ (Warnfarbe) – der Knopf bleibt.
 * 4. Sonst die Zeile aus `statusZeile`. Der Knopf: ist angehalten → „Fortsetzen“, sonst „Zurückschalten und anhalten“.
 *
 * Gerechnet wird `jetzt` ↔ `wunsch.zeit` und `wunsch.zeit` ↔ `status.wunschZeit` – alles Zeiten des Browsers.
 */
export function bauLage(
  status: BauStatus | null,
  wunsch: BauWunsch | null,
  jetzt: Date,
  letzteFreigabe: string | null,
  zeitzone: string,
): BauLage {
  if (!status) return { zeile: null, aktion: null };
  if (wunsch && wunschNeu(wunsch, status.wunschZeit)) {
    if (jetzt.getTime() - Date.parse(wunsch.zeit) > WARTEN_MS)
      return {
        zeile: {
          text: `Der Bau-Dienst hat den Wunsch noch nicht ausgeführt (seit ${datumUhr(wunsch.zeit, zeitzone)})`,
          ton: 'warnung',
        },
        aktion: null,
      };
    return {
      zeile: {
        text: wunsch.aktion === 'fortsetzen' ? 'Wird fortgesetzt …' : 'Wird angehalten …',
        ton: 'ruhig',
      },
      aktion: null,
    };
  }
  const aktion: WunschAktion = status.ergebnis === 'angehalten' ? 'fortsetzen' : 'zurueckschalten';
  if (
    wunsch &&
    status.wunschMeldung &&
    status.wunschZeit === wunsch.zeit &&
    jetzt.getTime() - Date.parse(wunsch.zeit) < VERALTET_MS
  )
    return {
      zeile: {
        text: `${WUNSCH_WORT[wunsch.aktion]} ist nicht gelungen: ${status.wunschMeldung}`,
        ton: 'warnung',
      },
      aktion,
    };
  return { zeile: statusZeile(status, jetzt, letzteFreigabe, zeitzone), aktion };
}
