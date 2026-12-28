/**
 * **Nur zum Entwickeln** (`npm run dev -w gebetsabend`, dann `…/ccm/gebetsabend/?demo`): spielt die
 * ChurchTools-Antworten nach, in der Form, die an der Test-Instanz gemessen wurde (Messung S0/G0, 05.11.2026), damit
 * die Seite ohne Instanz zu sehen ist. Wird nie mitgebaut (`main.tsx`). Fälle:
 *  - `?demo` – Admin, noch nicht eingerichtet; der Assistent legt Kategorien und Rechte im Browser-Speicher an.
 *  - `?demo=halb` – nur „Kategorien erstellen“: „Dir fehlt noch ein Recht“.
 *  - `?demo=fehlt` – Admin, eingerichtet, ein Recht fehlt (Prüfliste unter „Einstellungen“ → „Einrichtung“).
 *  - `?demo=bestand` – Admin, läuft schon, aber noch keine Auswahl gespeichert.
 *  - `?demo=stoerung` – wie `demo`, aber ChurchTools fällt beim zweiten Rechte-Ziel einmal aus – „Erneut versuchen“ klappt.
 *  - `?demo=zuhoerer` – Mitglied, eingerichtet, die Übertragung **läuft**, nächster Termin aus dem Kalender. Der
 *    Player lädt die echte VDO.Ninja-Seite mit einer erfundenen StreamID – er wartet also („beginnt gleich“).
 *  - `?demo=aus` – wie `zuhoerer`, aber noch keine Übertragung.
 *  - `?demo=technik` – wie `aus`, gehört zur Technik: „Übertragung starten“ schreibt in den Browser-Speicher, der
 *    Sender öffnet die echte VDO.Ninja-Seite (Kamera-Abfrage). „Einstellungen“ mit erfundenen Kalendern.
 *  - `?demo=mitglied` – Mitglied, sieht keine Kategorie (Rechte fehlen).
 *  - `?demo=fehler` – ChurchTools antwortet nicht.
 */
import { KATEGORIE_EINSTELLUNGEN, KATEGORIE_ZUGANG } from '@shared/gebetsabend/einrichten';
import { neuerZugang, ZUGANG_DOKUMENT } from '@shared/gebetsabend/zugang';
import { EINSTELLUNGEN_DOKUMENT } from '@shared/gebetsabend/einstellungen';
import {
  AUSWAHL_DOKUMENT,
  RECHTE_TECHNIK,
  RECHTE_ZUHOEREN,
} from '@shared/gebetsabend/einrichtungSoll';
import { DATEN_RECHT_SCHLUESSEL, type DatenRechteNummern } from '@shared/ct/rollenRechte';
import type { RechtSoll } from '@shared/ct/einrichtung';
import type { Dokumentart } from '@shared/ct/versionierterWert';

/** Ein gespeichertes Dokument, wie `dokumentSpeichern` es schreibt (`@shared/ct/versionierterWert`). */
const dokument = (art: Dokumentart, inhalt: unknown) =>
  JSON.stringify({
    ...art,
    version: 1,
    zeit: new Date().toISOString(),
    von: { personId: 1, name: 'Demo' },
    inhalt,
  });

const MODUL = 30;
const ZUGANG = 74;
const EINSTELLUNGEN = 75;
const KALENDER = 1;
const GRUPPE = 7;
const LEITER = 71;
const MITARBEITER = 72;
const MITGLIED = 1;

/** Die Nummern der Rechte, wie ChurchTools sie bei den Definitionen nennt (hier erfunden). */
const NUMMERN: DatenRechteNummern = {
  modulSehen: 100,
  kategorieSehen: 101,
  datenSehen: 102,
  datenAnlegen: 103,
  datenAendern: 104,
  datenLoeschen: 105,
};

interface Zeile {
  authId: number;
  dataId: number | null;
  type: 'grant';
}

/** Der nächste Donnerstag, 19:30 Uhr deutscher Winterzeit (18:30 UTC). */
function naechsterDonnerstag(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + ((4 - d.getUTCDay() + 7) % 7 || 7));
  return `${d.toISOString().slice(0, 10)}T18:30:00Z`;
}

