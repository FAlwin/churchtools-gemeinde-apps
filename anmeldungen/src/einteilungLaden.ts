/** **Was die Ansicht „Einteilung“ anzeigt** (H4) – der Stand zum Speichern und die Personen dazu. */
import { ApiError } from '@ui/ct/fehler';
import { personenRoh, type PersonRoh } from '@ui/ct/personen';
import type { PersonenWahl } from '@shared/anmeldung/einteilung';
import {
  antwortNummern,
  hatFesteAntworten,
  istMitarbeiter,
} from '@shared/anmeldung/einteilungMitarbeiter';
import type { EinteilungsRechte } from '@shared/anmeldung/einteilungRechte';
import type { FrischerStand } from '@shared/anmeldung/einteilungSpeichern';
import { leitungsRollen } from './einrichten';
import { leseAlles } from './einteilungAnschluss';
import type { CtFeld } from './formularFelder';

/** Eine Person, wie sie geladen ist. Ob sie Mitarbeiter ist, hängt an einer Einstellung: `mitArt`. */
export interface GeladenePerson {
  id: number;
  vor: string;
  nach: string;
  /** Hat in der Veranstaltung eine Rolle der Leitung. */
  inLeitung: boolean;
  /** Je Feld mit festen Antworten die Nummern der gewählten. */
  antworten: Record<number, string[]>;
  geburtstag: string | null;
  sexId: number | null;
  bild: string | null;
}
export interface EinteilungsPerson extends GeladenePerson {
  mitarbeiter: boolean;
}
export interface GeladeneEinteilung {
  feld: number;
  name: string;
  frisch: FrischerStand;
  personen: GeladenePerson[];
  /** Die Felder der Veranstaltung, deren Angaben man sehen darf. */
  felder: ReadonlyMap<number, CtFeld>;
  rechte: EinteilungsRechte;
}

/** Nach der Einstellung „Wer ist Mitarbeiter?“ – auch die noch nicht gespeicherte. */
export const mitArt = (
  personen: readonly GeladenePerson[],
  wahl: PersonenWahl['mitarbeiter'],
): EinteilungsPerson[] => personen.map((p) => ({ ...p, mitarbeiter: istMitarbeiter(p, wahl) }));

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
  const { frisch, mitglieder, felder: alle, name, rechte } = await leseAlles(veranstaltung, feld);
  const felder = new Map([...alle].filter(([, f]) => (f.securityLevel ?? 0) <= rechte.stufe));
  const mitAntworten = [...felder.values()].filter(hatFesteAntworten).map((f) => f.id);
  const ids = frisch.personen.map((p) => p.id);
  const [roh, leitung] = await Promise.all([angaben(ids), leitungsRollen()]);
  const nachId = new Map(roh.map((p) => [p.id, p]));
  const mitglied = new Map(mitglieder.map((m) => [m.personId, m]));
  const personen = ids.map((id): GeladenePerson => {
    const m = mitglied.get(id)!;
    const p = nachId.get(id);
    const attr = m.person?.domainAttributes;
    return {
      id,
      vor: attr?.firstName ?? m.person?.title ?? '',
      nach: attr?.lastName ?? '',
      inLeitung: leitung.has(m.groupTypeRoleId ?? -1),
      antworten: Object.fromEntries(mitAntworten.map((f) => [f, antwortNummern(m, f)])),
      geburtstag: p?.birthday || null,
      sexId: p?.sexId ?? null,
      bild: p?.imageUrl?.trim() || null,
    };
  });
  personen.sort((a, b) => a.nach.localeCompare(b.nach, 'de') || a.vor.localeCompare(b.vor, 'de'));
  return { feld, name, frisch, personen, felder, rechte };
}
