/**
 * **Titel, Zeit und Kalender eines Termins ändern** (Dienstplaner T3a) – schreibt bei ChurchTools. Die Regeln stehen in
 * `@shared/dienstplan/terminAendern` und `@shared/ct/terminSerie`; gemessen: `dienstplaner-planung/docs/messung-t3.md`.
 *
 * **Alles geht über den Kalendereintrag** (`event.appointmentId`), nie über `/events`: Dort ignoriert ChurchTools `name`
 * und `startDate` still. Das Event folgt dem Eintrag und behält dabei seine ID, seine Dienste und Einteilungen; es geht
 * keine Mail raus. Der Kalender steht **in der Adresse** (`PUT /calendars/{ziel}/appointments/{id}`), nicht im Rumpf.
 *
 * **Frisch lesen, nichts vom Öffnen des Fensters übernehmen:** Zuerst das Event (Kalendereintrag, Kalender, Titel, Zeit),
 * dann der Eintrag. Nach dem Teilen hängt das Event am **neuen** Eintrag – ein zweiter Klick findet deshalb einen
 * Einzeltermin und schreibt per `PUT`, statt noch einmal zu teilen (zusätzlich prüft `nochInSerie` den Tag).
 *
 * **Ein Erfolgssignal ist kein Beleg:** Danach wird das Event frisch gelesen und Titel, Beginn, Ende (auf die Minute) und
 * Kalender verglichen – sonst „ChurchTools hat … nicht übernommen“. Die Zweige einzeln: **ausdrücklich abgelehnt**
 * (`abgelehnt`: 403 von ChurchTools, anderes 4xx) wirft sofort; eine **unklare** Antwort (Netz, Zeitgrenze, 502/504)
 * wird nachgelesen – steht es nicht da, geht der ursprüngliche Fehler weiter („gleich noch einmal“), nie als Erfolg.
 */
import {
  ersterDerSerie,
  nochInSerie,
  serienTag,
  serienWeg,
  teilRumpf,
  terminRumpf,
  terminSperre,
  verschoben,
  type SerienWeg,
} from '@shared/ct/terminSerie';
import {
  aenderungen,
  serienInfo,
  standVonEvent,
  uebernommen,
  zusammenfuehren,
  type EventFrisch,
  type SerienInfo,
  type SerienUmfang,
  type TerminFelder,
} from '@shared/dienstplan/terminAendern';
import { abgelehnt } from '@ui/ct/abgelehnt';
import { ApiError, NichtUebernommen } from '@ui/ct/fehler';
import { terminDaten, terminLaden, terminPfad } from '@ui/ct/kalenderTermin';
import { ctAnfrage, ctDaten } from '@ui/ct/verbindung';

export const TERMIN_VERWEIGERT =
  'ChurchTools erlaubt dir nicht, Titel, Zeit oder Kalender dieses Termins zu ändern.';
export const ANMELDUNG =
  'An diesem Termin hängt eine Anmeldung. Titel und Zeit lassen sich hier nicht ändern – bitte in ChurchTools.';
export const KEIN_EINTRAG =
  'Zu diesem Termin gibt es keinen Kalendereintrag – Titel, Zeit und Kalender lassen sich nur in ChurchTools ändern.';
export const SERIE_GEAENDERT =
  'Die Terminserie hat sich inzwischen geändert – bitte das Fenster schließen und neu öffnen.';

const json = (body: unknown) => JSON.stringify(body);

/** Der Fehler einer unklaren Antwort, falls es einen gab – sonst `sonst`. */
const fehlerOder = (fehler: unknown, sonst: Error): Error =>
  fehler instanceof Error ? fehler : sonst;

/** Das Event frisch – nie aus einem Zwischenspeicher. */
const leseEvent = (eventId: number) => ctDaten<EventFrisch>(`/events/${eventId}`);

/** Titel, Zeit, Kalender und Eintrag des Events – oder die Meldung, warum es nichts zu ändern gibt. */
async function eventStand(eventId: number) {
  const stand = standVonEvent(await leseEvent(eventId));
  if (!stand) throw new ApiError(409, KEIN_EINTRAG);
  return stand;
}

/** Was das Fenster vor dem Speichern wissen will: ist es eine Serie, und wie sieht sie aus? */
export interface Vorschau {
  /** `null` = Einzeltermin. */
  serie: SerienInfo | null;
  /** Der Tag dieses Termins (Ortszeit, `JJJJ-MM-TT`). */
  tag: string;
}

/**
 * **Ist der Termin Teil einer Serie?** (frisch gelesen) – dann fragt das Fenster „Was soll sich ändern?“. Eine Anmeldung am
 * Termin bricht hier schon ab: Dort ändert das Fenster nichts.
 */
export async function terminVorschau(eventId: number, zeitzone: string): Promise<Vorschau> {
  const { appointmentId, felder } = await eventStand(eventId);
  const { roh, termine } = await terminDaten({ kalender: felder.kalender, id: appointmentId });
  const sperre = terminSperre(roh);
  if (sperre === 'anmeldung') throw new ApiError(409, ANMELDUNG);
  const tag = serienTag(felder.beginn, zeitzone);
  return {
    tag,
    serie:
      sperre === 'serie'
        ? serienInfo(termine, ersterDerSerie(roh, felder.beginn, zeitzone), zeitzone)
        : null,
  };
}

