/**
 * **Verantwortliche eines Termins ändern** (Dienstplaner T3c) – schreibt bei ChurchTools. Die Regeln stehen in
 * `@shared/dienstplan/verantwortliche`; gemessen: `dienstplaner-planung/docs/messung-t3.md` §3.
 *
 * Geschrieben wird **`PATCH /events/{id}` mit `{ adminIds }`** – das ändert nur dieses Feld (so schreibt es auch das
 * ChurchTools-Fenster); es geht keine Mail raus.
 *
 * **401 ist hier keine abgelaufene Sitzung:** Ohne „Stammdaten bearbeiten“ antwortet ChurchTools mit 401 und der Meldung
 * „…Die Berechtigung „Stammdaten bearbeiten (edit masterdata) - Events“ ist notwendig.“ Die Verbindung (`fehlerAus` in
 * `@ui/ct/verbindung`) fragt bei jedem 401 `/whoami` und macht aus „angemeldet“ ein `KeinSpeicherRecht` mit der Meldung
 * `VERANTWORTLICH_VERWEIGERT` – nichts meldet ab, nichts verwirft die Anmeldung. Die Zeile wird ohne das Recht ohnehin gar
 * nicht angeboten (`terminRechte`); das hier ist der zweite Boden, falls das Recht inzwischen entzogen wurde.
 *
 * **Frisch lesen, nichts vom Öffnen des Fensters übernehmen** und danach **nachlesen** (ein Erfolgssignal ist kein Beleg).
 * Die Zweige einzeln: **ausdrücklich abgelehnt** (`abgelehnt`) wirft sofort; eine **unklare** Antwort (Netz, Zeitgrenze,
 * 502/504) wird nachgelesen – steht es nicht da, geht der ursprüngliche Fehler weiter („gleich noch einmal“), nie als Erfolg.
 */
import { terminAdminIds } from '@shared/ct/ablaufRecht';
import {
  gleicheMenge,
  personOhneName,
  verantwortlicheUebernommen,
  verantwortlicheZusammenfuehren,
} from '@shared/dienstplan/verantwortliche';
import { abgelehnt } from '@ui/ct/abgelehnt';
import { NichtUebernommen } from '@ui/ct/fehler';
import { personenRoh } from '@ui/ct/personen';
import { leseEvent } from '@ui/ct/terminInfosPort';
import { ctAnfrage } from '@ui/ct/verbindung';

export const VERANTWORTLICH_VERWEIGERT =
  'ChurchTools erlaubt dir nicht, die Verantwortlichen zu ändern.';

/** Die Verantwortlichen des Termins – frisch gelesen, nie aus einem Zwischenspeicher. */
export async function ladeVerantwortliche(eventId: number): Promise<number[]> {
  return terminAdminIds(await leseEvent(eventId));
}

/**
 * **Die Namen zu den Nummern** (`GET /persons?ids[]=…`). Eine Person, die ChurchTools nicht liefert, bekommt „Person {Nummer}“;
 * scheitert das Lesen ganz, kommt dasselbe für alle – die Nummern bleiben erhalten, die Liste lässt sich trotzdem ändern.
 */
export async function ladeNamen(ids: readonly number[]): Promise<Map<number, string>> {
  const namen = new Map<number, string>(ids.map((id) => [id, personOhneName(id)]));
  if (ids.length === 0) return namen;
  try {
    for (const p of await personenRoh([...ids])) {
      const name = `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim();
      if (name) namen.set(p.id, name);
    }
  } catch {
    // Vorübergehend ist nicht ungültig: die Nummern bleiben, nichts geht verloren.
  }
  return namen;
}

/**
 * **Verantwortliche ändern.** `gesehen` = die Liste beim Öffnen des Fensters, `gewollt` = die im Fenster; geschrieben wird,
 * was man selbst geändert hat, auf dem frisch gelesenen Stand. Gibt die Liste zurück, wie ChurchTools sie jetzt führt. Wirft,
 * wenn es nicht angekommen ist; gibt es nichts zu ändern, wird nichts geschrieben.
 */
export async function verantwortlicheAendern(q: {
  eventId: number;
  gesehen: readonly number[];
  gewollt: readonly number[];
}): Promise<number[]> {
  const frisch = await ladeVerantwortliche(q.eventId);
  const ziel = verantwortlicheZusammenfuehren(q.gesehen, frisch, q.gewollt);
  if (gleicheMenge(ziel, frisch)) return frisch;

  // Der Fehler einer unklaren Antwort – bleibt stehen, falls das Nachlesen zeigt, dass nichts angekommen ist.
  let merk: unknown = null;
  try {
    await ctAnfrage(`/events/${q.eventId}`, {
      method: 'PATCH',
      body: JSON.stringify({ adminIds: ziel }),
      verweigert: VERANTWORTLICH_VERWEIGERT,
    });
  } catch (e) {
    if (abgelehnt(e)) throw e;
    merk = e;
  }

  const stand = await ladeVerantwortliche(q.eventId);
  if (!verantwortlicheUebernommen(stand, ziel)) {
    throw merk instanceof Error ? merk : new NichtUebernommen('die Verantwortlichen');
  }
  return stand;
}
