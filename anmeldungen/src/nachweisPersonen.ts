/**
 * **Die Personen einer Nachweis-Art lesen** (N2a, „Stand lesen“) – nur lesen, nie schreiben. Je Art, parallel:
 *
 * 1. die **Mitglieder** (Rolle Teilnehmer, aktiv),
 * 2. die **Angaben** „Eingesehen am“, „Ausgestellt am“, „Ergebnis“ aus dem Datenspeicher (N5a, `nachweisAngaben.ts` – nicht
 *    mehr aus Gruppenfeldern, M16/E72),
 * 3. die **Folgeaufgaben** der Gruppe (`GET /groups/{g}/followups`: alle, auch erledigte; offen = `doneDate` leer),
 * 4. nur bei Arten mit Antrag: **Geburtstag und Adresse** der Personen (für „Antrag unvollständig“).
 *
 * Nicht lesbar (403, Kategorie der Angaben nicht zu sehen) ist „für dich nicht sichtbar“ (`null`), nicht „niemand“ – und nie
 * „keine Angaben“: Der Stand für die Leitungen wird für solche Arten nicht überschrieben; jeder andere Fehler wirft – vorübergehend ist
 * nicht „leer“. Die Regeln (Stand, Text, Farbe) stehen in `shared/anmeldung/nachweisStand.ts`.
 */
import { ctAlleSeiten } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { personenRoh } from '@ui/ct/personen';
import { istAktiveMitgliedschaft } from '@shared/ct/gruppen';
import { gemeindeZeitzone, tagAusIso } from '@shared/ct/zeit';
import {
  NACHWEIS_AUFGABE_ERNEUT,
  NACHWEIS_AUFGABE_ERSTE,
  gleicherGruppenName,
} from '@shared/anmeldung/nachweise';
import {
  nachStand,
  personStand,
  tagAus,
  type PersonAngaben,
  type PersonStand,
} from '@shared/anmeldung/nachweisStand';
import { loeschVorschlag, type LoeschGrund } from '@shared/anmeldung/nachweisLoeschen';
import type { NachweisZuletzt } from '@shared/anmeldung/nachweisAngaben';
import { personName } from './einrichten';
import { nachweisAngabenDerArt } from './nachweisAngaben';
import type { NachweisArt } from './nachweisArten';

/** Die offene Folgeaufgabe einer Person (N2b: mit Nummer, Titel, Anlagetag und Fälligkeit – zum Erledigen und Verschieben). */
export interface OffeneAufgabe {
  id: number;
  titel: string;
  /** Tag der Anlage (Ortszeit der Gemeinde) – `null`, wenn ChurchTools keinen nennt. */
  angelegt: string | null;
  /** Der Tag, an dem sie fällig ist (`effectiveDueDate`, also nach einem Verschieben der neue) – `null`, wenn unbekannt. */
  faellig: string | null;
  /** „Angefordert am“: der Anlagetag, sonst der Beginn der Mitgliedschaft. */
  seit: string | null;
}

/** Eine Person der Art, wie ChurchTools sie liefert – ohne Stand (der hängt an „heute“). */
export interface NachweisPerson extends PersonAngaben {
  personId: number;
  name: string;
  aufgabe: OffeneAufgabe | null;
  /** N5b: Beginn der Mitgliedschaft in der Nachweis-Gruppe (`YYYY-MM-DD`) – `null`, wenn ChurchTools keinen nennt. */
  eingetragenAm: string | null;
  /** N5b: „zuletzt dabei“ und „behalten“ aus den Angaben. */
  zuletzt: NachweisZuletzt | null;
  behalten: string | null;
}

/** Eine Person mit ihrem Stand für einen Tag – und (N5b) dem Vorschlag, ihre Angaben zu löschen (`null`: keiner). */
export interface PersonMitStand extends NachweisPerson, PersonStand {
  vorschlag: LoeschGrund | null;
}