export function demoStarten(fall: string): void {
  // ChurchTools gibt der Erweiterung einen Behälter mit fester Höhe (gemessen 07.10.2026); auf der nackten
  // Entwicklerseite übernimmt das `body`, sonst hätte die App die Höhe 0.
  document.body.style.cssText = 'margin: 0; height: 100vh;';
  const eingerichtet = ['zuhoerer', 'aus', 'technik', 'fehlt', 'bestand'].includes(fall);
  const kategorien: { id: number; shorty: string; name: string }[] = eingerichtet
    ? [
        { id: ZUGANG, shorty: KATEGORIE_ZUGANG.kuerzel, name: KATEGORIE_ZUGANG.name },
        {
          id: EINSTELLUNGEN,
          shorty: KATEGORIE_EINSTELLUNGEN.kuerzel,
          name: KATEGORIE_EINSTELLUNGEN.name,
        },
      ]
    : [];
  const verwalter = ['', 'fehlt', 'bestand', 'stoerung'].includes(fall);
  // Wer eine Ablage anlegt, bekommt ihre Rechte an der eigenen Person (gemessen) – darum schreiben auch die Admins.
  const schreibt = verwalter || fall === 'technik';
  const rechte = () => ({
    churchcore: verwalter ? { 'administer persons': true } : {},
    gebetsabend: {
      view: true,
      'create custom category': verwalter || fall === 'technik' || fall === 'halb',
      'view custom data': kategorien.map((k) => k.id),
      ...(schreibt && {
        'create custom data': [ZUGANG, EINSTELLUNGEN],
        'edit custom data': [ZUGANG, EINSTELLUNGEN],
        'delete custom data': [ZUGANG, EINSTELLUNGEN],
      }),
    },
  });
  // Rechte je Ziel (`status:1`, `group_role:71`). Eingerichtet = alles gesetzt, bei `fehlt` eines weniger.
  const zeilen = new Map<string, Zeile[]>();
  const zeile = (r: RechtSoll): Zeile => ({
    authId: NUMMERN[r.recht],
    dataId:
      r.kategorie === null
        ? null
        : r.kategorie === KATEGORIE_ZUGANG.kuerzel
          ? ZUGANG
          : EINSTELLUNGEN,
    type: 'grant',
  });
  if (fall === 'fehlt' || fall === 'bestand') {
    zeilen.set(`status:${MITGLIED}`, RECHTE_ZUHOEREN.map(zeile));
    zeilen.set(`group_role:${LEITER}`, RECHTE_TECHNIK.map(zeile));
    zeilen.set(
      `group_role:${MITARBEITER}`,
      RECHTE_TECHNIK.map(zeile).slice(0, fall === 'fehlt' ? -1 : undefined),
    );
  }
  let stoerungen = fall === 'stoerung' ? 1 : 0;
  const zieleBeschrieben = new Set<string>();
  const zugang = neuerZugang(true, new Date(Date.now() - 12 * 60_000).toISOString());
  // Die Werte der Kategorien – im Speicher, damit Starten, Beenden und Einstellungen in der Demo wirken.
  const werte = new Map<number, { id: number; dataCategoryId: number; value: string }[]>([
    [
      ZUGANG,
      eingerichtet
        ? [
            {
              id: 1,
              dataCategoryId: ZUGANG,
              value: dokument(
                ZUGANG_DOKUMENT,
                fall === 'zuhoerer' ? zugang : { ...zugang, laeuftSeit: null },
              ),
            },
          ]
        : [],
    ],
    [
      EINSTELLUNGEN,
      eingerichtet
        ? [
            {
              id: 2,
              dataCategoryId: EINSTELLUNGEN,
              value: dokument(EINSTELLUNGEN_DOKUMENT, {
                kalender: KALENDER,
                suchwort: 'Gemeindeabend',
              }),
            },
            ...(fall === 'fehlt'
              ? [
                  {
                    id: 3,
                    dataCategoryId: EINSTELLUNGEN,
                    value: dokument(AUSWAHL_DOKUMENT, {
                      status: [MITGLIED],
                      gruppe: GRUPPE,
                      rollen: [LEITER, MITARBEITER],
                      weggelassen: [],
                      fertig: true,
                    }),
                  },
                ]
              : []),
          ]
        : [],
    ],
  ]);
  let naechsteId = 10;
  const beginn = naechsterDonnerstag();

  const antwort = (daten: unknown, status = 200) =>
    Promise.resolve(
      new Response(JSON.stringify({ data: daten }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

  const seite = (daten: unknown[]) =>
    Promise.resolve(
      new Response(JSON.stringify({ data: daten, meta: { pagination: { lastPage: 1 } } }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );

  window.fetch = (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const pfad = url.pathname.replace(/^.*\/api/, '');
    const method = init?.method ?? 'GET';
    if (fall === 'fehler' && pfad === '/custommodules') return antwort(null, 502);
    if (pfad === '/csrftoken') return antwort('demo-csrf');
    if (pfad === '/whoami') return antwort({ id: 1, firstName: 'Helene', lastName: 'Wiebe' });
    if (pfad === '/persons/1/groups' || pfad === '/group/roles') return antwort([]);
    if (pfad === '/info') return antwort({ shortName: 'Demo-Gemeinde' });
    if (pfad === '/config') return antwort({});
    if (pfad === '/permissions/global') return antwort(rechte());
    if (pfad === '/permissions/definitions') {
      const selections = [-1, ...kategorien.map((k) => k.id)].map((dataId) => ({ dataId }));
      return antwort({
        modules: [
          {
            key: 'gebetsabend',
            permissions: Object.entries(DATEN_RECHT_SCHLUESSEL).map(([name, key]) => ({
              key,
              authId: NUMMERN[name as keyof DatenRechteNummern],
              selections: name === 'modulSehen' ? [] : selections,
            })),
          },
        ],
      });
    }
    if (pfad === `/permissions/global/auths/${NUMMERN.modulSehen}/assignment-summary`) {
      const mit = [...zeilen]
        .filter(([, z]) => z.some((r) => r.authId === NUMMERN.modulSehen))
        .map(([ziel]) => ziel.split(':'));
      return antwort({
        assignments: {
          statuses: mit.filter(([a]) => a === 'status').map(([, id]) => ({ statusId: Number(id) })),
          groupTypes: [],
          groups: [
            { groupRoleIds: mit.filter(([a]) => a === 'group_role').map(([, id]) => Number(id)) },
          ],
          persons: [],
        },
      });
    }
    const rechtePfad = /^\/permissions\/(status|group_role|group_type_role)\/(\d+)$/.exec(pfad);
    if (rechtePfad) {
      const ziel = `${rechtePfad[1]}:${rechtePfad[2]}`;
      const liste = zeilen.get(ziel) ?? [];
      if (method === 'PUT' && typeof init?.body === 'string') {
        if (stoerungen > 0 && zieleBeschrieben.size > 0 && !zieleBeschrieben.has(ziel)) {
          stoerungen--;
          return antwort(null, 502);
        }
        zieleBeschrieben.add(ziel);
        const r = JSON.parse(init.body) as { authId: number; dataId?: number[] };
        for (const dataId of r.dataId ?? [null])
          liste.push({ authId: r.authId, dataId, type: 'grant' });
        zeilen.set(ziel, liste);
        return antwort(null);
      }
      return antwort(liste);
    }
    if (pfad === '/statuses')
      return antwort([
        { id: MITGLIED, name: 'status.member', nameTranslated: 'Mitglied', isMember: true },
        { id: 2, name: 'Freund', isMember: false },
        { id: 3, name: 'Gast', isMember: false },
      ]);
    if (pfad === '/groups')
      return seite([
        { id: GRUPPE, name: 'Technik' },
        { id: 8, name: 'Musik' },
      ]);
    if (/^\/groups\/\d+\/roles$/.test(pfad))
      return antwort([
        { id: LEITER, groupTypeRoleId: 16, name: 'Leiter', isActive: true },
        { id: MITARBEITER, groupTypeRoleId: 15, name: 'Mitarbeiter', isActive: true },
        { id: 73, groupTypeRoleId: 14, name: 'Teilnehmer', isActive: true },
      ]);
    if (pfad === '/custommodules') return antwort([{ id: MODUL, shorty: 'gebetsabend' }]);
    if (pfad === `/custommodules/${MODUL}/customdatacategories`) {
      if (method === 'POST' && typeof init?.body === 'string') {
        const k = JSON.parse(init.body) as { shorty: string; name: string };
        kategorien.push({ id: ZUGANG + kategorien.length, shorty: k.shorty, name: k.name });
        return antwort(kategorien.at(-1), 201);
      }
      return antwort(kategorien);
    }
    const wertePfad =
      /^\/custommodules\/\d+\/customdatacategories\/(\d+)\/customdatavalues(?:\/(\d+))?$/.exec(
        pfad,
      );
    if (wertePfad) {
      const liste = werte.get(Number(wertePfad[1])) ?? [];
      const rumpf =
        typeof init?.body === 'string' ? (JSON.parse(init.body) as { value: string }) : null;
      if (method === 'POST' && rumpf) {
        liste.push({ id: naechsteId++, dataCategoryId: Number(wertePfad[1]), value: rumpf.value });
        werte.set(Number(wertePfad[1]), liste);
        return antwort(liste.at(-1), 201);
      }
      if (method === 'PUT' && rumpf) {
        const w = liste.find((x) => x.id === Number(wertePfad[2]));
        if (!w) return antwort(null, 404);
        w.value = rumpf.value;
        return antwort(w);
      }
      return antwort(liste);
    }
    if (pfad === '/calendars')
      return antwort([
        { id: KALENDER, name: 'Sonstige Veranstaltung' },
        { id: 2, name: 'Gottesdienst' },
      ]);
    if (pfad === '/calendars/appointments')
      return antwort([
        { base: { id: 501, title: 'Gemeindeversammlung' }, calculated: { startDate: beginn } },
        {
          base: { id: 502, title: 'Gemeindeabend' },
          calculated: { startDate: beginn, endDate: beginn.replace('18:30', '20:00') },
        },
      ]);
    return antwort(null, 404);
  };
}
