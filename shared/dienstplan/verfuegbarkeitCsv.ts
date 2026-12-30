/**
 * **Die Antworten aus „Verfügbarkeit“ als CSV** (Scheibe Z3): für eine Dienstgruppe und die gezeigten Termine. Nur Rechnen –
 * geladen und heruntergeladen wird in `dienstplaner/src/CsvExportFenster.tsx`.
 *
 * Wer dabei ist und was in der Zelle steht, sagt `personenRaster` (die Ansicht „Personen“): Abwesenheit schlägt die Antwort,
 * bei „Nur abwesend“ gibt es keine Ja/Vielleicht, nicht sichtbare Antworten erscheinen nicht. Notizen kommen nicht mit.
 */
import { datumText, tagMonat, tagPunkt } from '../ct/datum';
import { csvText } from './csv';
import { antwortenSichtbar, fragtNurAbwesend, type PersonenAntworten } from './personenAntworten';
import { gruppenLage, type PersonenDaten } from './personenDaten';
import { personenRaster } from './personenRaster';
import { gruppenName, type Plan, type PlanGruppe, type PlanSpalte } from './plan';

/** Die Wörter in der Datei – auch für einen späteren Import. */
export const CSV_ANTWORT = { ja: 'Ja', vielleicht: 'Vielleicht', nein: 'Kann nicht' } as const;

/** Die Spaltenüberschriften in der Datei – auch für den Import. */
export const CSV_SPALTE = {
  name: 'Name',
  datum: 'Datum',
  uhrzeit: 'Uhrzeit',
  termin: 'Termin',
  antwort: 'Antwort',
} as const;

/** `jeTermin`: eine Zeile je Person, eine Spalte je Termin. `jeZeile`: eine Zeile je Person und Termin. */
export type CsvForm = 'jeTermin' | 'jeZeile';

export interface AntwortTabelle {
  termine: PlanSpalte[];
  /** Nach Name; `werte` in der Reihenfolge von `termine`, leer = keine Antwort. */
  personen: {
    personId: number;
    name: string;
    werte: string[];
    /** Termin-IDs mit einer Antwort, die für keinen Dienst der Person in dieser Gruppe gilt („nur bestimmte Dienste“): Der Wert ist leer. */
    andereDienste?: ReadonlySet<number>;
  }[];
}

/** Die gezeigten Spalten ohne abgesagte Termine – dort gibt es nichts zu beantworten. */
export const csvSpalten = (plan: Plan, spalten: readonly number[]): number[] =>
  spalten.filter((i) => plan.spalten[i] !== undefined && !plan.spalten[i].abgesagt);

export function antwortTabelle(o: {
  plan: Plan;
  spalten: readonly number[];
  /** Die ganze Dienstgruppe (alle Dienste). */
  gruppe: PlanGruppe;
  daten: PersonenDaten;
  antworten: PersonenAntworten;
}): AntwortTabelle {
  const spalten = csvSpalten(o.plan, o.spalten);
  const raster = personenRaster({
    plan: o.plan,
    spalten,
    gruppen: [o.gruppe],
    daten: o.daten,
    antworten: o.antworten,
  });
  // Nur die Leute der Gruppe (keine Gäste) – je Person einmal: Ja/Vielleicht zählt, wenn es für einen ihrer Dienste hier gilt.
  const personen = new Map<
    number,
    AntwortTabelle['personen'][number] & { andereDienste: Set<number> }
  >();
  for (const b of raster.blocks) {
    for (const r of b.zeilen) {
      if (!r.mitglied) continue;
      const da = personen.get(r.personId) ?? {
        personId: r.personId,
        name: r.name,
        werte: r.zellen.map(() => ''),
        andereDienste: new Set<number>(),
      };
      personen.set(r.personId, da);
      r.zellen.forEach((z, i) => {
        if (z.flaeche) da.werte[i] = CSV_ANTWORT[z.flaeche];
        else if (z.antwort) da.andereDienste.add(o.plan.spalten[spalten[i]].id);
      });
    }
  }
  for (const p of personen.values())
    spalten.forEach((s, i) => p.werte[i] && p.andereDienste.delete(o.plan.spalten[s].id));
  return {
    termine: spalten.map((i) => o.plan.spalten[i]),
    personen: [...personen.values()].sort(
      (a, b) => a.name.localeCompare(b.name, 'de') || a.personId - b.personId,
    ),
  };
}

/** Tag und Uhrzeit stehen in der Spalte schon in der Uhr der Gemeinde. */
export function verfuegbarkeitCsv(t: AntwortTabelle, form: CsvForm): string {
  if (form === 'jeTermin')
    return csvText([
      [CSV_SPALTE.name, ...t.termine.map((s) => `${datumText(s.tag)} ${s.uhrzeit} ${s.name}`)],
      ...t.personen.map((p) => [p.name, ...p.werte]),
    ]);
  return csvText([
    Object.values(CSV_SPALTE),
    ...t.personen.flatMap((p) =>
      t.termine.map((s, i) => [p.name, tagPunkt(s.tag), s.uhrzeit, s.name, p.werte[i]]),
    ),
  ]);
}

/** „Verfügbarkeit Musik 06.12.-31.12.2026.csv“ – ohne Zeichen, die in Dateinamen nicht gehen. */
export function csvDateiname(gruppe: PlanGruppe, termine: readonly PlanSpalte[]): string {
  const tage = termine.map((s) => s.tag).sort();
  const zeitraum = tage.length ? `${tagMonat(tage[0])}-${tagPunkt(tage[tage.length - 1])}` : '';
  const name = `Verfügbarkeit ${gruppenName(gruppe)} ${zeitraum}`
    // eslint-disable-next-line no-control-regex -- Steuerzeichen haben in einem Dateinamen nichts verloren
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${name}.csv`;
}

/**
 * **Warum es (noch) keine Datei gibt** – `null`, wenn alles für diese Gruppe gelesen ist. Lieber keine Datei als eine halbe:
 * eine leere Zelle hieße „keine Antwort“. Nicht sichtbare Abwesenheiten sperren nicht (das Fenster sagt es,
 * `abwesenheitenFehlen`).
 */
export function csvSperre(o: {
  ctGruppen: readonly number[];
  daten: PersonenDaten;
  antworten: PersonenAntworten;
  gruppeId: number;
}): { text: string; nochmal: boolean } | null {
  const staende = o.ctGruppen.map((id) => o.daten.get(id));
  const fehler = staende.find((s) => s?.art === 'fehler');
  if (fehler?.art === 'fehler') return { text: fehler.text, nochmal: fehler.nochmal };
  if (staende.some((s) => s === undefined))
    return { text: 'Die Mitglieder wurden nicht vollständig geladen.', nochmal: true };
  if (gruppenLage(o.daten, o.ctGruppen).mitgliederVerborgen)
    return { text: 'Du darfst nicht alle Mitglieder dieser Dienstgruppe sehen.', nochmal: false };
  if (!fragtNurAbwesend(o.antworten, o.gruppeId) && !antwortenSichtbar(o.antworten, o.gruppeId))
    return {
      text: 'Du kannst die Antworten dieser Dienstgruppe nicht sehen.',
      nochmal: false,
    };
  return null;
}

/** Sieht man die Abwesenheiten nicht (ganz oder teilweise)? Dann kann „leer“ auch „abwesend“ heißen. */
export const abwesenheitenFehlen = (daten: PersonenDaten, ctGruppen: readonly number[]): boolean =>
  gruppenLage(daten, ctGruppen).abwesenheit !== 'ok';