/** Eine Nachweis-Art samt ihren Personen. `personen: null` = für dich nicht sichtbar (403 oder nicht deine Art). */
export interface NachweisArtMitPersonen extends NachweisArt {
  personen: NachweisPerson[] | null;
  /**
   * N5b: Personen mit Angaben, die in der gelesenen Mitgliederliste fehlen (jede Rolle, jeder Status) – **nur Kandidaten**:
   * Gelöscht wird erst, wenn ein frisches Nachlesen der einzelnen Mitgliedschaft „nicht in der Gruppe“ (404) sagt
   * (`nachweisWaisenAufraeumen`). Leer, wenn die Liste leer war (leer ist kein „niemand“, M11).
   */
  waisen?: number[];
}

interface MitgliedRoh {
  personId?: number;
  groupTypeRoleId?: number;
  groupMemberStatus?: string;
  memberStartDate?: string | null;
  memberEndDate?: string | null;
  person?: { title?: string; domainAttributes?: { firstName?: string; lastName?: string } };
}

export interface AufgabeRoh {
  id?: number;
  personId?: number;
  dueDate?: string | null;
  effectiveDueDate?: string | null;
  title?: string;
  doneDate?: string | null;
  meta?: { createdDate?: string | null };
}

const verboten = (x: unknown) => x instanceof ApiError && x.status === 403;

/** Ein 403 heißt hier: nicht sichtbar. */
async function oder403<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (x) {
    if (verboten(x)) return null;
    throw x;
  }
}

/**
 * Die **offenen Aufgaben** je Person: die älteste (nach Anlagetag; ein bekannter Tag schlägt einen unbekannten). Nur die
 * beiden Aufgaben des Ablaufs zählen (`NACHWEIS_AUFGABE_*`) – eine von Hand angelegte andere Folgeaufgabe macht niemanden
 * „angefordert“. `seit` (ohne Anlagetag: Beginn der Mitgliedschaft) setzt der Aufrufer.
 */
export function offeneAufgaben(liste: readonly AufgabeRoh[]): Map<number, OffeneAufgabe> {
  const titel = [NACHWEIS_AUFGABE_ERSTE, NACHWEIS_AUFGABE_ERNEUT];
  const offen = new Map<number, OffeneAufgabe>();
  const zone = gemeindeZeitzone();
  for (const a of liste) {
    if (typeof a.personId !== 'number' || typeof a.id !== 'number' || a.doneDate) continue;
    if (typeof a.title !== 'string' || !titel.some((t) => gleicherGruppenName(t, a.title!)))
      continue;
    const roh = a.meta?.createdDate;
    const angelegt = typeof roh === 'string' && roh ? tagAus(tagAusIso(roh, zone)) : null;
    const neu: OffeneAufgabe = {
      id: a.id,
      titel: a.title,
      angelegt,
      faellig: tagAus(a.effectiveDueDate) ?? tagAus(a.dueDate),
      seit: angelegt,
    };
    const alt = offen.get(a.personId);
    const aelter =
      !alt ||
      (angelegt && (!alt.angelegt || angelegt < alt.angelegt)) ||
      (angelegt === alt.angelegt && neu.id < alt.id);
    if (aelter) offen.set(a.personId, neu);
  }
  return offen;
}

/** Alle Folgeaufgaben einer Gruppe (seitenweise, auch erledigte). */
export const aufgabenLesen = (gruppe: number): Promise<AufgabeRoh[]> =>
  ctAlleSeiten<AufgabeRoh>(`/groups/${gruppe}/followups`);

/**
 * **Die Personen einer Art.** `null`, wenn man Mitglieder oder Aufgaben nicht sehen darf (403). Profildaten sind eine
 * Zugabe: Fehlt dafür das Recht, gibt es keinen Hinweis „Antrag unvollständig“ (kein falscher Alarm).
 */
export async function nachweisPersonenLesen(
  art: Pick<NachweisArt, 'id' | 'einstellungen'>,
  teilnehmerRolle: number | null,
): Promise<NachweisPerson[] | null> {
  return (await nachweisArtLesen(art, teilnehmerRolle))?.personen ?? null;
}

