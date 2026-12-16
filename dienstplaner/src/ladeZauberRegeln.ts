/**
 * **Die Zauberstab-Regeln einer Dienstgruppe im Browser** (Z1-1): Lesen und Speichern über den Anschluss des
 * Dienstplaners (`ladeEntwuerfe`: derselbe Port und dieselbe Modul-ID wie Entwürfe, Einstellungen und Abfragen). Die Regeln
 * stehen in `shared/dienstplan/zauberRegelnSpeicher.ts`.
 */
import type { ZauberRegeln } from '@shared/dienstplan/zauberRegeln';
import { zauberRegelnLesen, zauberRegelnSpeichern } from '@shared/dienstplan/zauberRegelnSpeicher';
import { modulId, port } from './ladeEntwuerfe';

export const ladeZauberRegeln = (dienstgruppeId: number) =>
  zauberRegelnLesen(port, modulId, dienstgruppeId);

export const speichereZauberRegeln = (
  dienstgruppeId: number,
  neu: ZauberRegeln,
  von: { personId: number; name: string },
  erwartet: number | null,
) => zauberRegelnSpeichern(port, modulId, dienstgruppeId, neu, von, erwartet);

export type ZauberRegelnLader = typeof ladeZauberRegeln;
