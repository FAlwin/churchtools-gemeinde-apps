/**
 * **„Wichtige Termine zuerst planen“ – die Rechenregeln** (Z1-3, Alwin 16.12.2026, Entwurf `z1-zauberstab-regeln.html`,
 * Auswahl im Zauberstab-Fenster = Variante 4a). Das Format steht in `zauberRegeln.ts` (`VorrangRegel`); hier steht, welche
 * Stufe ein Termin hat und wie eine Wahl gespeichert wird. Gerechnet wird im Zauberstab (`vorschlagen`, Option `vorrang`).
 *
 * **Die Stufe eines Termins** (`vorrangStufe`): erst die **ausdrückliche Wahl** für diesen Termin, dann ein **Stichwort** im
 * Namen („zuerst“), sonst „normal“. **Ausgeschaltet (`an: false`) ist jeder Termin „normal“** – dann rechnet alles wie vorher.
 * Das Stichwort wird mit derselben Regel verglichen wie überall (`suchText`/`enthaelt`: ohne Rand, Groß/Klein egal).
 *
 * **Eine Wahl speichern** (`vorrangSetzen`): Gespeichert wird nur, was von dem abweicht, was **ohne** die Wahl gälte – ein
 * Stichwort-Treffer, den man auf „normal“ stellt, bleibt als „normal“ stehen (sonst käme er wieder); wählt man wieder, was
 * ohnehin gilt, fällt der Eintrag weg. Dabei räumt die Funktion Einträge auf, deren Tag mehr als 60 Tage zurückliegt (Termine
 * werden verschoben, darum nicht schon nach einem Tag).
 */
import { tageBis } from '../ct/datum';
import { enthaelt, suchText } from '../organigramm/ansichten';
import {
  MAX_WOERTER,
  WORT_MAX,
  WORT_MIN,
  type VorrangRegel,
  type VorrangStufe,
} from './zauberRegeln';

/** So lange bleibt ein Eintrag für einen vergangenen Termin stehen. */
export const VORRANG_AUFBEWAHREN_TAGE = 60;

/** Was von einem Termin gebraucht wird, um seine Stufe zu bestimmen. */
export interface VorrangTermin {
  id: number;
  name: string;
}

/** Trifft eines der Stichwörter den Namen? (Dieselbe Vergleichsregel wie die Suche im Organigramm.) */
export const stichwortTrifft = (woerter: readonly string[], name: string): boolean =>
  woerter.some((w) => enthaelt(name, suchText(w)));

/** Was für den Termin **ohne** ausdrückliche Wahl gälte: „zuerst“ bei einem Stichwort-Treffer, sonst „normal“. */
export const vorrangOhneWahl = (regel: VorrangRegel, name: string): 'zuerst' | 'normal' =>
  stichwortTrifft(regel.woerter, name) ? 'zuerst' : 'normal';

/** Die Stufe eines Termins: ausdrückliche Wahl vor Stichwort vor „normal“ – ausgeschaltet immer „normal“. */
export function vorrangStufe(regel: VorrangRegel, termin: VorrangTermin): VorrangStufe {
  if (!regel.an) return 'normal';
  return regel.termine[String(termin.id)]?.[1] ?? vorrangOhneWahl(regel, termin.name);
}

/** Die Reihenfolge der Stufen: kleiner kommt früher dran. */
export const VORRANG_RANG: Record<VorrangStufe, number> = { zuerst: 0, normal: 1, spaeter: 2 };

/**
 * Eine Wahl für **diesen einen Termin** setzen (und nur diesen) – gibt die neue Regel zurück, die alte bleibt unberührt.
 * `heute` (`JJJJ-MM-TT`) bestimmt, welche Einträge zu alt sind.
 */
export function vorrangSetzen(
  regel: VorrangRegel,
  termin: VorrangTermin & { tag: string },
  stufe: VorrangStufe,
  heute: string,
): VorrangRegel {
  const termine: VorrangRegel['termine'] = {};
  for (const [id, e] of Object.entries(regel.termine)) {
    if (tageBis(e[0], heute) > VORRANG_AUFBEWAHREN_TAGE) continue;
    termine[id] = e;
  }
  const schluessel = String(termin.id);
  if (stufe === vorrangOhneWahl(regel, termin.name)) delete termine[schluessel];
  else termine[schluessel] = [termin.tag, stufe];
  return { ...regel, termine };
}

export const FEHLER_WORT_KURZ = `Ein Stichwort braucht mindestens ${WORT_MIN} Zeichen.`;
export const FEHLER_WORT_LANG = `Ein Stichwort darf höchstens ${WORT_MAX} Zeichen haben.`;
export const FEHLER_WORT_DOPPELT = 'Dieses Stichwort steht schon in der Liste.';
export const FEHLER_WORT_ZU_VIELE = `Höchstens ${MAX_WOERTER} Stichwörter.`;

/** Ein Stichwort zur Liste nehmen – oder der Grund, warum nicht. Die Liste bleibt in der Reihenfolge des Eintragens. */
export function wortHinzufuegen(
  woerter: readonly string[],
  eingabe: string,
): { woerter: string[] } | { fehler: string } {
  const wort = eingabe.trim();
  if (wort.length < WORT_MIN) return { fehler: FEHLER_WORT_KURZ };
  if (wort.length > WORT_MAX) return { fehler: FEHLER_WORT_LANG };
  if (woerter.some((w) => suchText(w) === suchText(wort))) return { fehler: FEHLER_WORT_DOPPELT };
  if (woerter.length >= MAX_WOERTER) return { fehler: FEHLER_WORT_ZU_VIELE };
  return { woerter: [...woerter, wort] };
}