/**
 * **Titel, Zeit und Kalender ändern.** `gesehen` = die Felder beim Öffnen des Fensters, `gewollt` = die im Fenster;
 * geschrieben wird nur, was sich gegenüber `gesehen` geändert hat (`zusammenfuehren`), auf dem frisch gelesenen Stand.
 * `umfang` gilt nur bei einer Serie. Wirft, wenn es nicht angekommen ist; gibt es nichts zu ändern, passiert nichts.
 */
export async function terminAendern(q: {
  eventId: number;
  zeitzone: string;
  gesehen: TerminFelder;
  gewollt: TerminFelder;
  umfang: SerienUmfang;
}): Promise<void> {
  const { eventId, zeitzone } = q;
  const { appointmentId, felder: frisch } = await eventStand(eventId);
  const quelle = { kalender: frisch.kalender, id: appointmentId };
  const { roh: t } = await terminDaten(quelle);
  if (terminSperre(t) === 'anmeldung') throw new ApiError(409, ANMELDUNG);

  const ziel = zusammenfuehren(q.gesehen, frisch, q.gewollt);
  const a = aenderungen(frisch, ziel);
  if (!a.irgendeine) return;

  // Der Tag dieses Termins zählt aus dem **Event** (es kennt den Tag, an dem es stattfindet) – nicht aus dem Eintrag.
  const tag = serienTag(frisch.beginn, zeitzone);
  const serie = terminSperre(t) === 'serie';
  const weg: SerienWeg | 'einzel' = serie
    ? (serienWeg(a, q.umfang, ersterDerSerie(t, frisch.beginn, zeitzone)) ?? 'einzel')
    : 'einzel';
  if ((weg === 'teilen-diese' || weg === 'teilen-ab') && !nochInSerie(t, tag, zeitzone))
    throw new ApiError(409, SERIE_GEAENDERT);

  // Der Fehler einer unklaren Antwort – bleibt stehen, falls das Nachlesen zeigt, dass nichts angekommen ist.
  const merk: { fehler: unknown } = { fehler: null };
  const schreibe = async (pfad: string, method: 'PUT' | 'POST', body: unknown) => {
    try {
      return await ctAnfrage<{ data?: { id?: unknown } } | null>(pfad, {
        method,
        body: json(body),
        verweigert: TERMIN_VERWEIGERT,
      });
    } catch (e) {
      if (abgelehnt(e)) throw e;
      merk.fehler = e;
      return null;
    }
  };

  if (weg === 'einzel') {
    await schreibe(
      terminPfad({ kalender: ziel.kalender, id: appointmentId }),
      'PUT',
      terminRumpf(t, ziel),
    );
  } else if (weg === 'serie') {
    // Die ganze Serie: Beginn und Ende der Serie rücken um dieselbe Zeit wie dieser Termin (nur, wenn sich die Zeit ändert).
    const start = typeof t.startDate === 'string' ? t.startDate : null;
    const schluss = typeof t.endDate === 'string' ? t.endDate : null;
    if (!start || !schluss) throw new NichtUebernommen('den Kalendereintrag');
    const zeit = a.zeit
      ? verschoben(start, { alt: frisch.beginn, neu: ziel }, zeitzone)
      : { beginn: start, ende: schluss };
    await schreibe(
      terminPfad({ kalender: ziel.kalender, id: appointmentId }),
      'PUT',
      terminRumpf(t, { titel: ziel.titel, ...zeit }),
    );
  } else {
    // Teilen (wie Protokolle K2b-2): der neue Eintrag entsteht im Kalender des alten.
    await schreibe(
      terminPfad(quelle),
      'POST',
      teilRumpf(t, ziel, weg === 'teilen-diese' ? 'diese' : 'ab', tag),
    );
    // Hat das Event den Eintrag gewechselt? Erst dann ist geteilt – sonst steht es noch am alten (nichts angekommen).
    const nach = await eventStand(eventId);
    if (nach.appointmentId === appointmentId) {
      throw fehlerOder(merk.fehler, new NichtUebernommen('das Herauslösen aus der Serie'));
    }
    merk.fehler = null;
    // Anderer Kalender: den neuen Eintrag nachträglich verschieben – der Zielkalender steht in der Adresse.
    if (a.kalender) {
      const neuerEintrag = { kalender: nach.felder.kalender, id: nach.appointmentId };
      const n = await terminLaden(neuerEintrag);
      if (
        typeof n.title !== 'string' ||
        typeof n.startDate !== 'string' ||
        typeof n.endDate !== 'string'
      )
        throw new NichtUebernommen('den Kalendereintrag');
      await schreibe(
        terminPfad({ kalender: ziel.kalender, id: nach.appointmentId }),
        'PUT',
        terminRumpf(n, { titel: n.title, beginn: n.startDate, ende: n.endDate }),
      );
    }
  }

  // Nachlesen: erst das frisch gelesene Event zählt.
  const stand = standVonEvent(await leseEvent(eventId));
  if (!stand || !uebernommen(stand.felder, ziel)) {
    throw fehlerOder(merk.fehler, new NichtUebernommen('die Änderung am Termin'));
  }
}
