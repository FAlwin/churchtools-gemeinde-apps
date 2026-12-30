import { useState } from 'react';
import { Icon } from '@ui/icons/icons';
import type { Option } from '@ui/bedienung/OptionWaehlen';
import { CsvExportFenster } from './CsvExportFenster';
import { CsvImportFenster } from './CsvImportFenster';
import type { CsvImportAnschluss } from './csvImportAnschluss';
import type { CsvQuelle } from './useCsvDaten';

/** Wie `CsvQuelle`, aber Plan und Anschlüsse dürfen noch fehlen. */
type Eingabe = Pick<CsvQuelle, 'gruppen' | 'heute' | 'ladeAbfragen'> & {
  /** Die gezeigten Spalten (Indizes in `plan.spalten`) – für den Export, dieselben wie bei „Teilen“. */
  spalten: readonly number[];
  plan: CsvQuelle['plan'] | null;
  ladePersonen?: CsvQuelle['ladePersonen'];
  ladeAntworten?: CsvQuelle['ladeAntworten'];
  /** Ohne gibt es „Aus CSV einlesen“ nicht. */
  einlesen?: CsvImportAnschluss;
};

/**
 * Die Einträge „Als CSV exportieren …“ und „Aus CSV einlesen …“ im ⋯-Menü von „Planen“ und ihre Fenster. Ohne Plan, Anschluss
 * oder eine Dienstgruppe, die man planen darf (`gruppen`), gibt es sie nicht.
 */
export function useCsv({ spalten, einlesen, ...o }: Eingabe) {
  const [offen, setOffen] = useState<'export' | 'import' | null>(null);
  const { plan, ladePersonen, ladeAntworten } = o;
  if (!plan || !ladePersonen || !ladeAntworten || o.gruppen.length === 0)
    return { eintraege: [], fenster: null };
  const quelle: CsvQuelle = { ...o, plan, ladePersonen, ladeAntworten };
  const zu = () => setOffen(null);
  const eintraege: Option[] = [
    {
      label: 'Als CSV exportieren …',
      symbol: <Icon name="download" size={16} />,
      gesperrt: spalten.length === 0,
      onClick: () => setOffen('export'),
    },
    ...(einlesen
      ? [
          {
            label: 'Aus CSV einlesen …',
            symbol: <Icon name="hochladen" size={16} />,
            gesperrt: plan.spalten.length === 0,
            onClick: () => setOffen('import'),
          },
        ]
      : []),
  ];
  const fenster =
    offen === 'export' ? (
      <CsvExportFenster {...quelle} spalten={spalten} onClose={zu} />
    ) : offen === 'import' && einlesen ? (
      <CsvImportFenster {...quelle} anschluss={einlesen} onClose={zu} />
    ) : null;
  return { eintraege, fenster };
}
