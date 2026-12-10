import type { Reiter } from '@ui/bedienung/ReiterLeiste';
import {
  adresseFuer as adresseVon,
  reiterAusAdresse as ausAdresse,
} from '@ui/bedienung/reiterAdresse';

/**
 * Die Reiter der Startseite (Paket A3, Fund 8): Start · Veranstaltungen · Nachweise. „Einstellungen“ hängt der Rahmen
 * selbst als letzten Reiter an (R13). „Nachweise“ gibt es nur, wo die Person den Einstieg zu den Nachweisen hat.
 */
export type ReiterId = 'start' | 'veranstaltungen' | 'nachweise';

const ALLE_REITER: Reiter<ReiterId>[] = [
  { id: 'start', label: 'Start', icon: 'home' },
  { id: 'veranstaltungen', label: 'Veranstaltungen', icon: 'calendar' },
  { id: 'nachweise', label: 'Nachweise', icon: 'kreis-haken' },
];

export function sichtbareReiter(mitNachweisen: boolean): Reiter<ReiterId>[] {
  return ALLE_REITER.filter((r) => r.id !== 'nachweise' || mitNachweisen);
}

/** Der Reiter aus der Adresse (`#/veranstaltungen`) – Regel in `@ui/bedienung/reiterAdresse`. Unbekannt → Start. */
export function reiterAusAdresse(hash: string, erlaubt: Reiter<ReiterId>[]): ReiterId {
  return ausAdresse(hash, erlaubt, 'start');
}

export function adresseFuer(id: ReiterId): string {
  return adresseVon(id, 'start');
}
