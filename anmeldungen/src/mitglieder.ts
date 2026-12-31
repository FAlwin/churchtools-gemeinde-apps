/**
 * **Mitglieder einer Veranstaltung laden** (A7-1) – einmal für Liste und Nachprüfung: Mitglieder (ohne Leitung), ihr
 * Verlauf (Anmeldetag, Absagen), die Gruppenfelder (Auswahl als Text) und die Personen (E-Mail, Geburtstag, Name der
 * Abgesagten). Gerechnet wird in `shared/anmeldung/liste.ts`.
 */
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { personenRoh } from '@ui/ct/personen';
import {
  abgesagteIds,
  gruppenfelderAus,
  mitgliederstandAus,
  type CtGruppenfeld,
  type Mitgliederstand,
  type MitgliedRoh,
  type PersonDaten,
  type VerlaufRoh,
} from '@shared/anmeldung/liste';
import { adresseVonPerson } from '@shared/anmeldung/adresse';
import { einladungStatusAus, moechteZugangIds } from '@shared/anmeldung/zugangStatus';
import { leitungsRollen } from './einrichten';

/** Einträge je Anfrage – mehr lehnt ChurchTools beim Verlauf ab (400, gemessen 30.12.2026). */
export const VERLAUF_JE_SEITE = 500;
/** Höchstens so viele Anfragen (10.000 Einträge) – damit eine riesige Veranstaltung das Öffnen nicht endlos aufhält. */
export const VERLAUF_SEITEN = 20;

export interface GeladenerStand extends Mitgliederstand {
  /** Der Verlauf war zu lang (die ältesten Einträge fehlen) – Absagen und Anmeldetage können unvollständig sein. */
  verlaufGekuerzt: boolean;
  /** Den Verlauf darf man nicht lesen (403, z. B. Mitarbeiter) – wer ganz entfernt ist, fehlt dann bei den Absagen. */
  ohneVerlauf?: true;
  /** Die Gruppenfelder je Nummer – daraus entstehen die Spalten der eigenen Felder (H2). Leer: nicht lesbar (403). */
  felder?: ReadonlyMap<number, CtGruppenfeld>;
}

const verboten = (x: unknown) => x instanceof ApiError && x.status === 403;

/** Ein dauerhaftes „darf nicht“ (403) heißt: gibt es nicht. Alles andere kann vorübergehend sein und wird geworfen. */
async function ohne403<T>(p: Promise<T>, sonst: T): Promise<T> {
  try {
    return await p;
  } catch (x) {
    if (verboten(x)) return sonst;
    throw x;
  }
}

// Personen je Nummer: seit O6 (23.10.2026) in `ui/ct/personen` – dieselbe Abfrage wie die Suche dort.
export { personenRoh, type PersonRoh } from '@ui/ct/personen';

