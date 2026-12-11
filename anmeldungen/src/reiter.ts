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

/** `nachweiseZahl`: Wie viele Nachweis-Themen auf dich warten (Paket A3b) – als kleine Zahl am Reiter „Nachweise“. */
export function sichtbareReiter(mitNachweisen: boolean, nachweiseZahl = 0): Reiter<ReiterId>[] {
  return ALLE_REITER.filter((r) => r.id !== 'nachweise' || mitNachweisen).map((r) =>
    r.id === 'nachweise' && nachweiseZahl > 0
      ? { ...r, zaehler: nachweiseZahl, zaehlerName: `Nachweise, ${nachweiseZahl} brauchen dich` }
      : r,
  );
}

/** Der Reiter aus der Adresse (`#/veranstaltungen`) – Regel in `@ui/bedienung/reiterAdresse`. Unbekannt → Start. */
export function reiterAusAdresse(hash: string, erlaubt: Reiter<ReiterId>[]): ReiterId {
  return ausAdresse(hash, erlaubt, 'start');
}

export function adresseFuer(id: ReiterId): string {
  return adresseVon(id, 'start');
}
