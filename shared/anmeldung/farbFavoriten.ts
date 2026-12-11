/**
 * **Lieblingsfarben fürs ganze Team** (B3, E92 d): Im Design der Anmeldung merkt ein Stern die Farbe der gewählten
 * Rolle dauerhaft – für alle, die Veranstaltungen gestalten. Gemerkte Farben stehen in „Deine Farben“ vorn.
 *
 * - **Ablage:** EIN Wert `{art, fassung, farben}` (höchstens `MAX_FAVORITEN` Farben, `#rrggbb` klein) in der
 *   **vorhandenen** Kategorie der Vorlagen (`VORLAGEN_KATEGORIE`, A5) – keine neue Kategorie, keine neuen Rechte. Die
 *   Vorlagen-Liste überspringt diesen Wert (anderes `art`), und das Lesen der Farben überspringt Vorlagen.
 * - **Lesen:** `nichtLesbar` (Kategorie fehlt oder kein Recht) heißt nur „keine Favoriten“. Kaputter oder fremder
 *   Inhalt wird übersprungen. Netz, Drosselung (429) und 5xx WERFEN – vorübergehend ist nicht „keine Favoriten“.
 * - **Umschalten:** frisch lesen → ändern → schreiben → nachlesen, nie aus einem alten Stand (zwei Personen
 *   gleichzeitig). Steht die Farbe danach nicht so da wie gewollt, wird geworfen. Ist die Liste voll, wird nichts still
 *   verworfen, sondern geworfen. Eine leere Liste wird nie geschrieben, weil das Lesen scheiterte – das Lesen wirft dann
 *   vorher.
 */
import {
  inhaltAus,
  kategorieSuchen,
  wertAendern,
  wertAnlegen,
  werteLesen,
  type ModulPort,
  type Wert,
} from '../ct/modulDaten';
import { MAX_EIGENE_FARBEN } from './gestaltung';
import { VORLAGEN_KATEGORIE } from './vorlagenAblage';

const ART = 'anmeldungen-farben';
const FASSUNG = 1;
const HEX = /^#[0-9a-f]{6}$/;

/** Wie viele Lieblingsfarben es höchstens gibt (dieselbe Zahl wie die Farben einer Sitzung). */
export const MAX_FAVORITEN = MAX_EIGENE_FARBEN;

/** Die Meldung, wenn die Liste voll ist – nichts wird still verworfen. */
export const FARBEN_VOLL = `Höchstens ${MAX_FAVORITEN} Lieblingsfarben – erst eine entfernen.`;

interface Ablage {
  art: typeof ART;
  fassung: typeof FASSUNG;
  farben: string[];
}

/** Eine Farbe als `#rrggbb` in Kleinschreibung – `null`, wenn sie keine ist. */
export function farbeSauber(hex: string): string | null {
  const h = hex.trim().toLowerCase();
  return HEX.test(h) ? h : null;
}

/** Die Farben aus einem Wert – `null`, wenn er nicht von uns ist oder etwas darin nicht passt (dann zählt er nicht). */
export function farbenAusWert(w: Wert): string[] | null {
  const a = inhaltAus<Partial<Record<keyof Ablage, unknown>>>(w, ART, FASSUNG);
  if (!a || !Array.isArray(a.farben) || a.farben.length > MAX_FAVORITEN) return null;
  const farben: string[] = [];
  for (const f of a.farben as unknown[]) {
    if (typeof f !== 'string' || f !== f.toLowerCase() || !HEX.test(f)) return null;
    if (!farben.includes(f)) farben.push(f);
  }
  return farben;
}

/** Der Wert als Text für die Ablage. */
export function farbenWert(farben: readonly string[]): string {
  return JSON.stringify({ art: ART, fassung: FASSUNG, farben: [...farben] } satisfies Ablage);
}

/** Unser Wert – bei mehreren (zwei gleichzeitige erste Schreibvorgänge) der älteste. */
function unserWert(werte: readonly Wert[]): { wert: Wert; farben: string[] } | null {
  for (const w of [...werte].sort((a, b) => a.id - b.id)) {
    const farben = farbenAusWert(w);
    if (farben) return { wert: w, farben };
  }
  return null;
}

/**
 * - `gelesen`: die Lieblingsfarben (leer, wenn es noch keine gibt),
 * - `nichtLesbar`: kein Recht oder die Kategorie ist nicht zu sehen. Für die Anzeige dasselbe wie „keine“.
 *
 * Alles andere (Netz, Drosselung, 5xx) wirft.
 */
export type FarbenGelesen = { art: 'gelesen'; farben: string[] } | { art: 'nichtLesbar' };

export async function farbenLesen(p: ModulPort, modul: number): Promise<FarbenGelesen> {
  try {
    const kategorie = await kategorieSuchen(p, modul, VORLAGEN_KATEGORIE.kuerzel);
    if (kategorie === null) return { art: 'nichtLesbar' };
    return {
      art: 'gelesen',
      farben: unserWert(await werteLesen(p, modul, kategorie))?.farben ?? [],
    };
  } catch (e) {
    if (p.istKeinRecht(e)) return { art: 'nichtLesbar' };
    throw e;
  }
}

/**
 * **Eine Farbe merken oder nicht mehr merken** – frisch gelesen, geändert, geschrieben und nachgelesen. Liefert die
 * Liste, wie sie danach in ChurchTools steht (neu gemerkte Farben vorn). Schon so, wie gewollt: nichts wird geschrieben.
 *
 * Die Kategorie legt hier niemand an (das macht A5 für Admins): Fehlt sie oder ist sie nicht zu sehen, wirft es 403 mit
 * `verweigert`. Voll: 422 mit `FARBEN_VOLL`, ohne zu schreiben. Steht die Farbe nach dem Schreiben nicht so da: 502.
 */
export async function farbeUmschalten(
  p: ModulPort,
  modul: number,
  hex: string,
  merken: boolean,
  verweigert: string,
): Promise<string[]> {
  const farbe = farbeSauber(hex);
  if (!farbe) throw p.fehler(422, 'Das ist keine gültige Farbe.');
  const kategorie = await kategorieSuchen(p, modul, VORLAGEN_KATEGORIE.kuerzel);
  if (kategorie === null) throw p.fehler(403, verweigert);
  const da = unserWert(await werteLesen(p, modul, kategorie));
  const jetzt = da?.farben ?? [];
  if (jetzt.includes(farbe) === merken) return jetzt;
  if (merken && jetzt.length >= MAX_FAVORITEN) throw p.fehler(422, FARBEN_VOLL);
  const neu = merken ? [farbe, ...jetzt] : jetzt.filter((f) => f !== farbe);
  const text = farbenWert(neu);
  if (da) await wertAendern(p, modul, kategorie, da.wert.id, text, verweigert);
  else await wertAnlegen(p, modul, kategorie, text, verweigert);
  const nachher = unserWert(await werteLesen(p, modul, kategorie))?.farben ?? [];
  if (nachher.includes(farbe) !== merken)
    throw p.fehler(
      502,
      'ChurchTools hat die Lieblingsfarbe nicht übernommen. Bitte noch einmal versuchen.',
    );
  return nachher;
}
