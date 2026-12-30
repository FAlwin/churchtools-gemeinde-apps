import { useState } from 'react';
import { FensterKnopf } from '@ui/fenster/FensterKnopf';
import { Sheet } from '@ui/fenster/Sheet';
import { Segment } from '@ui/bedienung/Segment';
import { FehlerKasten } from '@ui/erweiterung/ErweiterungsSeite';
import { downloadFile } from '@ui/teilen/shareFile';
import { spanneLang } from '@shared/dienstplan/planBlatt';
import { gruppenName } from '@shared/dienstplan/plan';
import {
  csvDateiname,
  verfuegbarkeitCsv,
  type CsvForm,
} from '@shared/dienstplan/verfuegbarkeitCsv';
import { useCsvDaten, type CsvQuelle } from './useCsvDaten';
import styles from './CsvExportFenster.module.scss';

export interface CsvExportDaten extends CsvQuelle {
  /** Die gezeigten Spalten (Indizes in `plan.spalten`) – dieselben wie bei „Teilen“. */
  spalten: readonly number[];
}

/**
 * **„Als CSV exportieren“** (Scheibe Z3): Form und Dienstgruppe wählen, herunterladen. Regeln (auch, wann es keine Datei
 * gibt) in `shared/dienstplan/verfuegbarkeitCsv.ts`; geladen wird beim Öffnen für alle wählbaren Gruppen.
 */
export function CsvExportFenster({ onClose, ...quelle }: CsvExportDaten & { onClose: () => void }) {
  const { plan, gruppen } = quelle;
  const [form, setForm] = useState<CsvForm>('jeTermin');
  const [wahl, setWahl] = useState(gruppen.length === 1 ? String(gruppen[0].gruppe?.id) : '');
  const gruppe = gruppen.find((g) => String(g.gruppe?.id) === wahl);
  const csv = useCsvDaten({ ...quelle, gruppe });
  const { termine, laedt, sperre, tabelle } = csv;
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
        {sperre && <FehlerKasten fehler={sperre} onNochmal={csv.neuLaden} />}
        {tabelle && tabelle.personen.length === 0 && (
          <p className={styles.hinweis}>Diese Dienstgruppe hat keine Mitglieder.</p>
        )}
        {tabelle && csv.nurAbwesend && (
          <p className={styles.hinweis}>
            Diese Gruppe fragt nur nach Abwesenheiten: In der Datei steht „Kann nicht“ oder nichts.
          </p>
        )}
        {tabelle && csv.abwesenheitenFehlen && (
          <p className={styles.hinweis}>
            Du siehst nicht alle Abwesenheiten – eine leere Zelle kann auch „abwesend“ heißen.
          </p>
        )}
      </div>
    </Sheet>
  );
}
