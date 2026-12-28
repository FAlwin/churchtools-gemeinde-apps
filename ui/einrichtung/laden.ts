/** Was mehrere Einrichtungen zur Auswahl brauchen: die Status und die aktiven Gruppen der Gemeinde. */
import { statusAus, type StatusEintrag } from '@shared/ct/status';
import { ctAlleSeiten, ctDaten } from '../ct/verbindung';

export interface Gruppe {
  id: number;
  name: string;
}

export const ladeStatus = async (): Promise<StatusEintrag[]> =>
  statusAus(await ctDaten<unknown>('/statuses'));

export async function ladeGruppen(): Promise<Gruppe[]> {
  const roh = await ctAlleSeiten<{ id?: unknown; name?: unknown }>('/groups?group_status_ids[]=1');
  return roh
    .flatMap((g) =>
      typeof g.id === 'number' && typeof g.name === 'string' ? [{ id: g.id, name: g.name }] : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
