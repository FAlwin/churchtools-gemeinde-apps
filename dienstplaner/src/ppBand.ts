/**
 * **Wer, wo und wie oft – die Regeln des Bandes „In ProPresenter aktualisieren“** (A17-3). Das Band selbst steht in
 * `ProPresenterBand.tsx`, eingehängt wird es in `TerminAblauf.tsx` (Termin-Ansicht und „Live“).
 */

/** Wer den Auftrag geben darf (und das Band überhaupt sieht): Planer und wer die Live-Agenda steuern darf (Bauplan A17-3). */
export const darfPpAuftrag = (planer: boolean, steuern: boolean): boolean => planer || steuern;

/**
 * **Liest das Band über dem Ablauf?** Nur in der Termin-Ansicht (nie in einer Spalte der Matrix – dort fragte sonst jede Spalte
 * nach), nur mit Ablauf und nicht, solange „Live“ offen ist (dort steht das Band selbst, sonst fragten zwei).
 */
export const ppBandUeberAblauf = (
  darf: boolean,
  o: { schmal: boolean; liveOffen: boolean; mitAblauf: boolean },
): boolean => darf && !o.schmal && !o.liveOffen && o.mitAblauf;

/** Solange ein Auftrag unterwegs ist, schneller nachsehen – die Brücke quittiert in Sekunden. */
export const BAND_TAKT_UNTERWEGS_MS = 5_000;

/** So oft liest das Band: in „Live“ öfter, über dem Ablauf seltener (die Brücke meldet sich höchstens alle 2 Minuten). */
export const LIVE_BAND_TAKT_MS = 10_000;
export const TERMIN_BAND_TAKT_MS = 30_000;