async function personenLaden(ids: number[]): Promise<Map<number, PersonDaten>> {
  const m = new Map<number, PersonDaten>();
  for (const p of await personenRoh(ids))
    m.set(p.id, {
      name: `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim(),
      email: p.email || null,
      geburtstag: p.birthday || null,
      adresse: adresseVonPerson(p),
      ...(p.sexId != null ? { sexId: p.sexId } : {}),
      einladung: einladungStatusAus(p.invitationStatus),
    });
  return m;
}

/**
 * **Der ganze Verlauf einer Veranstaltung**, neueste zuerst. ChurchTools blättert mit `offset_id`: Es kommen die nächsten
 * Einträge, die ÄLTER sind als diese Nummer (gemessen 30.12.2026, lückenlos und ohne Doppelte; hinter dem ältesten eine
 * leere Liste). Kommt währenddessen etwas Neues dazu, verschiebt sich deshalb nichts.
 *
 * `gekuerzt`: Die ältesten Einträge fehlen – weil es zu viele sind oder ChurchTools nicht weiterblättert (dieselbe Seite
 * noch einmal, Einträge ohne Nummer). Ein Fehler mitten im Blättern wirft: Ein halber Verlauf sähe aus wie ein ganzer.
 */
async function verlaufLaden(id: number): Promise<{ verlauf: VerlaufRoh[]; gekuerzt: boolean }> {
  const verlauf: VerlaufRoh[] = [];
  let vor: number | null = null;
  for (let seite = 0; seite < VERLAUF_SEITEN; seite++) {
    const teil: VerlaufRoh[] = await ctDaten<VerlaufRoh[]>(
      `/groups/${id}/members/history?limit=${VERLAUF_JE_SEITE}${vor === null ? '' : `&offset_id=${vor}`}`,
    );
    const nummern = teil.flatMap((v) => (typeof v.id === 'number' ? [v.id] : []));
    const aelteste: number | null = nummern.length ? Math.min(...nummern) : null;
    // Nicht weitergekommen: Was jetzt da ist, haben wir schon.
    if (vor !== null && aelteste !== null && aelteste >= vor) return { verlauf, gekuerzt: true };
    verlauf.push(...teil);
    if (teil.length < VERLAUF_JE_SEITE) return { verlauf, gekuerzt: false };
    if (aelteste === null) return { verlauf, gekuerzt: true };
    vor = aelteste;
  }
  return { verlauf, gekuerzt: true };
}

/** **Die Gruppenfelder einer Veranstaltung** (je Nummer) – für die Liste und die Anmeldung von Hand (A7-4). */
export async function gruppenfelderLaden(id: number): Promise<Map<number, CtGruppenfeld>> {
  return gruppenfelderAus(
    await ctDaten<{ type?: string; field?: CtGruppenfeld }[]>(`/groups/${id}/memberfields`),
  );
}

/**
 * **Der Stand einer Veranstaltung** – `null`, wenn man die Mitglieder nicht sehen darf (403, dauerhaft). Verlauf,
 * Gruppenfelder und Personen sind Zugaben: Fehlt dafür das Recht, gibt es keine Absagen bzw. keine E-Mail.
 *
 * `einladungGruppe` (L5): die Einladungsgruppe „Zugang zu ChurchTools“ – wer dort aktiv Mitglied ist, „möchte Zugang“.
 * Auch sie ist eine Zugabe: 403 → unbekannt (`null`, kein „möchte Zugang“, kein „kein Zugang“ – nichts geraten). Ein
 * vorübergehender Fehler wirft wie bei Verlauf, Feldern und Personen: Die Liste lädt dann neu, statt mit stillschweigend
 * fehlenden Etiketten dazustehen.
 */
export async function ladeMitglieder(
  id: number,
  einladungGruppe?: number,
): Promise<GeladenerStand | null> {
  let roh: MitgliedRoh[];
  let leitung: Set<number>;
  try {
    [roh, leitung] = await Promise.all([
      ctAlleSeiten<MitgliedRoh>(`/groups/${id}/members`, 200),
      leitungsRollen(),
    ]);
  } catch (x) {
    if (verboten(x)) return null;
    throw x;
  }
  const [gelesen, felder, moechte] = await Promise.all([
    ohne403(verlaufLaden(id), null),
    ohne403(gruppenfelderLaden(id), new Map<number, CtGruppenfeld>()),
    einladungGruppe === undefined
      ? Promise.resolve(new Set<number>())
      : ohne403(
          ctAlleSeiten<MitgliedRoh>(`/groups/${einladungGruppe}/members`, 200).then((l) =>
            moechteZugangIds(l, leitung),
          ),
          null,
        ),
  ]);
  const { verlauf, gekuerzt } = gelesen ?? { verlauf: [], gekuerzt: false };
  const ids = [
    ...roh.filter((m) => !leitung.has(m.groupTypeRoleId ?? -1)).map((m) => m.personId!),
    ...abgesagteIds(verlauf, roh),
  ].filter((x) => typeof x === 'number');
  const personen = await ohne403(personenLaden(ids), new Map<number, PersonDaten>());
  return {
    ...mitgliederstandAus(roh, verlauf, felder, leitung, personen, moechte),
    verlaufGekuerzt: gekuerzt,
    ...(gelesen ? {} : { ohneVerlauf: true as const }),
    felder,
  };
}
