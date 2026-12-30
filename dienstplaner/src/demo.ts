/**
 * **Nur zum Entwickeln** (`npm run dev -w dienstplaner`, dann `…/ccm/dienstplaner/?demo`): spielt die
 * ChurchTools-Antworten nach, in der Form, die an der Test-Instanz gemessen wurde (12. und 13.10.2026),
 * damit die Seite ohne Instanz zu sehen ist. `?demo=mitglied` zeigt jemanden ohne Planer-Recht,
 * `?demo=fehler` den Fehlerfall, `?demo=personenfehler` eine Gruppe, deren Mitglieder in der Ansicht „Personen“
 * beim ersten Mal scheitern. **Klare Sätze (ER-3):** `?demo=leer` – noch keine Dienste angelegt,
 * `?demo=verborgen` – Termine ohne sichtbare Dienste, `?demo=ohneplanung` mit `#/planen` – jemand, der nichts planen darf. Der Termin „Gottesdienst (Live-Probe)“ (107) beginnt immer in 2–3 Minuten nach dem Laden der
 * Seite – an ihm lassen sich in „Live“ die drei Betriebsarten (Reiter „Einstellungen“), das Zeitkonto sowie (L4-3) ±,
 * „Ende voraussichtlich“, „Warum“ und der Fehlklick-Hinweis ausprobieren (Weiter, gleich wieder Zurück);
 * die Seite neu laden setzt ihn zurück. **Rückblick und Ø (L4-4):** Der Gottesdienst vor einer Woche (108, `#/termin/108`) hat einen
 * fertigen Live-Verlauf – Karte „Rückblick“ mit eingeholt/überzogen und einer Zeile „nicht im Schnitt“ (die Gebetsgemeinschaft); die zwei
 * Gottesdienste davor (109, 110) liefern nur ihren Verlauf für „Ø bisher“ (und das leise „Ø“ beim Ablauf bearbeiten, z. B. in 101).
 * **Dauer der Ablaufpunkte (21.12.2026):** Planen › Auswertung, Zeitraum „Letzte 3 Monate“, Unterreiter „Dauer der Ablaufpunkte“ –
 * 108–112 mit wechselnden Liedern; 112 kennt seine Lieder nur aus dem Ablauf (nachgelesen).
 * **Meine Anzeige (L4-5):** Reiter „Einstellungen“ → sechs Haken; gespeichert wird in einer Personen-Datei (hier im Speicher, `personenDateiDemo`).
 * Wird nie mitgebaut (siehe `main.tsx`).
 */
import { beitragDemo, DEMO_GESANG_GRUPPEN } from './demoBeitrag';
import { csvImportDemo } from './demoCsvImport';
import {
  einrichtungDemo,
  grosseAblagen,
  grosseDaten,
  grosseWerte,
  istEinrichtenDemo,
} from './demoEinrichtung';
import { liveListe } from '@shared/ct/liveAgenda';
import { ausnahmeSetzen, wechselAus, zusammenfuehren, type Wechsel } from '@shared/ct/liveVerlauf';
import { verlaufText } from '@shared/dienstplan/liveVerlaufSpeicher';
import { SPERREN_ART, SPERREN_FASSUNG, aendereSperren } from '@shared/dienstplan/sperren';
import type { CtAgendaItem } from '@shared/ct/typen';
import { DEMO_KALENDER, eintraegeDemo } from './demoEintraege';
import { PP_DEMO_KATEGORIE, ppDemo } from './demoPropresenter';

const PLANER = {
  view: true,
  'view servicegroup': [1, 3, 4],
  'edit servicegroup': [3, 4],
  'edit agenda': [1, 2, 3, 4, 5],
  'edit events': [1, 2, 3, 4, 5],
  // „Verantwortlich“ im Fenster „Termin bearbeiten“ (T3c): Stammdaten bearbeiten – nur der Planer, das Mitglied nicht.
  'edit masterdata': true,
  // Nicht global: Die Ansicht „Personen“ (Wunsch 5, P1) prüft das Recht je Gruppe – Technik und Musik ja, Programm nein
  // (`/api/permissions/internal/groups` unten), damit „Abwesenheiten nicht sichtbar“ zu sehen ist.
  'manage absent': false,
};
/** Fälle ohne Planer-Recht: `mitglied` und `verborgen` leiten die Technik (planen dort also), `ohneplanung` leitet nichts. */
const istMitglied = (fall: string) => ['mitglied', 'verborgen', 'ohneplanung'].includes(fall);
const MITGLIED = {
  view: false,
  'view servicegroup': [],
  'edit servicegroup': [],
  'edit agenda': [],
  'edit events': [],
  'edit masterdata': false,
  'manage absent': false,
};

