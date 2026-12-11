/**
 * **Was die Seite „Anmelden“ beim Öffnen liest** (Paket L, L1) – nur lesen, nichts schreiben:
 *
 * 1. `GET /whoami` – wer ist angemeldet (für „Hallo …“; `angemeldeteId` unterscheidet abgemeldet von „antwortet nicht“).
 * 2. `GET /groups?is_open_for_members=true` – alle Seiten; für eine Person ohne Sonderrechte lesbar (Messung L1).
 * 3. je Gruppe `GET /publicgroups/{id}` – dort stehen unsere Einstellungen (daran erkennt `offeneVeranstaltungAus` die
 *    Gruppen der Erweiterung „Anmeldungen“) und im Login `signUpPersons`.
 *
 * **Die Fehlerzweige je Gruppe einzeln** (vorübergehend ist nicht leer): 403/404 heißt „diese Gruppe lässt sich nicht
 * lesen“ – sie fehlt in der Liste, die übrigen stehen da. Alles andere (5xx, Bremse, Netz, Zeitüberschreitung, 401)
 * **wirft**: Die Seite zeigt „Erneut versuchen“ statt „Gerade ist nichts offen“.
 */
import { ApiError } from '@ui/ct/fehler';
import { angemeldeteId } from '@ui/ct/ich';
import { ctAlleSeiten, ctDaten } from '@ui/ct/verbindung';
import { mapLimit } from '@shared/ct/mapLimit';
import {
  nachBeginn,
  offeneVeranstaltungAus,
  type AnmeldeGruppeRoh,
  type OffeneVeranstaltung,
} from '@shared/anmeldung/offene';

/** Gleichzeitige Anfragen – schont ChurchTools (#300), die Bremse in der Verbindung greift zusätzlich. */
const PARALLEL = 3;

export interface Start {
  vorname: string;
  veranstaltungen: OffeneVeranstaltung[];
}

/** Alle offenen Veranstaltungen der Erweiterung „Anmeldungen“, nach Beginn sortiert. */
export async function ladeOffene(): Promise<OffeneVeranstaltung[]> {
  const gruppen = await ctAlleSeiten<{ id?: unknown }>('/groups?is_open_for_members=true');
  const ids = gruppen.map((g) => Number(g.id)).filter((id) => Number.isInteger(id) && id > 0);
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
  return nachBeginn(gefunden);
}

export async function ladeStart(): Promise<Start> {
  const [ich, veranstaltungen] = await Promise.all([
    ctDaten<{ id?: unknown; firstName?: unknown } | null>('/whoami'),
    ladeOffene(),
  ]);
  angemeldeteId(ich);
  const vorname = typeof ich?.firstName === 'string' ? ich.firstName.trim() : '';
  return { vorname, veranstaltungen };
}
