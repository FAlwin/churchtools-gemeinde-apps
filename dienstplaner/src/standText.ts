import type { PlanSpalte, TerminStand } from '@shared/dienstplan/plan';

/**
 * „N frei“ eines Termins – über die gezeigten Gruppen (`terminStand`, **mit gültigen Entwürfen**: sie sind ja blau gestrichelt
 * zu sehen); „—“, wo keine davon einen Dienst hat.
 */
export function standText(
  s: PlanSpalte,
  stand: TerminStand | null,
): { text: string; offen: boolean } {
  if (s.abgesagt) return { text: 'abgesagt', offen: false };
  if (!stand) return { text: '—', offen: false };
  return stand.frei > 0
    ? { text: `${stand.frei} frei`, offen: true }
    : { text: 'alles besetzt', offen: false };
}
