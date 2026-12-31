/**
 * **Die acht Farben der Gruppen** (H4) – die EINE Stelle. Gespeichert wird nur die Nummer (0–7); die Reihenfolge hier
 * ist Teil der gespeicherten Daten und darf sich nicht ändern. Werte aus der ChurchTools-Palette.
 */
import { TAILWIND_500 } from '@shared/organigramm/farbe';

const FARBEN = [
  { name: 'Blau', wert: TAILWIND_500.blue },
  { name: 'Orange', wert: TAILWIND_500.orange },
  { name: 'Grün', wert: TAILWIND_500.green },
  { name: 'Rot', wert: TAILWIND_500.red },
  { name: 'Türkis', wert: TAILWIND_500.cyan },
  { name: 'Gelb', wert: TAILWIND_500.yellow },
  { name: 'Rosa', wert: TAILWIND_500.pink },
  { name: 'Grau', wert: TAILWIND_500.slate },
];

export const GRUPPEN_FARBEN: readonly { name: string; wert: string }[] = FARBEN;

export const gruppenFarbeAus = (nr: number) => FARBEN[nr % FARBEN.length] ?? FARBEN[0];
