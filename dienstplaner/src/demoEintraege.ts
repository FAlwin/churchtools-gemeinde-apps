/**
 * **Kalendereinträge für den Demo-Modus** (Dienstplaner T3a, „Termin bearbeiten“): beantwortet `GET/PUT/POST
 * /calendars/{kalender}/appointments/{id}` so, wie ChurchTools es gemessen hat (`dienstplaner-planung/docs/messung-t3.md`):
 * - Das **Event behält seine ID** und folgt seinem Kalendereintrag – Titel, Zeit und Kalender wandern mit.
 * - `PUT` ändert den Eintrag – bei einer Serie die **ganze Serie** (jedes ihrer Events rückt um dieselbe Zeit); der
 *   Kalender steht **in der Adresse**, nicht im Rumpf.
 * - `POST` mit `splitDate` **teilt**: „nur diese“ (`splitUntilEnd: false`) löst den Tag als Einzeltermin heraus, „ab dieser“
 *   (`true`) macht aus dem Rest eine neue Serie. Das Event hängt danach am **neuen** Eintrag (`appointmentId`). Bleibt von
 *   der alten Serie nur ein Termin übrig, wird er ein Einzeltermin.
 * Die Events selbst liegen in `demo.ts` und werden hier nur verändert (dieselben Objekte).
 */

import { plusTage } from '@shared/ct/datum';

/** Ein Event der Demo – nur, was Kalendereinträge anfassen. */
export interface DemoEvent {
  id: number;
  name: string;
  startDate: string;
  endDate?: string;
  appointmentId?: number;
  calendar?: { title: string; domainIdentifier: string };
}

/** Die Kalender der Demo (`GET /calendars`); der Planer darf in 1 und 2 bearbeiten (`churchcal` „edit category“). */
export const DEMO_KALENDER = [
  { id: 1, name: 'Gottesdienste', type: 'public' },
  { id: 2, name: 'Gemeindeveranstaltungen', type: 'public' },
  { id: 3, name: 'Jugend', type: 'public' },
];

type Eintrag = Record<string, unknown> & {
  title: string;
  startDate: string;
  endDate: string;
  repeatId: number;
  repeatUntil: string | null;
  exceptions: { date: string }[];
};

const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');
const tagVon = (zeit: string) => zeit.slice(0, 10);

