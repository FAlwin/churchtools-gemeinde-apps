/**
 * **Die Worte zum Ziel je Person** (Z1-1) – eine Stelle für „Personen“, „Wer kann?“, das Zauberstab-Fenster und die
 * Einstellungen. Gerechnet wird nicht hier (`shared/dienstplan/zauberRegeln.ts`).
 */
import type {
  Blocklaenge,
  ZielBlock,
  ZielGrenzen,
  ZielRegel,
  Zaehlart,
} from '@shared/dienstplan/zauberRegeln';

/** „1 Diensttag“, „2 Diensttage“ bzw. „1 Dienst“, „2 Dienste“. */
export const einsatzWort = (n: number, zaehlen: Zaehlart): string =>
  zaehlen === 'tag' ? (n === 1 ? 'Diensttag' : 'Diensttage') : n === 1 ? 'Dienst' : 'Dienste';

/** Was für die Person gilt, als Text: „mindestens 2“, „höchstens 3“, „2 bis 3“, „genau 2“, „nie“, „kein Ziel“. */
export function zielBereichText(g: ZielGrenzen): string {
  if (g.max === 0) return 'nie';
  if (g.max !== null && g.max === g.min) return `genau ${g.min}`;
  if (g.max !== null && g.min > 0) return `${g.min} bis ${g.max}`;
  if (g.max !== null) return `höchstens ${g.max}`;
  if (g.min > 0) return `mindestens ${g.min}`;
  return 'kein Ziel';
}

/** Der Hinweis am Zähler: „Oktober bis Dezember 2026: 1 Diensttag, Ziel mindestens 2“. */
export const zielTitel = (
  block: Pick<ZielBlock, 'titel'>,
  zahl: number,
  zaehlen: Zaehlart,
  g: ZielGrenzen,
): string => `${block.titel}: ${zahl} ${einsatzWort(zahl, zaehlen)}, Ziel ${zielBereichText(g)}`;

export const NICHT_VOLLSTAENDIG = (block: Pick<ZielBlock, 'name'>): string =>
  `Einsätze ${block.name} nicht vollständig geladen`;

const JE: Record<Blocklaenge, string> = {
  1: 'je Monat',
  2: 'alle zwei Monate',
  3: 'je Quartal',
  6: 'je Halbjahr',
};

/** Die Regel der Gruppe in einem Satz – das Band im Zauberstab-Fenster: „Ziel 1–3 Diensttage je Quartal“. */
export function regelSatz(r: ZielRegel): string {
  const bereich =
    r.max === null
      ? r.min > 0
        ? `mindestens ${r.min}`
        : 'ohne Grenzen'
      : r.min > 0
        ? `${r.min}–${r.max}`
        : `höchstens ${r.max}`;
  const wort = einsatzWort(r.max ?? Math.max(r.min, 2), r.zaehlen);
  return `Ziel ${bereich} ${wort} ${JE[r.monate]}`;
}

/** Die Wahl des Zeitraums mit den Blöcken als Klartext (Einstellungen). */
export const BLOCK_WAHL: { wert: Blocklaenge; label: string; bloecke: string }[] = [
  { wert: 1, label: '1 Monat', bloecke: 'Jeder Monat für sich.' },
  { wert: 2, label: '2 Monate', bloecke: 'Jan–Feb, Mär–Apr, Mai–Jun, Jul–Aug, Sep–Okt, Nov–Dez.' },
  { wert: 3, label: '3 Monate', bloecke: 'Jan–Mär, Apr–Jun, Jul–Sep, Okt–Dez.' },
  { wert: 6, label: '6 Monate', bloecke: 'Jan–Jun, Jul–Dez.' },
];