/** Ein Zeitpunkt `tage` nach heute um `uhr` (UTC), damit die Demo nie veraltet. */
function zeit(tage: number, uhr: string): string {
  const d = new Date(Date.now() + tage * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${uhr}:00Z`;
}

/** Plätze wie gemessen (Live, 13.10.2026): frei = ohne Namen; `isAccepted` = zugesagt. Jeder Platz hat eine ID,
 * die sich wie in ChurchTools bei jedem Schreiben ändert (E0). */
let naechstePlatzId = 700;
const platz = (
  serviceId: number,
  personId: number | null,
  name: string | null,
  isAccepted = false,
) => ({
  id: naechstePlatzId++,
  serviceId,
  index: null as number | null,
  personId,
  name,
  isAccepted,
});

/**
 * Dateien am Termin (T2a/T2b) wie gemessen: ausführlich unter `/files/service/{id}` (mit Größe und `meta`), kurz als
 * `eventFiles` am Termin. Hochladen geht in der Demo nicht (das läuft über `XMLHttpRequest`, die Demo ersetzt `fetch`).
 */
const DEMO_DATEIEN = new Map<number, Record<string, unknown>[]>();
let naechsteDateiId = 900;
function demoDatei(eventId: number, name: string, typ: 'file' | 'link', size: number | null) {
  const id = naechsteDateiId++;
  const fileUrl =
    typ === 'link'
      ? 'https://example.org/liedtexte'
      : `${location.origin}/?q=public/filedownload&id=${id}`;
  const liste = DEMO_DATEIEN.get(eventId) ?? [];
  liste.push({
    id,
    name,
    type: typ,
    fileUrl,
    size,
    meta: { createdDate: zeit(-1, '10:05'), createdPerson: { title: 'Alwin Friesen' } },
  });
  DEMO_DATEIEN.set(eventId, liste);
}
/** Die kurze Form am Termin, wie die Terminliste sie liefert. */
const eventFiles = (eventId: number) =>
  (DEMO_DATEIEN.get(eventId) ?? []).map((f) => ({
    title: f.name,
    domainType: f.type === 'link' ? 'link' : 'file',
    domainIdentifier: String(f.id),
    frontendUrl: f.fileUrl,
  }));

/**
 * Beginn der Live-Probe (Termin 107): die nächste volle Minute in 2–3 Minuten – beim Laden der Demo festgelegt, damit der
 * Termin in der Liste und die Zeiten im Ablauf (`ablaufDemo`) dasselbe sagen.
 */
const LIVE_BEGINN = Math.floor(Date.now() / 60_000) * 60_000 + 3 * 60_000;

const TERMINE = [
  {
    id: 101,
    name: 'Gottesdienst',
    startDate: zeit(4, '08:00'),
    endDate: zeit(4, '10:00'),
    // „Weitere Infos“ (T1): das „i“ in ChurchTools.
    description:
      'Abendmahl – bitte Becher vorbereiten (Küche).\nGäste aus Siegburg, Begrüßung durch David.',
    eventServices: [
      platz(1, 19, 'Spike', true),
      platz(6, 1, 'Alwin', true),
      platz(7, null, null),
      platz(9, 1, 'Alwin'),
      platz(9, 19, 'Spike', true),
    ],
  },
  {
    // Die Live-Probe (L4-2): beginnt in 2–3 Minuten und hat Vorlauf – so zeigt die Live-Ansicht die Betriebsarten und das
    // Zeitkonto (ein Termin in vier Tagen ergäbe beim „Starten“ ein Konto von +5689 Minuten). Alwin steuert (Ton).
    id: 107,
    name: 'Gottesdienst (Live-Probe)',
    startDate: new Date(LIVE_BEGINN).toISOString(),
    endDate: new Date(LIVE_BEGINN + 90 * 60_000).toISOString(),
    eventServices: [platz(6, 1, 'Alwin', true), platz(9, 19, 'Spike', true)],
  },
  {
    id: 102,
    name: 'Gebetsabend',
    startDate: zeit(7, '17:00'),
    endDate: zeit(7, '18:30'),
    // Ein Gast im Gesang (Name ohne Person) – die Ansicht „Personen“ zeigt ihn in der Zeile „Gäste“.
    // Anna steht hier in Licht (Fokus-Modus, Wunsch 11): In „Wer kann?“ erscheint sie mit Einsatz in der Nähe, im Suchfeld
    // „Person hervorheben“ und als Fokus-Ziel in der Matrix.
    eventServices: [
      platz(6, 19, 'Spike', true),
      platz(7, 46, 'Anna Klassen', true),
      platz(9, null, 'Lea Hartmann', true),
    ],
  },
  {
    id: 103,
    name: 'Gottesdienst',
    startDate: zeit(11, '08:00'),
    endDate: zeit(11, '10:00'),
    // Zweite offene Anfrage an Alwin (Licht) – damit „Alle zusagen“ (E7-1) in der Demo erscheint.
    eventServices: [platz(6, null, null), platz(7, 1, 'Alwin'), platz(9, 19, 'Spike')],
  },
  // Die Gottesdienste der letzten fünf Wochen: 108 mit Ablauf und Rückblick, 109–111 nur mit ihrem Live-Verlauf (für „Ø bisher“ und
  // „Dauer der Ablaufpunkte“), 112 mit einem Verlauf von vor dem Mitschreiben der Lieder und seinem Ablauf (zum Nachlesen).
  ...[108, 109, 110, 111, 112].map((id, i) => ({
    id,
    name: 'Gottesdienst',
    startDate: zeit(-7 * (i + 1), '08:00'),
    endDate: zeit(-7 * (i + 1), '10:00'),
    eventServices: [platz(6, 1, 'Alwin', true), platz(9, 19, 'Spike', true)],
  })),
  {
    id: 104,
    name: 'Gemeindeversammlung',
    startDate: zeit(16, '17:00'),
    endDate: zeit(16, '19:00'),
    isCanceled: true,
    eventServices: [] as ReturnType<typeof platz>[],
  },
  {
    id: 105,
    name: 'Gebetsabend',
    startDate: zeit(21, '17:00'),
    endDate: zeit(21, '18:30'),
    // Ben ist hier nur angefragt – im Fokus „1 angefragt“.
    // Ein zweiter, freier Platz im Gesang (Eintragen per Klick in „Personen“, P2a): Anna trägt sich sauber ein, Alwin hat
    // am Tag schon Licht (Warnung „anderer Dienst“ – dazu ist er krank: beide Sätze), Clara ist im Urlaub (Warnung
    // „abwesend“). Voll sind Gesang am 23.11. (Gast) und am 27.11. – dort kommt der Hinweis „Dienst voll“.
    eventServices: [
      platz(7, 1, 'Alwin', true),
      platz(9, 49, 'Ben Wiebe', false),
      platz(9, null, null),
    ],
  },
  {
    id: 106,
    name: 'Gottesdienst',
    startDate: zeit(39, '09:00'),
    endDate: zeit(39, '11:00'),
    eventServices: [platz(6, 19, 'Spike', true), platz(7, 1, 'Alwin', true), platz(9, null, null)],
  },
].map((t) => ({
  ...t,
  // Wie ChurchTools: Jeder Termin nennt seinen Kalender – ohne ihn scheiterte „Ablauf anlegen“ in der Matrix-Demo
  // („Kalender unbekannt“, gefunden beim Durchklicken von E6-6b). Gebetsabende in einem eigenen Kalender, damit der
  // Filter „Kalender“ (Wunsch 6) in der Demo etwas zu wählen hat.
  calendar:
    t.name === 'Gebetsabend'
      ? { title: 'Gemeindeveranstaltungen', domainIdentifier: '2' }
      : { title: 'Gottesdienste', domainIdentifier: '1' },
  // Der Kalendereintrag dazu (T3a, „Termin bearbeiten“): Die beiden Gebetsabende teilen sich eine Serie (alle zwei Wochen),
  // jeder andere Termin hat seinen eigenen Eintrag. Das Event behält seine ID, wenn der Eintrag geteilt oder verschoben wird.
  appointmentId: t.name === 'Gebetsabend' ? 902 : 900 + t.id,
  // Die Verantwortlichen (T3c): `adminIds` am Event – beim ersten Gottesdienst ist Spike eingetragen, sonst niemand.
  adminIds: t.id === 101 ? [19] : ([] as number[]),
}));
/** Die Kalendereinträge der Demo – `GET/PUT/POST /calendars/{k}/appointments/{id}` (siehe `demoEintraege.ts`). */
const EINTRAEGE = eintraegeDemo(TERMINE);
// Wie ChurchTools: Hat ein Dienst mehrere Plätze, sind sie durchgezählt (1, 2, …), sonst `null`.
function durchzaehlen(t: (typeof TERMINE)[number]) {
  for (const p of t.eventServices) {
    const gleiche = t.eventServices.filter((q) => q.serviceId === p.serviceId);
    p.index = gleiche.length > 1 ? gleiche.indexOf(p) + 1 : null;
  }
}
TERMINE.forEach(durchzaehlen);

/** Namen, die ChurchTools beim Einteilen an den Platz schreibt (Personen aus „Wer kann?“). */
const NAMEN: Record<number, string> = {
  1: 'Alwin',
  19: 'Spike',
  46: 'Anna Klassen',
  49: 'Ben Wiebe',
  52: 'Clara Dyck',
  55: 'David Penner',
};

/**
 * Termine, die in der Demo über „Absagen“ (T3b) abgesagt wurden. Wie in ChurchTools (gemessen 02.12.2026) fehlen sie danach in
 * `GET /events?from&to` (ohne `canceled=true`), `GET /events/{id}` liefert sie weiter mit `isCanceled: true`. (Die Gemeinde-
 * versammlung 104 ist von Anfang an als abgesagt angelegt und bleibt in der Liste – sie zeigt das Etikett „abgesagt“.)
 */
const DEMO_ABSAGEN = new Set<number>();

/**
 * „Termin absagen“ (T3b) wie gemessen: `POST /events/{id}/cancel` `{ sendMail }` → 204 (die Demo verschickt keine Mail),
 * `DELETE /events/{id}` → 204 (danach 404; der Kalendereintrag bleibt). `undefined` = nicht meine Anfrage.
 */
function absagenDemo(methode: string, pfad: string): Response | undefined {
  const absage = /^\/api\/events\/(\d+)\/cancel$/.exec(pfad);
  const loeschen = /^\/api\/events\/(\d+)$/.exec(pfad);
  if (!(absage && methode === 'POST') && !(loeschen && methode === 'DELETE')) return undefined;
  const id = Number((absage ?? loeschen)![1]);
  const t = TERMINE.find((x) => x.id === id);
  if (!t) return new Response('{}', { status: 404 });
  if (absage) {
    Object.assign(t, { isCanceled: true });
    DEMO_ABSAGEN.add(id);
  } else {
    TERMINE.splice(TERMINE.indexOf(t), 1);
  }
  return new Response(null, { status: 204 });
}

/**
 * Personen für „Verantwortlich“ (T3c) wie gemessen: `GET /persons?ids[]=…` liefert `id`, `firstName`, `lastName`; die Suche
 * (`GET /search?query=…&domain_types[]=person`) nur Nummer und Titel. Es gibt die Personen aus `NAMEN`.
 */
function personenDemo(pfad: string, suche: URLSearchParams): { data: unknown } | undefined {
  const teile = (id: number) => (NAMEN[id] ?? '').split(' ');
  const person = (id: number) => ({
    id,
    firstName: teile(id)[0],
    lastName: teile(id).slice(1).join(' '),
  });
  if (pfad === '/api/persons') {
    return {
      data: suche
        .getAll('ids[]')
        .map(Number)
        .filter((id) => id in NAMEN)
        .map(person),
    };
  }
  if (pfad === '/api/search') {
    const q = (suche.get('query') ?? '').toLowerCase();
    return {
      data: Object.entries(NAMEN)
        .filter(([, name]) => name.toLowerCase().includes(q))
        .map(([id, name]) => ({
          domainType: 'person',
          domainIdentifier: id,
          title: name,
        })),
    };
  }
  return undefined;
}

/** Abgesagte Plätze, wie sie vorher waren – für `undo` (E7-1). */
const DEMO_ABGESAGT = new Map<number, (typeof TERMINE)[number]['eventServices'][number]>();

/**
 * Einteilen (E4-4) wie gemessen: `PUT …/servicerequests/{platz}` mit Person bzw. Name, `POST …/decline` leert;
 * jedes Schreiben vergibt dem Platz eine **neue ID**, eine veraltete ID ändert nichts. Gesendet wird an
 * Anna, Ben, … – die Demo verschickt natürlich nichts.
 */
function einteilenDemo(methode: string, pfad: string, rumpf: unknown): unknown {
  const eintrag = EINTRAEGE.anfrage(methode, pfad, rumpf);
  if (eintrag !== undefined) return eintrag;
  const dateien = /^\/api\/files\/service\/(\d+)(\/link)?$/.exec(pfad);
  if (dateien && methode === 'GET') return { data: DEMO_DATEIEN.get(Number(dateien[1])) ?? [] };
  if (dateien && dateien[2] && methode === 'POST') {
    const r = rumpf as { name: string; url: string };
    demoDatei(Number(dateien[1]), r.name, 'link', null);
    const neu = DEMO_DATEIEN.get(Number(dateien[1]))!.at(-1)!;
    neu.fileUrl = r.url;
    return { data: neu };
  }
  const datei = /^\/api\/files\/(\d+)$/.exec(pfad);
  if (datei && (methode === 'PATCH' || methode === 'DELETE')) {
    for (const [eventId, liste] of DEMO_DATEIEN) {
      const f = liste.find((x) => x.id === Number(datei[1]));
      if (!f) continue;
      if (methode === 'PATCH') f.name = (rumpf as { name: string }).name;
      else
        DEMO_DATEIEN.set(
          eventId,
          liste.filter((x) => x !== f),
        );
      return { data: null };
    }
    return undefined;
  }
  const termin = /^\/api\/events\/(\d+)$/.exec(pfad);
  if (termin && methode === 'GET') {
    // 90: ein vergangener Termin (nicht in der Liste „ab heute“); 91 gibt es nicht → 404 (gemessen).
    const t =
      TERMINE.find((x) => x.id === Number(termin[1])) ??
      (Number(termin[1]) === 90
        ? { id: 90, name: 'Gottesdienst', startDate: zeit(-10, '08:00'), eventServices: [] }
        : undefined);
    return t ? { data: { ...t, eventFiles: eventFiles(t.id) } } : undefined;
  }
  // „Weitere Infos“ (T1) wie gemessen (#1239): `PATCH` übernimmt nur, was mitgeschickt wird – `description` (`null`
  // leert); `isCanceled` bleibt, wie es ist.
  if (termin && methode === 'PATCH') {
    const t = TERMINE.find((x) => x.id === Number(termin[1]));
    if (!t) return undefined;
    const r = rumpf as { description?: string | null; adminIds?: number[] };
    if ('description' in r) Object.assign(t, { description: r.description ?? null });
    // Verantwortliche (T3c) wie gemessen: `adminIds` ersetzt die Liste, keine Mail (die Demo verschickt ohnehin nichts).
    if (Array.isArray(r.adminIds)) Object.assign(t, { adminIds: r.adminIds });
    return { data: t };
  }
  // Anzahl der Plätze (E4-5-3), wie gemessen: mehr → neue freie Plätze, weniger → leere zuerst weg.
  const anzahl = /^\/api\/events\/(\d+)\/eventservices$/.exec(pfad);
  if (anzahl && methode === 'PUT') {
    const t = TERMINE.find((x) => x.id === Number(anzahl[1]));
    const r = rumpf as { services: { serviceId: number; count: number }[] };
    if (t) {
      for (const { serviceId, count } of r.services) {
        const eigene = () => t.eventServices.filter((q) => q.serviceId === serviceId);
        while (eigene().length < count) t.eventServices.push(platz(serviceId, null, null));
        for (const q of [...eigene()].reverse()) {
          if (eigene().length <= count) break;
          if (!q.name) t.eventServices.splice(t.eventServices.indexOf(q), 1);
        }
      }
      durchzaehlen(t);
    }
    return { data: null };
  }
  // Eigene Antworten (E7-1) wie gemessen: `accept` sagt zu (neue ID), `undo` setzt auf „angefragt“ zurück – nach einer
  // Zusage mit deren ID, nach einer Absage mit der ursprünglichen.
  const antwort = /^\/api\/events\/(\d+)\/servicerequests\/(\d+)\/(accept|undo)$/.exec(pfad);
  if (antwort) {
    const t = TERMINE.find((x) => x.id === Number(antwort[1]));
    const id = Number(antwort[2]);
    const p = t?.eventServices.find((q) => q.id === id);
    if (antwort[3] === 'accept' && p) Object.assign(p, { id: naechstePlatzId++, isAccepted: true });
    if (antwort[3] === 'undo') {
      if (p) Object.assign(p, { isAccepted: false });
      const alt = DEMO_ABGESAGT.get(id);
      const frei = t?.eventServices.find((q) => q.serviceId === alt?.serviceId && !q.name);
      if (alt && frei) Object.assign(frei, { ...alt, isAccepted: false });
    }
    return { data: null };
  }
  // Einen FREIEN Platz selbst übernehmen (E5c-6, „Übernehmen“) wie gemessen: `PUT /persons/{ich}/servicerequests/{platz}`
  // mit `{isAccepted:true}` → neuer Eintrag (neue ID), zugesagt. Besetzte Plätze übernimmt ChurchTools nicht (403).
  const selbst = /^\/api\/persons\/(\d+)\/servicerequests\/(\d+)$/.exec(pfad);
  if (selbst && methode === 'PUT') {
    const platzDa = TERMINE.flatMap((t) => t.eventServices).find((q) => q.id === Number(selbst[2]));
    if (!platzDa || platzDa.name) return undefined;
    const person = Number(selbst[1]);
    Object.assign(platzDa, {
      id: naechstePlatzId++,
      personId: person,
      name: NAMEN[person] ?? `Person ${person}`,
      isAccepted: true,
    });
    return { data: null };
  }
  const m = /^\/api\/events\/(\d+)\/servicerequests\/(\d+)(\/decline)?$/.exec(pfad);
  if (!m) return undefined;
  const p = TERMINE.find((x) => x.id === Number(m[1]))?.eventServices.find(
    (q) => q.id === Number(m[2]),
  );
  if (p && m[3]) DEMO_ABGESAGT.set(p.id, { ...p });
  if (p) {
    const r = (m[3] ? { personId: null, name: null, isAccepted: false } : rumpf) as {
      personId: number | null;
      name: string | null;
      isAccepted: boolean;
    };
    Object.assign(p, {
      id: naechstePlatzId++,
      personId: r.personId,
      name: r.personId === null ? r.name : (NAMEN[r.personId] ?? `Person ${r.personId}`),
      isAccepted: r.isAccepted,
    });
  }
  return { data: null };
}

/**
 * „Wer kann?“ in der Form, die E4-0 gemessen hat (`candidates`): Punkte mit Begründungen, Auslastung je
 * Monat, Abwesenheit mit Grund, Dienste am selben Tag. Ben hat einen „Hat zuvor abgesagt“-Abzug – der darf
 * ihn nicht nach unten schieben (Alwin, 14.10.2026).
 */
function werKannDemo(eventId: number): unknown {
  const t = TERMINE.find((x) => x.id === eventId);
  const monat = (t?.startDate ?? zeit(0, '08:00')).slice(0, 7);
  const person = (id: number, vorname: string, nachname: string) => ({
    title: `${vorname} ${nachname}`,
    domainIdentifier: String(id),
    domainAttributes: { firstName: vorname, lastName: nachname },
  });
  const k = (
    p: ReturnType<typeof person>,
    o: { score?: number; hints?: object[]; monat?: number; abwesend?: string; amTag?: string[] },
  ) => ({
    person: p,
    score: o.score ?? 0,
    scoreHints: o.hints ?? [],
    monthlyUtilization: o.monat ? { [monat]: o.monat } : {},
    absences: o.abwesend
      ? [{ absenceReason: { nameTranslated: o.abwesend }, comment: 'privat – wird nicht gezeigt' }]
      : [],
    servicesOnSameDay: (o.amTag ?? []).map((serviceName) => ({ eventService: { serviceName } })),
    servicesPreviouslyDeclined: [],
  });
  return {
    data: [
      k(person(46, 'Anna', 'Klassen'), { score: -3, monat: 1 }),
      k(person(49, 'Ben', 'Wiebe'), {
        score: -500,
        hints: [
          {
            score: -500,
            reason: 'service.previously-declined',
            nameTranslated: 'Hat zuvor abgesagt',
          },
        ],
      }),
      k(person(52, 'Clara', 'Dyck'), { score: -9, monat: 3 }),
      k(person(55, 'David', 'Penner'), { score: -1000, abwesend: 'Urlaub' }),
      k(person(1, 'Alwin', 'Friesen'), { score: -253, monat: 1, amTag: ['Ton'] }),
      k(person(19, 'Spike', 'Musiker'), { score: -6, monat: 2 }),
    ],
  };
}

/**
 * Die Liederliste (LW2b) – für die Liedauswahl im Punkt-Fenster und die Lied-Karten. Form wie `/api/songs` (gemessen
 * #322): Nummer als Zeichenkette, Tonart am Arrangement, eine Seite.
 */
const LIEDER = {
  data: [
    {
      id: 25,
      name: 'Treu',
      author: 'Tobias Gerster',
      ccli: '4328979',
      arrangements: [{ id: 31, name: 'Standard', keyOfArrangement: 'E', isDefault: true }],
    },
    {
      id: 26,
      name: 'Halleluja',
      author: null,
      ccli: null,
      arrangements: [{ id: 32, name: 'Standard', keyOfArrangement: 'C', isDefault: true }],
    },
    {
      id: 27,
      name: 'Way Maker',
      author: 'Osinachi Kalu Okoro Egbu',
      ccli: '7115744',
      arrangements: [{ id: 33, name: 'Standard', keyOfArrangement: 'E', isDefault: true }],
    },
  ],
  meta: { pagination: { lastPage: 1 } },
};

/** Die Mitglieder einer CT-Gruppe, wie `GET /groups/{id}/members` sie liefert (nur aktive, eine Seite). */
function mitglieder(...personen: [number, string][]) {
  return {
    data: personen.map(([personId, title]) => ({
      personId,
      person: {
        title,
        initials: title
          .split(' ')
          .map((w) => w[0])
          .join(''),
        imageUrl: null,
      },
      groupTypeRoleId: 15,
      groupMemberStatus: 'active',
    })),
    meta: { pagination: { lastPage: 1 } },
  };
}

/** Eine Abwesenheit, wie `GET /groups/{id}/absences` sie liefert (ganztägig). */
const abwesenheit = (id: number, personId: number, grund: string, von: string, bis: string) => ({
  id,
  person: { title: `Person ${personId}`, domainIdentifier: String(personId) },
  absenceReason: { name: `absent.reason.${grund}`, nameTranslated: grund },
  startDate: von.slice(0, 10),
  startTime: null,
  endDate: bis.slice(0, 10),
  endTime: null,
});

function daten(fall: string): Record<string, unknown> {
  // `?demo=leer`: eine Gemeinde, die in ChurchTools noch keine Dienstkategorien und Dienste angelegt hat.
  const leer = fall === 'leer' && {
    '/api/services': { data: [] },
    '/api/servicegroups': { data: [] },
  };
  return { ...grundDaten(fall), ...leer, ...grosseDaten(fall) };
}

function grundDaten(fall: string): Record<string, unknown> {
  return {
    '/api/songs': LIEDER,
    '/api/whoami': { data: { id: 1, firstName: istMitglied(fall) ? 'Spike' : 'Alwin' } },
    '/api/persons/1/groups': {
      data: [
        {
          group: { title: 'Technik', domainIdentifier: '7' },
          groupTypeRoleId: fall === 'ohneplanung' ? 15 : 16,
          groupMemberStatus: 'active',
        },
        {
          group: { title: 'Lobpreisteam', domainIdentifier: '9' },
          groupTypeRoleId: 15,
          groupMemberStatus: 'active',
        },
      ],
    },
    '/api/group/roles': {
      data: [
        { id: 16, name: 'Leiter', isLeader: true },
        { id: 15, name: 'Mitarbeiter', isLeader: false },
      ],
    },
    '/api/calendars': { data: DEMO_KALENDER },
    '/api/info': { siteName: 'Evangeliumschristen- Gemeinde e.V.' },
    '/api/permissions/global': {
      data: {
        // `?pp=nichtpruefbar`: Kategorien erstellen ja, „Berechtigungen verwalten“ nein → „nicht prüfbar“ (A17-6d, Regel 3).
        churchcore: {
          'administer persons':
            !istMitglied(fall) &&
            new URLSearchParams(window.location.search).get('pp') !== 'nichtpruefbar',
        },
        churchservice: istMitglied(fall) ? MITGLIED : PLANER,
        // „Termin bearbeiten“ (T3a): Titel, Zeit und Kalender nur in Kalendern mit „Kalender bearbeiten“ – der Planer in
        // „Gottesdienste“ und „Gemeindeveranstaltungen“, nicht in „Jugend“.
        churchcal: { 'edit category': istMitglied(fall) ? [] : [1, 2] },
      },
    },
    // Abwesend am Tag der offenen Anfrage (Gesang, erster Gottesdienst) – die Startseite warnt.
    '/api/persons/1/absences': {
      data: [
        { id: 1, startDate: zeit(4, '00:00').slice(0, 10), endDate: zeit(4, '00:00').slice(0, 10) },
        {
          id: 2,
          startDate: zeit(30, '00:00').slice(0, 10),
          endDate: zeit(33, '00:00').slice(0, 10),
        },
      ],
    },
    // Ansicht „Personen“ (Wunsch 5, P1) – Mitglieder je CT-Gruppe, Form wie `GET /groups/{id}/members` (gemessen 13.11.):
    // Technik (7), Lobpreisteam (9, Gesang) und Programm (6, Predigt). Alwin steht in Technik UND im Lobpreisteam.
    '/api/groups/7/members': mitglieder(
      [1, 'Alwin Friesen'],
      [49, 'Ben Wiebe'],
      [55, 'David Penner'],
    ),
    '/api/groups/9/members': mitglieder(
      [1, 'Alwin Friesen'],
      [19, 'Spike Musiker'],
      [46, 'Anna Klassen'],
      [52, 'Clara Dyck'],
    ),
    '/api/groups/6/members': mitglieder([19, 'Spike Musiker'], [55, 'David Penner']),
    // `GET /groups/{id}/absences`, wie gemessen auch vor `from` begonnene (David). Spike fehlt am letzten Termin und ist als
    // Ton eingeteilt (Warnfall), Clara hat am dritten Urlaub; Gruppe 6 (Programm): ohne Recht, wird gar nicht gefragt.
    '/api/groups/7/absences': {
      data: [
        abwesenheit(1, 55, 'Urlaub', zeit(-3, '00:00'), zeit(5, '00:00')),
        abwesenheit(2, 49, 'Krank', zeit(7, '00:00'), zeit(7, '00:00')),
      ],
    },
    '/api/groups/9/absences': {
      data: [
        abwesenheit(3, 52, 'Urlaub', zeit(11, '00:00'), zeit(11, '00:00')),
        abwesenheit(4, 19, 'Urlaub', zeit(38, '00:00'), zeit(40, '00:00')),
        abwesenheit(5, 46, 'Abwesend', zeit(39, '00:00'), zeit(39, '00:00')),
        // Am Gebetsabend mit dem freien Gesangs-Platz (P2a): Clara im Urlaub, Alwin krank (und dort schon in Licht).
        abwesenheit(6, 52, 'Urlaub', zeit(20, '00:00'), zeit(22, '00:00')),
        abwesenheit(7, 1, 'Krank', zeit(21, '00:00'), zeit(21, '00:00')),
      ],
    },
    // Das Recht „Abwesenheiten sehen“ (`+view absence`) je Gruppe – Programm (6) hat es nicht.
    '/api/permissions/internal/groups': {
      data: {
        '7': { churchservice: { '+view absence': true } },
        '9': { churchservice: { '+view absence': true } },
        '6': { churchservice: { '+view absence': false } },
      },
    },
    // Reiter „Abwesenheiten“ (E7-2c): Gründe wie gemessen; eigene Dienste je Termin bleiben in der Demo leer.
    '/api/event/masterdata': {
      data: {
        absenceReasons: [
          { id: 3, name: 'absent.reason.sick', nameTranslated: 'Krank', sortKey: 0 },
          { id: 2, name: 'absent.reason.vacation', nameTranslated: 'Urlaub', sortKey: 1 },
          { id: 1, name: 'absent.reason.absence', nameTranslated: 'Abwesend', sortKey: 2 },
        ],
      },
    },
    '/api/persons/1/servicerequests': { data: [], meta: { pagination: { lastPage: 1 } } },
    // Tausch (E7-3): keine Tausch-Anfragen in der Demo.
    '/api/persons/1/exchangerequests': { data: [] },
    '/api/services': {
      data: [
        // Predigt (Programm): der Demo-Planer darf sie nur ansehen – zeigt „nur ansehen“ (16.10.2026).
        { id: 1, name: 'Predigt', serviceGroupId: 1, groupIds: [6] },
        // Ton darf die Live-Agenda steuern (E6b-2 L3) – Alwin ist an 101 als Ton eingeteilt.
        { id: 6, name: 'Ton', serviceGroupId: 3, groupIds: [7], allowControlLiveAgenda: true },
        { id: 7, name: 'Licht', serviceGroupId: 3, groupIds: [7] },
        // Kamera: Technik, aber an keinem Termin im Zeitraum eingeplant – im Plätze-Fach steht sie mit 0 („nicht
        // vorgesehen“), „+“ schaltet sie ein; die Vorlage „Gottesdienst mit Kamera“ nimmt sie dazu.
        { id: 8, name: 'Kamera', serviceGroupId: 3, groupIds: [7] },
        { id: 9, name: 'Gesang', serviceGroupId: 4, groupIds: DEMO_GESANG_GRUPPEN },
      ],
    },
    // Terminvorlagen (Plätze-Fach „Vorlage übernehmen“), Form wie gemessen am 13.11.2026. Kalender 1 = Gottesdienste.
    // Die Vorlage „Gottesdienst mit Kamera“ nennt auch Gesang (Musik) und Predigt (Programm): Im Fach „Technik“ ändert sie
    // nur Ton, Licht und Kamera – Dienste anderer Gruppen übergeht sie still (16.11.2026).
    '/api/eventtemplates': {
      data: [
        {
          id: 0,
          templateName: 'Standard',
          calendarId: 1,
          eventName: 'Gottesdienst',
          services: [
            { serviceId: 6, count: 1 },
            { serviceId: 7, count: 1 },
            { serviceId: 9, count: 2 },
          ],
        },
        {
          id: 3,
          templateName: 'Gottesdienst mit Kamera',
          calendarId: 1,
          eventName: 'Gottesdienst',
          services: [
            { serviceId: 6, count: 1 },
            { serviceId: 7, count: 1 },
            { serviceId: 9, count: 3 },
            { serviceId: 8, count: 1 },
            { serviceId: 1, count: 1 },
          ],
        },
        {
          id: 1,
          templateName: 'Gebetsabend',
          calendarId: 2,
          eventName: 'Gebetsabend',
          services: [{ serviceId: 6, count: 1 }],
        },
      ],
    },
    '/api/servicegroups': {
      data: [
        { id: 1, name: 'Programm', nameTranslated: 'Programm', sortKey: 10 },
        { id: 3, name: 'Technik', nameTranslated: 'Technik', sortKey: 30 },
        { id: 4, name: 'Musik', nameTranslated: 'Musik', sortKey: 40 },
      ],
    },
  };
}

/** Eine Ablauf-Vorlage wie in der Test-Instanz (Vorlage 28, E6-5b). */
const VORLAGEN = [
  {
    id: 28,
    name: 'Gottesdienst',
    calendarId: 1,
    items: [
      { title: 'Ankommen', duration: 600 },
      { title: 'Lobpreis', duration: 1200 },
      { title: 'Begrüßung', duration: 300 },
      { title: 'Predigt', duration: 1800 },
      { title: 'Segen', duration: 300 },
    ],
  },
];

/** Ein einzelner Termin (E6-5b: Name des verbundenen Termins in der Nachfrage). */
function einTermin(id: number): { data: unknown } | undefined {
  const t = TERMINE.find((x) => x.id === id);
  return t && { data: { ...t, eventFiles: eventFiles(t.id) } };
}

/** Wie ChurchTools: nur Termine ab `from` (Tag) und vor `to` (Tag, ausgeschlossen) – sonst stimmt „Oktober“ nicht. */
function termineVonBis(von: string | null, bis: string | null) {
  return TERMINE.filter(
    (t) =>
      !DEMO_ABSAGEN.has(t.id) &&
      (!von || t.startDate.slice(0, 10) >= von) &&
      (!bis || t.startDate.slice(0, 10) < bis),
  ).map((t) => ({ ...t, eventFiles: eventFiles(t.id) }));
}

// Dateien wie in der Test-Instanz (T2b): am ersten Gottesdienst drei Dateien und ein Link, am Gebetsabend ein Link.
demoDatei(101, 'Predigt-Folien.pdf', 'file', 2_516_582);
demoDatei(101, 'Rückblick-Video.mp4', 'file', 98_566_144);
demoDatei(101, 'Liedtexte', 'link', null);
demoDatei(101, 'Ablauf-Notizen.txt', 'file', 1_200);
demoDatei(102, 'website', 'link', null);

type DemoPunkt = { id: number; duration?: number; ausgeblendet?: boolean } & Record<
  string,
  unknown
>;

/**
 * **Der Ablauf des Gottesdienstes vor einer Woche** (108, L4-4): wie ein richtiger Gottesdienst, mit Soundcheck davor,
 * zwei Liedern und einer Gebetsgemeinschaft, die ewig dauerte (Ausreißer für „aus dem Schnitt nehmen“). Sein Live-Verlauf
 * steht in `verlaufDemo`; 109 und 110 haben keinen Ablauf, nur den Verlauf.
 */
const ABLAUF_VERGANGEN: DemoPunkt[] = [
  { id: 61, type: 'normal', title: 'Soundcheck', duration: 300 },
  { id: 62, type: 'header', title: 'Lobpreis' },
  { id: 63, type: 'normal', title: 'Begrüßung', duration: 600 },
  { id: 64, type: 'song', title: 'Lied', duration: 240, song: { title: 'Halleluja', songId: 26 } },
  { id: 65, type: 'song', title: 'Lied', duration: 240, song: { title: 'Treu', songId: 25 } },
  { id: 66, type: 'normal', title: 'Gebetsgemeinschaft', duration: 300 },
  { id: 67, type: 'header', title: 'Predigt' },
  { id: 68, type: 'normal', title: 'Predigt', duration: 1800 },
  { id: 69, type: 'normal', title: 'Segen', duration: 300 },
];

/** Die Lieder der Liederliste (`LIEDER`) – „Der Herr ist mein Hirte“ steht nicht darin, nur in Abläufen. */
const LIED = {
  treu: { title: 'Treu', songId: 25 },
  halleluja: { title: 'Halleluja', songId: 26 },
  wayMaker: { title: 'Way Maker', songId: 27 },
  hirte: { title: 'Der Herr ist mein Hirte', songId: 28 },
};

/** `ABLAUF_VERGANGEN` mit zwei anderen Liedern (für „Dauer der Ablaufpunkte“ je Lied). */
const mitLiedern = (
  erstes: { title: string; songId: number },
  zweites: { title: string; songId: number },
): DemoPunkt[] =>
  ABLAUF_VERGANGEN.map((p) =>
    p.id === 64 ? { ...p, song: erstes } : p.id === 65 ? { ...p, song: zweites } : p,
  );

/** Der Ablauf von 112 – an ihm liest „Dauer der Ablaufpunkte“ nach, welche Lieder liefen (sein Verlauf kennt sie nicht). */
const ABLAUF_112 = mitLiedern(LIED.halleluja, LIED.hirte);

/**
 * **Die Live-Verläufe der vergangenen Gottesdienste** (L4-4): je Punkt, wie lange er lief (Sekunden), in der Reihenfolge von
 * `ABLAUF_VERGANGEN`. Die Wechsel entstehen mit den Erzeugern (`wechselAus`), der Wert mit `verlaufText` – wie ihn die App ablegt.
 * 108 ist der mit Rückblick: Die Gebetsgemeinschaft lief 19:40 und ist **aus dem Schnitt genommen**. `ohneLied`: ein Verlauf von vor
 * dem 21.12.2026, der nur „Lied“ kennt, nicht welches.
 */
function verlaufDemo(
  terminId: number,
  tage: number,
  lauf: number[],
  ausnahmen = false,
  ablauf: DemoPunkt[] = ABLAUF_VERGANGEN,
  ohneLied = false,
): string {
  const items = ablauf as unknown as CtAgendaItem[];
  const liste = liveListe(items, terminId).map((p) =>
    ohneLied ? { ...p, liedId: undefined, liedName: undefined } : p,
  );
  const beginn = Date.parse(zeit(tage, '08:00'));
  // Der Soundcheck beginnt 20 s nach seinem Plan (5 Minuten vor dem Beginn), der Rest folgt Schlag auf Schlag.
  let t = beginn - 300_000 + 20_000;
  let wechsel: Wechsel[] = [];
  lauf.forEach((sek, i) => {
    wechsel = zusammenfuehren(wechsel, [wechselAus(liste, i + 1, t)]);
    t += sek * 1000;
  });
  wechsel = zusammenfuehren(wechsel, [wechselAus(liste, liste.length + 1, t)]);
  // Gebetsgemeinschaft (ID 66) aus dem Schnitt – nur im Termin mit Rückblick.
  const aus = ausnahmen ? ausnahmeSetzen([], 66, true, beginn) : [];
  return verlaufText(terminId, wechsel, aus) as string;
}

/**
 * **Der Ablauf des dritten Termins** (103, Gottesdienst eine Woche später) – seit E6-6b, damit sich in der Matrix ein
 * Punkt in einen anderen Termin ziehen lässt. Punkt-IDs eigene als in 101 (in ChurchTools sind sie überall eindeutig).
 */
const ABLAUF_103: DemoPunkt[] = [
  { id: 21, type: 'normal', title: 'Gebet', duration: 600 },
  { id: 22, type: 'song', title: 'Way Maker', duration: 300, song: { title: 'Way Maker' } },
  { id: 23, type: 'normal', title: 'Segen', duration: 300 },
];

/**
 * **Der Ablauf der Live-Probe** (107): Soundcheck und Countdown vor Beginn, danach ein kurzer Gottesdienst – damit die
 * Betriebsarten der Live-Ansicht und das Zeitkonto in der Demo zu sehen sind (`LIVE_BEGINN`).
 */
const ABLAUF_107: DemoPunkt[] = [
  {
    id: 31,
    type: 'normal',
    title: 'Soundcheck',
    duration: 1800,
    responsible: {
      text: '[Ton]',
      persons: [{ service: '[Ton]', person: { title: 'Alwin Friesen' } }],
    },
    serviceGroupNotes: [{ serviceGroupId: 3, note: 'Mikros 1–4, Monitor prüfen' }],
  },
  { id: 32, type: 'normal', title: 'Countdown', duration: 300 },
  { id: 33, type: 'header', title: 'Lobpreis' },
  { id: 34, type: 'normal', title: 'Begrüßung', duration: 300 },
  { id: 35, type: 'song', title: 'Lied', duration: 300, song: { title: 'Halleluja' } },
  {
    id: 36,
    type: 'normal',
    title: 'Predigt',
    duration: 1200,
    note: 'Thema: Psalm 23',
    serviceGroupNotes: [{ serviceGroupId: 3, note: 'Headset, Folien ab Folie 4' }],
  },
  // Ein Lied ohne eigene Zeit läuft mit der Predigt mit – unter „Jetzt“ als eigene Zeile mit ♪ (07.12.2026).
  { id: 38, type: 'song', title: 'Lied', duration: 0, song: { title: 'Der Herr ist mein Hirte' } },
  { id: 37, type: 'normal', title: 'Segen', duration: 300 },
];

/**
 * **Der Ablauf des ersten Termins** (101) – zum Ansehen und, seit E6-3a, zum Bearbeiten; seit E6-6b auch 103
 * (`ABLAUF_103`). Die anderen Termine haben keinen („Noch kein Ablauf“, ChurchTools: 404). Wie gemessen (E6-0): `startTimes` je Termin, Dauer in Sekunden,
 * `isBeforeEvent` für den Vorlauf, Zuständige aufgelöst; der Termin beginnt um 08:00 UTC. Die Uhrzeiten rechnet die
 * Demo wie ChurchTools aus Reihenfolge, Dauer und Beginn-Grenze; ein ausgeblendeter Punkt („Abkündigungen“) hat
 * keine Zeit und zählt nicht mit (E6-3-0). Geändert wird nur im Speicher.
 *
 * „Neu aufsetzen“ (E6-5b): Vorlage und leer wie gemessen – neue Punkt-IDs, gleicher Ablauf. Mit `?demo=geteilt` teilt
 * sich 101 den Ablauf mit 102 (eine Spalte `startTimes` je Termin), damit die Nachfrage mit zwei Wegen zu sehen ist.
 */
function ablaufDemo(
  fall: string,
  termin = 101,
  tage = 4,
  anfang?: DemoPunkt[],
  naechsteIdAnfang = 50,
  /** Die Live-Probe: Beginn als fester Zeitpunkt (ms) statt „08:00 UTC“, und wie viele Punkte davor liegen. */
  probe?: { beginnMs: number; beginnPos: number },
) {
  type Punkt = DemoPunkt;
  let punkte: Punkt[] = anfang ?? [
    {
      id: 5,
      type: 'normal',
      title: 'Soundcheck',
      duration: 1800,
      responsible: {
        text: '[Ton]',
        persons: [{ service: '[Ton]', person: { title: 'Alwin Friesen' } }],
      },
      // Infos je Dienstgruppe (E6-4) – zum Ansehen über „Spalten“ und Ändern im Punkt-Fenster.
      serviceGroupNotes: [{ serviceGroupId: 3, note: 'Mikros 1–4, Monitor prüfen' }],
    },
    { id: 1, type: 'header', title: 'Ankommen' },
    {
      id: 2,
      type: 'song',
      title: 'Lied',
      duration: 300,
      song: { title: 'Halleluja' },
      responsible: { text: '[Gesang]', persons: [{ service: '[Gesang]', person: null }] },
    },
    {
      id: 3,
      type: 'song',
      title: 'Treu',
      duration: 300,
      song: { title: 'Treu' },
      serviceGroupNotes: [{ serviceGroupId: 4, note: 'Intro 2× leise, dann Band' }],
    },
    {
      id: 4,
      type: 'normal',
      title: 'Predigt',
      duration: 1800,
      note: 'Thema: Psalm 23',
      // Lange Namen (Live-Ansicht 2, L4-1): In der Liste darf der Titel nie von den Namen verdrängt werden.
      responsible: {
        text: '[Predigt]',
        persons: [
          { service: '[Predigt]', person: { title: 'Wilhelm-Friedrich Hartmann-Wiebe' } },
          { service: '[Predigt]', person: { title: 'Selma Reger-Neumann' } },
          { service: '[Predigt]', person: { title: 'Jonas Reimer' } },
        ],
      },
      serviceGroupNotes: [{ serviceGroupId: 3, note: 'Headset, Folien auf Beamer' }],
    },
    { id: 6, type: 'normal', title: 'Abkündigungen', duration: 300, ausgeblendet: true },
    {
      id: 7,
      type: 'song',
      title: 'Lied',
      duration: 300,
      song: { title: 'Denn er hat seinen Engeln befohlen über dir, dass sie dich behüten' },
      responsible: { text: '[Gesang]', persons: [{ service: '[Gesang]', person: null }] },
    },
  ];
  let beginnPos = probe?.beginnPos ?? 1;
  // Die Predigtserie (27.11.2026) – wie gemessen: `PUT` mit `series` setzt sie, gekürzt, leer = `null`.
  let serie: string | null = null;
  let naechsteId = naechsteIdAnfang;
  const PFAD = `/api/events/${termin}/agenda`;

  function lesen(): unknown {
    const beginn = probe?.beginnMs ?? Date.parse(zeit(tage, '08:00'));
    const zeiten = new Map<number, string | null>();
    // Vorlauf rückwärts vom Beginn, danach vorwärts.
    let t = beginn;
    // Nach dem Leeren steht die Grenze hinter dem letzten Punkt – wie ChurchTools nicht darüber hinaus.
    for (let i = Math.min(beginnPos, punkte.length) - 1; i >= 0; i--) {
      const p = punkte[i];
      if (p.ausgeblendet) continue;
      t -= (p.duration ?? 0) * 1000;
      zeiten.set(p.id, new Date(t).toISOString());
    }
    t = beginn;
    for (const p of punkte.slice(beginnPos)) {
      if (p.ausgeblendet) continue;
      zeiten.set(p.id, new Date(t).toISOString());
      t += (p.duration ?? 0) * 1000;
    }
    return {
      // ChurchTools nennt den Ablauf immer mit ID (gemessen 02.11.2026: 31, 37, 126) – die Live-Agenda braucht sie.
      id: 900 + termin,
      calendarId: 1,
      eventStartPosition: beginnPos,
      isLocked: false,
      series: serie,
      items: punkte.map(({ ausgeblendet: _a, ...p }, i) => ({
        ...p,
        position: i,
        isBeforeEvent: i < beginnPos,
        startTimes:
          fall === 'geteilt' && termin === 101
            ? { '101': zeiten.get(p.id) ?? null, '102': zeiten.get(p.id) ?? null }
            : { [String(termin)]: zeiten.get(p.id) ?? null },
      })),
    };
  }

  /** `responsible` schreibt ChurchTools als Text und liefert es aufgelöst zurück – die Demo nur als Text. */
  function felder(r: Record<string, unknown>): Record<string, unknown> {
    const f: Record<string, unknown> = {};
    for (const k of ['title', 'note', 'duration'] as const) if (r[k] !== undefined) f[k] = r[k];
    if (typeof r.responsible === 'string') f.responsible = { text: r.responsible };
    return f;
  }

  return {
    anfrage(
      methode: string,
      pfad: string,
      rumpf: unknown,
      suche = new URLSearchParams(),
    ): { status: number; data?: unknown } | null {
      if (pfad === '/api/agendatemplates') return { status: 200, data: VORLAGEN };
      const vorlage = /^\/api\/agendatemplates\/(\d+)$/.exec(pfad);
      if (vorlage) {
        const v = VORLAGEN.find((x) => x.id === Number(vorlage[1]));
        return v ? { status: 200, data: v } : { status: 404 };
      }
      if (!pfad.startsWith(PFAD)) return null;
      const r = (rumpf ?? {}) as Record<string, unknown>;
      const punkt = /^\/items\/(\d+)$/.exec(pfad.slice(PFAD.length));
      if (pfad === PFAD && methode === 'GET') return { status: 200, data: lesen() };
      if (pfad === PFAD && methode === 'PUT' && suche.has('template_id')) {
        const v = VORLAGEN.find((x) => x.id === Number(suche.get('template_id')));
        if (!v) return { status: 404 };
        punkte = v.items.map((i) => ({ id: naechsteId++, type: 'normal', ...i }));
        beginnPos = 0;
        return { status: 200, data: lesen() };
      }
      if (pfad === PFAD && methode === 'PUT') {
        if (Array.isArray(r.items)) {
          const ids = (r.items as { id: number }[]).map((i) => i.id);
          punkte = ids.map((id) => punkte.find((p) => p.id === id)).filter((p) => p !== undefined);
        }
        if (typeof r.eventStartPosition === 'number') beginnPos = r.eventStartPosition;
        if ('series' in r) serie = typeof r.series === 'string' ? r.series.trim() || null : null;
        return { status: 200, data: lesen() };
      }
      if (pfad === `${PFAD}/items` && methode === 'POST') {
        const typ = r.type === 'text' ? 'normal' : r.type;
        const neu: Punkt = { id: naechsteId++, type: typ, duration: 0, ...felder(r) };
        punkte = [...punkte, neu];
        return { status: 201, data: neu };
      }
      // Infos je Dienstgruppe (E6-4): wie gemessen – PUT legt an und ändert, DELETE löscht (auch ohne Info 204).
      const info = /^\/items\/(\d+)\/servicegroups\/(\d+)$/.exec(pfad.slice(PFAD.length));
      if (info && (methode === 'PUT' || methode === 'DELETE')) {
        const id = Number(info[1]);
        const gruppe = Number(info[2]);
        if (!punkte.some((p) => p.id === id)) return { status: 404 };
        punkte = punkte.map((p) => {
          if (p.id !== id) return p;
          const rest = ((p.serviceGroupNotes ?? []) as { serviceGroupId: number }[]).filter(
            (n) => n.serviceGroupId !== gruppe,
          );
          const note = typeof r.note === 'string' ? r.note : '';
          return {
            ...p,
            serviceGroupNotes:
              methode === 'PUT' ? [...rest, { serviceGroupId: gruppe, note }] : rest,
          };
        });
        return { status: 204 };
      }
      // Auge (E6-3b): wie gemessen 204, ein zweites Mal ist harmlos.
      const auge = /^\/items\/(\d+)\/(hide|unhide)$/.exec(pfad.slice(PFAD.length));
      if (auge && methode === 'POST') {
        const id = Number(auge[1]);
        if (!punkte.some((p) => p.id === id)) return { status: 404 };
        punkte = punkte.map((p) => (p.id === id ? { ...p, ausgeblendet: auge[2] === 'hide' } : p));
        return { status: 204 };
      }
      if (punkt) {
        const id = Number(punkt[1]);
        if (!punkte.some((p) => p.id === id)) return { status: 404 };
        if (methode === 'DELETE') {
          // Die Beginn-Grenze zieht ChurchTools nicht mit (gemessen 12.10.2026) – der Schreibkern schreibt sie nach.
          punkte = punkte.filter((p) => p.id !== id);
          return { status: 204 };
        }
        // Einzelner Punkt: `PATCH` (das alte `PUT` ist in ChurchTools veraltet, #1239) – nur Mitgeschicktes ändert sich.
        if (methode === 'PATCH') {
          punkte = punkte.map((p) => (p.id === id ? { ...p, ...felder(r) } : p));
          return { status: 200, data: null };
        }
      }
      return { status: 404 };
    },
  };
}

/**
 * Der Speicher der Erweiterung (Entwürfe, E4-3) – wie gemessen: Kategorien je Modul, Werte als Text, wer
 * eine Kategorie anlegt, bekommt sofort alle Rechte darauf. Musik hat schon eine Schublade mit einem
 * Entwurf von Spike. Beide Schubladen (Musik, Technik) tragen außerdem eine Personenliste (PL-1).
 */
function speicherDemo(fall: string) {
  const kategorien = [
    { id: 40, shorty: 'dienstplaner-entwuerfe-4', name: 'Entwürfe Musik' },
    // „Verfügbarkeit“ (E5c-1c): Alwins Ja/Vielleicht für Musik. Technik (V-4) hat eine eigene Schublade ohne Antworten: Dort steht
    // nur „Fertig“ der Abfrage „Nur abwesend“ (der Knopf im Band).
    { id: 41, shorty: 'dienstplaner-antworten-4', name: 'Antworten Musik' },
    { id: 45, shorty: 'dienstplaner-antworten-3', name: 'Antworten Technik' },
    // Personenliste (PL-1): Technik hat dafür eine Schublade – ohne Entwürfe, nur mit der Liste.
    { id: 42, shorty: 'dienstplaner-entwuerfe-3', name: 'Entwürfe Technik' },
    // „Einstellungen“ (L4-2): die Betriebsart der Live-Ansicht – leer, es gilt der Standard „bis Beginn“.
    { id: 43, shorty: 'dienstplaner-einstellungen', name: 'Einstellungen' },
    // „Live-Verlauf“ (L4-3): die Wechsel der Live-Ansicht – 108–110 sind gefüllt (Rückblick, Ø), die Live-Probe (107) füllt ihn beim Klicken im Speicher, damit ±,
    // „Ende voraussichtlich“, „Warum“ und der Fehlklick-Hinweis (Weiter, gleich wieder Zurück) zu sehen sind.
    { id: 44, shorty: 'dienstplaner-live-verlauf', name: 'Live-Verlauf' },
  ];
  // „ProPresenter“ (A17-3): eine nachgespielte Brücke an der Live-Probe (107), Zustand über `?pp=` (`demoPropresenter.ts`).
  const pp = ppDemo(new URLSearchParams(window.location.search).get('pp'));
  if (pp.kategorie) kategorien.push(pp.kategorie);
  const meineAntworten = {
    art: 'dienstplaner-verfuegbarkeit',
    fassung: 1,
    person: 1,
    antworten: {
      '102': { a: 'ja', tag: zeit(7, '00:00').slice(0, 10) },
      '103': { a: 'vielleicht', tag: zeit(11, '00:00').slice(0, 10), notiz: 'nur bis 12 Uhr' },
    },
    stand: zeit(0, '07:00'),
  };
  // Die Antworten der anderen (Ansicht „Personen“, E5c-3) – ein Wert je Person in „Antworten Musik“. Alle Fälle: Ja,
  // Vielleicht, mit Notiz, „nur bestimmte Dienste“ (Gesang = 9, Ton = 6), Antwort UND Abwesenheit (Abwesenheit schlägt),
  // keine Antwort (Anna ist am 104 offen; am 105 hat nur Spike geantwortet). E5c-4: Am freien Gesang-Platz des 106 zeigt „Wer
  // kann?“ alle Abschnitte (Anna Ja, Clara Vielleicht mit Notiz, Spike „Ja nur für Ton“ + David im Urlaub = Kann nicht, Ben und
  // Alwin ohne Antwort); am freien Gesang-Platz des 105 nimmt der Zauberstab Spike (Ja) vor Anna (mehr Punkte, keine Antwort).
  const tagVon = (tage: number) => zeit(tage, '00:00').slice(0, 10);
  const antwortenVon = (
    personId: number,
    antworten: Record<string, object>,
    vertretungen?: Record<string, object>,
  ) => ({
    art: 'dienstplaner-verfuegbarkeit',
    fassung: 1,
    person: personId,
    antworten,
    ...(vertretungen ? { vertretungen } : {}),
    stand: zeit(0, '07:00'),
  });
  const andereAntworten = [
    // Anna: Ja · Vielleicht mit Notiz · Ja nur für Ton (gilt im Gesang nicht) · Ja am 106 – aber da ist sie abwesend.
    antwortenVon(
      46,
      {
        '101': { a: 'ja', tag: tagVon(4) },
        '102': { a: 'vielleicht', tag: tagVon(7), notiz: 'nur nach dem Gottesdienst' },
        '103': { a: 'ja', tag: tagVon(11), dienste: [6] },
        '106': { a: 'ja', tag: tagVon(39) },
      },
      // E5c-6: Anna sucht eine Vertretung für Gesang am 106 (den freien Gesang-Platz dort) und hat Spike gefragt – auf der Startseite
      // steht für Alwin (Lobpreisteam) unter „Für dich offen“ „Anna Klassen sucht eine Vertretung“ mit „Übernehmen“; in „Planen“
      // trägt der freie Platz das Schild „Vertretung gesucht“.
      {
        '106:9': {
          dienst: 9,
          gefragt: [19],
          seit: zeit(0, '06:30'),
          tag: tagVon(39),
          name: 'Anna Klassen',
          gefragtNamen: ['Spike'],
        },
      },
    ),
    // Clara: Vielleicht · Ja am 103, aber im Urlaub (Abwesenheit schlägt) · Ja am 104.
    antwortenVon(52, {
      '101': { a: 'vielleicht', tag: tagVon(4) },
      '103': { a: 'ja', tag: tagVon(11) },
      '104': { a: 'ja', tag: tagVon(16) },
      '106': { a: 'vielleicht', tag: tagVon(39), notiz: 'erst ab 10 Uhr' },
    }),
    // Spike: Ja mit Notiz · Vielleicht · Ja nur für Gesang.
    antwortenVon(19, {
      '101': { a: 'ja', tag: tagVon(4), notiz: 'nur bis 12 Uhr' },
      '102': { a: 'vielleicht', tag: tagVon(7) },
      '104': { a: 'ja', tag: tagVon(16), dienste: [9] },
      '105': { a: 'ja', tag: tagVon(21) },
      '106': { a: 'ja', tag: tagVon(39), dienste: [6] },
    }),
  ];
  const spike = {
    art: 'dienstplaner-entwurf',
    fassung: 1,
    ort: { eventId: 106, serviceId: 9, index: null },
    ziel: { art: 'person', personId: 46, name: 'Anna Test' },
    modus: 'anfrage',
    gesehen: { art: 'frei' },
    von: { personId: 19, name: 'Spike' },
    zeit: zeit(0, '07:00'),
    version: 1,
  };
  // Veraltet (E4-3-3): eingetragen, als Gesang am Termin 103 frei war – inzwischen ist dort Spike angefragt.
  const veraltet = {
    ...spike,
    ort: { eventId: 103, serviceId: 9, index: null },
    ziel: { art: 'person', personId: 47, name: 'Finn Test' },
    von: { personId: 1, name: 'Alwin' },
  };
  // E4-5: am ersten Gottesdienst Alwins Anfrage (Gesang 1) zurückziehen (von Spike) und Spike (Gesang 2, zugesagt)
  // durch Clara ersetzen.
  const zurueck = {
    ...spike,
    ort: { eventId: 101, serviceId: 9, index: 1 },
    ziel: { art: 'frei' },
    gesehen: { art: 'anfrage', personId: 1 },
  };
  const ersetzen = {
    ...spike,
    ort: { eventId: 101, serviceId: 9, index: 2 },
    ziel: { art: 'person', personId: 52, name: 'Clara Dyck' },
    gesehen: { art: 'zusage', personId: 19 },
    von: { personId: 1, name: 'Alwin' },
  };
  // Die Personenlisten (PL-1) – ein Wert je Dienstgruppe in der Entwurfs-Schublade, erkennbar an `art`.
  // Musik: Reihenfolge Clara · Anna · Spike · Alwin · Ben; Tags Begleitung (B) und Leitung (L) für Gesang; Anna (46) macht
  // bis in 10 Tagen Pause (gilt nicht für den ganzen Zeitraum: bleibt an ihrer Stelle, nur mit „Pause bis …“).
  // PL-3: Pause wirkt – Anna wird vom Zauberstab für die ersten Termine nicht vorgeschlagen; Clara (52) pausiert bis zum
  // 27.11. und bekommt dafür keine Erinnerung (Erinnern: „1 Person wird wegen Pause nicht erinnert.“).
  const personenlisteMusik = {
    art: 'dienstplaner-personenliste',
    fassung: 1,
    version: 1,
    zeit: zeit(0, '07:00'),
    reihe: [52, 46, 19, 1, 49],
    tags: [
      { id: 'b', name: 'Begleitung', kuerzel: 'B' },
      { id: 'l', name: 'Leitung', kuerzel: 'L' },
    ],
    tagsVon: { '9|52': ['b', 'l'], '9|19': ['b'] },
    pause: { '46': { bis: tagVon(10) }, '52': { bis: tagVon(7) } },
  };
  // Die laufende Abfrage von Musik (Dienstgruppe 4, R-2): Termine 101, 102, 103, 105 und 106 haben dort einen Gesang-Platz.
  const abfrageMusik = {
    art: 'dienstplaner-abfragen-4',
    fassung: 1,
    version: 1,
    zeit: zeit(-2, '07:30'),
    von: { personId: 1, name: 'Alwin Friesen' },
    inhalt: {
      plan: null,
      abfragen: [
        {
          id: 'demo-abfrage-musik',
          von: tagVon(3),
          bis: tagVon(45),
          frist: tagVon(2),
          oeffnen: tagVon(-2),
          termine: [101, 102, 103, 105, 106],
          gestartet: { personId: 1, name: 'Alwin Friesen', zeit: zeit(-2, '07:30') },
          beendet: null,
        },
      ],
    },
  };
  // Technik fragt die Verfügbarkeit nur als „Nur abwesend“ (V-2/V-3): Musik fragt Ja · Vielleicht · Nein – so gibt es in „Verfügbarkeit“
  // den Umschalter „Abwesenheiten | Zusagen“, und in „Zusagen“ stehen nur Termine mit Gesang-Plätzen (Musik). Seit V-4 läuft auch bei
  // Technik eine Abfrage (Termine mit Ton oder Licht): Die Karte bittet um Abwesenheiten und „Fertig“, in „Verfügbarkeit“ steht das
  // Band mit dem Knopf. Alwin ist an 101, 103, 105 und 106 eingeteilt – offen ist für ihn nur der 102 (bis er „Fertig“ drückt).
  const abfrageTechnik = {
    art: 'dienstplaner-abfragen-3',
    fassung: 1,
    version: 1,
    zeit: zeit(-2, '07:30'),
    von: { personId: 1, name: 'Alwin Friesen' },
    inhalt: {
      plan: null,
      abfragen: [
        {
          id: 'demo-abfrage-technik',
          von: tagVon(3),
          bis: tagVon(45),
          frist: tagVon(2),
          oeffnen: tagVon(-2),
          termine: [101, 102, 103, 105, 106],
          gestartet: { personId: 1, name: 'Alwin Friesen', zeit: zeit(-2, '07:30') },
          beendet: null,
        },
      ],
      einrichtung: null,
      verfuegbarkeit: 'abwesend',
    },
  };
  // „Wie oft je Person“ der Technik: je 4 Monate ab September (Sep–Dez, Jan–Apr, Mai–Aug) – ein Zeitraum, der nicht im Kalenderquartal liegt.
  const zauberTechnik = {
    art: 'dienstplaner-zauberstab-3',
    fassung: 1,
    version: 1,
    zeit: zeit(-1, '07:30'),
    von: { personId: 1, name: 'Alwin Friesen' },
    inhalt: {
      ziel: {
        an: true,
        monate: 4,
        start: 9,
        zaehlen: 'tag',
        min: 1,
        max: 2,
        personen: { '46': [2, null], '49': [0, null] },
      },
      // „Nicht zu oft hintereinander“ (Z1-2): Alwin ist an den Diensttagen der Technik vom −21. bis zum +4. Tag lückenlos dran
      // (−21, −14, −7, heute, +4) – in Personen und in der Matrix stehen »3 bis »5; am +7. Tag setzen ihn Spike und Anna aus.
      folge: { an: true, max: 2 },
      // „Wichtige Termine zuerst“ (Z1-3): die Gebetsabende (102 am +7., 105 am +21. Tag) füllt der Zauberstab zuerst, den
      // Gottesdienst am +11. Tag (103) ausdrücklich zuletzt – in Matrix und Personen stehen „zuerst“ und „später“ im Kopf.
      vorrang: { an: true, woerter: ['Gebetsabend'], termine: { '103': [tagVon(11), 'spaeter'] } },
    },
  };
  // Technik: Reihenfolge Anna · Alwin · Spike · David · Ben; Tags Einweisung (E) und Springer (S) – Anna ist nur im Ton
  // „Einweisung“; Ben (49) macht Pause ohne Ende und steht unten, blass. Anna pausiert hier bis nach dem 1. Dezember –
  // der Zauberstab schlägt sie für den Ton am 01.12. nicht vor (PL-3), obwohl sie die beste Punktzahl hat.
  const personenlisteTechnik = {
    art: 'dienstplaner-personenliste',
    fassung: 1,
    version: 1,
    zeit: zeit(0, '07:00'),
    reihe: [46, 1, 19, 55, 49],
    tags: [
      { id: 'e', name: 'Einweisung', kuerzel: 'E' },
      { id: 's', name: 'Springer', kuerzel: 'S' },
    ],
    tagsVon: { '6|46': ['e'], '6|19': ['s'], '7|19': ['s'] },
    pause: { '49': {}, '46': { bis: tagVon(12) } },
  };
  // Gesperrte Plätze (Z2): In Technik ist der freie Platz Ton am 103 für den Zauberstab gesperrt (Licht am 101 bleibt offen, sonst hätte
  // der Zauberstab dort nichts zu tun) – mit den echten Funktionen gebaut (Art, Fassung, Aufräumen), nicht von Hand geschrieben. Die Demo speichert Werte wie ChurchTools,
  // also lässt sich dort sperren und öffnen.
  const sperrenTechnik = {
    art: SPERREN_ART,
    fassung: SPERREN_FASSUNG,
    version: 1,
    zeit: zeit(0, '07:00'),
    termine: aendereSperren(
      null,
      {
        sperren: [{ eventId: 103, serviceId: 6, index: null }],
        oeffnen: [],
        tage: new Map([[103, tagVon(11)]]),
      },
      tagVon(0),
    ),
  };
  const alt = (eventId: number, index: number | null, name: string, personId: number) => ({
    ...spike,
    ort: { eventId, serviceId: 9, index },
    ziel: { art: 'person', personId, name },
  });
  const werte = new Map<number, { id: number; dataCategoryId: number; value: string }[]>([
    [
      41,
      [
        { id: 410, dataCategoryId: 41, value: JSON.stringify(meineAntworten) },
        ...andereAntworten.map((w, i) => ({
          id: 411 + i,
          dataCategoryId: 41,
          value: JSON.stringify(w),
        })),
      ],
    ],
    [
      40,
      [
        { id: 400, dataCategoryId: 40, value: JSON.stringify(spike) },
        { id: 401, dataCategoryId: 40, value: JSON.stringify(veraltet) },
        { id: 402, dataCategoryId: 40, value: JSON.stringify(zurueck) },
        { id: 403, dataCategoryId: 40, value: JSON.stringify(ersetzen) },
        // #582: ohne Platz (103 hat nur einen Gesang-Platz, ohne Nummer), Dienst nicht mehr im Termin (102),
        // Termin vorbei (90) und gelöscht (91).
        { id: 404, dataCategoryId: 40, value: JSON.stringify(alt(103, 1, 'Ben Wiebe', 49)) },
        { id: 405, dataCategoryId: 40, value: JSON.stringify(alt(102, null, 'Clara Dyck', 52)) },
        { id: 406, dataCategoryId: 40, value: JSON.stringify(alt(90, null, 'Anna Klassen', 46)) },
        { id: 407, dataCategoryId: 40, value: JSON.stringify(alt(91, null, 'David Penner', 55)) },
        { id: 408, dataCategoryId: 40, value: JSON.stringify(personenlisteMusik) },
      ],
    ],
    [
      42,
      [
        { id: 420, dataCategoryId: 42, value: JSON.stringify(personenlisteTechnik) },
        { id: 421, dataCategoryId: 42, value: JSON.stringify(sperrenTechnik) },
      ],
    ],
    // „Antworten Technik“ (V-4): leer, bis jemand „Fertig“ drückt.
    [45, []],
    [
      43,
      [
        // „Abfrage …“ (R-2): Musik hat eine laufende Abfrage – die Frist ist in 2 Tagen (blaues Etikett), der Zeitraum beginnt in 3.
        // Das Fenster „Abfrage“ zeigt dafür den Stand; Technik fragt „Nur abwesend“ und hat seit V-4 ebenfalls eine laufende Abfrage.
        { id: 430, dataCategoryId: 43, value: JSON.stringify(abfrageMusik) },
        { id: 431, dataCategoryId: 43, value: JSON.stringify(abfrageTechnik) },
        // „Zauberstab“ (Z1-1, EO-2b): Technik (3) hat „Wie oft je Person“ – 4 Monate ab September, je Tag, 1 bis 2; Anna will mindestens 2, Ben darf auch 0.
        // So stehen in „Personen“ unter (Anna, David), im Ziel (Spike, Ben) und über (Alwin) nebeneinander. Musik hat keine Regel.
        { id: 432, dataCategoryId: 43, value: JSON.stringify(zauberTechnik) },
      ],
    ],
    [
      44,
      [
        // 108 (vor einer Woche): Begrüßung 2:40 eingeholt, Predigt 6:40 überzogen, Gebetsgemeinschaft 19:40 (aus dem Schnitt).
        {
          id: 440,
          dataCategoryId: 44,
          value: verlaufDemo(108, -7, [330, 440, 265, 250, 1180, 2200, 280], true),
        },
        {
          id: 441,
          dataCategoryId: 44,
          value: verlaufDemo(
            109,
            -14,
            [300, 520, 230, 240, 330, 1900, 290],
            false,
            mitLiedern(LIED.wayMaker, LIED.treu),
          ),
        },
        {
          id: 442,
          dataCategoryId: 44,
          value: verlaufDemo(
            110,
            -21,
            [310, 560, 260, 250, 360, 1750, 300],
            false,
            mitLiedern(LIED.halleluja, LIED.hirte),
          ),
        },
        // 111: Treu mit langem Zwischenspiel, Predigt 44:10 – beides „deutlich länger“ in „Dauer der Ablaufpunkte“.
        {
          id: 443,
          dataCategoryId: 44,
          value: verlaufDemo(
            111,
            -28,
            [300, 480, 245, 610, 300, 2650, 290],
            false,
            mitLiedern(LIED.wayMaker, LIED.treu),
          ),
        },
        // 112: vor dem Mitschreiben der Lieder – die Übersicht liest sie aus dem Ablauf nach. Segen mit Abendmahl: 14:40.
        {
          id: 444,
          dataCategoryId: 44,
          value: verlaufDemo(
            112,
            -35,
            [320, 500, 250, 235, 340, 1500, 880],
            false,
            ABLAUF_112,
            true,
          ),
        },
      ],
    ],
  ]);
  if (pp.kategorie) werte.set(pp.kategorie.id, pp.werte);
  // `?demo=einrichten…`: noch keine Ablage da, oder die der großen Gemeinde.
  if (istEinrichtenDemo(fall)) {
    kategorien.splice(0, kategorien.length, ...grosseAblagen(fall));
    for (const k of kategorien)
      werte.set(
        k.id,
        grosseWerte(fall).filter((w) => w.dataCategoryId === k.id),
      );
  }
  let naechste = 500;
  const ids = () => kategorien.map((k) => k.id);
  const rechte = () =>
    istMitglied(fall)
      ? {}
      : {
          view: true,
          'create custom category': true,
          'view custom category': ids(),
          // Z-K: Namen nachziehen – die Demo startet mit den alten Namen („Einstellungen“ …) und zeigt nach dem Öffnen die neuen.
          'edit custom category': ids(),
          'view custom data': ids(),
          'create custom data': ids(),
          'edit custom data': ids(),
          'delete custom data': ids(),
        };
  /** Antwort auf eine Anfrage an den Speicher – `undefined`, wenn sie nicht dorthin geht. */
  const anfrage = (
    methode: string,
    pfad: string,
    rumpf: unknown,
  ): { status: number; data?: unknown } | undefined => {
    if (pfad === '/api/custommodules') {
      return {
        status: 200,
        data: [
          { id: 10, shorty: 'musik-app', name: 'Musik App' },
          { id: 16, shorty: 'dienstplaner', name: 'Dienstplaner' },
        ],
      };
    }
    if (pfad === '/api/custommodules/16/customdatacategories') {
      if (methode === 'GET') return { status: 200, data: kategorien };
      const r = rumpf as { name: string; shorty: string };
      // „Ablage anlegen“ (A17-6d): abgelehnt (401) oder Antwort verloren (503, die Ablage entsteht trotzdem).
      const ppAnlegen = r.shorty === 'dienstplaner-propresenter' ? pp.anlegen : undefined;
      if (ppAnlegen === 'abgelehnt')
        return { status: 401, data: { message: 'Keine Berechtigung' } };
      const k = { id: naechste++, shorty: r.shorty, name: r.name };
      kategorien.push(k);
      werte.set(k.id, []);
      if (ppAnlegen === 'unklar') {
        pp.anlegen = undefined;
        return { status: 503 };
      }
      return { status: 201, data: k };
    }
    // Umbenennen (Z-K): `PUT` mit dem vollen Rumpf – ändert nur den Namen, wie in ChurchTools gemessen (14.12.2026).
    const kat = /^\/api\/custommodules\/16\/customdatacategories\/(\d+)$/.exec(pfad);
    if (kat && methode === 'PUT') {
      const k = kategorien.find((x) => x.id === Number(kat[1]));
      if (!k) return { status: 404 };
      k.name = (rumpf as { name: string }).name;
      return { status: 200, data: k };
    }
    const m =
      /^\/api\/custommodules\/16\/customdatacategories\/(\d+)\/customdatavalues(?:\/(\d+))?$/.exec(
        pfad,
      );
    if (!m) return undefined;
    const liste = werte.get(Number(m[1]));
    if (!liste) return { status: 404 };
    if (Number(m[1]) === PP_DEMO_KATEGORIE && pp.unlesbar) return { status: 503 };
    if (Number(m[1]) === PP_DEMO_KATEGORIE) pp.tick(liste);
    if (methode === 'GET') return { status: 200, data: liste };
    if (methode === 'POST') {
      const w = {
        id: naechste++,
        dataCategoryId: Number(m[1]),
        value: (rumpf as { value: string }).value,
      };
      liste.push(w);
      return { status: 201, data: w };
    }
    const i = liste.findIndex((w) => w.id === Number(m[2]));
    if (i < 0) return { status: 404 };
    if (methode === 'PUT') liste[i] = { ...liste[i], value: (rumpf as { value: string }).value };
    else liste.splice(i, 1);
    return { status: methode === 'PUT' ? 200 : 204 };
  };
  return { anfrage, rechte };
}

/** Vorlieben der Demo (E5-3): je Gruppe je Person die Zeile, wie `getServiceGroupPersonWeight` sie liefert. */
const vorliebenDemoSpeicher = new Map<
  string,
  Record<string, Record<string, Record<string, string>>>
>();
function vorliebenDemo(f: URLSearchParams): unknown {
  const g = f.get('servicegroup_id') ?? '';
  const zeilen = vorliebenDemoSpeicher.get(g) ?? {};
  if (f.get('func') === 'editServiceGroupPersonWeight') {
    const pid = f.get('person_id') ?? '';
    zeilen[pid] = {
      [g]: {
        person_id: pid,
        servicegroup_id: g,
        max_per_month: f.get('max_per_month') ?? '4',
        relation_weight: f.get('relation_weight') ?? '0',
        morning_weight: f.get('morning_weight') ?? '0',
      },
    };
    vorliebenDemoSpeicher.set(g, zeilen);
    return null;
  }
  return Object.keys(zeilen).length ? zeilen : [];
}

/**
 * Live-Agenda der Demo (E6b-2): je Termin der Stand, wie ChurchTools ihn führt (gemessen 02.11.2026) – Zeichenketten,
 * `switchdate` nur bei neuer Stelle, `addseconds` als Gesamtwert.
 */
const liveDemoSpeicher = new Map<
  string,
  { pos_id: string | null; switchdate: string | null; addseconds: string | null }
>();
function liveDemo(f: URLSearchParams): unknown {
  const termin = f.get('event_id') ?? '';
  const s = liveDemoSpeicher.get(termin) ?? { pos_id: null, switchdate: null, addseconds: null };
  if (f.get('func') === 'saveAgendaLivePosition') {
    const pos = f.get('pos_id');
    if (pos !== s.pos_id) s.switchdate = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    s.pos_id = pos;
    s.addseconds = f.get('addseconds');
    liveDemoSpeicher.set(termin, s);
    return { switchdate: s.switchdate };
  }
  return { ...s, category_id: '2', currentTime: Date.now() };
}

/** Wie lange `?demo=personenfehler` die Mitglieder des Lobpreisteams scheitern lässt. */
const PERSONEN_FEHLER_MS = 3000;
let demoGestartet = 0;

/**
 * Die Personen-Dateien (L4-5, „Meine Anzeige“: `dienstplaner_anzeige.json`) – im Speicher, wie ChurchTools sie liefert:
 * `GET /files/person/<id>` listet, `POST` hängt eine Datei an (ChurchTools überschreibt nie, jede Fassung hat eine neue ID),
 * `DELETE /files/<id>` löscht, der Inhalt kommt von der `fileUrl`. Damit wirkt das Umschalten in `?demo` sofort und
 * bleibt beim Neuladen der Seite erhalten (zusätzlich merkt sich das Gerät die Wahl).
 */
const PERSONEN_DATEIEN = new Map<
  number,
  { id: number; person: number; name: string; text: string }
>();
let naechstePersonenDateiId = 9000;
const demoDateiAdresse = (id: number) => `${window.location.origin}/demo-personendatei/${id}`;

async function personenDateiDemo(
  methode: string,
  pfad: string,
  body: BodyInit | null | undefined,
): Promise<Response | undefined> {
  const antwort = (daten: unknown, status = 200) =>
    new Response(JSON.stringify({ data: daten }), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  const liste = /^\/api\/files\/person\/(\d+)$/.exec(pfad);
  if (liste) {
    const person = Number(liste[1]);
    if (methode === 'POST' && body instanceof FormData) {
      const f = body.get('files[]');
      if (f instanceof Blob) {
        const name = f instanceof File ? f.name : 'datei';
        PERSONEN_DATEIEN.set(naechstePersonenDateiId, {
          id: naechstePersonenDateiId,
          person,
          name,
          text: await f.text(),
        });
        naechstePersonenDateiId++;
      }
    }
    if (methode === 'GET' || methode === 'POST') {
      return antwort(
        [...PERSONEN_DATEIEN.values()]
          .filter((d) => d.person === person)
          .map((d) => ({ id: d.id, name: d.name, fileUrl: demoDateiAdresse(d.id) })),
      );
    }
  }
  const loeschen = /^\/api\/files\/(\d+)$/.exec(pfad);
  if (loeschen && methode === 'DELETE' && PERSONEN_DATEIEN.delete(Number(loeschen[1]))) {
    return antwort(null);
  }
  const inhalt = /^\/demo-personendatei\/(\d+)$/.exec(pfad);
  if (inhalt && methode === 'GET') {
    const d = PERSONEN_DATEIEN.get(Number(inhalt[1]));
    return d ? new Response(d.text, { status: 200 }) : new Response('{}', { status: 404 });
  }
  return undefined;
}

export function demoStarten(fall: string): void {
  demoGestartet = Date.now();
  // ChurchTools gibt der Erweiterung einen Behälter mit fester Höhe (gemessen 07.10.2026); auf der nackten
  // Entwicklerseite übernimmt das `body`, sonst hätte die App die Höhe 0.
  document.body.style.cssText = 'margin: 0; height: 100vh;';
  const antworten = daten(fall);
  const speicher = speicherDemo(fall);
  const einrichtung = einrichtungDemo(fall);
  const csvImport = csvImportDemo(antworten, TERMINE, mitglieder);
  const ablaeufe = [
    ablaufDemo(fall),
    ablaufDemo(fall, 103, 11, ABLAUF_103, 80),
    ablaufDemo(fall, 107, 0, ABLAUF_107, 90, { beginnMs: LIVE_BEGINN, beginnPos: 2 }),
    // Der Gottesdienst vor einer Woche mit fertigem Live-Verlauf (L4-4): Rückblick und „nicht im Schnitt“.
    ablaufDemo(fall, 108, -7, ABLAUF_VERGANGEN, 120),
    // Ein älterer Gottesdienst, dessen Lieder „Dauer der Ablaufpunkte“ nachliest.
    ablaufDemo(fall, 112, -35, ABLAUF_112, 140),
  ];
  const mitDienstplanerRechten = (roh: unknown) => {
    const r = roh as { data: Record<string, unknown> };
    return { data: { ...r.data, dienstplaner: speicher.rechte() } };
  };
  window.fetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const methode = init?.method ?? 'GET';
    const personenDatei = await personenDateiDemo(methode, url.pathname, init?.body);
    if (personenDatei) return personenDatei;
    const rumpf = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    const absenz = await csvImport(methode, url, rumpf);
    if (absenz) return absenz;
    const s =
      speicher.anfrage(methode, url.pathname, rumpf) ??
      einrichtung(methode, url.pathname, rumpf, url.searchParams) ??
      beitragDemo(methode, url.pathname) ??
      ablaeufe.reduce<ReturnType<(typeof ablaeufe)[number]['anfrage']>>(
        (r, a) => r ?? a.anfrage(methode, url.pathname, rumpf, url.searchParams),
        null,
      );
    if (s) {
      return Promise.resolve(
        new Response(s.status === 204 ? null : JSON.stringify({ data: s.data ?? null }), {
          status: s.status,
          headers: {
            'Content-Type': 'application/json',
            ...('wartenS' in s && typeof s.wartenS === 'number'
              ? { 'Retry-After': String(s.wartenS) }
              : {}),
          },
        }),
      );
    }
    // Alte Schnittstelle: Vorlieben je Gruppe (E5-3, Stift) und Live-Agenda (E6b-2) – wie gemessen, alles Zeichenketten.
    if (url.pathname === '/index.php' && init?.body instanceof URLSearchParams) {
      const live = /AgendaLivePosition$/.test(init.body.get('func') ?? '');
      return Promise.resolve(
        new Response(
          JSON.stringify({
            status: 'success',
            data: live ? liveDemo(init.body) : vorliebenDemo(init.body),
          }),
          { status: 200 },
        ),
      );
    }
    // „Erinnern“ (E5c-5): `POST /events/send` verschickt in der Demo nichts – wie ChurchTools meldet es `sentRecipientIds` und
    // `rejectedRecipientIds`. Clara Dyck (52) hat „keine Mail-Adresse“: sie kommt als abgelehnt zurück.
    if (url.pathname === '/api/events/send' && methode === 'POST') {
      const an = (rumpf as { recipients?: number[] } | undefined)?.recipients ?? [];
      return new Promise((fertig) =>
        setTimeout(
          () =>
            fertig(
              new Response(
                JSON.stringify({
                  data: {
                    sentRecipientIds: an.filter((id) => id !== 52),
                    rejectedRecipientIds: an.filter((id) => id === 52),
                  },
                }),
                { status: 200, headers: { 'Content-Type': 'application/json' } },
              ),
            ),
          500,
        ),
      );
    }
    if (url.pathname === '/api/csrftoken') {
      return Promise.resolve(new Response(JSON.stringify({ data: 'demo' }), { status: 200 }));
    }
    // `?demo=personenfehler`: Die Mitglieder des Lobpreisteams scheitern in den ersten Sekunden (504) – „Nochmal
    // versuchen“ im Block Gesang der Ansicht „Personen“ holt sie später, der Rest bleibt stehen. (Zeitfenster statt „nur
    // das erste Mal“: Die Ansicht lädt beim Öffnen auch noch einmal neu, sobald weitere Termine da sind.)
    if (
      fall === 'personenfehler' &&
      url.pathname === '/api/groups/9/members' &&
      Date.now() - demoGestartet < PERSONEN_FEHLER_MS
    ) {
      return Promise.resolve(new Response('{}', { status: 504 }));
    }
    if (fall === 'fehler' && url.pathname.endsWith('/servicegroups')) {
      return Promise.resolve(new Response('{}', { status: 502 }));
    }
    const personen = personenDemo(url.pathname, url.searchParams);
    if (personen)
      return new Response(JSON.stringify(personen), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    const werKann = /^\/api\/events\/(\d+)\/services\/\d+\/candidates$/.exec(url.pathname);
    const absage = absagenDemo(methode, url.pathname);
    if (absage) return Promise.resolve(absage);
    const eingeteilt = einteilenDemo(
      methode,
      url.pathname,
      typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
    );
    if (eingeteilt && methode !== 'GET') {
      // Wie ChurchTools etwas Zeit lassen, damit der Fortschritt im Senden-Fach zu sehen ist.
      return new Promise((fertig) =>
        setTimeout(() => fertig(new Response(JSON.stringify(eingeteilt), { status: 200 })), 600),
      );
    }
    const d = eingeteilt
      ? eingeteilt
      : werKann
        ? werKannDemo(Number(werKann[1]))
        : /^\/api\/events\/\d+$/.test(url.pathname)
          ? einTermin(Number(url.pathname.split('/').pop()))
          : url.pathname === '/api/events'
            ? {
                // `?demo=verborgen`: Es gibt Termine, aber ChurchTools zeigt an keinem einen Dienst; `?demo=leer`: gar keine.
                data:
                  fall === 'leer'
                    ? []
                    : termineVonBis(url.searchParams.get('from'), url.searchParams.get('to')).map(
                        (t) => (fall === 'verborgen' ? { ...t, eventServices: [] } : t),
                      ),
              }
            : url.pathname === '/api/permissions/global'
              ? mitDienstplanerRechten(antworten[url.pathname])
              : antworten[url.pathname];
    return Promise.resolve(
      d === undefined
        ? new Response('{}', { status: 404 })
        : new Response(JSON.stringify(d), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
    );
  };
}
