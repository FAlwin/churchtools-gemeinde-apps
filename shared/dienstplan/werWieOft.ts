/**
 * **Wer wie oft** – die Zählung hinter der „Auswertung“ und dem Plan-Blatt (Bauplan E3-5, Entwurf v17):
 * wie oft jemand im sichtbaren Zeitraum eingeteilt ist – aus denselben Plätzen wie die Matrix (`plan.ts`), nur in den sichtbaren Spalten, Gruppen und Diensten.
 *
 * Gezählt wird jede Einteilung (zugesagt oder angefragt), Personen nach ID, Gäste nach Namen. Plätze mit
 * „Namen verbergen“ fehlen (man weiß nicht, wer es ist). Die Monatsauslastung aus ChurchTools
 * (`candidates`) kommt erst mit E4 – sie kostet je Termin 2,6 s und 508 KB (gemessen 07.10.2026).
 */
import { platzPerson } from './fokus';
import { gruppenName, type Plan, type PlanGruppe, type PlanPlatz, type PlanSpalte } from './plan';
import type { EntwurfSuche, PlatzEntwurfMin } from './platzNachEntwurf';

export interface Einsatz {
  spalte: PlanSpalte;
  dienst: string;
  /** ID des Dienstes – für die Tags der Personenliste (`tagsFuer`). */
  dienstId: number;
  /** ID der Dienstgruppe (`null` = „Weitere Dienste“) – in ihr liegt die Personenliste. */
  gruppeId: number | null;
  /** Name der Dienstgruppe (`gruppenName`) – „Je Person“ im Plan-Blatt zeigt ihn beim ganzen Plan. */
  gruppe: string;
  zugesagt: boolean;
  /** Nur ein Entwurf, noch nicht in ChurchTools – nur mit `entwurf` (Auswertung, Z6). */
  entwurf?: true;
}

export interface PersonEinsaetze {
  /** `null` bei einem Gast (nur ein Name). */
  personId: number | null;
  name: string;
  gast: boolean;
  einsaetze: Einsatz[];
  /** Die Dienste, die sie im Zeitraum macht, in der Reihenfolge der Matrix, ohne Doppelte. */
  dienste: string[];
}

/** Personen nach ID, Gäste nach Namen. */
export const personSchluessel = (p: { personId: number | null; name: string }): string =>
  p.personId !== null ? `p${p.personId}` : `g${p.name}`;

/**
 * Wer an diesem Platz zählt. Ein gültiger Entwurf zählt wie das, was er bewirken wird (Person: `platzPerson`, dieselbe Regel wie
 * Fokus und „Personen“; dazu Gäste, die dort nicht vorkommen); sonst gilt ChurchTools.
 */
function werAmPlatz(p: PlanPlatz, e: PlatzEntwurfMin) {
  if (e && !e.veraltet) {
    const ziel = e.entwurf.ziel;
    if (ziel.art === 'gast')
      return { personId: null, name: ziel.name, gast: true, zugesagt: false, entwurf: true };
    const wer = platzPerson(p, e);
    return wer
      ? { personId: wer.personId, name: wer.name, gast: false, zugesagt: false, entwurf: true }
      : null;
  }
  if (p.art === 'frei' || p.verborgen || !p.name) return null;
  return {
    personId: p.personId,
    name: p.name,
    gast: p.gast,
    zugesagt: p.art === 'zugesagt',
    entwurf: false,
  };
}

export function werWieOft(
  plan: Plan,
  o: {
    /** Indizes der sichtbaren Spalten. */
    spalten: number[];
    /** Die gezeigten Gruppen mit den gezeigten Diensten (`gezeigteGruppen`: Gruppen- und Dienstfilter). */
    gruppen: readonly PlanGruppe[];
    /** Entwürfe mitzählen (Auswertung). **Ohne** zählt nur ChurchTools – so rechnet das Plan-Blatt (PDF). */
    entwurf?: EntwurfSuche;
  },
): { personen: PersonEinsaetze[]; schnitt: number } {
  const nachSchluessel = new Map<string, PersonEinsaetze>();
  for (const g of o.gruppen) {
    for (const z of g.zeilen) {
      for (const i of o.spalten) {
        for (const p of z.zellen[i] ?? []) {
          const wer = werAmPlatz(p, o.entwurf?.(i, z, p) ?? null);
          if (!wer) continue;
          const schluessel = personSchluessel(wer);
          let eintrag = nachSchluessel.get(schluessel);
          if (!eintrag) {
            eintrag = {
              personId: wer.personId,
              name: wer.name,
              gast: wer.gast,
              einsaetze: [],
              dienste: [],
            };
            nachSchluessel.set(schluessel, eintrag);
          }
          eintrag.einsaetze.push({
            spalte: plan.spalten[i],
            dienst: z.dienst.name,
            dienstId: z.dienst.id,
            gruppeId: g.gruppe?.id ?? null,
            gruppe: gruppenName(g),
            zugesagt: wer.zugesagt,
            ...(wer.entwurf ? { entwurf: true as const } : {}),
          });
          if (!eintrag.dienste.includes(z.dienst.name)) eintrag.dienste.push(z.dienst.name);
        }
      }
    }
  }
  const personen = [...nachSchluessel.values()];
  // Spalten sind schon nach Zeit sortiert (`planAus`) – ihr Index ist die Zeitfolge.
  const zeit = (e: Einsatz) => plan.spalten.indexOf(e.spalte);
  for (const p of personen) p.einsaetze.sort((a, b) => zeit(a) - zeit(b));
  personen.sort(
    (a, b) => b.einsaetze.length - a.einsaetze.length || a.name.localeCompare(b.name, 'de'),
  );
  const summe = personen.reduce((n, p) => n + p.einsaetze.length, 0);
  return { personen, schnitt: personen.length ? summe / personen.length : 0 };
}
