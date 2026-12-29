import { fragtNurAbwesend } from '@shared/dienstplan/personenAntworten';
import { gruppenDerDienste } from '@shared/dienstplan/personenDaten';
import { rasterDienste } from '@shared/dienstplan/personenRaster';
import type { Plan, PlanGruppe } from '@shared/dienstplan/plan';
import {
  abwesenheitenFehlen,
  antwortTabelle,
  csvSpalten,
  csvSperre,
} from '@shared/dienstplan/verfuegbarkeitCsv';
import type { AntwortenLader } from './ladeAntworten';
import type { PersonenLader } from './ladePersonen';
import { nurAbwesendAus, useAbfrageRegeln, type AbfragenLader } from './useAbfrageRegeln';
import { usePersonenAntworten } from './usePersonenAntworten';
import { usePersonenDaten } from './usePersonenDaten';

export interface CsvQuelle {
  plan: Plan;
  /** Die gezeigten Dienstgruppen, die man planen darf – ganze Gruppen des Plans. */
  gruppen: readonly PlanGruppe[];
  heute: string;
  ladePersonen: PersonenLader;
  ladeAntworten: AntwortenLader;
  /** Die Art der Verfügbarkeits-Abfrage je Dienstgruppe – ist sie nicht lesbar, geht nichts. */
  ladeAbfragen?: AbfragenLader;
}

/**
 * **Die Antworten einer Dienstgruppe für CSV-Export und -Import** (Z3/Z4) – geladen beim Öffnen für alle wählbaren Gruppen, samt
 * dem Grund, wenn es nicht vollständig ging (`sperre`). Die Regeln stehen in `shared/dienstplan/verfuegbarkeitCsv.ts`.
 */
export function useCsvDaten(
  o: CsvQuelle & {
    /** Indizes in `plan.spalten`. */
    spalten: readonly number[];
    gruppe: PlanGruppe | undefined;
    /**
     * Woraus die Antworten gelesen werden, wenn nicht nur aus `gruppen`: Der Import schreibt in alle Ablagen der planbaren
     * Dienstgruppen und muss darum aus denselben lesen – sonst gälte ein neuerer Stand aus einer ausgeblendeten als „geändert“.
     */
    antwortenAus?: readonly number[];
  },
) {
  const { plan, gruppen, gruppe } = o;
  const termine = csvSpalten(plan, o.spalten);
  const ctGruppenVon = (g: PlanGruppe) =>
    gruppenDerDienste(rasterDienste(plan, termine, [g]).map((x) => x.zeile.dienst));
  const zeitraum = plan.spalten.length
    ? { von: plan.spalten[0].tag, bis: plan.spalten[plan.spalten.length - 1].tag }
    : null;
  const ids = gruppen.flatMap((g) => (g.gruppe ? [g.gruppe.id] : []));
  const personen = usePersonenDaten(
    o.ladePersonen,
    [...new Set(gruppen.flatMap(ctGruppenVon))],
    zeitraum,
  );
  const antw = usePersonenAntworten(o.ladeAntworten, o.antwortenAus ?? ids);
  const regeln = useAbfrageRegeln(o.ladeAbfragen, ids, o.heute);

  const gruppeId = gruppe?.gruppe?.id;
  const antworten = {
    ...antw.antworten,
    nurAbwesend: new Set([...(antw.antworten.nurAbwesend ?? []), ...nurAbwesendAus(regeln.regeln)]),
  };
  const ctGruppen = gruppe ? ctGruppenVon(gruppe) : [];

  const laedt = personen.laedt || antw.laedt || regeln.laedt;
  const ladeFehler = antw.fehler ?? antw.neuFehler ?? personen.fehler ?? personen.neuFehler;
  const sperre =
    laedt || gruppeId === undefined
      ? null
      : (ladeFehler ??
        (regeln.regeln.get(gruppeId) === 'unbekannt'
          ? { text: 'Die Art der Abfrage konnte nicht geladen werden.', nochmal: true }
          : csvSperre({ ctGruppen, daten: personen.daten, antworten, gruppeId })));
  const tabelle =
    gruppe && !laedt && !sperre
      ? antwortTabelle({ plan, spalten: termine, gruppe, daten: personen.daten, antworten })
      : null;

  return {
    /** `termine`: die Spalten ohne abgesagte. */
    termine,
    laedt,
    sperre,
    tabelle,
    antworten,
    daten: personen.daten,
    nurAbwesend: fragtNurAbwesend(antworten, gruppeId ?? null),
    abwesenheitenFehlen: abwesenheitenFehlen(personen.daten, ctGruppen),
    neuLaden: () => {
      personen.neuLaden();
      antw.neuLaden();
      regeln.neuLaden();
    },
  };
}
