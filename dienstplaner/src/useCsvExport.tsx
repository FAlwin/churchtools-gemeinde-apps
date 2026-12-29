import { useState } from 'react';
import { Icon } from '@ui/icons/icons';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import { CsvExportFenster, type CsvExportDaten } from './CsvExportFenster';

/** Wie `CsvExportDaten`, aber Plan und Anschlüsse dürfen noch fehlen. */
type Eingabe = Pick<CsvExportDaten, 'spalten' | 'gruppen' | 'heute' | 'ladeAbfragen'> & {
  plan: CsvExportDaten['plan'] | null;
  ladePersonen?: CsvExportDaten['ladePersonen'];
  ladeAntworten?: CsvExportDaten['ladeAntworten'];
};

/**
 * Der Eintrag „Als CSV exportieren …“ im ⋯-Menü von „Planen“ und sein Fenster. Ohne Plan, Anschluss oder eine
 * Dienstgruppe, die man planen darf (`gruppen`), gibt es den Eintrag nicht.
 */
export function useCsvExport(o: Eingabe) {
  const [offen, setOffen] = useState(false);
  const { plan, ladePersonen, ladeAntworten } = o;
  const da = !!plan && !!ladePersonen && !!ladeAntworten && o.gruppen.length > 0;
  const eintraege: Option[] = da
    ? [
        {
          label: 'Als CSV exportieren …',
          symbol: <Icon name="download" size={16} />,
          gesperrt: o.spalten.length === 0,
          onClick: () => setOffen(true),
        },
      ]
    : [];
  const fenster =
    offen && da ? (
      <CsvExportFenster
        {...o}
        plan={plan}
        ladePersonen={ladePersonen}
        ladeAntworten={ladeAntworten}
        onClose={() => setOffen(false)}
      />
    ) : null;
  return { eintraege, fenster };
}
