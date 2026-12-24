/**
 * **„So läuft es“** – was beim Klick passiert: wie lange eingezählt wird, was danach kommt, welche Signale man hört
 * und sieht und ob er beim Weiterblättern von selbst startet (Entwurf 4, 24.12.2026). Hier stehen nur die Regeln;
 * gespeichert wird je Gerät in `devicePrefs` (einmal für alle Lieder, dazu Abweichungen je Lied).
 */

/** Wählbare Längen des Einzählens in Takten; 0 = „Aus“. */
export const EINZAEHL_TAKTE = [0, 1, 2] as const;
export type EinzaehlTakte = (typeof EINZAEHL_TAKTE)[number];

export const SIGNALE = ['ton', 'puls', 'rand', 'zahl'] as const;
export type Signal = (typeof SIGNALE)[number];

export interface KlickLauf extends Record<Signal, boolean> {
  takte: EinzaehlTakte;
  /** Was nach dem Einzählen kommt. Bei „Aus“ ohne Wirkung, bleibt aber gemerkt. */
  danach: 'stille' | 'weiter';
  /** Beim Weiterblättern starten. */
  auto: boolean;
}

export const KLICK_LAUF_VORGABE: KlickLauf = {
  takte: 1,
  danach: 'stille',
  ton: false,
  puls: true,
  rand: false,
  zahl: true,
  auto: false,
};

/** Läuft der Takt nach dem Einzählen weiter? Ohne Einzählen immer – sonst passierte gar nichts. */
export function laeuftWeiter(l: KlickLauf): boolean {
  return l.takte === 0 || l.danach === 'weiter';
}

/** Merkt man von diesem Lauf überhaupt etwas? Die Zahl zählt nur, wenn eingezählt wird. */
export function istWahrnehmbar(l: KlickLauf): boolean {
  return l.ton || l.puls || l.rand || (l.zahl && l.takte > 0);
}

/** Ein Signal umschalten. Das letzte wirksame lässt sich nicht abschalten – dann bleibt alles, wie es ist. */
export function signalUmschalten(l: KlickLauf, s: Signal): KlickLauf {
  const neu = { ...l, [s]: !l[s] };
  return istWahrnehmbar(neu) ? neu : l;
}

/** Nach jeder anderen Änderung: Bleibt kein wirksames Signal übrig (nur „Zahl“ und Einzählen aus), kommt der Puls dazu. */
export function mitSignal(l: KlickLauf): KlickLauf {
  return istWahrnehmbar(l) ? l : { ...l, puls: true };
}

/** Aus dem Speicher lesen: Was fehlt oder Unsinn ist, fällt auf die Vorgabe zurück. */
export function klickLaufAus(roh: unknown): KlickLauf {
  const v = KLICK_LAUF_VORGABE;
  if (typeof roh !== 'object' || roh === null) return v;
  const r = roh as Record<string, unknown>;
  const an = (k: Signal | 'auto') => (typeof r[k] === 'boolean' ? r[k] : v[k]);
  return mitSignal({
    takte: EINZAEHL_TAKTE.find((t) => t === r.takte) ?? v.takte,
    danach: r.danach === 'weiter' ? 'weiter' : 'stille',
    ton: an('ton'),
    puls: an('puls'),
    rand: an('rand'),
    zahl: an('zahl'),
    auto: an('auto'),
  });
}

/** Beschriftung des Startknopfs, solange nichts läuft. */
export function startText(l: KlickLauf): string {
  if (l.takte === 0) return 'Los';
  return l.danach === 'weiter' ? 'Einzählen & los' : 'Einzählen';
}

const taktWort = (t: EinzaehlTakte) => (t === 1 ? '1 Takt' : `${t} Takte`);

/** Kurzwert der Zeile „Einzählen“. */
export function einzaehlKurz(l: KlickLauf): string {
  if (l.takte === 0) return 'Aus';
  return `${taktWort(l.takte)}, dann ${l.danach === 'weiter' ? 'weiter' : 'Stille'}`;
}

/** Der Satz unter der Auswahl. */
export function einzaehlSatz(l: KlickLauf): string {
  if (l.takte === 0) return 'Ohne Einzählen läuft der Takt gleich los.';
  return l.danach === 'weiter'
    ? 'Nach dem Einzählen läuft der Takt, bis du stoppst.'
    : 'Nach dem Einzählen hört alles auf, auch der Puls.';
}

export const einzaehlLaenge = (t: EinzaehlTakte) => (t === 0 ? 'Aus' : taktWort(t));

/**
 * **Was beim Liedwechsel mit dem Klick geschieht**, sobald kurz Ruhe ist. `lief`: Der alte Takt lief dauerhaft (nicht
 * im Einzählen). `vonHand`: Der Mensch hat geblättert – nicht das Öffnen, ein Neuaufbau der Seiten oder das Drehen.
 */
export function nachLiedwechsel(w: {
  von: number;
  nach: number;
  vonHand: boolean;
  gesperrt: boolean;
  lief: boolean;
  auto: boolean;
  spielbar: boolean;
}): 'starten' | 'weiter' | 'aus' {
  if (!w.spielbar) return 'aus';
  if (w.auto && w.vonHand && !w.gesperrt && w.nach > w.von) return 'starten';
  return w.lief ? 'weiter' : 'aus';
}
