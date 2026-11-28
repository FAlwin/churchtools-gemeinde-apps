/**
 * Erkundungs-Skript: **Löscht der Dienstplaner beim Speichern die Predigtserie?**
 *
 * Seit dem App-Update vom 26.11.2026 kann man in der ChurchTools-App am Ablauf eine „Predigtserie“
 * setzen (Feld `series` am Ablauf). Der Dienstplaner und die Musik-App schreiben den GANZEN Ablauf an
 * zwei Stellen per `PUT /events/{id}/agenda` neu – ohne `series`:
 *   - Umsortieren (`ablaufUmsortieren`): Rumpf `{ items }`,
 *   - Grenze „Eventstart“ verschieben: Rumpf `{ calendarId, eventStartPosition }`.
 * Ob ChurchTools ein fehlendes `series` als „leeren“ liest, ist nicht dokumentiert – das misst dieses Skript.
 *
 * Ablauf (nur mit `--ja-ich-will`, sonst nur lesend):
 *   1. Ablauf lesen, alte Serie merken.
 *   2. Serie setzen (`PUT` mit `series` + unveränderten Punkten) – nachlesen.
 *   3. Umsortieren-Rumpf wie der Dienstplaner (gleiche Reihenfolge, also keine echte Änderung) – nachlesen.
 *   4. Grenze-Rumpf wie der Dienstplaner (gleiche Grenze) – nachlesen.
 *   5. Alte Serie wiederherstellen – nachlesen.
 * Reihenfolge und Grenze bleiben die ganze Zeit gleich; nur `series` wird angefasst und zurückgesetzt.
 *
 * NUR gegen die Test-Instanz (`.env.churchtools-test`), zwei Sperren wie in `probe-songwrite.ts`.
 *
 * Aufruf:
 *   npx tsx server/scripts/probe-agenda-series.ts                      # Termine mit Ablauf auflisten
 *   TEST_EVENT_ID=123 npx tsx server/scripts/probe-agenda-series.ts    # Ablauf lesend zeigen
 *   TEST_EVENT_ID=123 npx tsx server/scripts/probe-agenda-series.ts --ja-ich-will
 *   TEST_VORLAGE_ID=28 npx tsx server/scripts/probe-agenda-series.ts --ja-ich-will   # dasselbe für eine Vorlage
 *
 * Bei einer **Vorlage** sind es die Rümpfe von `ablaufUmsortieren`/Grenze (mit `ablaufKopf` = Name + Kalender),
 * `vorlageUmbenennen` (`{ name, calendarId }`) und `vorlageErsetzen` (`{ name, calendarId, eventStartPosition, items }`).
 */
import { config } from 'dotenv';
import { agendaItemWritePayload } from '../../shared/ct/agendaPayload';
import type { CtAgendaItem } from '../../shared/ct/typen';

config();
config({ path: '.env.churchtools-test' });

const LIVE = (process.env.CHURCHTOOLS_BASE_URL ?? '').replace(/\/$/, '');
const BASE = (process.env.CHURCHTOOLS_TEST_BASE_URL ?? '').replace(/\/$/, '');
const TOKEN = process.env.CHURCHTOOLS_TEST_LOGIN_TOKEN ?? '';
const EVENT_ID = Number(process.env.TEST_EVENT_ID ?? '');
const VORLAGE_ID = Number(process.env.TEST_VORLAGE_ID ?? '');
const SCHREIBEN = process.argv.includes('--ja-ich-will');
/** Nur die Serie schicken (ohne Punkte) – Protokolle-Reihe S4, 28.11.2026: Bleibt der Ablauf dabei unverändert? */
const NUR_SERIE = process.argv.includes('--nur-serie');

if (!BASE || !TOKEN) {
  console.error('✗ Kein Test-Zugang (.env.churchtools-test) – Abbruch.');
  process.exit(1);
}
if (LIVE && BASE.toLowerCase() === LIVE.toLowerCase()) {
  console.error('⛔ Test-Adresse = Live-Adresse – Abbruch.');
  process.exit(1);
}

