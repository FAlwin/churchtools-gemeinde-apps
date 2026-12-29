import { useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { Segment } from '@ui/bedienung/Segment';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { downloadFile } from '@ui/teilen/shareFile';
import { spanneLang } from '@shared/dienstplan/planBlatt';
import { fragtNurAbwesend } from '@shared/dienstplan/personenAntworten';
import { gruppenDerDienste } from '@shared/dienstplan/personenDaten';
import { rasterDienste } from '@shared/dienstplan/personenRaster';
import { gruppenName, type Plan, type PlanGruppe } from '@shared/dienstplan/plan';
import {
  abwesenheitenFehlen,
  antwortTabelle,
  csvDateiname,
  csvSpalten,
  csvSperre,
  verfuegbarkeitCsv,
  type CsvForm,
} from '@shared/dienstplan/verfuegbarkeitCsv';
import type { AntwortenLader } from './ladeAntworten';
import type { PersonenLader } from './ladePersonen';
import { nurAbwesendAus, useAbfrageRegeln, type AbfragenLader } from './useAbfrageRegeln';
import { usePersonenAntworten } from './usePersonenAntworten';
import { usePersonenDaten } from './usePersonenDaten';
import styles from './CsvExportFenster.module.scss';

export interface CsvExportDaten {
  plan: Plan;
  /** Die gezeigten Spalten (Indizes in `plan.spalten`) – dieselben wie bei „Teilen“. */
  spalten: readonly number[];
  /** Die gezeigten Dienstgruppen, die man planen darf – ganze Gruppen des Plans. */
  gruppen: readonly PlanGruppe[];
  heute: string;
  ladePersonen: PersonenLader;
  ladeAntworten: AntwortenLader;
  /** Die Art der Verfügbarkeits-Abfrage je Dienstgruppe – ist sie nicht lesbar, gibt es keine Datei. */
  ladeAbfragen?: AbfragenLader;
}

/**
 * **„Als CSV exportieren“** (Scheibe Z3): Form und Dienstgruppe wählen, herunterladen. Regeln (auch, wann es keine Datei
 * gibt) in `shared/dienstplan/verfuegbarkeitCsv.ts`; geladen wird beim Öffnen für alle wählbaren Gruppen.
 */
export function CsvExportFenster({
  plan,
  spalten,
  gruppen,
  heute,
  ladePersonen,
  ladeAntworten,
  ladeAbfragen,
  onClose,
}: CsvExportDaten & { onClose: () => void }) {
  const [form, setForm] = useState<CsvForm>('jeTermin');
  const [wahl, setWahl] = useState(gruppen.length === 1 ? String(gruppen[0].gruppe?.id) : '');

  const termine = csvSpalten(plan, spalten);
  const ctGruppenVon = (g: PlanGruppe) =>
    gruppenDerDienste(rasterDienste(plan, termine, [g]).map((x) => x.zeile.dienst));
  const zeitraum = plan.spalten.length
    ? { von: plan.spalten[0].tag, bis: plan.spalten[plan.spalten.length - 1].tag }
    : null;
  const ids = gruppen.flatMap((g) => (g.gruppe ? [g.gruppe.id] : []));
  const personen = usePersonenDaten(
    ladePersonen,
    [...new Set(gruppen.flatMap(ctGruppenVon))],
    zeitraum,
  );
  const antw = usePersonenAntworten(ladeAntworten, ids);
  const regeln = useAbfrageRegeln(ladeAbfragen, ids, heute);

  const gruppe = gruppen.find((g) => String(g.gruppe?.id) === wahl);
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
  const bereit = !!tabelle && tabelle.termine.length > 0 && tabelle.personen.length > 0;

  const herunterladen = () => {
    if (!gruppe || !tabelle) return;
    downloadFile(
      new Blob([verfuegbarkeitCsv(tabelle, form)], { type: 'text/csv;charset=utf-8' }),
      csvDateiname(gruppe, tabelle.termine),
    );
    onClose();
  };

  return (
    <Sheet
      title="Als CSV exportieren"
      onClose={onClose}
      knoepfe={
        <FensterKnopf disabled={!bereit} onClick={herunterladen}>
          Herunterladen
        </FensterKnopf>
      }
    >
      <div className={styles.inhalt}>
        <div className={styles.ueber}>Dienstgruppe</div>
        {gruppen.length > 1 ? (
          <Segment<string>
            className={styles.gruppen}
            ariaLabel="Dienstgruppe"
            value={wahl}
            options={gruppen.map((g) => ({
              value: String(g.gruppe?.id),
              label: gruppenName(g),
            }))}
            onChange={setWahl}
          />
        ) : (
          <p className={styles.wert}>{gruppen[0] && gruppenName(gruppen[0])}</p>
        )}
        <div className={styles.ueber}>Zeitraum</div>
        <p className={styles.wert}>
          {termine.length
            ? `${spanneLang(plan.spalten[termine[0]].tag, plan.spalten[termine[termine.length - 1]].tag)} · ${termine.length} ${termine.length === 1 ? 'Termin' : 'Termine'}`
            : 'Keine Termine'}
        </p>
        <div className={styles.ueber}>Form</div>
        <Segment<CsvForm>
          className={styles.form}
          ariaLabel="Form"
          value={form}
          options={[
            { value: 'jeTermin', label: 'Eine Spalte je Termin' },
            { value: 'jeZeile', label: 'Eine Zeile je Person und Termin' },
          ]}
          onChange={setForm}
        />
        {!gruppe && <p className={styles.hinweis}>Wähle eine Dienstgruppe.</p>}
        {gruppe && laedt && <p className={styles.hinweis}>Antworten werden geladen …</p>}
        {sperre && (
          <FehlerKasten
            fehler={sperre}
            onNochmal={() => {
              personen.neuLaden();
              antw.neuLaden();
              regeln.neuLaden();
            }}
          />
        )}
        {tabelle && tabelle.personen.length === 0 && (
          <p className={styles.hinweis}>Diese Dienstgruppe hat keine Mitglieder.</p>
        )}
        {tabelle && fragtNurAbwesend(antworten, gruppeId ?? null) && (
          <p className={styles.hinweis}>
            Diese Gruppe fragt nur nach Abwesenheiten: In der Datei steht „Kann nicht“ oder nichts.
          </p>
        )}
        {tabelle && abwesenheitenFehlen(personen.daten, ctGruppen) && (
          <p className={styles.hinweis}>
            Du siehst nicht alle Abwesenheiten – eine leere Zelle kann auch „abwesend“ heißen.
          </p>
        )}
      </div>
    </Sheet>
  );
}