/** **Die Personen einer Art und (N5b) die Kandidaten für verwaiste Angaben** (`waisen`, siehe `NachweisArtMitPersonen`). */
export async function nachweisArtLesen(
  art: Pick<NachweisArt, 'id' | 'einstellungen'>,
  teilnehmerRolle: number | null,
): Promise<{ personen: NachweisPerson[]; waisen: number[] } | null> {
  const [mitglieder, angaben, aufgaben] = await Promise.all([
    oder403(ctAlleSeiten<MitgliedRoh>(`/groups/${art.id}/members`, 200)),
    // `null`: Kategorie nicht zu sehen oder kein Recht – nie „keine Angaben“ (`nachweisAngabenDerArt`).
    nachweisAngabenDerArt(art.id),
    // Seitenweise: `limit`/`page` greifen hier (gemessen 20.11.2026); mit jeder Erneuerung kommen erledigte Aufgaben dazu.
    oder403(aufgabenLesen(art.id)),
  ]);
  if (mitglieder === null || angaben === null || aufgaben === null) return null;
  // N5b: Angaben ohne Mitgliedschaft (jede Rolle, jeder Status). Eine leere Liste ist kein „niemand“ – dann keine Kandidaten.
  const alle = new Set(mitglieder.map((m) => m.personId));
  const waisen = mitglieder.length > 0 ? [...angaben.keys()].filter((p) => !alle.has(p)) : [];

  const dabei = mitglieder.filter(
    (m): m is MitgliedRoh & { personId: number } =>
      teilnehmerRolle !== null &&
      m.groupTypeRoleId === teilnehmerRolle &&
      istAktiveMitgliedschaft(m) &&
      typeof m.personId === 'number',
  );
  const offen = offeneAufgaben(aufgaben);

  // Nur bei Arten mit Antrag. `null` = nicht gelesen (kein Recht): dann gibt es auch keinen Hinweis „Antrag unvollständig“.
  let profile: Map<number, NonNullable<PersonAngaben['profil']>> | null = null;
  if (art.einstellungen?.antrag?.an && dabei.length > 0) {
    const roh = await oder403(personenRoh(dabei.map((m) => m.personId)));
    if (roh)
      profile = new Map(
        roh.map((p) => [
          p.id,
          {
            geburtstag: p.birthday || null,
            strasse: p.street || null,
            plz: p.zip || null,
            ort: p.city || null,
          },
        ]),
      );
  }

  const personen = dabei.map((m) => ({
    personId: m.personId,
    name: personName(m),
    eingesehenAm: angaben.get(m.personId)?.eingesehen ?? null,
    ausgestelltAm: angaben.get(m.personId)?.ausgestellt ?? null,
    ergebnis: angaben.get(m.personId)?.ergebnis ?? null,
    eingetragenAm: tagAus(m.memberStartDate),
    zuletzt: angaben.get(m.personId)?.zuletzt ?? null,
    behalten: angaben.get(m.personId)?.behalten ?? null,
    aufgabe: offen.has(m.personId)
      ? // „Angefordert am“: der Tag der Aufgabe, sonst der Beginn der Mitgliedschaft.
        {
          ...offen.get(m.personId)!,
          seit: offen.get(m.personId)!.angelegt ?? tagAus(m.memberStartDate),
        }
      : null,
    // Ohne Antrag oder ohne Recht: `null` (nicht gelesen). Gelesen, aber die Person fehlt in der Antwort: alles leer.
    profil: profile
      ? (profile.get(m.personId) ?? { geburtstag: null, strasse: null, plz: null, ort: null })
      : null,
  }));
  return { personen, waisen };
}

/**
 * Die Personen einer Art mit ihrem Stand für `heute`, sortiert (rot, blau, angefordert, gültig; dann nach Name), dazu der
 * Vorschlag „Angaben löschen“ (N5b, `loeschVorschlag`). `null`: nicht sichtbar – dann gibt es auch keine Vorschläge.
 */
export function personenMitStand(
  art: Pick<NachweisArtMitPersonen, 'einstellungen' | 'personen'>,
  heute: string,
): PersonMitStand[] | null {
  if (art.personen === null) return null;
  return nachStand(
    art.personen.map((p) => ({
      ...p,
      ...personStand(p, art.einstellungen, heute),
      vorschlag: loeschVorschlag(p, heute),
    })),
  );
}
