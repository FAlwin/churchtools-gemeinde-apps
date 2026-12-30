/** **Was die Ansicht „Einteilung“ anzeigt** (H4) – der Stand zum Speichern und die Personen dazu. */
import { ApiError } from '@ui/ct/fehler';
import { personenRoh, type PersonRoh } from '@ui/ct/personen';
import type { EinteilungsRechte } from '@shared/anmeldung/einteilungRechte';
import type { FrischerStand } from '@shared/anmeldung/einteilungSpeichern';
import { leitungsRollen } from './einrichten';
import { leseAlles } from './einteilungAnschluss';

export interface EinteilungsPerson {
  id: number;
  vor: string;
  nach: string;
  leitung: boolean;
  geburtstag: string | null;
  sexId: number | null;
  bild: string | null;
}
export interface GeladeneEinteilung {
  feld: number;
  name: string;
  frisch: FrischerStand;
  personen: EinteilungsPerson[];
  rechte: EinteilungsRechte;
}

/** Geburtstag, Anrede und Bild – wer die Personen nicht lesen darf, bekommt die Liste ohne sie. */
async function angaben(ids: number[]): Promise<PersonRoh[]> {
  try {
    return await personenRoh(ids);
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return [];
    throw e;
  }
}

export async function ladeEinteilung(
  veranstaltung: number,
  feld: number,
): Promise<GeladeneEinteilung> {
  const { frisch, mitglieder, name, rechte } = await leseAlles(veranstaltung, feld);
  const ids = frisch.personen.map((p) => p.id);
  const [roh, leitung] = await Promise.all([angaben(ids), leitungsRollen()]);
  const nachId = new Map(roh.map((p) => [p.id, p]));
  const mitglied = new Map(mitglieder.map((m) => [m.personId, m]));
  const personen = ids.map((id): EinteilungsPerson => {
    const m = mitglied.get(id)!;
    const p = nachId.get(id);
    const attr = m.person?.domainAttributes;
    return {
      id,
      vor: attr?.firstName ?? m.person?.title ?? '',
      nach: attr?.lastName ?? '',
      leitung: leitung.has(m.groupTypeRoleId ?? -1),
      geburtstag: p?.birthday || null,
      sexId: p?.sexId ?? null,
      bild: p?.imageUrl?.trim() || null,
    };
  });
  personen.sort((a, b) => a.nach.localeCompare(b.nach, 'de') || a.vor.localeCompare(b.vor, 'de'));
  return { feld, name, frisch, personen, rechte };
}
