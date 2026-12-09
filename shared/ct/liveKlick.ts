/**
 * **Ein Wechsel, wie ihn ein Klick in der Live-Ansicht schreibt** (A17-2a) – die eine Abfolge für die Live-Ansicht des
 * Dienstplaners UND die ProPresenter-Brücke (Bauplan A17: „Mitschalten schreibt den Wechsel genau wie ein Klick“). Vorher
 * stand sie nur in `schalten()` der `LiveAnsicht`; eine zweite Fassung in der Brücke hätte Zeitkonto und ± auseinanderlaufen
 * lassen.
 *
 * 1. Ziel schreiben (der Aufrufer liest danach nach – `liveSchreiben`).
 * 2. `wechselBeiKlick`: welche Wechsel in den Verlauf gehören, und ob der Wechsel nach der Fehlklick-Regel eine Fortsetzung ist.
 * 3. Wenn ja: die Restzeit über `addseconds` ausgleichen (zweites Schreiben) und den Ausgleich am Wechsel vermerken. Scheitert
 *    der Ausgleich, steht der Wechsel ohne ihn da – unsere Anzeige rechnet trotzdem richtig, nur CT-App und CT-Web zeigen
 *    vorerst die volle Dauer.
 *
 * Den Verlauf schreibt der Aufrufer (`neue`) – die Live-Ansicht über ihren Halter, die Brücke über `verlaufSchreiben`.
 */
import type { LiveGrund, LivePunkt, LiveStand, LiveZiel } from './liveAgenda';
import { wechselBeiKlick, type Wechsel } from './liveVerlauf';

export type LiveSchreiber = (
  ziel: LiveZiel,
) => Promise<{ ok: true; stand: LiveStand } | { ok: false; grund: LiveGrund }>;

export interface WechselLage {
  /** Der Verlauf, frisch gelesen (die Fehlklick-Regel braucht alle bisherigen Wechsel). */
  verlauf: readonly Wechsel[];
  /** Die Punkte, zu denen das Ziel gehört. */
  punkte: readonly LivePunkt[];
  /** Der Stand vor dem Klick (`null` = unbekannt). */
  vorher: LiveStand | null;
  /** Wirksame Zusatzzeit des verlassenen Punkts (`wirksamerStand`). */
  vorherZusatz: number;
}

export type WechselErgebnis =
  | { ok: false; grund: LiveGrund }
  | {
      ok: true;
      /** Der Stand nach dem Schreiben (nach einem Ausgleich der nachgelesene Stand danach). */
      stand: LiveStand;
      /** Was in den Verlauf gehört. */
      neue: Wechsel[];
      /** Wurde der Wechsel zur Fortsetzung (Fehlklick-Regel)? Dann dieser Wechsel – „Neu starten“ nimmt ihn zurück. */
      fehlklick: { zeit: number; stelle: number } | null;
    };

export async function wechselSchreiben(
  schreiben: LiveSchreiber,
  ziel: LiveZiel,
  l: WechselLage,
): Promise<WechselErgebnis> {
  const r = await schreiben(ziel);
  if (!r.ok) return r;
  const k = wechselBeiKlick(l.verlauf, l.punkte, l.vorher, l.vorherZusatz, r.stand);
  const f = k.fortsetzung;
  if (!f || r.stand.stelle === null || r.stand.seit === null) {
    return { ok: true, stand: r.stand, neue: k.neue, fehlklick: null };
  }
  const { stelle, seit } = r.stand;
  let stand = r.stand;
  let ausgeglichen = f.ausgleich === r.stand.zusatzSek;
  if (!ausgeglichen) {
    const r2 = await schreiben({ stelle, zusatzSek: f.ausgleich });
    if (r2.ok) {
      stand = r2.stand;
      ausgeglichen = true;
    }
  }
  const neue = ausgeglichen
    ? k.neue.map((w) =>
        w.zeit === seit && w.stelle === stelle ? { ...w, ausgleich: f.ausgleich } : w,
      )
    : k.neue;
  return { ok: true, stand, neue, fehlklick: { zeit: seit, stelle } };
}
