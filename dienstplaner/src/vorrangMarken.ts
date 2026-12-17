/**
 * **„zuerst“ / „später“ im Kopf eines Termins** (Z1-3) – EINE Stelle für Matrix, „Personen“ und die Handy-Ansicht: dieselbe
 * Regel (`vorrangStufe`), dieselben Worte. Gerechnet wird nicht hier.
 *
 * Nur für Dienstgruppen, die man planen darf (`darfPlanen`), die die Regel an haben, und nur an Terminen ab heute. Ohne
 * Regel steht nichts da. Es zählen nur die **gezeigten** Dienstgruppen (Filter). Zeigt der Plan genau **eine** planbare Dienstgruppe, steht nur „zuerst“ bzw. „später“ – sonst mit
 * den Gruppen („zuerst: Technik, Musik“); lange Texte kürzt die Darstellung und trägt sie ganz im `title`.
 */
import { gruppenName, type Plan, type PlanGruppe } from '@shared/dienstplan/plan';
import { vorrangStufe } from '@shared/dienstplan/vorrang';
import type { VorrangRegel } from '@shared/dienstplan/zauberRegeln';
import { darfPlanen, type VorrangMarke } from './planSicht';

const WORT = { zuerst: 'zuerst', spaeter: 'später' } as const;
const TITEL = {
  zuerst: 'Wird beim automatischen Planen zuerst gefüllt',
  spaeter: 'Wird beim automatischen Planen zuletzt gefüllt',
} as const;

export function vorrangMarken(
  plan: Plan | null,
  spalte: number,
  gruppen: readonly PlanGruppe[],
  heute: string,
  regel: (gruppeId: number) => VorrangRegel | undefined,
): VorrangMarke[] {
  const s = plan?.spalten[spalte];
  if (!plan || !s || s.tag < heute) return [];
  // Die planbaren unter den gezeigten Dienstgruppen (an irgendeinem Termin) – bestimmen, ob Namen nötig sind.
  const planbar = gruppen.filter((g) =>
    g.zeilen.some((z) => plan.spalten.some((x) => darfPlanen(z, x))),
  );
  const mitNamen = planbar.length > 1;
  const je: Record<'zuerst' | 'spaeter', string[]> = { zuerst: [], spaeter: [] };
  for (const g of planbar) {
    const gid = g.gruppe?.id;
    const r = gid === undefined ? undefined : regel(gid);
    if (!r || !g.zeilen.some((z) => darfPlanen(z, s))) continue;
    const stufe = vorrangStufe(r, { id: s.id, name: s.name });
    if (stufe !== 'normal') je[stufe].push(gruppenName(g));
  }
  return (['zuerst', 'spaeter'] as const).flatMap((stufe) => {
    const namen = je[stufe];
    if (namen.length === 0) return [];
    const mit = mitNamen ? `: ${namen.join(', ')}` : '';
    return [{ stufe, text: `${WORT[stufe]}${mit}`, titel: `${TITEL[stufe]}${mit}` }];
  });
}