interface Ablauf {
  series?: string | null;
  calendarId?: number;
  eventStartPosition?: number;
  items: CtAgendaItem[];
  [k: string]: unknown;
}

async function ruf(
  method: string,
  pfad: string,
  csrf = '',
  body?: unknown,
): Promise<{ status: number; json: unknown }> {
  await new Promise((r) => setTimeout(r, 400));
  const res = await fetch(`${BASE}/api${pfad}`, {
    method,
    headers: {
      Authorization: `Login ${TOKEN}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(csrf ? { 'CSRF-Token': csrf } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 429) {
    console.error('⛔ 429 – Abbruch.');
    process.exit(1);
  }
  const text = await res.text();
  let json: unknown = text.slice(0, 300);
  try {
    json = JSON.parse(text) as unknown;
  } catch {
    /* Text bleibt */
  }
  return { status: res.status, json };
}

async function ablaufLesen(id: number): Promise<Ablauf> {
  const r = await ruf('GET', `/events/${id}/agenda`);
  if (r.status !== 200) throw new Error(`Ablauf lesen: ${r.status} ${JSON.stringify(r.json)}`);
  return (r.json as { data: Ablauf }).data;
}

function stand(a: Ablauf): string {
  return `series=${JSON.stringify(a.series ?? null)} · grenze=${a.eventStartPosition} · punkte=${a.items
    .map((i) => i.id)
    .join(',')}`;
}

async function auflisten(): Promise<void> {
  // Auch vergangene Termine: In der Test-Instanz haben oft nur die einen Ablauf – und sie stören niemanden.
  const von = new Date(Date.now() - 120 * 864e5);
  const bis = new Date(von.getTime() + 240 * 864e5);
  const tag = (d: Date) => d.toISOString().slice(0, 10);
  const r = await ruf('GET', `/events?from=${tag(von)}&to=${tag(bis)}`);
  const termine =
    (r.json as { data?: { id: number; name: string; startDate: string }[] }).data ?? [];
  console.log(`${termine.length} Termine (120 Tage zurück, 120 voraus). Mit Ablauf:`);
  for (const t of termine) {
    const a = await ruf('GET', `/events/${t.id}/agenda`);
    if (a.status === 200) console.log(`  ${t.id}  ${t.startDate.slice(0, 16)}  ${t.name}`);
  }
}

async function vorlageLesen(id: number): Promise<Ablauf> {
  const r = await ruf('GET', `/agendatemplates/${id}`);
  if (r.status !== 200) throw new Error(`Vorlage lesen: ${r.status} ${JSON.stringify(r.json)}`);
  return (r.json as { data: Ablauf }).data;
}

async function vorlageMessen(id: number): Promise<void> {
  const v0 = await vorlageLesen(id);
  const name = typeof v0.name === 'string' ? v0.name : '';
  console.log('0 vorher:        ', stand(v0), `· name=${JSON.stringify(name)}`);
  if (!SCHREIBEN) return;
  const csrf = ((await ruf('GET', '/csrftoken')).json as { data?: string }).data ?? '';
  const punkte = () =>
    v0.items.map((it, i) => ({ id: it.id, ...agendaItemWritePayload(it, { position: i }) }));
  const kopf = { name, calendarId: v0.calendarId };
  const pfad = `/agendatemplates/${id}`;
  const schritte: [string, Record<string, unknown>][] = [
    [
      '1 Serie setzen: ',
      { ...kopf, series: `Probe-Serie ${new Date().toISOString().slice(11, 19)}`, items: punkte() },
    ],
    ['2 Umsortieren:  ', { ...kopf, items: punkte() }],
    ['3 Grenze:       ', { ...kopf, eventStartPosition: v0.eventStartPosition ?? 0 }],
    ['4 Umbenennen:   ', { ...kopf }],
    [
      '5 Ersetzen:     ',
      { ...kopf, eventStartPosition: v0.eventStartPosition ?? 0, items: punkte() },
    ],
    ['6 Zurücksetzen: ', { ...kopf, series: v0.series ?? null, items: punkte() }],
  ];
  for (const [text, rumpf] of schritte) {
    const r = await ruf('PUT', pfad, csrf, rumpf);
    const nach = await vorlageLesen(id);
    console.log(`${text} PUT ${r.status}`, stand(nach), `· name=${JSON.stringify(nach.name)}`);
  }
}

/** Ablaufpunkte als Fingerabdruck – Nummer, Titel, Dauer, Notiz, Position. */
function punkteAbdruck(a: Ablauf): string {
  return JSON.stringify(a.items.map((i) => [i.id, i.title, i.duration ?? null, i.note ?? null]));
}

/**
 * `--nur-serie`: `PUT …/agenda` mit NUR `{ series }` (Schritt 1) bzw. `{ calendarId, series }` (falls 1 abgelehnt) –
 * danach müssen Punkte, Grenze und Kalender gleich sein. Zum Schluss die alte Serie auf demselben Weg zurück.
 */
async function nurSerieMessen(id: number): Promise<void> {
  const a0 = await ablaufLesen(id);
  console.log('0 vorher:        ', stand(a0), `· kalender=${a0.calendarId}`);
  if (!SCHREIBEN) return;
  const csrf = ((await ruf('GET', '/csrftoken')).json as { data?: string }).data ?? '';
  const probe = `Probe-Serie ${new Date().toISOString().slice(11, 19)}`;
  const vergleich = (a: Ablauf) =>
    `punkte ${punkteAbdruck(a) === punkteAbdruck(a0) ? 'GLEICH' : 'ANDERS'} · grenze ${
      a.eventStartPosition === a0.eventStartPosition ? 'gleich' : 'ANDERS'
    } · kalender ${a.calendarId === a0.calendarId ? 'gleich' : 'ANDERS'}`;
  let rumpf: Record<string, unknown> = { series: probe };
  let r = await ruf('PUT', `/events/${id}/agenda`, csrf, rumpf);
  console.log(`1 nur {series}:   PUT ${r.status}`, r.status >= 400 ? JSON.stringify(r.json) : '');
  if (r.status >= 400) {
    rumpf = { calendarId: a0.calendarId, series: probe };
    r = await ruf('PUT', `/events/${id}/agenda`, csrf, rumpf);
    console.log(
      `1b {calendarId, series}: PUT ${r.status}`,
      r.status >= 400 ? JSON.stringify(r.json) : '',
    );
  }
  const a1 = await ablaufLesen(id);
  console.log('                 ', stand(a1), '·', vergleich(a1));
  const zurueck = { ...rumpf, series: a0.series ?? null };
  r = await ruf('PUT', `/events/${id}/agenda`, csrf, zurueck);
  const a2 = await ablaufLesen(id);
  console.log(`2 zurück:         PUT ${r.status}`, stand(a2), '·', vergleich(a2));
}

async function main(): Promise<void> {
  if (VORLAGE_ID) return vorlageMessen(VORLAGE_ID);
  if (NUR_SERIE && EVENT_ID) return nurSerieMessen(EVENT_ID);
  if (!EVENT_ID) return auflisten();

  const a0 = await ablaufLesen(EVENT_ID);
  console.log('Felder am Ablauf:', Object.keys(a0).join(', '));
  console.log('0 vorher:        ', stand(a0));
  if (!SCHREIBEN) return;

  const csrf = ((await ruf('GET', '/csrftoken')).json as { data?: string }).data ?? '';
  if (process.argv.includes('--serie-rumpf')) return serieRumpfMessen(a0, csrf);
  const punkte = () =>
    a0.items.map((it, i) => ({ id: it.id, ...agendaItemWritePayload(it, { position: i }) }));
  const probe = `Probe-Serie ${new Date().toISOString().slice(11, 19)}`;

  let r = await ruf('PUT', `/events/${EVENT_ID}/agenda`, csrf, {
    calendarId: a0.calendarId,
    series: probe,
    items: punkte(),
  });
  console.log(`1 Serie setzen:   PUT ${r.status}`);
  console.log('                 ', stand(await ablaufLesen(EVENT_ID)));

  // Genau der Rumpf von `ablaufUmsortieren` für einen Termin (kein Kopf, nur die Liste).
  r = await ruf('PUT', `/events/${EVENT_ID}/agenda`, csrf, { items: punkte() });
  console.log(`2 Umsortieren:    PUT ${r.status}`);
  console.log('                 ', stand(await ablaufLesen(EVENT_ID)));

  // Genau der Rumpf beim Verschieben der Grenze (`ablaufKopf` + `eventStartPosition`), Grenze unverändert.
  r = await ruf('PUT', `/events/${EVENT_ID}/agenda`, csrf, {
    calendarId: a0.calendarId,
    eventStartPosition: a0.eventStartPosition ?? 0,
  });
  console.log(`3 Grenze:         PUT ${r.status}`);
  console.log('                 ', stand(await ablaufLesen(EVENT_ID)));

  r = await ruf('PUT', `/events/${EVENT_ID}/agenda`, csrf, {
    calendarId: a0.calendarId,
    series: a0.series ?? null,
    items: punkte(),
  });
  console.log(`4 Zurücksetzen:   PUT ${r.status}`);
  console.log('                 ', stand(await ablaufLesen(EVENT_ID)));
}

/**
 * **Welcher Rumpf setzt die Serie?** (`--serie-rumpf`, 27.11.2026, für „Predigtserie im Dienstplaner“): Der Dienstplaner
 * soll die Serie OHNE `items` schreiben – mitgeschickte Punkte ersetzen laut API-Beschreibung die ganze Liste und
 * überschrieben eine Änderung, die jemand anders gerade macht. Gemessen werden: nur Kopf + Serie, Serie ohne Kalender,
 * leer, Leerzeichen am Rand, 100/101 Zeichen; zuletzt der alte Stand zurück. Punkte und Grenze müssen unverändert bleiben.
 */
async function serieRumpfMessen(a0: Ablauf, csrf: string): Promise<void> {
  const pfad = `/events/${EVENT_ID}/agenda`;
  const kopf = { calendarId: a0.calendarId };
  const punkteVorher = a0.items.map((i) => i.id).join(',');
  const schritte: [string, Record<string, unknown>][] = [
    ['1 Kopf + Serie:  ', { ...kopf, series: 'Probe-Serie A' }],
    ['2 nur Serie:     ', { series: 'Probe-Serie B' }],
    ['3 Rand-Leerz.:   ', { ...kopf, series: '  Probe C  ' }],
    ['4 leer "":       ', { ...kopf, series: '' }],
    ['5 100 Zeichen:   ', { ...kopf, series: 'ä'.repeat(100) }],
    ['6 101 Zeichen:   ', { ...kopf, series: 'x'.repeat(101) }],
    ['7 null:          ', { ...kopf, series: null }],
    ['8 Zurücksetzen:  ', { ...kopf, series: a0.series ?? null }],
  ];
  for (const [text, rumpf] of schritte) {
    const r = await ruf('PUT', pfad, csrf, rumpf);
    const nach = await ablaufLesen(EVENT_ID);
    const fehler = r.status >= 400 ? ` · ${JSON.stringify(r.json).slice(0, 160)}` : '';
    const s = typeof nach.series === 'string' ? `len=${nach.series.length} ` : '';
    const gleich =
      nach.items.map((i) => i.id).join(',') === punkteVorher &&
      nach.eventStartPosition === a0.eventStartPosition;
    console.log(
      `${text} PUT ${r.status} · ${s}series=${JSON.stringify(nach.series ?? null).slice(0, 40)} · Punkte+Grenze ${gleich ? 'gleich' : 'GEÄNDERT'}${fehler}`,
    );
  }
}

main().catch((e: unknown) => {
  console.error('✗', e instanceof Error ? e.message : e);
  process.exit(1);
});
