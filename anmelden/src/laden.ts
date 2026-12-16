/**
 * **Was die Seite „Anmelden“ beim Öffnen liest** (Paket L, L1) – nur lesen, nichts schreiben:
 *
 * 1. `GET /whoami` – wer ist angemeldet (für „Hallo …“; `angemeldeteId` unterscheidet abgemeldet von „antwortet nicht“).
 * 2. `GET /groups?is_open_for_members=true` – alle Seiten; für eine Person ohne Sonderrechte lesbar (Messung L1); dazu
 *    `GET /group/grouptypes` für die Gruppenart „Anmeldung“ (nur diese Gruppen zählen, `anmeldeArtId`).
 * 3. je Gruppe `GET /publicgroups/{id}` – dort stehen unsere Einstellungen (daran erkennt `offeneVeranstaltungAus` die
 *    Gruppen der Erweiterung „Anmeldungen“) und im Login `signUpPersons`.
 *
 * **Die Fehlerzweige je Gruppe einzeln** (vorübergehend ist nicht leer): 403/404 heißt „diese Gruppe lässt sich nicht
 * lesen“ – sie fehlt in der Liste, die übrigen stehen da. Alles andere (5xx, Bremse, Netz, Zeitüberschreitung, 401)
 * **wirft**: Die Seite zeigt „Erneut versuchen“ statt „Gerade ist nichts offen“.
 */
import { ApiError } from '@ui/ct/fehler';
import { angemeldeteId } from '@ui/ct/ich';
import { ctAlleSeiten, ctAnfrage, ctDaten } from '@ui/ct/verbindung';
import { gemeindeNameAus } from '@shared/ct/info';
import { mapLimit } from '@shared/ct/mapLimit';
import { heuteImKalender } from '@shared/ct/zeit';
import { istAnmeldungArt } from '@shared/anmeldung/uebersicht';
import { modulSuchen } from '@shared/ct/modulDaten';
import { modulPortFuer } from '@ui/ct/modulPort';
import { gemeindeEinstellungenLesen } from '@ui/anmeldeformular/gemeindeAblage';
import {
  nachBeginn,
  offeneVeranstaltungAus,
  tagAus,
  ohneVergangene,
  type AnmeldeGruppeRoh,
  type OffeneVeranstaltung,
} from '@shared/anmeldung/offene';

/** Gleichzeitige Anfragen – schont ChurchTools (#300), die Bremse in der Verbindung greift zusätzlich. */
const PARALLEL = 3;

/** Wer angemeldet ist – aus dem Profil (`/whoami`); er ist der Kontakt der Anmeldung (E-Mail und Name nur zur Anzeige). */
export interface Profil {
  id: number;
  vor: string;
  nach: string;
  mail: string;
  /** Geburtstag (`JJJJ-MM-TT`) aus `/whoami` – die eigene Person darf ihn lesen (gemessen); leer, wenn nicht genannt. */
  geburt: string;
  /** Geschlecht aus `/whoami` (`sexId`: 1 männlich, 2 weiblich) für „Für wen?“ (L3); fehlt oder 0 = unbekannt. */
  sexId?: number | null;
}

export interface Start {
  ich: Profil;
  veranstaltungen: OffeneVeranstaltung[];
  /**
   * Die Adresse des öffentlichen Formulars (Einstellung der Gemeinde in „Anmeldungen“) – für den Hinweis „Jemand fehlt?“
   * und den Abmelde-Link in der Mail. `null`, wenn sie nicht da ist oder diese Person sie nicht lesen darf.
   */
  formularAdresse: string | null;
  /** Name der Gemeinde (Fuß des Formulars); `null`, wenn `/info` nicht antwortet – Beiwerk. */
  gemeinde: string | null;
}

/**
 * Alle offenen Veranstaltungen der Erweiterung „Anmeldungen“, nach Beginn sortiert – **ohne Vergangenes** (E111:
 * ChurchTools führt Gruppen auch nach dem Termin als „offen“). `heute` in der Uhr der Gemeinde.
 */
export async function ladeOffene(heute = heuteImKalender()): Promise<OffeneVeranstaltung[]> {
  const gruppen = await ctAlleSeiten<{ id?: unknown; information?: { groupTypeId?: unknown } }>(
    '/groups?is_open_for_members=true',
  );
  const artId = await anmeldeArtId();
  const ids = gruppen
    .filter((g) => artGilt(g.information?.groupTypeId, artId))
    .map((g) => Number(g.id))
    .filter((id) => Number.isInteger(id) && id > 0);
  const gefunden: OffeneVeranstaltung[] = [];
  await mapLimit(ids, PARALLEL, async (id) => {
    let roh: AnmeldeGruppeRoh | null;
    try {
      roh = await ctDaten<AnmeldeGruppeRoh | null>(`/publicgroups/${id}`);
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return;
      throw e;
    }
    const v = offeneVeranstaltungAus(id, roh);
    if (v) gefunden.push(v);
  });
  return nachBeginn(ohneVergangene(gefunden, heute));
}

