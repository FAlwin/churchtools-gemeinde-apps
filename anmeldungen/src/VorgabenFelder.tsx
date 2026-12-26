import {
  stammName,
  type NeuePersonVorgaben,
  type Stammdaten,
  type Stammdatum,
} from '@shared/anmeldung/vorbereiten';
import f from './Formular.module.scss';

/** Status, Standort und Bereich für neue Personen – im Einrichtungsassistenten und in den Einstellungen der Gemeinde. */
export function VorgabenFelder({
  daten,
  wahl,
  onWahl,
}: {
  daten: Stammdaten;
  wahl: Partial<NeuePersonVorgaben>;
  onWahl: (w: Partial<NeuePersonVorgaben>) => void;
}) {
  const auswahl = (titel: string, feld: keyof NeuePersonVorgaben, liste: Stammdatum[]) => (
    <label className={f.feld}>
      <span>{titel}</span>
      <select
        className={f.eingabe}
        value={wahl[feld] ?? ''}
        onChange={(e) =>
          onWahl({ ...wahl, [feld]: e.target.value === '' ? undefined : Number(e.target.value) })
        }
      >
        <option value="">Bitte wählen …</option>
        {liste.map((x) => (
          <option key={x.id} value={x.id}>
            {stammName(x)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {auswahl(
        'Status',
        'statusId',
        daten.status.filter((x) => !x.isMember),
      )}
      {auswahl('Standort', 'campusId', daten.standorte)}
      {auswahl('Bereich', 'departmentId', daten.bereiche)}
    </>
  );
}
