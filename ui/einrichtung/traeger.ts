/**
 * **Wer die Erweiterung heute sieht, und wie Rollen und Personen heißen** (ER-5b, aus den Anmeldungen herausgezogen) – der
 * Anschluss an ChurchTools für `@shared/ct/einrichtungAuswahl`. Liest nur.
 */
import {
  gruppenAusSummary,
  typenAusSummary,
  type Eintrag,
  type GruppenWahl,
  type RollenJe,
} from '@shared/ct/einrichtungAuswahl';
import type { EigenerPunkt } from '@shared/ct/einrichtung';
import {
  GruppenartFehler,
  rechtTraegerAus,
  type CtPort,
  type RechtZiel,
} from '@shared/ct/gruppenart';
import { datenRechteNummernAus, gruppenRollenAus, rollenLesen } from '@shared/ct/rollenRechte';
import { ApiError } from '../ct/fehler';
import { modulPort } from '../ct/modulPort';
import { ctAlleSeiten } from '../ct/verbindung';

export interface Traeger {
  ziele: RechtZiel[];
  /** Zu welcher Gruppe die Gruppenrollen gehören. */
  gruppen: GruppenWahl[];
  /** Zu welchem Gruppentyp die Gruppentyp-Rollen gehören. */
  typen: GruppenWahl[];
}

/** Wer „Erweiterung sehen“ hat – frisch gelesen; wirft, wenn es sich nicht lesen lässt. Das ist nie „niemand“. */
export async function traegerLesen(ct: Pick<CtPort, 'holen'>): Promise<Traeger> {
  const nummern = datenRechteNummernAus(
    await ct.holen<unknown>('/permissions/definitions'),
    modulPort.kuerzel() ?? '',
  );
  const summary =
    nummern &&
    (await ct.holen<unknown>(`/permissions/global/auths/${nummern.modulSehen}/assignment-summary`));
  const ziele = rechtTraegerAus(summary);
  if (!ziele)
    throw new GruppenartFehler('unlesbar', 'Wer das Recht hat, ließ sich nicht lesen.', '');
  return { ziele, gruppen: gruppenAusSummary(summary), typen: typenAusSummary(summary) };
}

/** Abgemeldet bleibt abgemeldet; alles andere heißt „nicht lesbar“. */
export async function traegerOderNull(ct: Pick<CtPort, 'holen'>): Promise<Traeger | null> {
  try {
    return await traegerLesen(ct);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) throw e;
    return null;
  }
}

/** Steht in der Liste, wenn sich die heutigen Träger nicht lesen ließen – immer „nicht prüfbar“. */
export const traegerUnlesbar = (
  ct: () => Pick<CtPort, 'holen'>,
  p: Pick<EigenerPunkt, 'id' | 'titel' | 'zeilen'>,
): EigenerPunkt => ({
  ...p,
  art: 'eigen',
  stimmt: async () => {
    await traegerLesen(ct());
    throw new GruppenartFehler('unlesbar', 'Bitte erneut prüfen.', '');
  },
  tun: () => Promise.resolve(),
});

/** Die Rollen einer Gruppe. Gibt es sie nicht mehr (oder nicht für einen selbst), ist die Liste leer; Aussetzer werfen. */
export async function ladeRollen(gruppe: number): Promise<Eintrag[]> {
  try {
    return gruppenRollenAus(await rollenLesen(modulPort, gruppe));
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return [];
    throw e;
  }
}

export async function ladeRollenJe(gruppen: readonly number[]): Promise<RollenJe> {
  const je: RollenJe = {};
  for (const g of new Set(gruppen)) je[g] = await ladeRollen(g);
  return je;
}

/** Namen sind Beiwerk: Lassen sie sich nicht lesen, steht die Nummer da. */
export const oderLeer = <T>(p: Promise<T[]>): Promise<T[]> => p.catch(() => []);

/** Die Namen der einzelnen Personen unter den Zielen. */
export async function ladePersonen(ziele: readonly RechtZiel[]): Promise<Eintrag[]> {
  const ids = ziele.filter((z) => z.art === 'person').map((z) => z.id);
  if (!ids.length) return [];
  const roh = await ctAlleSeiten<{ id: number; firstName?: string; lastName?: string }>(
    `/persons?${ids.map((id) => `ids[]=${id}`).join('&')}`,
  );
  return roh.flatMap((p) => {
    const name = [p.firstName, p.lastName].filter(Boolean).join(' ');
    return name ? [{ id: p.id, name }] : [];
  });
}