/**
 * **Die Nummer der Gruppenart „Anmeldung“** (dieselbe Namensregel wie in der Erweiterung „Anmeldungen“:
 * `istAnmeldungArt`). Sonst könnte ein Gruppenleiter eine Einstellungs-Zeile mit eigener IBAN in die Beschreibung SEINER
 * Gruppe kopieren – sie erschiene hier als Anmeldung. Nur Gruppen dieser Art zählen (Sicherheitsfund 15.12.2026).
 *
 * `null` = nicht filtern (Verhalten wie vor dem Fund): die Art fehlt, oder die Liste ist für diese Person nicht lesbar
 * (403/404). Ob einfache Mitglieder `GET /group/grouptypes` lesen dürfen, ist **ungemessen, Abnahme** – bis dahin
 * ist das der sichere Rückfall (die Seite soll nicht leer werden). Vorübergehende Fehler (5xx, Bremse, Netz) werfen wie
 * überall hier: Sonst fiele der Schutz bei einem Aussetzer stillschweigend weg.
 */
async function anmeldeArtId(): Promise<number | null> {
  let arten: { id?: unknown; name?: unknown }[] | null;
  try {
    arten = await ctDaten<{ id?: unknown; name?: unknown }[] | null>('/group/grouptypes');
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return null;
    throw e;
  }
  if (!Array.isArray(arten)) return null;
  const ids = arten
    .filter((a) => istAnmeldungArt(a.name))
    .map((a) => Number(a.id))
    .filter((id) => Number.isInteger(id) && id > 0);
  return ids.length ? Math.min(...ids) : null;
}

/** Gehört die Gruppe zur Art? Ohne bekannte Art (`null`) oder ohne Angabe an der Gruppe wird nicht gefiltert. */
export function artGilt(gruppenArt: unknown, artId: number | null): boolean {
  if (artId === null || typeof gruppenArt !== 'number') return true;
  return gruppenArt === artId;
}

/**
 * Die Adresse des öffentlichen Formulars aus der Einstellung der Gemeinde (Datenbereich der Erweiterung „Anmeldungen“,
 * Kürzel `anmeldungen`). **Mit dieser Person nicht lesbar** (ChurchTools zeigt Datenbereiche nur mit Recht, gemessen bei
 * der Musik-App: leere Liste) → `null`. Ein Netzfehler ist ebenfalls `null`: Die Seite lädt trotzdem, nur ohne Link –
 * nichts geht dabei verloren, die Anmeldung selbst braucht die Adresse nicht.
 */
export async function ladeFormularAdresse(): Promise<string | null> {
  const port = modulPortFuer(() => 'anmeldungen');
  try {
    const g = await gemeindeEinstellungenLesen(port, () =>
      modulSuchen(port, 'Die Erweiterung „Anmeldungen“'),
    );
    return g.formularAdresse;
  } catch {
    return null;
  }
}

/**
 * **Die Adresse des öffentlichen Formulars für eine Veranstaltung** (L2b, E113): zuerst die in den Einstellungen der
 * Veranstaltung (lesen darf sie jede Person; die Erweiterung „Anmeldungen“ schreibt sie beim Speichern), sonst die
 * Einstellung der Gemeinde (`ladeFormularAdresse`, nur mit Recht lesbar), sonst `null` (kein Link).
 */
export function adresseFuer(v: OffeneVeranstaltung, rueckfall: string | null): string | null {
  return v.veranstaltung.einstellungen.formularAdresse ?? rueckfall;
}

/** Das Profil aus `/whoami` – leere Teile bleiben leer (das Formular fragt dann selbst danach). */
export function profilAus(
  ich: {
    id?: unknown;
    firstName?: unknown;
    lastName?: unknown;
    email?: unknown;
    birthday?: unknown;
    sexId?: unknown;
  } | null,
): Profil {
  const text = (x: unknown) => (typeof x === 'string' ? x.trim() : '');
  return {
    id: angemeldeteId(ich),
    vor: text(ich?.firstName),
    nach: text(ich?.lastName),
    mail: text(ich?.email),
    geburt: tagAus(ich?.birthday) ?? '',
    ...(Number(ich?.sexId) === 1 || Number(ich?.sexId) === 2 ? { sexId: Number(ich?.sexId) } : {}),
  };
}

/**
 * **Die eigene Person kennt das Profil** (L3): `signUpPersons` nennt Geburtstag und Geschlecht nur, wo das Formular der
 * Gruppe sie abfragt – `/whoami` kennt sie immer. Was in `formData` schon steht, bleibt; sonst kommt es aus dem Profil.
 * Die Kinder behalten, was die Gruppe nennt – meist nichts (gemessen 11.12.), dann passt die Regel (E105).
 */
export function mitProfil(liste: OffeneVeranstaltung[], ich: Profil): OffeneVeranstaltung[] {
  return liste.map((v) => ({
    ...v,
    personen: v.personen.map((p) => {
      if (p.id !== ich.id) return p;
      const geburtstag = p.geburtstag ?? (ich.geburt || undefined);
      const sexId = p.sexId ?? (ich.sexId === 1 || ich.sexId === 2 ? ich.sexId : undefined);
      return {
        ...p,
        ...(geburtstag ? { geburtstag } : {}),
        ...(sexId ? { sexId } : {}),
      };
    }),
  }));
}

export async function ladeStart(): Promise<Start> {
  const [ich, veranstaltungen, formularAdresse, gemeinde] = await Promise.all([
    ctDaten<Parameters<typeof profilAus>[0]>('/whoami'),
    ladeOffene(),
    ladeFormularAdresse(),
    ctAnfrage<unknown>('/info').then(gemeindeNameAus, () => null),
  ]);
  const profil = profilAus(ich);
  return {
    ich: profil,
    veranstaltungen: mitProfil(veranstaltungen, profil),
    formularAdresse,
    gemeinde,
  };
}
