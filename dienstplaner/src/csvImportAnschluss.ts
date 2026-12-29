/**
 * **Der CSV-Import am echten ChurchTools** (Scheibe Z4): sucht die Ablagen „Antworten …“ der planbaren Dienstgruppen und reicht
 * sie dem Schreibkern (`shared/dienstplan/csvImportSchreiben.ts`, dort alle Regeln). Wie bei `ladeAntworten` gilt „sehen“ zum
 * Lesen, geschrieben wird nur, wo die Ablage `bereit` ist.
 */
import type { Lauf } from '@shared/ct/lauf';
import type { Dienstgruppe } from '@shared/ct/dienstgruppen';
import { kategorienLesen } from '@shared/ct/modulDaten';
import {
  importSchreiben,
  type ImportAuftrag,
  type ImportErgebnis,
} from '@shared/dienstplan/csvImportSchreiben';
import { modulRechteAus, type SchubladenStand } from '@shared/dienstplan/entwuerfe';
import { heuteImKalender } from '@shared/ct/zeit';
import { abwesenheitPort } from '@ui/ct/abwesenheitPort';
import { modulId, port } from './ladeEntwuerfe';
import { antwortenAblage, antwortenAblageStand } from './ladeVerfuegbarkeit';
import { MODUL_KUERZEL } from './start';

/** Was das Fenster braucht – `Planen` bekommt es von der App. */
export interface CsvImportAnschluss {
  /** Alle planbaren Dienstgruppen, auch die gerade ausgeblendeten. */
  gruppenIds: readonly number[];
  /** `churchservice: manage absent`. */
  darfAbwesenheiten: boolean;
  /** Darf man in die Ablage dieser Dienstgruppe schreiben? Wirft bei Lesefehlern. */
  ablageStand: (gruppe: Pick<Dienstgruppe, 'id' | 'name'>) => Promise<SchubladenStand>;
  /** Wirft nur, wenn schon Rechte oder Ablagen nicht lesbar sind – dann ist nichts geschrieben. */
  schreiben: (
    gruppeId: number,
    auftraege: readonly ImportAuftrag[],
    lauf: Lauf,
  ) => Promise<ImportErgebnis[]>;
}

export function ctCsvImport(o: {
  gruppen: readonly Dienstgruppe[];
  darfAbwesenheiten: boolean;
  zeitzone: string;
  /** Es könnte etwas geschrieben sein – auch nach einem Fehler oder wenn das Fenster schon weg ist. */
  onGeschrieben: () => void;
}): CsvImportAnschluss {
  return {
    gruppenIds: o.gruppen.map((g) => g.id),
    darfAbwesenheiten: o.darfAbwesenheiten,
    ablageStand: antwortenAblageStand,
    async schreiben(gruppeId, auftraege, lauf) {
      const { modul, rechte, kategorien } = await lauf.lesen(async () => {
        const nr = await modulId();
        const [roh, liste] = await Promise.all([
          port.daten<Record<string, unknown> | null>('/permissions/global'),
          kategorienLesen(port, nr),
        ]);
        return { modul: nr, rechte: modulRechteAus(roh?.[MODUL_KUERZEL]), kategorien: liste };
      });
      const ablagen = o.gruppen.flatMap((g) => {
        const { kategorie, stand } = antwortenAblage(rechte, kategorien, g);
        return kategorie !== null && stand !== 'fehlt' ? [{ id: g.id, kategorie, stand }] : [];
      });
      try {
        return await importSchreiben(
          {
            p: port,
            abwesenheiten: abwesenheitPort,
            modul,
            lesbar: ablagen.map((a) => a.kategorie),
            bereit: ablagen.filter((a) => a.stand === 'bereit').map((a) => a.kategorie),
            ziel: ablagen.find((a) => a.id === gruppeId)?.kategorie ?? null,
            zeitzone: o.zeitzone,
            heute: heuteImKalender(),
            lauf,
          },
          auftraege,
        );
      } finally {
        o.onGeschrieben();
      }
    },
  };
}
