/**
 * **Die Zauberstab-Regeln einer Dienstgruppe im Browser** (Z1-1): Lesen und Speichern über den Anschluss des
 * Dienstplaners (`ladeEntwuerfe`: derselbe Port und dieselbe Modul-ID wie Entwürfe, Einstellungen und Abfragen). Die Regeln
 * stehen in `shared/dienstplan/zauberRegelnSpeicher.ts`.
 */
import { merkeVersprechen } from '@shared/ct/versprechenMerker';
import type { VersionPort } from '@shared/ct/versionierterWert';
import type { ZauberRegeln } from '@shared/dienstplan/zauberRegeln';
import { zauberRegelnLesen, zauberRegelnSpeichern } from '@shared/dienstplan/zauberRegelnSpeicher';
import { modulId, port } from './ladeEntwuerfe';

export const ladeZauberRegeln = (dienstgruppeId: number) =>
  zauberRegelnLesen(port, modulId, dienstgruppeId);

/** So lange gilt eine gelesene Adresse für die Anzeige – genug für alle Gruppen eines Ladevorgangs, nicht für die Sitzung. */
const GEMEINSAM_MS = 3000;
const gemeinsam = merkeVersprechen<unknown>({ ttlMs: GEMEINSAM_MS });
const leser: VersionPort = {
  ...port,
  daten: <T>(pfad: string) => gemeinsam.hole(pfad, () => port.daten<T>(pfad)) as Promise<T>,
};

/**
 * **Für die Anzeige (Matrix, Personen, „Wer kann?“, Zauberstab):** Die Regeln aller Gruppen stehen in EINER Kategorie – jede
 * Gruppe läse dieselben zwei Adressen noch einmal. Hier werden sie je Ladevorgang einmal gefragt. **Nicht zum Bearbeiten:** Die
 * Einstellungen lesen frisch (`ladeZauberRegeln`).
 */
export const ladeZauberRegelnGemeinsam = (dienstgruppeId: number) =>
  zauberRegelnLesen(leser, modulId, dienstgruppeId);

export const speichereZauberRegeln = (
  dienstgruppeId: number,
  neu: ZauberRegeln,
  von: { personId: number; name: string },
  erwartet: number | null,
) =>
  zauberRegelnSpeichern(port, modulId, dienstgruppeId, neu, von, erwartet).finally(() =>
    gemeinsam.vergiss(),
  );

export type ZauberRegelnLader = typeof ladeZauberRegeln;
