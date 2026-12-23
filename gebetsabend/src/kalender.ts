/** `/calendars` – nur, was die angemeldete Person sehen darf (G0-4). Unbrauchbare Einträge fallen weg. */
import { ctDaten } from '@ui/ct/verbindung';

export interface Kalender {
  id: number;
  name: string;
}

export function kalenderAus(roh: unknown): Kalender[] {
  return (Array.isArray(roh) ? roh : []).flatMap((k: { id?: unknown; name?: unknown }) =>
    typeof k?.id === 'number' && typeof k.name === 'string' ? [{ id: k.id, name: k.name }] : [],
  );
}

export const ladeKalender = async (): Promise<Kalender[]> =>
  kalenderAus(await ctDaten<unknown>('/calendars'));