export function eintraegeDemo(events: DemoEvent[]) {
  const kalenderVon = new Map<number, number>();
  const eintraege = new Map<number, Eintrag>();
  let naechsteId = 9000;

  // Aufbau aus den Events: Teilen sich mehrere Events einen Eintrag, ist er eine Serie (alle zwei Wochen).
  for (const e of events) {
    if (e.appointmentId === undefined) continue;
    const gleiche = events.filter((x) => x.appointmentId === e.appointmentId);
    if (eintraege.has(e.appointmentId)) continue;
    const erster = [...gleiche].sort(
      (a, b) => Date.parse(a.startDate) - Date.parse(b.startDate),
    )[0];
    const letzter = gleiche.reduce((a, b) =>
      Date.parse(a.startDate) > Date.parse(b.startDate) ? a : b,
    );
    eintraege.set(e.appointmentId, {
      title: erster.name,
      startDate: erster.startDate,
      endDate: erster.endDate ?? erster.startDate,
      subtitle: null,
      description: null,
      link: null,
      address: null,
      isInternal: false,
      repeatId: gleiche.length > 1 ? 7 : 0,
      repeatFrequency: gleiche.length > 1 ? 2 : null,
      repeatUntil: gleiche.length > 1 ? tagVon(letzter.startDate) : null,
      repeatOption: null,
      additionals: [],
      exceptions: [],
      signup: null,
    });
    kalenderVon.set(e.appointmentId, Number(erster.calendar?.domainIdentifier ?? 1));
  }

  const eventsVon = (id: number) => events.filter((e) => e.appointmentId === id);
  const kalenderName = (id: number) =>
    DEMO_KALENDER.find((k) => k.id === id)?.name ?? `Kalender ${id}`;
  /** Ein Event auf neuen Beginn und neue Dauer setzen. */
  const setzeZeit = (e: DemoEvent, beginnMs: number, dauerMs: number) => {
    e.startDate = iso(beginnMs);
    e.endDate = iso(beginnMs + dauerMs);
  };

  /** Bleibt von einer Serie nur ein Termin übrig, macht ChurchTools daraus einen Einzeltermin (gemessen 29.10.2026). */
  const vereinfachen = (id: number) => {
    const a = eintraege.get(id);
    const rest = eventsVon(id);
    if (!a || a.repeatId === 0 || rest.length > 1) return;
    a.repeatId = 0;
    a.repeatUntil = null;
    a.exceptions = [];
    if (rest[0]) {
      a.startDate = rest[0].startDate;
      a.endDate = rest[0].endDate ?? rest[0].startDate;
    }
  };

  return {
    /** `undefined` = nicht meine Adresse (oder es gibt den Eintrag in diesem Kalender nicht → 404). */
    anfrage(methode: string, pfad: string, rumpf: unknown): unknown {
      const m = /^\/api\/calendars\/(\d+)\/appointments\/(\d+)$/.exec(pfad);
      if (!m) return undefined;
      const kalender = Number(m[1]);
      const id = Number(m[2]);
      const a = eintraege.get(id);
      if (!a) return undefined;
      const r = (rumpf ?? {}) as Record<string, unknown>;

      if (methode === 'GET') {
        // Nur im Kalender, in dem der Eintrag liegt (sonst 404 wie ChurchTools).
        if (kalenderVon.get(id) !== kalender) return undefined;
        const berechnet: Record<string, { startDate: string; endDate: string }> = {};
        eventsVon(id).forEach((e, i) => {
          berechnet[String(i)] = { startDate: e.startDate, endDate: e.endDate ?? e.startDate };
        });
        return { data: { appointment: a, calculatedDates: berechnet } };
      }

      if (methode === 'PUT') {
        // Der Kalender in der Adresse zählt: `PUT /calendars/{ziel}/appointments/{id}` verschiebt den Eintrag dorthin.
        const alterBeginn = Date.parse(a.startDate);
        const beginn = typeof r.startDate === 'string' ? r.startDate : a.startDate;
        const ende = typeof r.endDate === 'string' ? r.endDate : a.endDate;
        const verschiebung = Date.parse(beginn) - alterBeginn;
        const neueDauer = Date.parse(ende) - Date.parse(beginn);
        Object.assign(a, {
          ...r,
          title: typeof r.title === 'string' ? r.title : a.title,
          startDate: beginn,
          endDate: ende,
        });
        kalenderVon.set(id, kalender);
        for (const e of eventsVon(id)) {
          e.name = a.title;
          setzeZeit(e, Date.parse(e.startDate) + verschiebung, neueDauer);
          e.calendar = { title: kalenderName(kalender), domainIdentifier: String(kalender) };
        }
        return { data: a };
      }

      if (methode === 'POST' && typeof r.splitDate === 'string') {
        if (kalenderVon.get(id) !== kalender) return undefined;
        if (a.repeatId === 0) return undefined; // ein Einzeltermin lässt sich nicht teilen
        const tag = r.splitDate;
        const bisEnde = r.splitUntilEnd === true;
        const betroffen = eventsVon(id).filter((e) =>
          bisEnde ? tagVon(e.startDate) >= tag : tagVon(e.startDate) === tag,
        );
        if (betroffen.length === 0) return undefined;
        // „Ab dieser“ am ersten Termin lehnt ChurchTools ab (422, gemessen).
        if (bisEnde && tagVon(a.startDate) >= tag) return undefined;
        const neueId = naechsteId++;
        const beginn = typeof r.startDate === 'string' ? r.startDate : betroffen[0].startDate;
        const ende = typeof r.endDate === 'string' ? r.endDate : (betroffen[0].endDate ?? beginn);
        const verschiebung = Date.parse(beginn) - Date.parse(betroffen[0].startDate);
        const neueDauer = Date.parse(ende) - Date.parse(beginn);
        const titel = typeof r.title === 'string' ? r.title : a.title;
        eintraege.set(neueId, {
          ...a,
          ...r,
          title: titel,
          startDate: beginn,
          endDate: ende,
          repeatId: bisEnde ? a.repeatId : 0,
          repeatUntil: bisEnde ? a.repeatUntil : null,
          exceptions: bisEnde ? a.exceptions.filter((d) => d.date >= tag) : [],
          additionals: [],
        });
        kalenderVon.set(neueId, kalender);
        for (const e of betroffen) {
          e.appointmentId = neueId;
          e.name = titel;
          setzeZeit(e, Date.parse(e.startDate) + verschiebung, neueDauer);
        }
        // Die alte Serie: „nur diese“ bekommt eine Ausnahme, „ab dieser“ endet am Vortag.
        if (bisEnde) a.repeatUntil = plusTage(tag, -1);
        else a.exceptions = [...a.exceptions, { date: tag }];
        vereinfachen(id);
        return { data: { id: neueId } };
      }
      return undefined;
    },
  };
}
