import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _bremseLoesen, _vergissCsrf } from '@ui/ct/verbindung';
import { ApiError } from '@ui/ct/fehler';
import { mitSpaltenWahl, spalteZeigen, vorgabeWahl } from '@shared/anmeldung/tabelle';
import { mitNeuerAnsicht } from '@shared/anmeldung/ansichten';
import { folge, istGemischt } from '@shared/anmeldung/mischen';
import {
  EINSTELLUNGEN_KENNUNG,
  SYSTEMFELDER,
  einstellungenAlsText,
  type EigeneAnsicht,
  HINWEIS_SATZ,
  einstellungenLesen,
  sicherungLesen,
  standardFormular,
} from '@shared/anmeldung/formular';
import {
  NichtUebernommen,
  aendereEinstellungen,
  aenderePreise,
  belegungNachziehen,
  anmeldungenZahl,
  bildEntfernen,
  bildHochladen,
  einstellungenVon,
  kopfVon,
  ladeFuerWenStammdaten,
  anmeldungVon,
  speichereFuerWen,
  anmeldenVorbereiten,
  anmeldeBedingungen,
  leitungsKandidaten,
  leitungVon,
  logoEntfernen,
  logoHochladen,
  logoListe,
  anlegenMoeglich,
  darfAblaeufeEinrichten,
  darfVeranstaltungEinrichten,
  leitungsRollen,
  freigeben,
  kalenderListe,
  kopiereVeranstaltung,
  legeTerminAn,
  termineIn,
  legeVeranstaltungAn,
  speichereAnmeldung,
  plaetzeUebernehmen,
  standardMailAn,
  bestaetigungLautGruppe,
  STATUS,
  archivListe,
  loeschenEndgueltig,
  darfEndgueltigLoeschen,
  setzeStatus,
  teamVon,
  terminNachziehen,
  umbenennen,
  verschieben,
  wiederherstellen,
} from './einrichten';
import { speichereBezahlung } from './bezahlungSpeichern';
import {
  feldEntfernen,
  feldSpeichern,
  felderAnlegen,
  pflichtNachziehen,
  feldEinordnen,
  feldTypAendern,
  kastenSpeichern,
  regelSpeichern,
} from './formularFelder';
import { gemerktVergessen } from './gemerkt';
import type { Feld } from '@shared/anmeldung/formular';
import { terminAusCt } from '@shared/anmeldung/termin';
import { EMPFOHLEN } from '@shared/anmeldung/baukasten';
import { reihe } from '@shared/anmeldung/teilnehmende';
import { LOGO_KENNUNG } from '@shared/anmeldung/uebersicht';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { alsVorlage } from '@shared/anmeldung/vorlagenAblage';
import { NICHTS } from '@ui/anmeldeformular/gemeindeAblage';

/**
 * L2b (E113): Was die Einstellung der Gemeinde zur Formular-Adresse sagt – Standard: nichts eingestellt. `wirft` =
 * ChurchTools antwortet nicht. Die echte Lese-Funktion hat ihre eigenen Tests (`gemeindeAblage`); hier zählt nur, was
 * `einstellungenSchreiben` daraus macht.
 */
const gemeinde = vi.hoisted(() => ({
  adresse: null as string | null,
  /** L4 (E115): die Einladungsgruppe der Gemeinde. */
  einladung: null as number | null,
  wirft: false,
}));
/** E129: Der Speicher der Erweiterung mit festem Kürzel „anmeldungen“ (sonst käme es aus der Bau-Adresse, im Test `/`). */
vi.mock('@ui/ct/modulPort', async () =>
  (await import('./nachweisArten.testutil')).modulPortImTest(),
);
vi.mock('@ui/anmeldeformular/gemeindeAblage', async (original) => ({
  ...(await original<typeof import('@ui/anmeldeformular/gemeindeAblage')>()),
  gemeindeEinstellungenLesen: async () => {
    if (gemeinde.wirft) throw new Error('ChurchTools antwortet nicht');
    return { ...NICHTS(), formularAdresse: gemeinde.adresse, einladungGruppe: gemeinde.einladung };
  },
}));

/**
 * Anlegen und Einrichten (A3, #486) gegen eine nachgestellte ChurchTools-Instanz, die sich merkt, was
 * geschrieben wurde – so verhalten wie gemessen: flache Felder in `PATCH /groups`, verschachtelte still
 * ignoriert, Kopie mit NEUEN Feldnummern. `schlucken` lässt ChurchTools „200“ sagen und nichts speichern.
 */
interface G {
  id: number;
  name: string;
  parent: number;
  typ: number;
  status: number;
  note: string;
  settings: Record<string, unknown>;
  felder: { id: number; name: string; note?: string | null; [k: string]: unknown }[];
  /** Personenfelder im Anmeldeformular (F4) – ihre Schlüssel (`street` …). */
  personenfelder?: string[];
  bild?: string;
  eltern: number[];
  /** Für wen (L3): flach gespeichert, in `information` zurückgegeben – wie gemessen. */
  fuerWen?: { targetGroupId?: number | null; ageGroupIds?: number[] };
}
/**
 * F4: Die Liste der Datenbankfelder (`/fields`) – `403` wie für Leitungen ohne Admin-Recht. Die Nummern im Test sind
 * absichtlich andere als die eingebauten (4, 6, 7), damit sichtbar ist, woher sie kommen.
 */
let feldListe: { id: number; key: string }[] | 403;
const EINGEBAUT: Record<number, string> = { 4: 'street', 6: 'zip', 7: 'city', 9: 'sexId' };
/** Das Feld zur Nummer – die eingebauten gibt es immer, auch wenn `/fields` sie nicht nennt. */
const personenfeldKey = (nr: number) =>
  (feldListe === 403 ? undefined : feldListe.find((f) => f.id === nr)?.key) ?? EINGEBAUT[nr];

let gruppen: Map<number, G>;
let naechste: number;
let schlucken: Set<string>;
/** Darf die angemeldete Person Gruppen löschen? Gemessen 04.11.2026: Admin ja (Probelauf 409), Leitung nein (403). */
let loeschRecht: boolean;
/** Antwort auf `/group/targetgroups` und `/group/agegroups` (L3). */
let stammdatenStatus = 200;
/** Neue Spalten: liefert `true` → ChurchTools legt sie mit anderem Namen an (nicht übernommen, A6-2b). */
let schluckeNach: (() => boolean) | null = null;
let termine: Map<number, Record<string, unknown>>;
/** ChurchTools antwortet beim Lesen eines Termins nicht (502). */
let terminFehler: boolean;
let aufrufe: string[];
/** Mitglieder je Gruppe; `403`/`502` = so antwortet ChurchTools auf `/members`. */
interface Mitglied {
  groupMemberStatus: string;
  memberEndDate?: string | null;
  personId?: number;
  groupTypeRoleId?: number;
  person?: { domainAttributes?: { firstName?: string; lastName?: string } };
  fields?: { id: number; value: unknown }[];
}
let mitglieder: Map<number, Mitglied[] | 403 | 502>;
/**
 * **Der Speicher der Erweiterung** (E129: die eigenen Ansichten) – Modul 7 „anmeldungen“, wie gemessen: `POST` legt an,
 * `PUT`/`DELETE` auf eine fehlende Nummer → 404. `scheitert`: so antwortet ChurchTools auf passende Aufrufe
 * (`GET`/`POST`/`PUT`/`DELETE` auf die Werte); `verschlucken`: Schreiben sagt OK und speichert nichts.
 */
let ablage: {
  kategorien: { id: number; shorty: string }[];
  werte: { id: number; dataCategoryId: number; value: string }[];
  naechster: number;
  scheitert: { methode: string; status: number } | null;
  verschlucken: boolean;
  /** So antwortet ChurchTools auf die Liste der Module (`null` = normal). */
  moduleFehler: number | null;
};
const ANSICHTEN_KAT = 90;
/** Wie ChurchTools: Antwortmöglichkeiten ohne ID bekommen eine neue (gemessen A5). */
let naechsteOption = 1;
const mitIds = (o: unknown) =>
  Array.isArray(o)
    ? (o as { id?: string; name: string }[]).map((x) => ({
        id: x.id ?? String(naechsteOption++),
        name: x.name,
      }))
    : o;

function json(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function ct() {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const pfad = url.pathname.replace(/^\/api/, '');
    const m = (init?.method ?? 'GET').toUpperCase();
    const body =
      typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    aufrufe.push(`${m} ${pfad}${'note' in body ? ' [note]' : ''}`);
    if (pfad === '/csrftoken') return json(200, { data: 't' });
    if (m === 'GET' && pfad === '/group/grouptypes')
      return json(200, {
        data: [
          { id: 2, name: 'Dienst' },
          { id: 5, name: 'Anmeldung' },
        ],
      });
    if (m === 'GET' && pfad === '/permissions/global')
      return json(200, { data: { churchdb: {}, churchcal: { 'edit category': [1] } } });
    let r = /^\/permissions\/internal\/groups\/(\d+)$/.exec(pfad);
    if (r) return json(200, { data: { churchdb: { '+create group': r[1] === '7' ? [5] : 0 } } });
    if (m === 'GET' && pfad === '/calendars')
      return json(200, {
        data: [
          { id: 2, name: 'Gottesdienst' },
          { id: 1, name: 'Sonstige Veranstaltung' },
        ],
      });
    if (m === 'POST' && pfad === '/groups') {
      const id = naechste++;
      gruppen.set(id, {
        id,
        name: String(body.name),
        parent: Number(body.parentGroupId),
        typ: Number(body.groupTypeId),
        status: Number(body.groupStatusId),
        note: '',
        settings: {},
        felder: [],
        eltern: [Number(body.parentGroupId)],
      });
      return json(201, { data: { id } });
    }
    r = /^\/groups\/(\d+)\/duplicate$/.exec(pfad);
    if (r && m === 'POST') {
      const q = gruppen.get(Number(r[1]))!;
      const id = naechste++;
      gruppen.set(id, {
        ...q,
        id,
        name: String(body.newName),
        status: 2,
        settings: { ...q.settings },
        felder: q.felder.map((f) => ({ ...f, id: f.id + 1000 })),
      });
      return json(201, { data: { id } });
    }
    if (m === 'GET' && pfad === '/groups' && url.searchParams.has('group_status_ids[]')) {
      const st = Number(url.searchParams.get('group_status_ids[]'));
      const typ = Number(url.searchParams.get('group_type_ids[]'));
      const data = [...gruppen.values()]
        .filter((g) => g.status === st && g.typ === typ)
        .map((g) => ({
          id: g.id,
          name: g.name,
          information: { note: g.note, groupStatusId: g.status, imageUrl: g.bild ?? null },
        }));
      return json(200, { data, meta: { pagination: { lastPage: 1 } } });
    }
    r = /^\/groups\/(\d+)\/parents(?:\/(\d+))?$/.exec(pfad);
    if (r) {
      const g = gruppen.get(Number(r[1]))!;
      const p = Number(r[2]);
      if (m === 'PUT') g.eltern = [...g.eltern, p];
      if (m === 'DELETE') g.eltern = g.eltern.filter((x) => x !== p);
      if (m !== 'GET') return json(m === 'PUT' ? 201 : 204, {});
      return json(200, {
        data: g.eltern.map((x) => ({
          title: x === 7 ? 'Technik' : `Team ${x}`,
          domainIdentifier: String(x),
        })),
      });
    }
    if (m === 'GET' && pfad === '/group/roles')
      return json(200, {
        data: [
          { id: 32, groupTypeId: 5, type: 'participant' },
          { id: 35, groupTypeId: 5, type: 'leader', isLeader: true },
        ],
      });
    r = /^\/groups\/(\d+)\/members\/(\d+)$/.exec(pfad);
    if (r && (m === 'PUT' || m === 'PATCH')) {
      // Wie gemessen (28.10.2026): PUT legt nur an (`only_add` → 403, wenn schon dabei), PATCH ändert nur Bestehendes
      // (sonst 404). Ändern per PUT ist veraltet – hier ein Fehler, damit kein Test es durchgehen lässt.
      const gid = Number(r[1]);
      const liste = mitglieder.get(gid);
      const alt = Array.isArray(liste) ? liste : [];
      const da = alt.find((x) => x.personId === Number(r![2]));
      if (m === 'PUT' && body.only_add !== true) return json(400, { message: 'PUT ohne only_add' });
      if (m === 'PUT' && da) return json(403, { message: 'schon in der Gruppe' });
      if (m === 'PATCH' && !da) return json(404, { message: 'nicht in der Gruppe' });
      const neu = {
        ...da,
        personId: Number(r[2]),
        groupTypeRoleId: Number(body.groupTypeRoleId),
        groupMemberStatus: String(body.groupMemberStatus),
        // Nicht Geschicktes bleibt stehen (gemessen) – auch das Enddatum.
        ...('memberEndDate' in body ? { memberEndDate: body.memberEndDate as string | null } : {}),
        person: da?.person ?? { domainAttributes: { firstName: `P${r[2]}`, lastName: 'Test' } },
      };
      if (!schlucken.has('LEITUNG'))
        mitglieder.set(gid, [...alt.filter((x) => x.personId !== neu.personId), neu]);
      return json(200, { data: neu });
    }
    r = /^\/publicgroups\/(\d+)$/.exec(pfad);
    if (r && m === 'GET') {
      const g = gruppen.get(Number(r[1]));
      if (!g || g.settings.visibility !== 'public' || g.status !== 1) return json(403, {});
      const liste = mitglieder.get(g.id);
      const nm = (g.settings.newMember ?? {}) as Record<string, unknown>;
      return json(200, {
        data: {
          signUpConditions: {
            groupIsActive: true,
            groupHasLeader: Array.isArray(liste) && liste.some((x) => x.groupTypeRoleId === 35),
            newPersonStatusIsSet: typeof nm.statusId === 'number',
            newPersonStationIsSet: typeof nm.campusId === 'number',
            newPersonDepartmentIsSet: typeof nm.departmentId === 'number',
            canSignUp: false,
          },
        },
      });
    }
    r = /^\/groups\/(\d+)\/members$/.exec(pfad);
    if (r) {
      const m = mitglieder.get(Number(r[1])) ?? [];
      if (typeof m === 'number') return json(m, { message: 'nein' });
      return json(200, { data: m, meta: { pagination: { lastPage: 1 } } });
    }
    r = /^\/files\/groupimage\/(\d+)$/.exec(pfad);
    if (r) {
      const g = gruppen.get(Number(r[1]))!;
      if (m === 'DELETE') g.bild = undefined;
      else if (!schlucken.has('BILD')) g.bild = 'https://ct.test/images/1/abc';
      return json(m === 'DELETE' ? 204 : 200, { data: [{ imageUrl: g.bild }] });
    }
    if (m === 'GET' && pfad === '/fields')
      return feldListe === 403 ? json(403, {}) : json(200, { data: feldListe });
    r = /^\/groups\/(\d+)\/memberfields\/person\/(\d+)$/.exec(pfad);
    if (r) {
      const g = gruppen.get(Number(r[1]))!;
      const key = personenfeldKey(Number(r[2]));
      if (!key) return json(404, {});
      if (!schlucken.has('PERSONENFELD')) {
        const ohne = (g.personenfelder ?? []).filter((k) => k !== key);
        g.personenfelder = m === 'DELETE' ? ohne : [...ohne, key];
      }
      return json(m === 'DELETE' ? 204 : 200, { data: {} });
    }
    r = /^\/groups\/(\d+)\/memberfields\/group\/(\d+)$/.exec(pfad);
    if (r) {
      const g = gruppen.get(Number(r[1]))!;
      const f = g.felder.find((x) => x.id === Number(r![2]));
      if (!f) return json(404, {});
      if (m === 'DELETE') {
        g.felder = g.felder.filter((x) => x !== f);
        return json(204, {});
      }
      if (!schlucken.has('FELD'))
        Object.assign(f, body, 'options' in body ? { options: mitIds(body.options) } : {});
      return json(200, { data: f });
    }
    r = /^\/groups\/(\d+)\/memberfields\/group$/.exec(pfad);
    if (r && m === 'POST') {
      const g = gruppen.get(Number(r[1]))!;
      const id = naechste++;
      g.felder.push({
        ...body,
        id,
        name: schluckeNach?.() ? 'etwas anderes' : String(body.name),
        note: null,
        options: mitIds(body.options),
      });
      return json(201, { data: { id } });
    }
    r = /^\/groups\/(\d+)\/memberfields$/.exec(pfad);
    if (r) {
      const g = gruppen.get(Number(r[1]))!;
      return json(200, {
        data: [
          ...g.felder.map((f) => ({ type: 'group', field: f })),
          // Wie gemessen (F4): Personenfelder mit `field.dbField.key`.
          ...(g.personenfelder ?? []).map((key) => ({
            type: 'person',
            field: { id: 900, dbField: { key } },
          })),
        ],
      });
    }
    r = /^\/groups\/(\d+)$/.exec(pfad);
    if (r) {
      const g = gruppen.get(Number(r[1]));
      if (!g) return json(404, {});
      if (m === 'DELETE') {
        if (!loeschRecht) return json(403, { message: `Forbidden to delete Group[${g.id}].` });
        // Probelauf (gemessen 04.11.2026): 409 mit den Verweisen, gelöscht wird nichts.
        if (url.searchParams.get('dry_run') === 'true') return json(409, { references: [] });
        if (!schlucken.has('DELETE')) gruppen.delete(g.id);
        return json(204, {});
      }
      if (m === 'PATCH' && !schlucken.has('PATCH')) {
        for (const [k, v] of Object.entries(body)) {
          if (k === 'note') g.note = String(v);
          else if (k === 'name') g.name = String(v);
          else if (k === 'groupStatusId') g.status = Number(v);
          else if (k === 'visibility' && schlucken.has('SICHTBAR')) continue;
          else if (k === 'emailVerificationMode' && schlucken.has('MODUS')) continue;
          else if (k === 'sendDefaultSignUpMail' && schlucken.has('STANDARDMAIL')) continue;
          // Gemessen 14.10.2026: verschachtelt still ignoriert, flach gespeichert (unter `newMember`).
          else if (k === 'newMember') continue;
          // L3 (Messung L2-0 e/f): flach geschrieben; ohne Recht 403 „Forbidden to edit the field“.
          else if (k === 'targetGroupId' || k === 'ageGroupIds') {
            if (schlucken.has('FUERWEN403'))
              return json(403, { message: `Forbidden to edit the field '${k}'` });
            if (schlucken.has('FUERWEN')) continue;
            g.fuerWen = { ...g.fuerWen, [k]: v as never };
          } else if (/^newPerson(Status|Campus|Department)Id$/.test(k)) {
            if (schlucken.has('VORGABEN')) continue;
            const feld = {
              newPersonStatusId: 'statusId',
              newPersonCampusId: 'campusId',
              newPersonDepartmentId: 'departmentId',
            }[k]!;
            g.settings.newMember = { ...(g.settings.newMember as object), [feld]: v };
          } else if (k !== 'information') g.settings[k] = v; // verschachtelt: still ignoriert (gemessen)
        }
      }
      return json(200, {
        data: {
          id: g.id,
          name: g.name,
          information: {
            note: g.note,
            groupStatusId: g.status,
            groupTypeId: g.typ,
            imageUrl: g.bild ?? '',
            targetGroupId: g.fuerWen?.targetGroupId ?? null,
            ageGroupIds: g.fuerWen?.ageGroupIds ?? [],
          },
          settings: g.settings,
        },
      });
    }
    // L3: Stammdaten für „Für wen?“ (gemessen 14.12.2026: zwei Listen, `/group/masterdata` gibt es nicht).
    if (m === 'GET' && (pfad === '/group/targetgroups' || pfad === '/group/agegroups')) {
      if (stammdatenStatus !== 200) return json(stammdatenStatus, { message: 'nein' });
      return json(200, {
        data:
          pfad === '/group/targetgroups'
            ? [
                { id: 2, name: 'men', nameTranslated: 'Männer', sortKey: 2 },
                { id: 3, name: 'women', nameTranslated: 'Frauen', sortKey: 3 },
              ]
            : [
                { id: 1, name: '0-12', nameTranslated: '0-12', sortKey: 1, start: 0, end: 12 },
                { name: 'ohne Nummer' },
              ],
      });
    }
    if (m === 'GET' && pfad === '/calendars/appointments') {
      // Die Liste eines Kalenders – Kalender und Zeitraum aus der Abfrage, so wie `terminPfad` sie schreibt.
      const kal = url.searchParams.getAll('calendar_ids[]').map(Number);
      const von = url.searchParams.get('from');
      const bis = url.searchParams.get('to');
      if (kal.length === 0 || !von || !bis) return json(400, { message: 'Abfrage unvollständig' });
      const data = [...termine]
        .filter(([, t]) => {
          const tag = String(t.startDate).slice(0, 10);
          return kal.includes(Number(t.calendarId)) && tag >= von && tag <= bis;
        })
        .map(([id, t]) => ({
          base: { id, title: t.title, startDate: t.startDate, endDate: t.endDate },
          calculated: { startDate: t.startDate, endDate: t.endDate },
        }));
      return json(200, { data });
    }
    r = /^\/calendars\/(\d+)\/appointments$/.exec(pfad);
    if (r && m === 'POST') {
      const id = naechste++;
      termine.set(
        id,
        schlucken.has('TERMIN') ? { ...body, startDate: '2000-01-01T00:00:00Z' } : body,
      );
      return json(201, { data: { id } });
    }
    r = /^\/calendars\/(\d+)\/appointments\/(\d+)$/.exec(pfad);
    if (r) {
      // Gemessen 05.11.2026: einzeln `data.appointment` (Ort als `address.name`, Kalender am Termin) – über jeden
      // Kalender-Pfad; gelöscht → 404 „not found“.
      if (terminFehler) return json(502, { message: 'Bad Gateway' });
      const t = termine.get(Number(r[2]));
      if (!t) return json(404, { message: `appointment [${r[2]}] not found.` });
      const { address, calendarId, ...rest } = t;
      // ChurchTools nimmt beim Anlegen noch den veralteten Alias `meetingAt` an, liefert aber `name`.
      const a = address as { name?: string; meetingAt?: string } | null | undefined;
      const ort = a?.name ?? a?.meetingAt ?? null;
      return json(200, {
        data: {
          appointment: {
            id: Number(r[2]),
            ...rest,
            address: address ? { name: ort, city: null } : null,
            calendar: { id: calendarId },
          },
        },
      });
    }
    if (m === 'GET' && pfad === '/custommodules')
      return ablage.moduleFehler
        ? json(ablage.moduleFehler, { message: 'nachgestellter Fehler' })
        : json(200, { data: [{ id: 7, shorty: 'anmeldungen' }] });
    if (m === 'GET' && pfad === '/custommodules/7/customdatacategories')
      return json(200, { data: ablage.kategorien });
    r = /^\/custommodules\/7\/customdatacategories\/(\d+)\/customdatavalues(?:\/(\d+))?$/.exec(
      pfad,
    );
    if (r) {
      if (ablage.scheitert?.methode === m)
        return json(ablage.scheitert.status, { message: 'nachgestellter Fehler' });
      const kat = Number(r[1]);
      if (m === 'GET')
        return json(200, { data: ablage.werte.filter((w) => w.dataCategoryId === kat) });
      if (ablage.verschlucken) return json(m === 'POST' ? 201 : 200, { data: {} });
      if (m === 'POST') {
        ablage.werte.push({
          id: ablage.naechster++,
          dataCategoryId: kat,
          value: String(body.value),
        });
        return json(201, { data: {} });
      }
      const i = ablage.werte.findIndex((w) => w.id === Number(r[2]));
      if (i < 0) return json(404, { message: 'not found' });
      if (m === 'PUT') ablage.werte[i] = { ...ablage.werte[i], value: String(body.value) };
      else ablage.werte.splice(i, 1);
      return json(m === 'PUT' ? 200 : 204, { data: {} });
    }
    return json(404, { message: `nicht nachgestellt: ${m} ${pfad}` });
  });
}

beforeEach(() => {
  _vergissCsrf();
  _bremseLoesen();
  gruppen = new Map();
  naechste = 100;
  schlucken = new Set();
  gemeinde.adresse = null;
  gemeinde.einladung = null;
  gemeinde.wirft = false;
  loeschRecht = true;
  stammdatenStatus = 200;
  schluckeNach = null;
  termine = new Map();
  terminFehler = false;
  aufrufe = [];
  mitglieder = new Map();
  naechsteOption = 1;
  ablage = {
    kategorien: [{ id: ANSICHTEN_KAT, shorty: 'anmeldungen-ansichten' }],
    werte: [],
    naechster: 500,
    scheitert: null,
    verschlucken: false,
    moduleFehler: null,
  };
  feldListe = [
    { id: 41, key: 'street' },
    { id: 61, key: 'zip' },
    { id: 71, key: 'city' },
    { id: 16, key: 'birthday' },
    // E77: Anrede – auf der Test-Instanz 9 (M18), hier absichtlich eine andere.
    { id: 91, key: 'sexId' },
  ];
  vi.stubGlobal('window', {
    settings: { base_url: 'https://ct.test/' },
    location: { origin: 'https://ct.test' },
  });
  ct();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Text, der sich kaum packen lässt (Zufall mit festem Startwert) – für „zu lang“ trotz Packen. */
function unpackbar(n: number, start: number): string {
  let x = start + 1;
  let t = '';
  while (t.length < n) {
    x = (x * 1103515245 + 12345) % 2147483648;
    t += String.fromCharCode(33 + (x % 90));
  }
  return t;
}

describe('legeVeranstaltungAn', () => {
  it('Entwurf vom Typ „Anmeldung“ unter dem Team, mit Systemfeldern und deren Nummern', async () => {
    const id = await legeVeranstaltungAn({
      name: 'Gemeindeessen',
      teamId: 7,
      artId: 5,
      vorlage: 'kinder',
    });
    const g = gruppen.get(id)!;
    expect(g).toMatchObject({ parent: 7, typ: 5, status: 2 });
    expect(g.settings.emailVerificationMode).toBe('existing');
    // Sicherheit 15.12.2026: die Standard-Mail von ChurchTools gleich aus (ihr „Austreten“ käme vom Gast).
    expect(g.settings.sendDefaultSignUpMail).toBe(false);
    const e = einstellungenLesen(g.note)!;
    expect(e.wer).toBe('kinder');
    // Gegen die Liste selbst – jedes Systemfeld wird angelegt, auch „Angemeldet von“ (A6-2).
    expect(Object.keys(e.ctFelder).sort()).toEqual(SYSTEMFELDER.map((f) => f.id).sort());
    expect(g.felder.find((f) => f.id === e.ctFelder.bezahlt)?.name).toBe('Bezahlt');
    // A6-5a (#612): die Anmelde-Nr. – beim Anmelden befüllbar, sonst kann das Formular sie nicht schicken.
    expect(g.felder.find((f) => f.id === e.ctFelder.nr)).toMatchObject({
      name: 'Anmelde-Nr.',
      useInRegistrationForm: true,
    });
  });

  it('die Beschreibung steht VOR den Feldern – sonst bliebe bei einem Fehler eine unsichtbare Gruppe', async () => {
    await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    // Gemeint ist die BESCHREIBUNG – ein anderes PATCH (Anmeldemodus) davor genügt nicht.
    const ersteBeschreibung = aufrufe.findIndex(
      (a) => a.startsWith('PATCH /groups/') && a.endsWith('[note]'),
    );
    const erstesFeld = aufrufe.findIndex((a) => a.includes('/memberfields/group'));
    expect(ersteBeschreibung).toBeGreaterThan(-1);
    expect(ersteBeschreibung).toBeLessThan(erstesFeld);
  });

  it('ChurchTools sagt „200“, speichert aber nicht → Fehler statt „angelegt“', async () => {
    schlucken.add('PATCH');
    await expect(
      legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' }),
    ).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('„Leer beginnen“ (A5): eine Person, nur das Nötigste – die Spalten dazu legt das Fenster danach nicht an', async () => {
    const id = await legeVeranstaltungAn({ name: 'Leer', teamId: 7, artId: 5, vorlage: 'leer' });
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(e.wer).toBe('einzeln');
    await felderAnlegen(id);
    // Nur Systemfelder: Telefon, Bemerkungen, Allergien sind „aus“ und bekommen keine Spalte.
    const namen = gruppen.get(id)!.felder.map((f) => f.name);
    expect(namen).not.toContain('Telefon');
    expect(namen).not.toContain('Bemerkungen');
    // Gegenprobe: Die Vorlage „Einfaches Event“ bekommt sie.
    const einfach = await legeVeranstaltungAn({
      name: 'E',
      teamId: 7,
      artId: 5,
      vorlage: 'einfach',
    });
    await felderAnlegen(einfach);
    expect(gruppen.get(einfach)!.felder.map((f) => f.name)).toContain('Telefon');
  });

  it('aus einer eigenen Vorlage (A5): ihre Startwerte, aber die Feldnummern der neuen Veranstaltung – nie die alten', async () => {
    const vorlage = alsVorlage({
      ...neueEinstellungen('freizeit'),
      ctFelder: { tel: 603, note: 606, kontakt: 580 },
      kontakt: 'jemand@example.org',
      loeschfristMonate: 9,
    });
    const id = await legeVeranstaltungAn({
      name: 'Sommerfreizeit',
      teamId: 7,
      artId: 5,
      vorlage,
    });
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(e.loeschfristMonate).toBe(9);
    expect(e.kontakt).toBe('');
    expect(Object.keys(e.ctFelder).sort()).toEqual(SYSTEMFELDER.map((f) => f.id).sort());
    // Keine der alten Nummern (603, 606, 580) steht in der neuen Veranstaltung.
    const alt = new Set([603, 606, 580]);
    expect(Object.values(e.ctFelder).filter((n) => alt.has(n))).toEqual([]);
    // Der Verwendungszweck trägt den neuen Namen.
    expect(e.bezahlung.zweck).toContain('Sommerfreizeit');
  });
});

describe('kopiereVeranstaltung', () => {
  it('Kopie: Feldnummern neu zugeordnet, Termin geleert, Entwurf', async () => {
    const quelle = await legeVeranstaltungAn({
      name: 'Essen 2026',
      teamId: 7,
      artId: 5,
      vorlage: 'einfach',
    });
    const g = gruppen.get(quelle)!;
    const e = einstellungenLesen(g.note)!;
    // U2-3: Spaltenwahl der Tabelle – wie die Druckliste (`druck`) Teil der Einstellungen, also mitkopiert.
    const spalten = spalteZeigen(vorgabeWahl(e, 'anmeldung'), 'am');
    // U3: eigene Ansichten ebenso (Entscheidungsliste E2).
    const ansicht = {
      id: 'kueche',
      name: 'Küchenteam',
      stand: {
        filter: [{ spalte: 'betrag', ab: 10, bis: null }],
        sortierung: null,
        jePerson: false,
      },
    };
    await aendereEinstellungen(quelle, (x) => ({
      ...mitNeuerAnsicht(mitSpaltenWahl(x, 'anmeldung', spalten), ansicht),
      termin: { beginn: '2026-11-15T12:00', ende: null, ort: 'Saal', terminId: 5 },
      // K1: „im Kalender verschoben“ gehört zur Vorlage, nicht zur Kopie.
      terminVerschoben: {
        vorher: { beginn: '2026-11-14T12:00', ende: null, ort: 'Saal' },
        am: '2026-11-05T12:00:00.000Z',
      },
      druck: { spalten: ['alter'], sortierung: 'alter' },
      // N3b: Nachweise je Veranstaltung ebenso (Entscheidungsliste E20) – mit den Kennungen der Fragen, nicht den Feldnummern.
      nachweise: [
        { artGruppeId: 61, fuer: 'alle' },
        { artGruppeId: 62, fuer: 'nurWenn', feld: 'frage:f1', antworten: ['Ja', 'Nein'] },
      ],
    }));
    expect(einstellungenLesen(g.note)?.termin).not.toBeNull();
    // Gegenprobe zur Kopie: die Quelle trägt die Nachweise wirklich im gepackten Text (das Schema wirft Unbekanntes still weg).
    expect(einstellungenLesen(g.note)?.nachweise).toHaveLength(2);
    const kopie = await kopiereVeranstaltung(quelle, 'Essen 2027');
    const k = einstellungenLesen(gruppen.get(kopie)!.note)!;
    expect(k.termin).toBeNull();
    expect(k.terminVerschoben).toBeUndefined();
    expect(k.tabelle).toEqual({ anmeldung: spalten });
    expect(k.druck).toEqual({ spalten: ['alter'], sortierung: 'alter' });
    // E129: Die Ansichten stehen in keiner Beschreibung (öffentlich lesbar), aber die Kopie hat sie – in der Ablage.
    expect(einstellungenLesen(g.note)?.ansichten).toBeUndefined();
    expect(k.ansichten).toBeUndefined();
    expect((await einstellungenVon(kopie)).ansichten).toEqual([
      { id: 'kueche', name: 'Küchenteam', filter: [{ spalte: 'betrag', ab: 10, bis: null }] },
    ]);
    expect((await einstellungenVon(quelle)).ansichten).toHaveLength(1);
    // A9-2a: Die Kopie merkt sich die Vorlage – deren eigener Mailtext steht in Routinen, die nicht mitkopiert werden.
    expect(k.nachweise).toEqual([
      { artGruppeId: 61, fuer: 'alle' },
      { artGruppeId: 62, fuer: 'nurWenn', feld: 'frage:f1', antworten: ['Ja', 'Nein'] },
    ]);
    expect(k.kopieVon).toBe(quelle);
    expect(e.kopieVon).toBeUndefined();
    expect(k.ctFelder.bezahlt).toBe(e.ctFelder.bezahlt + 1000);
    expect(gruppen.get(kopie)!.status).toBe(2);
  });

  it('Vorlage auf Modus „all“ (ältere Veranstaltung) → die Kopie steht trotzdem auf „existing“', async () => {
    // Echte Prüfung A9-1 (24.10.2026): Die Kopie von Gruppe 60 erbte „all“, das Formular scheiterte schon am Schlüssel.
    const quelle = await legeVeranstaltungAn({
      name: 'Alt',
      teamId: 7,
      artId: 5,
      vorlage: 'einfach',
    });
    gruppen.get(quelle)!.settings.emailVerificationMode = 'all';
    gruppen.get(quelle)!.settings.sendDefaultSignUpMail = true;
    const kopie = await kopiereVeranstaltung(quelle, 'Neu');
    expect(gruppen.get(kopie)!.settings.emailVerificationMode).toBe('existing');
    // Auch die Kopie ohne Standard-Mail – selbst wenn die Vorlage sie an hatte.
    expect(gruppen.get(kopie)!.settings.sendDefaultSignUpMail).toBe(false);
    // Die Vorlage selbst bleibt, wie sie ist.
    expect(gruppen.get(quelle)!.settings.emailVerificationMode).toBe('all');
  });

  it('übernimmt ChurchTools den Modus nicht → Fehler statt einer Kopie, an der niemand sich anmelden kann', async () => {
    const quelle = await legeVeranstaltungAn({
      name: 'Alt',
      teamId: 7,
      artId: 5,
      vorlage: 'einfach',
    });
    // Vorlage auf „all“ – sonst stimmte der Modus der Kopie auch ohne Speichern, und der Test bewiese nichts.
    gruppen.get(quelle)!.settings.emailVerificationMode = 'all';
    schlucken.add('MODUS');
    await expect(kopiereVeranstaltung(quelle, 'Neu')).rejects.toThrow(/ohne Bestätigungsmail/);
  });
});

describe('Kopie einer Veranstaltung mit „höchstens … Anmeldungen“ (G3)', () => {
  const volle = async (personen: number | null) => {
    const id = await legeVeranstaltungAn({
      name: 'Voll',
      teamId: 7,
      artId: 5,
      vorlage: 'freizeit',
    });
    await aendereEinstellungen(id, (e) => ({ ...e, begrenzung: { anmeldungen: 20, personen } }));
    // In ChurchTools steht die Sperrzahl.
    gruppen.get(id)!.settings.maxMembers = 20;
    return id;
  };

  it('beginnt mit der eigenen Grenze, nie mit der Sperrzahl', async () => {
    for (const personen of [null, 60]) {
      const kopie = await kopiereVeranstaltung(await volle(personen), 'Neu');
      expect(gruppen.get(kopie)!.settings.maxMembers).toBe(personen);
      expect((await einstellungenVon(kopie)).begrenzung).toEqual({ anmeldungen: 20, personen });
    }
  });

  it('nach Personen begrenzt: Die Grenze kommt aus der Vorlage', async () => {
    const id = await legeVeranstaltungAn({ name: 'P', teamId: 7, artId: 5, vorlage: 'einfach' });
    gruppen.get(id)!.settings.maxMembers = 30;
    const kopie = await kopiereVeranstaltung(id, 'Neu');
    expect(gruppen.get(kopie)!.settings.maxMembers).toBe(30);
  });
});

describe('Standard-Mail von ChurchTools (Sicherheit 15.12.2026)', () => {
  it('übernimmt ChurchTools das Abschalten beim Anlegen nicht → Fehler statt eines stillen „aus“', async () => {
    schlucken.add('STANDARDMAIL');
    await expect(
      legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' }),
    ).rejects.toThrow(/Standard-Mail/);
  });

  it('standardMailAn: wieder an, nachgelesen', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    await standardMailAn(id);
    expect(gruppen.get(id)!.settings.sendDefaultSignUpMail).toBe(true);
    schlucken.add('STANDARDMAIL');
    gruppen.get(id)!.settings.sendDefaultSignUpMail = false;
    await expect(standardMailAn(id)).rejects.toThrow(/Standard-Mail/);
  });

  it('bestaetigungLautGruppe: Standard-Mail aus heißt, unsere Abläufe schicken die Bestätigung', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const mit = (wert: boolean | undefined) => {
      gruppen.get(id)!.settings.sendDefaultSignUpMail = wert;
      return bestaetigungLautGruppe(id);
    };
    expect([await mit(false), await mit(true), await mit(undefined)]).toEqual([true, false, false]);
  });
});

describe('Einrichten', () => {
  it('Zeitraum, Plätze, Warteliste flach geschickt und nachgelesen', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    await speichereAnmeldung(id, {
      maxPlaetze: 30,
      warteliste: true,
      ab: '2026-10-20T00:00:00Z',
      bis: null,
    });
    expect(gruppen.get(id)!.settings).toMatchObject({
      maxMembers: 30,
      allowWaitinglist: true,
      signUpOpeningDate: '2026-10-20T00:00:00Z',
    });
  });
  it('nicht übernommen → Fehler', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    schlucken.add('PATCH');
    await expect(
      speichereAnmeldung(id, { maxPlaetze: 30, warteliste: true, ab: null, bis: null }),
    ).rejects.toBeInstanceOf(NichtUebernommen);
    await expect(freigeben(id)).rejects.toBeInstanceOf(NichtUebernommen);
  });
  it('freigeben: Status 1, nachgelesen', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    await freigeben(id);
    expect(gruppen.get(id)!.status).toBe(1);
  });
});

describe('plaetzeUebernehmen (A5c)', () => {
  const neueGruppe = () =>
    legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });

  it('setzt Plätze und Warteliste an der neuen Gruppe – nachgelesen', async () => {
    const id = await neueGruppe();
    await plaetzeUebernehmen(id, { max: 12, warteliste: true });
    expect(gruppen.get(id)!.settings).toMatchObject({ maxMembers: 12, allowWaitinglist: true });
  });

  it('lässt den Anmeldezeitraum der neuen Gruppe unberührt', async () => {
    const id = await neueGruppe();
    gruppen.get(id)!.settings.signUpOpeningDate = '2027-03-01T08:00:00Z';
    gruppen.get(id)!.settings.signUpClosingDate = '2027-04-01T08:00:00Z';
    await plaetzeUebernehmen(id, { max: 30, warteliste: false });
    expect(gruppen.get(id)!.settings).toMatchObject({
      maxMembers: 30,
      allowWaitinglist: false,
      signUpOpeningDate: '2027-03-01T08:00:00Z',
      signUpClosingDate: '2027-04-01T08:00:00Z',
    });
  });

  it('„unbegrenzt“ aus der Vorlage überschreibt Plätze, die schon dastehen', async () => {
    const id = await neueGruppe();
    gruppen.get(id)!.settings.maxMembers = 5;
    await plaetzeUebernehmen(id, { max: null, warteliste: true });
    expect(gruppen.get(id)!.settings).toMatchObject({ maxMembers: null, allowWaitinglist: true });
  });

  it('steht schon dasselbe da (neu: unbegrenzt, keine Warteliste): nichts wird geschrieben', async () => {
    const id = await neueGruppe();
    aufrufe.length = 0;
    await plaetzeUebernehmen(id, { max: null, warteliste: false });
    expect(aufrufe.filter((a) => a.startsWith('PATCH'))).toEqual([]);
  });

  it('ChurchTools sagt „200“, speichert aber nicht → NichtUebernommen (die Gruppe bleibt bestehen)', async () => {
    const id = await neueGruppe();
    schlucken.add('PATCH');
    await expect(plaetzeUebernehmen(id, { max: 12, warteliste: true })).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
    expect(gruppen.has(id)).toBe(true);
  });
});

describe('Rechte und Kalender', () => {
  it('anlegen nur unter Teams mit „Anmeldung“ in +create group', async () => {
    expect(await anlegenMoeglich([9, 7])).toEqual({ artId: 5, teamIds: [7] });
  });
  it('Rechte, Rollen und Gruppenarten nur einmal je Seitenaufruf (Fund 22)', async () => {
    const zahl = (pfad: string) => aufrufe.filter((a) => a === `GET ${pfad}`).length;
    await Promise.all([
      anlegenMoeglich([9, 7]),
      darfAblaeufeEinrichten(9),
      darfVeranstaltungEinrichten(7),
      leitungsRollen(),
      leitungsRollen(),
    ]);
    expect([zahl('/permissions/global'), zahl('/group/grouptypes'), zahl('/group/roles')]).toEqual([
      1, 1, 1,
    ]);
    // Neu laden (`App` → `laden`) fragt frisch.
    gemerktVergessen();
    await anlegenMoeglich([7]);
    expect([zahl('/permissions/global'), zahl('/group/grouptypes')]).toEqual([2, 2]);
  });
  it('fragt die Teams gleichzeitig ab (höchstens drei) und behält ihre Reihenfolge (Fund 22)', async () => {
    const vorher = vi.mocked(globalThis.fetch).getMockImplementation()!;
    let laufend = 0;
    let hoechstens = 0;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if (!String(input).includes('/permissions/internal/groups/')) return vorher(input, init);
      hoechstens = Math.max(hoechstens, ++laufend);
      await new Promise((r) => setTimeout(r, 5));
      laufend--;
      return vorher(input, init);
    });
    expect(await anlegenMoeglich([1, 2, 7, 4, 5])).toEqual({ artId: 5, teamIds: [7] });
    expect(hoechstens).toBe(3);
  });
  it('Kalender: alle sichtbar, schreiben nur mit edit category; nach Namen sortiert', async () => {
    expect(await kalenderListe()).toEqual([
      { id: 2, name: 'Gottesdienst', schreiben: false },
      { id: 1, name: 'Sonstige Veranstaltung', schreiben: true },
    ]);
  });
  it('neuer Termin: Ortszeit → UTC, mit Link zur Anmeldung, nachgelesen', async () => {
    const t = await legeTerminAn({
      kalenderId: 1,
      titel: 'Gemeindeessen',
      beginn: '2026-11-15T12:00',
      ende: '2026-11-15T14:00',
      ort: 'Saal',
      link: 'https://anmeldung.beispiel.de/#ct.test/91',
      zeitzone: 'Europe/Berlin',
    });
    expect(t.startDate).toBe('2026-11-15T11:00:00Z');
    expect(termine.get(t.id)).toMatchObject({
      link: 'https://anmeldung.beispiel.de/#ct.test/91',
      address: { name: 'Saal' },
      isInternal: false,
    });
    expect(JSON.stringify(termine.get(t.id))).not.toContain('meetingAt');
  });
  it('Termine im Zeitraum: Kalender und Tage gehen als calendar_ids[]/from/to an ChurchTools', async () => {
    const t = await legeTerminAn({
      kalenderId: 1,
      titel: 'Gemeindeessen',
      beginn: '2026-11-15T12:00',
      ende: '2026-11-15T14:00',
      ort: 'Saal',
      link: 'https://anmeldung.beispiel.de/#ct.test/91',
      zeitzone: 'Europe/Berlin',
    });
    expect((await termineIn(1, '2026-11-15', '2026-11-15')).map((x) => x.id)).toEqual([t.id]);
    expect(await termineIn(1, '2026-11-16', '2026-11-30')).toEqual([]);
    expect(await termineIn(2, '2026-11-15', '2026-11-15')).toEqual([]);
  });
  it('Termin angelegt, aber anders gespeichert → Fehler', async () => {
    schlucken.add('TERMIN');
    await expect(
      legeTerminAn({
        kalenderId: 1,
        titel: 'X',
        beginn: '2026-11-15T12:00',
        ende: '2026-11-15T14:00',
        ort: '',
        link: null,
        zeitzone: 'Europe/Berlin',
      }),
    ).rejects.toBeInstanceOf(NichtUebernommen);
  });
});

describe('Preise und Bezahlung (A4)', () => {
  const zimmer = (belegt4: number) => ({
    art: 'auswahl' as const,
    betragCent: 0,
    gilt: 'person' as const,
    auswahlName: 'Zimmer',
    optionen: [
      { name: '4-Bett', preisCent: 6552, kontingent: 8, belegt: belegt4, personenJe: 0 },
      { name: '2-Bett', preisCent: 8900, kontingent: 4, belegt: 2, personenJe: 0 },
    ],
  });

  it('neue Veranstaltung: Verwendungszweck mit ihrem Namen, noch ohne Konto', async () => {
    const id = await legeVeranstaltungAn({
      name: 'Gemeindeessen',
      teamId: 7,
      artId: 5,
      vorlage: 'einfach',
    });
    const b = einstellungenLesen(gruppen.get(id)!.note)!.bezahlung;
    expect(b.zweck).toBe('Gemeindeessen [Nachname]');
    expect(b.iban).toBe('');
  });

  it('Preise ändern: auf die FRISCH gelesenen Preise, „belegt“ bleibt (über den Namen), nachgelesen', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'freizeit' });
    await aendereEinstellungen(id, (e) => ({ ...e, preis: { ...e.preis, grundpreis: zimmer(5) } }));
    // Inzwischen hat jemand anderes ein Extra gespeichert – das Fenster weiß davon nichts.
    await aendereEinstellungen(id, (e) => ({
      ...e,
      preis: {
        ...e.preis,
        extras: [{ bezeichnung: 'Bettwäsche', preisCent: 800, gilt: 'person' }],
      },
    }));
    // Das Fenster ändert den Preis und dreht die Reihenfolge der Optionen um; „belegt“ kennt es nicht (0).
    await aenderePreise(id, (p) => ({
      ...p,
      grundpreis: {
        ...p.grundpreis,
        optionen: [
          { name: '2-Bett', preisCent: 9000, kontingent: 4, belegt: 0, personenJe: 0 },
          { name: '4-Bett', preisCent: 6552, kontingent: 8, belegt: 0, personenJe: 0 },
          { name: 'Neu', preisCent: 5000, kontingent: 0, belegt: 0, personenJe: 0 },
        ],
      },
    }));
    const p = einstellungenLesen(gruppen.get(id)!.note)!.preis;
    expect(p.grundpreis.optionen.map((o) => [o.name, o.preisCent, o.belegt])).toEqual([
      ['2-Bett', 9000, 2],
      ['4-Bett', 6552, 5],
      ['Neu', 5000, 0],
    ]);
    expect(p.extras).toHaveLength(1);
  });

  it('A6-5b: belegungNachziehen zählt je Anmeldung mit Platz und schreibt „belegt“ – nur wenn sich etwas ändert', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'freizeit' });
    await aendereEinstellungen(id, (e) => ({ ...e, preis: { ...e.preis, grundpreis: zimmer(0) } }));
    const { auswahl, nr } = einstellungenLesen(gruppen.get(id)!.note)!.ctFelder;
    const person = (status: string, n: string, wahl: string | null): Mitglied => ({
      groupMemberStatus: status,
      fields: [
        { id: nr, value: n },
        { id: auswahl, value: wahl },
      ],
    });
    mitglieder.set(id, [
      person('active', 'AAAAAA', '4-Bett'), // Familie A: drei Personen, ein Zimmer
      person('active', 'AAAAAA', null),
      person('active', 'AAAAAA', null),
      person('waiting', 'BBBBBB', '4-Bett'), // nur Warteliste → kein Zimmer
      person('active', 'CCCCCC', '2-Bett'),
      { ...person('active', 'DDDDDD', '2-Bett'), memberEndDate: '2026-10-20' }, // beendet → Zimmer wieder frei
      { groupMemberStatus: 'active', fields: [] }, // Leitung
    ]);
    expect(await belegungNachziehen(id)).toBe(true);
    const belegt = () =>
      einstellungenLesen(gruppen.get(id)!.note)!.preis.grundpreis.optionen.map((o) => [
        o.name,
        o.belegt,
      ]);
    expect(belegt()).toEqual([
      ['4-Bett', 1],
      ['2-Bett', 1],
    ]);
    aufrufe = [];
    expect(await belegungNachziehen(id)).toBe(false);
    expect(aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([]);
  });

  it('H3: Hält eine Anfrage ihren Platz frei, belegt sie auch ein Zimmer – sonst nicht', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'freizeit' });
    await aendereEinstellungen(id, (e) => ({ ...e, preis: { ...e.preis, grundpreis: zimmer(0) } }));
    const { auswahl, nr } = einstellungenLesen(gruppen.get(id)!.note)!.ctFelder;
    mitglieder.set(id, [
      {
        groupMemberStatus: 'requested',
        fields: [
          { id: nr, value: 'AAAAAA' },
          { id: auswahl, value: '4-Bett' },
        ],
      },
    ]);
    const belegt = () =>
      einstellungenLesen(gruppen.get(id)!.note)!.preis.grundpreis.optionen[0].belegt;
    gruppen.get(id)!.settings.statusesCountedTowardsSeats = ['active'];
    await belegungNachziehen(id);
    expect(belegt()).toBe(0);
    gruppen.get(id)!.settings.statusesCountedTowardsSeats = ['active', 'requested'];
    await belegungNachziehen(id);
    expect(belegt()).toBe(1);
  });

  it('A6-5b: ohne Kontingent wird gar nicht gezählt', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    aufrufe = [];
    expect(await belegungNachziehen(id)).toBe(false);
    expect(aufrufe.some((a) => a.includes('/members'))).toBe(false);
  });

  it('A6-5c: Preise ändern merkt sich den Tag (für die Nachprüfung)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-18T09:00:00'));
    try {
      const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
      expect(einstellungenLesen(gruppen.get(id)!.note)!.preiseGeaendert).toBeNull();
      await aenderePreise(id, (p) => ({ ...p, grundpreis: { ...p.grundpreis, betragCent: 900 } }));
      expect(einstellungenLesen(gruppen.get(id)!.note)!.preiseGeaendert).toBe('2026-10-18');
    } finally {
      vi.useRealTimers();
    }
  });

  it('ungültige Preise → Meldung von pruefeRegeln, und es wird NICHTS geschrieben', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const vorher = gruppen.get(id)!.note;
    const patchVorher = aufrufe.filter((a) => a.startsWith('PATCH')).length;
    const fehler = await aenderePreise(id, (p) => ({
      ...p,
      alter: [
        { von: 0, bis: 5, art: 'frei', wert: 0 },
        { von: 3, bis: 11, art: 'prozent', wert: 50 },
      ],
    })).catch((e: unknown) => e);
    expect(fehler).toBeInstanceOf(ApiError);
    expect((fehler as ApiError).status).toBe(422);
    expect((fehler as ApiError).message).toContain('überschneiden');
    expect(gruppen.get(id)!.note).toBe(vorher);
    expect(aufrufe.filter((a) => a.startsWith('PATCH')).length).toBe(patchVorher);
  });

  it('Bezahlung: IBAN ohne Leerzeichen gespeichert; falsche IBAN wird nicht geschrieben', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const b = {
      kontoinhaber: ' Gemeinde e.V. ',
      iban: 'de89 3704 0044 0532 0130 00',
      bic: 'cobadeff',
      fristTage: 10,
      zweck: ' X [Nachname] ',
      ohneZahlarten: [' PayPal ', 'PayPal', ''],
    };
    await speichereBezahlung(id, b);
    expect(einstellungenLesen(gruppen.get(id)!.note)!.bezahlung).toEqual({
      kontoinhaber: 'Gemeinde e.V.',
      iban: 'DE89370400440532013000',
      bic: 'COBADEFF',
      fristTage: 10,
      zweck: 'X [Nachname]',
      ohneZahlarten: ['PayPal'],
    });
    // Nichts abgewählt → das Feld fehlt ganz (hält die Einstellungen kurz, A7-2).
    await speichereBezahlung(id, { ...b, ohneZahlarten: [' '] });
    expect('ohneZahlarten' in einstellungenLesen(gruppen.get(id)!.note)!.bezahlung).toBe(false);
    const vorher = gruppen.get(id)!.note;
    await expect(
      speichereBezahlung(id, { ...b, iban: 'DE89370400440532013001' }),
    ).rejects.toMatchObject({ status: 422 });
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  it('zu lange Einstellungen → sagt das (413), nicht „ChurchTools antwortet gerade nicht“', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const lang = standardFormular();
    lang.person.push(
      ...Array.from({ length: 20 }, (_, i) => ({
        id: `l${i}`,
        art: 'eigen' as const,
        typ: 'textarea' as const,
        frage: `Frage ${i}`,
        // Ungleichmäßiger Text – gleichförmiger würde sich so gut packen, dass er hineinpasst (A5).
        hilfe: unpackbar(390, i),
        zustand: 'freiwillig' as const,
        antworten: [],
      })),
    );
    const e = await aendereEinstellungen(id, (x) => ({ ...x, formular: lang })).catch(
      (err: unknown) => err,
    );
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).status).toBe(413);
    expect((e as ApiError).message).toContain('erlaubt sind 5000');
    // Und eine ungültige Angabe (zu langer Name eines Extras) → 422 mit eigener Meldung.
    const z = await aendereEinstellungen(id, (x) => ({
      ...x,
      preis: {
        ...x.preis,
        extras: [{ bezeichnung: 'x'.repeat(81), preisCent: 0, gilt: 'person' }],
      },
    })).catch((err: unknown) => err);
    expect((z as ApiError).status).toBe(422);
  });

  it('Zahl der Anmeldungen: angemeldet + angefragt + Warteliste; 403 → unbekannt; 502 → Fehler (vorübergehend)', async () => {
    mitglieder.set(91, [
      { groupMemberStatus: 'active' },
      { groupMemberStatus: 'active' },
      { groupMemberStatus: 'waiting' },
      { groupMemberStatus: 'requested' },
      { groupMemberStatus: 'to_delete' },
    ]);
    expect(await anmeldungenZahl(91)).toBe(4);
    expect(await anmeldungenZahl(92)).toBe(0);
    mitglieder.set(93, 403);
    expect(await anmeldungenZahl(93)).toBeNull();
    mitglieder.set(94, 502);
    await expect(anmeldungenZahl(94)).rejects.toBeInstanceOf(ApiError);
  });
});

describe('Freigeben macht die Anmeldung für Gäste lesbar (A6-1, #542)', () => {
  it('freigeben setzt visibility public – auch über setzeStatus (Verwalten, Rückgängig); Entwurf fasst sie nicht an', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    expect(gruppen.get(id)!.settings.visibility).toBeUndefined();
    await freigeben(id);
    expect(gruppen.get(id)!.settings.visibility).toBe('public');
    gruppen.get(id)!.settings.visibility = 'restricted';
    await setzeStatus(id, STATUS.entwurf);
    expect(gruppen.get(id)!.settings.visibility).toBe('restricted');
    await setzeStatus(id, STATUS.freigegeben);
    expect(gruppen.get(id)!.settings.visibility).toBe('public');
  });
  it('übernimmt ChurchTools die Sichtbarkeit nicht, sagt es das (statt „freigegeben“ zu melden)', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    schlucken.add('SICHTBAR');
    await expect(freigeben(id)).rejects.toMatchObject({
      message: expect.stringMatching(/Freigabe für Gäste/),
    });
  });
});

describe('Verwalten (A4-Nachtrag)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });

  it('umbenennen: getrimmt und nachgelesen; leer → abgelehnt; nicht übernommen → Fehler', async () => {
    const id = await neu();
    await umbenennen(id, '  Gemeindeessen  ');
    expect(gruppen.get(id)!.name).toBe('Gemeindeessen');
    await expect(umbenennen(id, '  ')).rejects.toMatchObject({ status: 422 });
    schlucken.add('PATCH');
    await expect(umbenennen(id, 'Anders')).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('Status: freigeben, zurück zum Entwurf, archivieren – jeweils nachgelesen', async () => {
    const id = await neu();
    for (const st of [STATUS.freigegeben, STATUS.entwurf, STATUS.archiviert]) {
      await setzeStatus(id, st);
      expect(gruppen.get(id)!.status).toBe(st);
    }
    schlucken.add('PATCH');
    await expect(setzeStatus(id, STATUS.entwurf)).rejects.toThrow('den Entwurf-Status');
  });

  it('verschieben: erst das neue Team dazu, dann das alte weg – nie ohne Team', async () => {
    const id = await neu();
    await verschieben(id, 7, 9);
    const schritte = aufrufe.filter((a) => a.includes('/parents/'));
    expect(schritte).toEqual([`PUT /groups/${id}/parents/9`, `DELETE /groups/${id}/parents/7`]);
    expect(gruppen.get(id)!.eltern).toEqual([9]);
    expect(await teamVon(id)).toEqual({ id: 9, name: 'Team 9' });
  });

  it('Archiv: nur archivierte Veranstaltungen (Art „Anmeldung“, mit Einstellungen), nach Namen', async () => {
    const a = await legeVeranstaltungAn({
      name: 'Zelten',
      teamId: 7,
      artId: 5,
      vorlage: 'einfach',
    });
    const b = await legeVeranstaltungAn({
      name: 'Ausflug',
      teamId: 7,
      artId: 5,
      vorlage: 'einfach',
    });
    await neu(); // bleibt Entwurf
    await setzeStatus(a, STATUS.archiviert);
    await setzeStatus(b, STATUS.archiviert);
    gruppen.get(b)!.note = 'irgendeine Beschreibung'; // keine Einstellungen → keine Veranstaltung
    const c = await legeVeranstaltungAn({ name: 'Basar', teamId: 7, artId: 5, vorlage: 'einfach' });
    await setzeStatus(c, STATUS.archiviert);
    expect((await archivListe(5)).map((x) => [x.name, x.team])).toEqual([
      ['Basar', 'Technik'],
      ['Zelten', 'Technik'],
    ]);
  });

  it('H3: eine Anfrage hält das endgültige Löschen auf, eine nur noch vorgemerkte Absage nicht', async () => {
    const id = await neu();
    const m = { personId: 4, groupTypeRoleId: 32 };
    mitglieder.set(id, [{ ...m, groupMemberStatus: 'requested' }]);
    await expect(loeschenEndgueltig(id)).rejects.toMatchObject({ status: 409 });
    mitglieder.set(id, [{ ...m, groupMemberStatus: 'to_delete' }]);
    await loeschenEndgueltig(id);
    expect(gruppen.has(id)).toBe(false);
  });

  it('endgültig löschen: mit Anmeldungen nur aus dem Archiv; danach muss die Gruppe weg sein', async () => {
    const id = await neu();
    mitglieder.set(id, [{ personId: 4, groupTypeRoleId: 32, groupMemberStatus: 'waiting' }]);
    await expect(loeschenEndgueltig(id)).rejects.toMatchObject({ status: 409 });
    expect(gruppen.has(id)).toBe(true);
    await setzeStatus(id, STATUS.archiviert);
    schlucken.add('DELETE');
    await expect(loeschenEndgueltig(id)).rejects.toBeInstanceOf(NichtUebernommen);
    schlucken.delete('DELETE');
    await loeschenEndgueltig(id);
    expect(gruppen.has(id)).toBe(false);
  });

  it('A9-4 D3: ohne Anmeldungen (ChurchTools hat gelöscht) geht es auch ohne Archiv – die Leitung zählt nicht mit', async () => {
    const id = await neu();
    mitglieder.set(id, [{ personId: 1, groupTypeRoleId: 35, groupMemberStatus: 'active' }]);
    await loeschenEndgueltig(id);
    expect(gruppen.has(id)).toBe(false);
  });

  it('A9-4 D4: darf löschen? – über den Probelauf (409 = ja, 403 = nein); der Probelauf löscht nichts', async () => {
    const id = await neu();
    expect(await darfEndgueltigLoeschen(id)).toBe(true);
    expect(gruppen.has(id)).toBe(true);
    expect(aufrufe).toContain(`DELETE /groups/${id}`);
    loeschRecht = false;
    expect(await darfEndgueltigLoeschen(id)).toBe(false);
    expect(gruppen.has(id)).toBe(true);
  });

  it('wiederherstellen: schreibt Name, Einstellungen, Plätze und Status zurück – nur was sich unterscheidet', async () => {
    const id = await neu();
    const vorher = {
      name: gruppen.get(id)!.name,
      statusId: gruppen.get(id)!.status,
      einstellungen: einstellungenLesen(gruppen.get(id)!.note)!,
      anmeldung: { maxPlaetze: null, warteliste: false, ab: null, bis: null },
    };
    await umbenennen(id, 'Anders');
    await aenderePreise(id, (p) => ({
      ...p,
      extras: [{ bezeichnung: 'Kaffee', preisCent: 200, gilt: 'person' }],
    }));
    await speichereAnmeldung(id, { maxPlaetze: 30, warteliste: true, ab: null, bis: null });
    await setzeStatus(id, STATUS.archiviert);
    aufrufe = [];
    await wiederherstellen(id, vorher);
    const g = gruppen.get(id)!;
    expect(g.name).toBe('Essen');
    expect(g.status).toBe(STATUS.entwurf);
    expect(einstellungenLesen(g.note)!.preis.extras).toEqual([]);
    expect(g.settings).toMatchObject({ maxMembers: null, allowWaitinglist: false });
    // Und ein zweites Mal: alles gleich → kein Schreibaufruf mehr.
    aufrufe = [];
    await wiederherstellen(id, vorher);
    expect(aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([]);
  });

  it('Verwendungszweck folgt dem Namen: beim Kopieren und beim Umbenennen (und zurück)', async () => {
    const quelle = await legeVeranstaltungAn({
      name: 'Freizeit 2026',
      teamId: 7,
      artId: 5,
      vorlage: 'freizeit',
    });
    await aendereEinstellungen(quelle, (e) => ({
      ...e,
      bezahlung: { ...e.bezahlung, fristTage: 0, fristAm: '2026-05-01' },
    }));
    const kopie = await kopiereVeranstaltung(quelle, 'Freizeit 2027');
    // Ein festes Zahlungsziel gehört zur Quelle: Die Kopie hat wieder die übliche Frist.
    expect(einstellungenLesen(gruppen.get(kopie)!.note)!.bezahlung).not.toHaveProperty('fristAm');
    expect(einstellungenLesen(gruppen.get(kopie)!.note)!.bezahlung.fristTage).toBe(14);
    expect(einstellungenLesen(gruppen.get(quelle)!.note)!.bezahlung.fristAm).toBe('2026-05-01');
    expect(einstellungenLesen(gruppen.get(kopie)!.note)!.bezahlung.zweck).toBe(
      'Freizeit 2027 [Nachname]',
    );
    await umbenennen(kopie, 'Sommerfreizeit 2027');
    expect(einstellungenLesen(gruppen.get(kopie)!.note)!.bezahlung.zweck).toBe(
      'Sommerfreizeit 2027 [Nachname]',
    );
    await umbenennen(kopie, 'Freizeit 2027');
    expect(einstellungenLesen(gruppen.get(kopie)!.note)!.bezahlung.zweck).toBe(
      'Freizeit 2027 [Nachname]',
    );
    // Die Quelle bleibt, wie sie war.
    expect(einstellungenLesen(gruppen.get(quelle)!.note)!.bezahlung.zweck).toBe(
      'Freizeit 2026 [Nachname]',
    );
  });
});

describe('Speicherformat: unsichtbar, gesichert, repariert (A5)', () => {
  const neu = () =>
    legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'freizeit' });
  const notizen = (id: number) => gruppen.get(id)!.felder.map((f) => f.note);

  it('in „Infos“ steht nur der Hinweissatz; die Sicherung steht in den Systemfeldern', async () => {
    const id = await neu();
    const g = gruppen.get(id)!;
    expect(g.note.split('\n')[0]).toBe(HINWEIS_SATZ);
    expect(sicherungLesen(notizen(id))).toEqual(einstellungenLesen(g.note));
  });

  it('jemand bearbeitet die Beschreibung in ChurchTools → beim Öffnen aus der Sicherung repariert, sein Text bleibt', async () => {
    const id = await neu();
    const vorher = einstellungenLesen(gruppen.get(id)!.note);
    gruppen.get(id)!.note = 'Treffpunkt ist der Parkplatz.'; // so speichert der ChurchTools-Editor
    expect(await einstellungenVon(id)).toEqual(vorher);
    const g = gruppen.get(id)!;
    expect(g.note.startsWith('Treffpunkt ist der Parkplatz.\n\n[anmeldung]: #v2:')).toBe(true);
    expect(einstellungenLesen(g.note)).toEqual(vorher);
  });

  it('ohne Sicherung lässt sich nichts reparieren → „lassen sich nicht lesen“', async () => {
    const id = await neu();
    gruppen.get(id)!.note = 'überschrieben';
    for (const f of gruppen.get(id)!.felder) f.note = null;
    await expect(einstellungenVon(id)).rejects.toMatchObject({ status: 422 });
  });

  it('altes, sichtbares Format → beim Öffnen gleich ins neue umgestellt', async () => {
    const id = await neu();
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    gruppen.get(id)!.note = EINSTELLUNGEN_KENNUNG + JSON.stringify(e);
    expect(await einstellungenVon(id)).toEqual(e);
    expect(gruppen.get(id)!.note.split('\n')[0]).toBe(HINWEIS_SATZ);
  });

  it('nimmt ChurchTools die Sicherung nicht an → Fehler statt „gespeichert“', async () => {
    const id = await neu();
    schlucken.add('FELD');
    await expect(aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }))).rejects.toThrow(
      'die Sicherung der Einstellungen',
    );
  });
});

describe('Formularfelder in ChurchTools (A5)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });
  const feld = (extra: Partial<Feld> = {}): Feld => ({
    id: 'f1',
    art: 'eigen',
    typ: 'select',
    frage: 'T-Shirt-Größe',
    hilfe: '',
    zustand: 'freiwillig',
    antworten: ['S', 'M', 'L'],
    ...extra,
  });
  const ctFeld = (id: number, feldId: string) => {
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    return gruppen.get(id)!.felder.find((f) => f.id === e.ctFelder[feldId])!;
  };

  it('Vorlage anlegen: Telefon, Bemerkungen, Allergien werden Spalten – Stufe 3, Pflicht nur bei Personen-Feldern', async () => {
    const id = await legeVeranstaltungAn({
      name: 'Kindertag',
      teamId: 7,
      artId: 5,
      vorlage: 'kinder',
    });
    await felderAnlegen(id);
    const tel = ctFeld(id, 'tel');
    // Telefon gehört zur Anmeldung (steht nur bei der ersten Person) → in ChurchTools nie Pflicht (#597).
    expect(tel).toMatchObject({
      name: 'Telefon',
      securityLevel: 3,
      requiredInRegistrationForm: false,
    });
    // „Fotos?“ steht bei jeder Person → Pflicht wie im Formular.
    expect(ctFeld(id, 'foto')).toMatchObject({ requiredInRegistrationForm: true });
    expect(ctFeld(id, 'allergy')).toMatchObject({ useInRegistrationForm: true, securityLevel: 3 });
    // Name, E-Mail, Geburtsdatum stehen an der Person – keine Spalte.
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(e.ctFelder.name ?? e.ctFelder.mail ?? e.ctFelder.birth).toBeUndefined();
    // Zweimal aufrufen legt nichts doppelt an.
    const anzahl = gruppen.get(id)!.felder.length;
    aufrufe = [];
    await felderAnlegen(id);
    expect(gruppen.get(id)!.felder).toHaveLength(anzahl);
    // … und rührt vorhandene Spalten nicht an (kein Schreibaufruf an den Feldern).
    expect(aufrufe.filter((a) => !a.startsWith('GET') && a.includes('/memberfields'))).toEqual([]);
  });

  it('A6-2b Kinder-Vorlage: Erziehungsberechtigte (lesbar) und Unterschrift in zwei Spalten, in ChurchTools nicht Pflicht', async () => {
    const id = await legeVeranstaltungAn({
      name: 'Kindertag',
      teamId: 7,
      artId: 5,
      vorlage: 'kinder',
    });
    await felderAnlegen(id);
    expect(ctFeld(id, 'eltern')).toMatchObject({
      name: 'Erziehungsberechtigte',
      fieldTypeCode: 'textarea',
      requiredInRegistrationForm: false,
    });
    expect(ctFeld(id, 'sign')).toMatchObject({
      name: 'Unterschrift',
      fieldTypeCode: 'text',
      requiredInRegistrationForm: false,
    });
    expect(ctFeld(id, 'sign.daten')).toMatchObject({
      name: 'Unterschrift (Daten)',
      fieldTypeCode: 'textarea',
      useInRegistrationForm: true,
      requiredInRegistrationForm: false,
      securityLevel: 3,
    });
    // Ausschalten nimmt beide Spalten aus dem Anmeldeformular – die Spalten (und Antworten) bleiben.
    await feldEntfernen(id, 'sign');
    expect(ctFeld(id, 'sign').useInRegistrationForm).toBe(false);
    expect(ctFeld(id, 'sign.daten').useInRegistrationForm).toBe(false);
  });

  it('#597 ältere Veranstaltung: pflichtNachziehen nimmt „Pflicht“ von den Spalten der Anmeldung – Personen-Felder bleiben', async () => {
    const id = await legeVeranstaltungAn({
      name: 'Kindertag',
      teamId: 7,
      artId: 5,
      vorlage: 'kinder',
    });
    await felderAnlegen(id);
    // So wie bis 16.10.2026 angelegt: auch die Felder der Anmeldung Pflicht.
    for (const k of ['tel', 'eltern', 'sign', 'sign.daten'])
      ctFeld(id, k).requiredInRegistrationForm = true;
    await pflichtNachziehen(id);
    for (const k of ['tel', 'eltern', 'sign', 'sign.daten'])
      expect([k, ctFeld(id, k).requiredInRegistrationForm]).toEqual([k, false]);
    expect(ctFeld(id, 'foto').requiredInRegistrationForm).toBe(true);
    // Stimmt schon alles, wird nichts geschrieben.
    aufrufe = [];
    await pflichtNachziehen(id);
    expect(aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([]);
  });

  it('A2-1 (E87): pflichtNachziehen nimmt „Pflicht“ auch von Personenfragen „nur für die erste Person“ – die anderen bleiben', async () => {
    const id = await legeVeranstaltungAn({
      name: 'Kindertag',
      teamId: 7,
      artId: 5,
      vorlage: 'kinder',
    });
    await felderAnlegen(id);
    expect(ctFeld(id, 'foto').requiredInRegistrationForm).toBe(true);
    // „Fotos?“ wird nur noch Person 1 gestellt – die Spalte darf in ChurchTools nicht mehr Pflicht sein.
    await aendereEinstellungen(id, (e) => ({
      ...e,
      formular: {
        ...e.formular,
        person: e.formular.person.map((f) =>
          f.id === 'foto' ? { ...f, nurErste: true as const } : f,
        ),
      },
    }));
    ctFeld(id, 'foto').requiredInRegistrationForm = true;
    await pflichtNachziehen(id);
    expect(ctFeld(id, 'foto').requiredInRegistrationForm).toBe(false);
    // Auch ohne Haken Pflicht und von der Leitung selbst eingestellte Spalten bleiben, wie sie sind.
    const frei = 'allergy';
    expect(einstellungenLesen(gruppen.get(id)!.note)!.formular.person.map((f) => f.id)).toContain(
      frei,
    );
    ctFeld(id, frei).requiredInRegistrationForm = true;
    await pflichtNachziehen(id);
    expect(ctFeld(id, frei).requiredInRegistrationForm).toBe(true);
    // Stimmt schon alles, wird nichts geschrieben.
    aufrufe = [];
    ctFeld(id, frei).requiredInRegistrationForm = false;
    await pflichtNachziehen(id);
    expect(aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([]);
  });

  it('A6-2b: nimmt ChurchTools die Spalte für die Striche nicht an → Fehler, Einstellungen unverändert', async () => {
    const id = await neu();
    const sign = EMPFOHLEN.find((x) => x.id === 'sign')!.feld;
    const vorher = gruppen.get(id)!.note;
    let n = 0;
    // Die erste Spalte (lesbar) geht durch, die zweite (Striche) wird still geschluckt.
    schluckeNach = () => ++n > 1;
    await expect(feldSpeichern(id, 'anmeldung', sign)).rejects.toBeInstanceOf(NichtUebernommen);
    schluckeNach = null;
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  it('neue Frage: Spalte mit Antworten angelegt, ins Formular vor die Bemerkungen', async () => {
    const id = await neu();
    const e = await feldSpeichern(id, 'anmeldung', feld());
    expect(ctFeld(id, 'f1')).toMatchObject({ name: 'T-Shirt-Größe', fieldTypeCode: 'select' });
    expect((ctFeld(id, 'f1').options as { name: string }[]).map((o) => o.name)).toEqual([
      'S',
      'M',
      'L',
    ]);
    const ids = e.formular.anmeldung.map((f) => f.id);
    expect(ids.indexOf('f1')).toBe(ids.indexOf('note') - 1);
  });

  it('Antwort umbenennen behält die ID (Wahl bleibt); eine gewählte entfernte Antwort wird nur verborgen', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld());
    const opt = () => ctFeld(id, 'f1').options as { id: string; name: string }[];
    const [s, m, l] = opt();
    const ctId = ctFeld(id, 'f1').id;
    mitglieder.set(id, [{ groupMemberStatus: 'active', fields: [{ id: ctId, value: l.id }] }]);
    // M → Medium (gleiche ID), L entfernt (aber gewählt), XL neu
    const e = await feldSpeichern(id, 'anmeldung', feld({ antworten: ['S', 'Medium', 'XL'] }), [
      { text: 'S', altId: s.id },
      { text: 'Medium', altId: m.id },
      { text: 'XL' },
    ]);
    expect(opt().map((o) => [o.id, o.name])).toEqual([
      [s.id, 'S'],
      [m.id, 'Medium'],
      [expect.any(String), 'XL'],
      [l.id, 'L'],
    ]);
    expect(e.formular.anmeldung.find((f) => f.id === 'f1')?.verborgen).toEqual(['L']);
  });

  it('Feld entfernen: ohne Antworten gelöscht, mit Antworten nur ausgeblendet', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld());
    await feldSpeichern(
      id,
      'person',
      feld({ id: 'f2', typ: 'text', frage: 'Lieblingslied', antworten: [] }),
    );
    const ct2 = ctFeld(id, 'f2').id;
    mitglieder.set(id, [
      { groupMemberStatus: 'active', fields: [{ id: ct2, value: 'Amazing Grace' }] },
    ]);
    expect(await feldEntfernen(id, 'f1')).toEqual({ art: 'geloescht' });
    expect(gruppen.get(id)!.felder.some((f) => f.name === 'T-Shirt-Größe')).toBe(false);
    expect(await feldEntfernen(id, 'f2')).toEqual({ art: 'ausgeblendet', antworten: 1 });
    const g = gruppen.get(id)!;
    expect(g.felder.find((f) => f.id === ct2)).toMatchObject({ useInRegistrationForm: false });
    expect(einstellungenLesen(g.note)!.formular.person.find((f) => f.id === 'f2')?.zustand).toBe(
      'aus',
    );
  });

  it('gleicher Name wie ein Systemfeld oder eine andere Frage → eindeutig mit (2)', async () => {
    const id = await neu();
    await feldSpeichern(
      id,
      'person',
      feld({ id: 'f3', typ: 'text', frage: 'Betrag', antworten: [] }),
    );
    expect(ctFeld(id, 'f3').name).toBe('Betrag (2)');
  });

  it('ungültiges Formular (Auswahl mit nur einer Antwort) → nichts in ChurchTools angelegt', async () => {
    const id = await neu();
    const vorher = gruppen.get(id)!.felder.length;
    await expect(
      feldSpeichern(id, 'anmeldung', feld({ antworten: ['nur eine'] })),
    ).rejects.toMatchObject({
      status: 422,
    });
    expect(gruppen.get(id)!.felder).toHaveLength(vorher);
  });

  const ids = (id: number) => {
    const f = einstellungenLesen(gruppen.get(id)!.note)!.formular;
    return { anmeldung: f.anmeldung.map((x) => x.id), person: f.person.map((x) => x.id) };
  };

  it('Verschieben (Baukasten): nur die Einstellungen, auch in den anderen Bereich', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld());
    const ctVorher = gruppen.get(id)!.felder.length;
    await feldEinordnen(id, 'f1', 'anmeldung', 'tel');
    expect(ids(id).anmeldung).toEqual(['name', 'mail', 'f1', 'tel', 'note', 'price', 'priv']);
    await feldEinordnen(id, 'f1', 'person', null);
    expect(ids(id).anmeldung).not.toContain('f1');
    expect(ids(id).person.at(-1)).toBe('f1');
    expect(gruppen.get(id)!.felder).toHaveLength(ctVorher);
  });

  it('Ablegen an einer Stelle: neues Feld vor `vorId`, Spalte angelegt', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld(), undefined, 'tel');
    expect(ids(id).anmeldung).toEqual(['name', 'mail', 'f1', 'tel', 'note', 'price', 'priv']);
    expect(ctFeld(id, 'f1').name).toBe('T-Shirt-Größe');
  });

  it('A2-2/A2-3a: ein Feld ganz unten (`null`) kommt unter den Kasten – die Standardstelle (ohne Angabe) vor die Bemerkungen', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld({ id: 'f2' }));
    await feldSpeichern(id, 'anmeldung', feld({ id: 'f1' }), undefined, null);
    expect(ids(id).anmeldung).toEqual(['name', 'mail', 'tel', 'f2', 'note', 'price', 'priv', 'f1']);
  });

  it('A2-4: kastenSpeichern – Stelle ändern, Baustein tauschen und entfernen: wer nur über mitKasten, Marken aus der angezeigten Folge', async () => {
    const id = await neu();
    expect(einstellungenLesen(gruppen.get(id)!.note)!.wer).toBe('familie');
    // Der Kasten vor das Telefon: Telefon, Bemerkung (und was darunter kommt) stehen darunter.
    await kastenSpeichern(id, 'weitere', 'tel');
    let e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(e.wer).toBe('familie');
    expect(reihe(e.formular).unten.map((f) => f.id)).toEqual(['tel', 'note', 'price', 'priv']);
    expect(reihe(e.formular).oben.map((f) => f.id)).toEqual(['name', 'mail']);
    // Tauschen gegen „Kinder“ und wieder heraus: nur `wer` ändert sich.
    await kastenSpeichern(id, 'kinder');
    e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(e.wer).toBe('kinder');
    await kastenSpeichern(id, null);
    expect(einstellungenLesen(gruppen.get(id)!.note)!.wer).toBe('einzeln');
  });

  it('A2-4: mit Anmeldungen sind Hinzufügen, Entfernen und Tauschen gesperrt (409) – das Verschieben nicht; nichts geändert', async () => {
    const id = await neu();
    mitglieder.set(id, [{ personId: 4, groupTypeRoleId: 32, groupMemberStatus: 'active' }]);
    const vorher = gruppen.get(id)!.note;
    await expect(kastenSpeichern(id, 'kinder')).rejects.toMatchObject({ status: 409 });
    await expect(kastenSpeichern(id, null)).rejects.toMatchObject({ status: 409 });
    expect(gruppen.get(id)!.note).toBe(vorher);
    await kastenSpeichern(id, 'weitere', 'tel');
    expect(einstellungenLesen(gruppen.get(id)!.note)!.wer).toBe('familie');
  });

  it('A2-4: ein Feld, das mit veraltetem Stand gespeichert wird, behält seine Stelle zum Kasten (die Marke kommt aus dem Formular)', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld({ id: 'f2' }));
    await kastenSpeichern(id, 'weitere', 'f2');
    const marke = () =>
      einstellungenLesen(gruppen.get(id)!.note)!.formular.anmeldung.find((x) => x.id === 'f2')!;
    expect(marke().unterKasten).toBe(true);
    // Der Entwurf stammt von früher (ohne Marke): Das Speichern setzt das Feld nicht wieder über den Kasten.
    await feldSpeichern(id, 'anmeldung', feld({ id: 'f2', frage: 'Neu' }));
    expect(marke()).toMatchObject({ frage: 'Neu', unterKasten: true });
  });

  it('A2-4: der Kasten nicht hinter den Preis (409 mit Grund) – geschrieben wird nichts', async () => {
    const id = await neu();
    const vorher = gruppen.get(id)!.note;
    await expect(kastenSpeichern(id, 'weitere', 'priv')).rejects.toMatchObject({
      status: 409,
      message: expect.stringMatching(/Preis/),
    });
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  it('A2-2: dieselbe Regel beim Speichern (`darf`): neues Feld an eine verbotene Stelle → 422 mit Grund, keine Spalte, nichts geändert', async () => {
    const id = await neu();
    const sign = EMPFOHLEN.find((x) => x.id === 'sign')!.feld;
    const vorher = gruppen.get(id)!.note;
    const spalten = gruppen.get(id)!.felder.length;
    await expect(feldSpeichern(id, 'person', sign, undefined, 'allergy')).rejects.toMatchObject({
      status: 422,
      message:
        'Nicht hier: „Unterschrift“ gehört zu den Fragen der Anmeldung (einmal je Anmeldung), nicht zu den Personen.',
    });
    // Seit A2-3a (E84) frei: zwischen Preis und Datenschutz – also unter dem Kasten.
    expect(gruppen.get(id)!.note).toBe(vorher);
    expect(gruppen.get(id)!.felder).toHaveLength(spalten);
  });

  it('A2-2: Verschieben an eine verbotene Stelle → 409 mit Grund, nichts geändert', async () => {
    const id = await neu();
    const vorher = gruppen.get(id)!.note;
    await expect(feldEinordnen(id, 'tel', 'person', null)).rejects.toMatchObject({
      status: 409,
      message: expect.stringMatching(/^Nicht hier: „Telefon“ gehört zu den Fragen der Anmeldung/),
    });
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  // ── G2: Meldet sich jede Person selbst an, lassen sich alle Felder mischen ──
  const formularVon = (id: number) => einstellungenLesen(gruppen.get(id)!.note)!.formular;
  const reihenfolge = (id: number) => folge(formularVon(id)).map((f) => f.id);

  it('G2: verschieben zwischen Personenfragen, Text ändern lässt die Stelle stehen, ein Baustein stellt die Blöcke wieder her', async () => {
    const id = await neu();
    await kastenSpeichern(id, null);
    // Zwei Personenfragen mit Anmeldungsfragen dazwischen – das geht nur gemischt.
    await feldSpeichern(id, 'person', feld(), undefined, null);
    await feldEinordnen(id, 'allergy', 'person', 'tel');
    expect(istGemischt(formularVon(id))).toBe(true);
    const gemischt = reihenfolge(id);
    expect(gemischt.indexOf('allergy')).toBe(gemischt.indexOf('tel') - 1);
    expect(gemischt.at(-1)).toBe('f1');
    expect(ids(id).person).toContain('allergy');
    const f1 = formularVon(id).person.find((f) => f.id === 'f1')!;
    // Ein Entwurf ohne `rang` (älterer Stand) verschiebt nichts.
    const { rang: _r, ...alt } = f1;
    await feldSpeichern(id, 'person', { ...alt, frage: 'Größe?' });
    expect(reihenfolge(id)).toEqual(gemischt);
    expect(formularVon(id).person.find((f) => f.id === 'f1')!.frage).toBe('Größe?');
    await kastenSpeichern(id, 'weitere');
    expect(istGemischt(formularVon(id))).toBe(false);
  });

  it('G2: passt die Mischung nicht mehr in die Beschreibung → 413 mit Zahl, der alte Stand bleibt', async () => {
    const id = await neu();
    await kastenSpeichern(id, null);
    // Auffüllen, bis ungemischt gerade noch alles hineinpasst.
    const fuellen = (i: number, n: number) =>
      aendereEinstellungen(id, (x) => ({
        ...x,
        formular: {
          ...x.formular,
          person: [
            ...x.formular.person.filter((f) => f.id !== `l${i}`),
            { ...feld(), id: `l${i}`, hilfe: unpackbar(n, i) },
          ],
        },
      })).then(
        () => true,
        () => false,
      );
    let i = 0;
    while (i < 40 && (await fuellen(i, 200))) i++;
    for (let n = 1; n < 200 && (await fuellen(i, n)); n += 2);
    const vorher = gruppen.get(id)!.note;
    expect(istGemischt(formularVon(id))).toBe(false);
    await expect(feldEinordnen(id, 'allergy', 'person', 'tel')).rejects.toMatchObject({
      status: 413,
      message: expect.stringContaining('erlaubt sind 5000'),
    });
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  it('G2: inzwischen „Weitere Personen“ eingesetzt → Verschieben und Einfügen in den anderen Block scheitern, nichts geändert', async () => {
    const id = await neu();
    const vorher = gruppen.get(id)!.note;
    const spalten = gruppen.get(id)!.felder.length;
    await expect(feldEinordnen(id, 'note', 'anmeldung', 'allergy')).rejects.toMatchObject({
      status: 409,
      message: expect.stringMatching(/inzwischen umgestellt/),
    });
    await expect(
      feldSpeichern(id, 'anmeldung', feld(), undefined, 'allergy'),
    ).rejects.toMatchObject({ message: expect.stringMatching(/inzwischen umgestellt/) });
    expect(gruppen.get(id)!.note).toBe(vorher);
    expect(gruppen.get(id)!.felder).toHaveLength(spalten);
  });

  it('G2: eine Bedingung auf eine Personenfrage macht die Frage zur Personenfrage – am Feld und im Reiter „Bedingungen“', async () => {
    const id = await neu();
    await kastenSpeichern(id, null);
    const bed = {
      modus: 'eine' as const,
      regeln: [{ feld: 'allergy', op: 'ausgefuellt' as const }],
    };
    const text = (x: string) => feld({ id: x, typ: 'text', frage: x, antworten: [] });
    await feldSpeichern(id, 'anmeldung', text('f1'));
    await feldSpeichern(id, 'anmeldung', text('f2'));
    const vorher = reihenfolge(id);
    await feldSpeichern(id, 'anmeldung', { ...text('f1'), bed });
    await regelSpeichern(id, [], [{ id: 'f2' }], bed);
    expect(ids(id).person).toEqual(expect.arrayContaining(['f1', 'f2']));
    expect(reihenfolge(id)).toEqual(vorher);
    // Danach steht die Quelle nicht mehr dahinter.
    await expect(feldEinordnen(id, 'allergy', 'person', null)).rejects.toMatchObject({
      status: 409,
      message: expect.stringMatching(/muss vor .* bleiben/),
    });
  });

  it('G2: eine Regel, deren Quelle inzwischen dahinter steht → 409, nichts geändert', async () => {
    const id = await neu();
    await kastenSpeichern(id, null);
    await feldEinordnen(id, 'tel', 'anmeldung', null);
    const vorher = gruppen.get(id)!.note;
    await expect(
      regelSpeichern(id, [], [{ id: 'allergy' }], {
        modus: 'eine',
        regeln: [{ feld: 'tel', op: 'ausgefuellt' }],
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  it('empfohlenes Feld (Notfallkontakt) einfügen und wieder herausnehmen: Spalte bleibt, nur ausgeschaltet', async () => {
    const id = await neu();
    const notfall = EMPFOHLEN.find((x) => x.id === 'notfall')!.feld;
    // Ohne Stellenangabe: an die Standardstelle – vor die Bemerkungen (`null` hieße seit A2-2 wirklich ganz unten).
    await feldSpeichern(id, 'anmeldung', notfall);
    expect(ids(id).anmeldung).toEqual(['name', 'mail', 'tel', 'notfall', 'note', 'price', 'priv']);
    expect(ctFeld(id, 'notfall')).toMatchObject({
      name: 'Notfallkontakt während der Veranstaltung',
      useInRegistrationForm: true,
    });
    expect(await feldEntfernen(id, 'notfall')).toEqual({ art: 'ausgeblendet', antworten: 0 });
    expect(ctFeld(id, 'notfall')).toMatchObject({ useInRegistrationForm: false });
    expect(
      einstellungenLesen(gruppen.get(id)!.note)!.formular.anmeldung.find((f) => f.id === 'notfall')
        ?.zustand,
    ).toBe('aus');
  });

  it('ausgeschaltetes Feld an eine Stelle ziehen → eingeschaltet UND dorthin verschoben', async () => {
    const id = await neu();
    const foto = einstellungenLesen(gruppen.get(id)!.note)!.formular.person.find(
      (f) => f.id === 'foto',
    )!;
    expect(foto.zustand).toBe('aus');
    await feldSpeichern(id, 'person', { ...foto, zustand: 'freiwillig' }, undefined, 'allergy');
    expect(ids(id).person).toEqual(['pname', 'birth', 'foto', 'allergy']);
    expect(ctFeld(id, 'foto')).toMatchObject({ useInRegistrationForm: true });
  });

  it('Fragetyp ändern: ohne Antworten neue Spalte mit neuem Typ; mit Antworten abgelehnt, nichts geändert', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld());
    const alt = ctFeld(id, 'f1');
    expect(alt.fieldTypeCode).toBe('select');
    await feldTypAendern(id, feld({ typ: 'radio' }));
    const neuesFeld = ctFeld(id, 'f1');
    expect(neuesFeld.id).not.toBe(alt.id);
    expect(neuesFeld.fieldTypeCode).toBe('radioselect');
    expect(gruppen.get(id)!.felder.some((f) => f.id === alt.id)).toBe(false);
    mitglieder.set(id, [
      { groupMemberStatus: 'active', fields: [{ id: neuesFeld.id, value: 'x' }] },
    ]);
    const vorher = gruppen.get(id)!.note;
    await expect(feldTypAendern(id, feld({ typ: 'select' }))).rejects.toMatchObject({
      status: 409,
    });
    expect(ctFeld(id, 'f1').id).toBe(neuesFeld.id);
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  it('Name, E-Mail, Datenschutz lassen sich nicht entfernen', async () => {
    const id = await neu();
    await expect(feldEntfernen(id, 'mail')).rejects.toMatchObject({ status: 422 });
  });

  it('nimmt ChurchTools das Feld nicht an → Fehler, Formular unverändert', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', feld());
    const vorher = gruppen.get(id)!.note;
    schlucken.add('FELD');
    await expect(feldSpeichern(id, 'anmeldung', feld({ frage: 'Größe' }))).rejects.toBeInstanceOf(
      NichtUebernommen,
    );
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  // ── F1c: Bedingungen ziehen beim Speichern mit (Alwin, 12.11.2026) ──
  /** Größe (f1, Auswahl) und „Welche Farbe?“ (f2) nur, wenn Größe „M“ – dazu „L“ nur, wenn ein Telefon da ist. */
  async function mitBedingung() {
    const id = await neu();
    await feldSpeichern(
      id,
      'anmeldung',
      feld({
        antwortBed: {
          L: { modus: 'eine', regeln: [{ feld: 'tel', op: 'ausgefuellt' }], art: 'grau' },
        },
      }),
      undefined,
      null,
    );
    const f2 = feld({
      id: 'f2',
      typ: 'text',
      frage: 'Welche Farbe?',
      antworten: [],
      bed: { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'M' }] },
    });
    await feldSpeichern(id, 'anmeldung', f2, undefined, null);
    return id;
  }
  const gespeichert = (id: number, feldId: string) =>
    einstellungenLesen(gruppen.get(id)!.note)!.formular.anmeldung.find((f) => f.id === feldId)!;

  it('F1c: Antwort umbenannt → die Bedingung, die darauf schaut, zieht mit (sonst blockierte das Speichern)', async () => {
    const id = await mitBedingung();
    const opt = ctFeld(id, 'f1').options as { id: string; name: string }[];
    await feldSpeichern(id, 'anmeldung', feld({ antworten: ['S', 'Medium', 'L'] }), [
      { text: 'S', altId: opt[0].id, von: 'S' },
      { text: 'Medium', altId: opt[1].id, von: 'M' },
      { text: 'L', altId: opt[2].id, von: 'L' },
    ]);
    expect(gespeichert(id, 'f2').bed!.regeln).toEqual([{ feld: 'f1', op: 'ist', wert: 'Medium' }]);
  });

  it('N3b: Antwort umbenannt → „Nur wenn …“ der Nachweise zieht mit; andere Fragen und „alle“ bleiben', async () => {
    const id = await mitBedingung();
    await aendereEinstellungen(id, (e) => ({
      ...e,
      nachweise: [
        { artGruppeId: 61, fuer: 'nurWenn', feld: 'frage:f1', antworten: ['M', 'L'] },
        { artGruppeId: 62, fuer: 'nurWenn', feld: 'frage:f2', antworten: ['M'] },
        { artGruppeId: 63, fuer: 'alle' },
      ],
    }));
    const opt = ctFeld(id, 'f1').options as { id: string; name: string }[];
    const e = await feldSpeichern(id, 'anmeldung', feld({ antworten: ['S', 'Medium', 'L'] }), [
      { text: 'S', altId: opt[0].id, von: 'S' },
      { text: 'Medium', altId: opt[1].id, von: 'M' },
      { text: 'L', altId: opt[2].id, von: 'L' },
    ]);
    const gelesen = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(gelesen.nachweise).toEqual([
      { artGruppeId: 61, fuer: 'nurWenn', feld: 'frage:f1', antworten: ['Medium', 'L'] },
      { artGruppeId: 62, fuer: 'nurWenn', feld: 'frage:f2', antworten: ['M'] },
      { artGruppeId: 63, fuer: 'alle' },
    ]);
    expect(e.nachweise).toEqual(gelesen.nachweise);
  });

  it('F1c: Antwort umbenannt → die Bedingung AN dieser Antwort zieht mit', async () => {
    const id = await mitBedingung();
    const f1 = gespeichert(id, 'f1');
    await feldSpeichern(id, 'anmeldung', { ...f1, antworten: ['S', 'M', 'Large'] }, [
      { text: 'S', von: 'S' },
      { text: 'M', von: 'M' },
      { text: 'Large', von: 'L' },
    ]);
    expect(Object.keys(gespeichert(id, 'f1').antwortBed!)).toEqual(['Large']);
  });

  it('F1c: Antwort entfernt → die Bedingung, die darauf schaut, fällt weg', async () => {
    const id = await mitBedingung();
    await feldSpeichern(id, 'anmeldung', feld({ antworten: ['S', 'L'] }), [
      { text: 'S', von: 'S' },
      { text: 'L', von: 'L' },
    ]);
    expect(gespeichert(id, 'f2').bed).toBeUndefined();
  });

  it('F1c: Quelle entfernt (gelöscht oder nur ausgeblendet) → die Bedingung fällt weg', async () => {
    const id = await mitBedingung();
    expect(await feldEntfernen(id, 'f1')).toEqual({ art: 'geloescht' });
    expect(gespeichert(id, 'f2').bed).toBeUndefined();

    const id2 = await mitBedingung();
    const ct1 = ctFeld(id2, 'f1');
    const opt = ct1.options as { id: string }[];
    mitglieder.set(id2, [
      { groupMemberStatus: 'active', fields: [{ id: ct1.id, value: opt[1].id }] },
    ]);
    expect(await feldEntfernen(id2, 'f1')).toEqual({ art: 'ausgeblendet', antworten: 1 });
    expect(gespeichert(id2, 'f2').bed).toBeUndefined();
  });

  it('F1c: Antwort-Bedingung auf eine entfernte Quelle (Telefon ausgeschaltet) fällt weg', async () => {
    const id = await mitBedingung();
    expect(await feldEntfernen(id, 'tel')).toMatchObject({ art: 'ausgeblendet' });
    expect(gespeichert(id, 'f1').antwortBed).toBeUndefined();
  });

  it('F1c: Verschieben, das eine Bedingung kaputt machte → 409, nichts geändert', async () => {
    const id = await mitBedingung();
    const vorher = gruppen.get(id)!.note;
    await expect(feldEinordnen(id, 'f1', 'anmeldung', null)).rejects.toMatchObject({
      status: 409,
      message: expect.stringContaining('„T-Shirt-Größe“ muss vor „Welche Farbe?“ bleiben'),
    });
    expect(gruppen.get(id)!.note).toBe(vorher);
    // Unbeteiligtes verschieben geht weiter.
    await feldEinordnen(id, 'note', 'anmeldung', 'f1');
    expect(ids(id).anmeldung.indexOf('note')).toBeLessThan(ids(id).anmeldung.indexOf('f1'));
  });

  // ── F1d: Regeln aus dem Reiter „Bedingungen“ (Alwin, 11./12.11.2026) ──
  it('F1d: eine Regel an mehreren Zielen – alle gespeichert, abgewählte verlieren sie', async () => {
    const id = await mitBedingung();
    const f3 = feld({ id: 'f3', typ: 'text', frage: 'Welche Marke?', antworten: [] });
    await feldSpeichern(id, 'anmeldung', f3, undefined, null);
    const bed = { modus: 'eine' as const, regeln: [{ feld: 'f1', op: 'ist' as const, wert: 'S' }] };
    await regelSpeichern(id, [{ id: 'f2' }], [{ id: 'f2' }, { id: 'f3' }], bed);
    expect(gespeichert(id, 'f2').bed).toEqual(bed);
    expect(gespeichert(id, 'f3').bed).toEqual(bed);
    await regelSpeichern(id, [{ id: 'f2' }, { id: 'f3' }], [{ id: 'f3' }], bed);
    expect(gespeichert(id, 'f2').bed).toBeUndefined();
    expect(gespeichert(id, 'f3').bed).toEqual(bed);
    // Entfernen nimmt sie von allen.
    await regelSpeichern(id, [{ id: 'f3' }], [{ id: 'f3' }], null);
    expect(gespeichert(id, 'f3').bed).toBeUndefined();
    // Die Antwort-Bedingung an „L“ blieb die ganze Zeit unberührt.
    expect(Object.keys(gespeichert(id, 'f1').antwortBed!)).toEqual(['L']);
  });

  it('F1d: Antwort-Regel ändern – nur diese Antwort, Darstellung mit', async () => {
    const id = await mitBedingung();
    const ziel = [{ id: 'f1', antwort: 'L' }];
    const weg = {
      modus: 'eine' as const,
      regeln: [{ feld: 'tel', op: 'leer' as const }],
      art: 'weg' as const,
    };
    await regelSpeichern(id, ziel, ziel, weg);
    expect(gespeichert(id, 'f1').antwortBed).toEqual({ L: weg });
  });

  it('F1d: eine Regel, die nicht stimmt (Ziel vor der Quelle) → 422, nichts geändert', async () => {
    const id = await mitBedingung();
    const vorher = gruppen.get(id)!.note;
    await expect(
      regelSpeichern(id, [], [{ id: 'tel' }], {
        modus: 'eine',
        regeln: [{ feld: 'f2', op: 'ausgefuellt' }],
      }),
    ).rejects.toMatchObject({ status: 422, message: expect.stringContaining('muss davor stehen') });
    expect(gruppen.get(id)!.note).toBe(vorher);
  });
});

describe('Titelbild (A5)', () => {
  const bild = () => new File(['x'], 'bild.png', { type: 'image/png' });
  it('hochladen (Feld files[]), nachgelesen; entfernen', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    expect(await bildHochladen(id, bild())).toBe('https://ct.test/images/1/abc');
    expect((await kopfVon(id)).bildUrl).toBe('https://ct.test/images/1/abc');
    await bildEntfernen(id);
    expect((await kopfVon(id)).bildUrl).toBeNull();
  });
  it('kein Bild oder zu groß → abgelehnt, bevor etwas hochgeladen wird; nicht übernommen → Fehler', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    await expect(
      bildHochladen(id, new File(['x'], 'a.pdf', { type: 'application/pdf' })),
    ).rejects.toMatchObject({ status: 422 });
    const gross = new File([new Uint8Array(9 * 1024 * 1024)], 'gross.jpg', { type: 'image/jpeg' });
    await expect(bildHochladen(id, gross)).rejects.toMatchObject({ status: 413 });
    expect(aufrufe.some((a) => a.includes('groupimage'))).toBe(false);
    schlucken.add('BILD');
    await expect(bildHochladen(id, bild())).rejects.toBeInstanceOf(NichtUebernommen);
  });
});

describe('Eigenes Logo (14.10.2026)', () => {
  const logo = (name = 'Jugend.png') => new File(['x'], name, { type: 'image/png' });
  it('Hilfsgruppe: gleich archiviert, Art und Team wie die Veranstaltung, mit Kennung; danach in der Liste', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const l = await logoHochladen(id, logo());
    expect(l).toEqual({ id: l.id, name: 'Jugend', url: 'https://ct.test/images/1/abc' });
    const g = gruppen.get(l.id)!;
    expect(g).toMatchObject({ name: 'Logo: Jugend', typ: 5, status: STATUS.archiviert, parent: 7 });
    expect(g.note.startsWith(LOGO_KENNUNG)).toBe(true);
    // Nie als Entwurf angelegt: kein PATCH auf den Status.
    expect(aufrufe.filter((a) => a === `PATCH /groups/${l.id}`)).toEqual([]);
    expect(await logoListe(id)).toEqual([l]);
    // Und weder im Archiv der Veranstaltungen noch als Veranstaltung.
    expect((await archivListe(5)).map((a) => a.id)).not.toContain(l.id);
  });
  it('Liste: nur Logo-Gruppen mit Bild – archivierte Veranstaltungen nicht', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    await setzeStatus(id, STATUS.archiviert);
    await bildHochladen(id, logo());
    expect(await logoListe(id)).toEqual([]);
  });
  it('Bild nicht übernommen → die halbe Gruppe wird wieder entfernt, Fehler kommt an', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const vorher = gruppen.size;
    schlucken.add('BILD');
    await expect(logoHochladen(id, logo())).rejects.toBeInstanceOf(NichtUebernommen);
    expect(gruppen.size).toBe(vorher);
  });
  it('kein Bild → abgelehnt, bevor eine Gruppe entsteht', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const vorher = gruppen.size;
    await expect(
      logoHochladen(id, new File(['x'], 'a.pdf', { type: 'application/pdf' })),
    ).rejects.toMatchObject({ status: 422 });
    expect(gruppen.size).toBe(vorher);
  });
  it('entfernen: nur Logo-Gruppen, nachgeprüft', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const l = await logoHochladen(id, logo());
    await expect(logoEntfernen(id)).rejects.toMatchObject({ status: 409 });
    expect(gruppen.has(id)).toBe(true);
    schlucken.add('DELETE');
    await expect(logoEntfernen(l.id)).rejects.toBeInstanceOf(NichtUebernommen);
    schlucken.delete('DELETE');
    await logoEntfernen(l.id);
    expect(gruppen.has(l.id)).toBe(false);
  });
});

describe('Anmelden vorbereiten (A6-2, #548)', () => {
  const V = { statusId: 2, campusId: 0, departmentId: 1 };
  async function alteVeranstaltung() {
    // Wie vor A6-2 angelegt: ohne „Angemeldet von“ (und vor A6-5a ohne „Anmelde-Nr.“).
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const g = gruppen.get(id)!;
    const e = einstellungenLesen(g.note)!;
    g.felder = g.felder.filter((f) => f.id !== e.ctFelder.kontakt && f.id !== e.ctFelder.nr);
    delete e.ctFelder.kontakt;
    delete e.ctFelder.nr;
    await aendereEinstellungen(id, () => e);
    return id;
  }

  it('ergänzt fehlende Systemfelder, setzt Leitung und Vorgaben (flach) – danach nimmt ChurchTools an', async () => {
    const id = await alteVeranstaltung();
    expect(await anmeldeBedingungen(id)).toEqual([
      'Die Veranstaltung ist für Gäste nicht lesbar (nicht freigegeben oder nicht öffentlich).',
    ]);
    await anmeldenVorbereiten(id, [1, 4], V);
    await freigeben(id);
    expect(await anmeldeBedingungen(id)).toEqual([]);
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(gruppen.get(id)!.felder.find((f) => f.id === e.ctFelder.kontakt)?.name).toBe(
      'Angemeldet von',
    );
    expect(gruppen.get(id)!.settings.newMember).toEqual(V);
    // Nur das Fehlende angelegt: jedes Systemfeld genau einmal, die alten Nummern bleiben.
    for (const name of ['Betrag', 'Bezahlt', 'Angemeldet von', 'Anmelde-Nr.'])
      expect(
        gruppen.get(id)!.felder.filter((f) => f.name === name),
        name,
      ).toHaveLength(1);
  });

  it('Freigeben repariert den Modus älterer Veranstaltungen und Kopien („all“ → „existing“)', async () => {
    const id = await alteVeranstaltung();
    gruppen.get(id)!.settings.emailVerificationMode = 'all';
    await anmeldenVorbereiten(id, [1], V);
    expect(gruppen.get(id)!.settings.emailVerificationMode).toBe('existing');
  });

  it('übernimmt ChurchTools die Vorgaben nicht → Fehler statt „freigegeben“', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    schlucken.add('VORGABEN');
    await expect(anmeldenVorbereiten(id, [1], V)).rejects.toThrow(/Vorgaben/);
  });

  it('vor dem Vorbereiten fehlen Leitung und Vorgaben – in Worten', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    await freigeben(id);
    expect(await anmeldeBedingungen(id)).toEqual([
      'Die Gruppe hat keine Leitung.',
      'Für neue Personen fehlt der Status.',
      'Für neue Personen fehlt der Standort.',
      'Für neue Personen fehlt der Bereich.',
    ]);
  });

  it('übernimmt ChurchTools die Leitung nicht → Fehler statt „freigegeben“', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    schlucken.add('LEITUNG');
    await expect(anmeldenVorbereiten(id, [1], V)).rejects.toThrow(/Leitung/);
  });

  it('Leitung: wer schon dabei ist, wird geändert (PATCH), wer neu ist, angelegt (PUT only_add)', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    // Nr. 4 hat sich selbst angemeldet und soll nun auch leiten.
    mitglieder.set(id, [
      {
        personId: 4,
        groupTypeRoleId: 32,
        groupMemberStatus: 'active',
        person: { domainAttributes: { firstName: 'Bea', lastName: 'Team' } },
      },
    ]);
    aufrufe.length = 0;
    await anmeldenVorbereiten(id, [1, 4], V);
    expect(aufrufe.filter((a) => /members\/\d+$/.test(a))).toEqual([
      `PUT /groups/${id}/members/1`,
      `PATCH /groups/${id}/members/4`,
    ]);
    const liste = mitglieder.get(id) as { personId: number; groupTypeRoleId: number }[];
    expect(liste.map((x) => [x.personId, x.groupTypeRoleId]).sort()).toEqual([
      [1, 35],
      [4, 35],
    ]);
  });

  it('Leitung, deren Mitgliedschaft beendet ist: Das Enddatum wird geleert – sonst wäre sie gleich wieder draußen', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    mitglieder.set(id, [
      {
        personId: 4,
        groupTypeRoleId: 35,
        groupMemberStatus: 'active',
        memberEndDate: '2026-10-20',
      },
    ]);
    expect(await leitungVon(id)).toEqual([]);
    await anmeldenVorbereiten(id, [4], V);
    expect(mitglieder.get(id)).toMatchObject([{ personId: 4, memberEndDate: null }]);
    expect(await leitungVon(id)).toEqual([4]);
  });

  it('bleibt das Enddatum der Leitung stehen → Fehler statt „freigegeben“', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    mitglieder.set(id, [
      {
        personId: 4,
        groupTypeRoleId: 35,
        groupMemberStatus: 'active',
        memberEndDate: '2026-10-20',
      },
    ]);
    schlucken.add('LEITUNG');
    await expect(anmeldenVorbereiten(id, [4], V)).rejects.toThrow(/Leitung/);
  });

  it('Leitungs-Kandidaten: Beendete im Team fehlen, eine beendete Leitung ist nicht vorgewählt', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const m = (personId: number, vor: string, mehr: Partial<Mitglied> = {}): Mitglied => ({
      personId,
      groupMemberStatus: 'active',
      person: { domainAttributes: { firstName: vor, lastName: 'T' } },
      ...mehr,
    });
    mitglieder.set(7, [m(4, 'Bea'), m(5, 'Cleo', { memberEndDate: '2026-10-20' })]);
    mitglieder.set(id, [m(4, 'Bea', { groupTypeRoleId: 35, memberEndDate: '2026-10-20' })]);
    expect(await leitungsKandidaten(id)).toEqual([{ personId: 4, name: 'Bea T', leitung: false }]);
  });

  it('ohne Leitung → abgelehnt, bevor etwas geschrieben wird', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    aufrufe.length = 0;
    await expect(anmeldenVorbereiten(id, [], V)).rejects.toMatchObject({ status: 422 });
    expect(aufrufe.filter((a) => !a.startsWith('GET'))).toEqual([]);
  });

  it('Leitungs-Kandidaten: Team und Gruppe zusammen, wer schon Leitung ist, markiert', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    mitglieder.set(7, [
      {
        personId: 4,
        groupMemberStatus: 'active',
        person: { domainAttributes: { firstName: 'Bea', lastName: 'Team' } },
      },
      {
        personId: 1,
        groupMemberStatus: 'active',
        person: { domainAttributes: { firstName: 'Alwin', lastName: 'F' } },
      },
    ]);
    await anmeldenVorbereiten(id, [1], V);
    // Nach Namen sortiert; die Angaben der Gruppe (hier „P1 Test“) überschreiben die des Teams.
    expect(await leitungsKandidaten(id)).toEqual([
      { personId: 4, name: 'Bea Team', leitung: false },
      { personId: 1, name: 'P1 Test', leitung: true },
    ]);
  });
});

describe('Termin aus dem Kalender nachziehen (K1, gemessen 05.11.2026)', () => {
  const ZONE = 'Europe/Berlin';
  /** Veranstaltung mit einem Termin aus dem Kalender – gewählt, wie das Termin-Fenster es macht (`terminAusCt`). */
  async function mitTermin() {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    const t = await legeTerminAn({
      kalenderId: 1,
      titel: 'X',
      beginn: '2026-11-20T10:00',
      ende: '2026-11-20T12:00',
      ort: 'Saal A',
      link: null,
      zeitzone: ZONE,
    });
    await aendereEinstellungen(id, (x) => ({ ...x, termin: terminAusCt(t, ZONE, 1) }));
    return { id, terminId: t.id };
  }
  const imKalender = (terminId: number, x: Record<string, unknown>) =>
    termine.set(terminId, { ...termine.get(terminId), ...x });
  const notizen = () => aufrufe.filter((a) => a.endsWith('[note]')).length;

  it('verschoben (Tag, Uhrzeit, Ort): übernommen – der Stand von vorher bleibt für den Hinweis', async () => {
    const { id, terminId } = await mitTermin();
    imKalender(terminId, {
      startDate: '2026-11-21T14:00:00Z',
      endDate: '2026-11-21T16:00:00Z',
      address: { name: 'Saal B' },
    });
    const r = await terminNachziehen(id, ZONE);
    expect(r?.vergleich).toMatchObject({ art: 'geaendert', sichtbar: true });
    const e = await einstellungenVon(id);
    expect(e.termin).toMatchObject({
      beginn: '2026-11-21T15:00',
      ende: '2026-11-21T17:00',
      ort: 'Saal B',
    });
    expect(e.terminVerschoben?.vorher).toEqual({
      beginn: '2026-11-20T10:00',
      ende: '2026-11-20T12:00',
      ort: 'Saal A',
    });
    expect(r?.einstellungen).toEqual(e);
  });

  it('unverändert: nichts geschrieben', async () => {
    const { id } = await mitTermin();
    const vorher = notizen();
    expect((await terminNachziehen(id, ZONE))?.vergleich).toEqual({ art: 'gleich' });
    expect(notizen()).toBe(vorher);
  });

  it('nur in einen anderen Kalender gelegt: still nachgezogen, ohne Hinweis', async () => {
    const { id, terminId } = await mitTermin();
    imKalender(terminId, { calendarId: 3 });
    expect((await terminNachziehen(id, ZONE))?.vergleich).toMatchObject({ sichtbar: false });
    const e = await einstellungenVon(id);
    expect(e.termin?.kalenderId).toBe(3);
    expect(e.terminVerschoben).toBeUndefined();
  });

  it('im Kalender gelöscht (404): „weg“, das Datum bleibt, nichts geschrieben', async () => {
    const { id, terminId } = await mitTermin();
    termine.delete(terminId);
    const vorher = notizen();
    expect((await terminNachziehen(id, ZONE))?.vergleich).toEqual({ art: 'weg' });
    expect((await einstellungenVon(id)).termin?.beginn).toBe('2026-11-20T10:00');
    expect(notizen()).toBe(vorher);
  });

  it('ChurchTools antwortet nicht (502): Fehler, nichts geschrieben – vorübergehend ist nicht „gelöscht“', async () => {
    const { id } = await mitTermin();
    terminFehler = true;
    const vorher = notizen();
    await expect(terminNachziehen(id, ZONE)).rejects.toMatchObject({ status: 502 });
    expect(notizen()).toBe(vorher);
  });

  it('ohne Termin aus dem Kalender: nichts zu tun', async () => {
    const id = await legeVeranstaltungAn({ name: 'X', teamId: 7, artId: 5, vorlage: 'einfach' });
    expect(await terminNachziehen(id, ZONE)).toBeNull();
  });
});

// ── F3c: freie Antwort in ChurchTools (Klick-Runde 9, Entwurf f3-freie-antwort-v1) ──
describe('Freie Antwort in ChurchTools (F3c)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });
  const feld = (extra: Partial<Feld> = {}): Feld => ({
    id: 'f1',
    art: 'eigen',
    typ: 'radio',
    frage: 'Gemeinde',
    hilfe: '',
    zustand: 'pflicht',
    antworten: ['EFK Bonn', 'ECG Donrath'],
    frei: { name: 'Sonstiges', textfeld: 'auf' },
    ...extra,
  });
  const ctFeld = (id: number, schluessel: string) => {
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    return gruppen.get(id)!.felder.find((f) => f.id === e.ctFelder[schluessel]);
  };
  const namen = (id: number) =>
    (ctFeld(id, 'f1')!.options as { id: string; name: string }[]).map((o) => o.name);

  it('neu: Option am Ende, zweite Spalte „Frage (Beschriftung)“ als Text – nie Pflicht in ChurchTools', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', feld());
    expect(namen(id)).toEqual(['EFK Bonn', 'ECG Donrath', 'Sonstiges']);
    expect(ctFeld(id, 'f1')).toMatchObject({ requiredInRegistrationForm: true });
    expect(ctFeld(id, 'f1.frei')).toMatchObject({
      name: 'Gemeinde (Sonstiges)',
      fieldTypeCode: 'text',
      useInRegistrationForm: true,
      requiredInRegistrationForm: false,
    });
  });

  it('„kein Textfeld“: nur die Option, keine zweite Spalte', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', feld({ frei: { name: 'Sonstiges', textfeld: 'ohne' } }));
    expect(namen(id)).toEqual(['EFK Bonn', 'ECG Donrath', 'Sonstiges']);
    expect(ctFeld(id, 'f1.frei')).toBeUndefined();
  });

  it('umbenannt: die Option behält ihre ID (die Wahl bleibt), die Spalte heißt mit, Bedingungen ziehen mit', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', feld());
    await feldSpeichern(id, 'person', {
      ...feld({ id: 'f2', typ: 'text', frage: 'Welche?', antworten: [], zustand: 'freiwillig' }),
      frei: undefined,
      bed: { modus: 'eine', regeln: [{ feld: 'f1', op: 'ist', wert: 'Sonstiges' }] },
    });
    const vorher = (ctFeld(id, 'f1')!.options as { id: string; name: string }[]).at(-1)!;
    const e = await feldSpeichern(
      id,
      'person',
      feld({ frei: { name: 'Andere Gemeinde', textfeld: 'auf' } }),
    );
    const nachher = (ctFeld(id, 'f1')!.options as { id: string; name: string }[]).at(-1)!;
    expect([nachher.id, nachher.name]).toEqual([vorher.id, 'Andere Gemeinde']);
    expect(ctFeld(id, 'f1.frei')!.name).toBe('Gemeinde (Andere Gemeinde)');
    expect(e.formular.person.find((f) => f.id === 'f2')!.bed!.regeln[0].wert).toBe(
      'Andere Gemeinde',
    );
  });

  it('entfernt, aber schon gewählt: Option nur verborgen; die Textspalte kommt aus dem Anmeldeformular, bleibt aber', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', feld());
    const frei = (ctFeld(id, 'f1')!.options as { id: string; name: string }[]).at(-1)!;
    const text = ctFeld(id, 'f1.frei')!;
    mitglieder.set(id, [
      {
        groupMemberStatus: 'active',
        fields: [
          { id: ctFeld(id, 'f1')!.id, value: frei.id },
          { id: text.id, value: 'FeG Siegburg' },
        ],
      },
    ]);
    const e = await feldSpeichern(id, 'person', feld({ frei: undefined }));
    expect(e.formular.person.find((f) => f.id === 'f1')!.verborgen).toEqual(['Sonstiges']);
    expect(ctFeld(id, 'f1.frei')).toMatchObject({ id: text.id, useInRegistrationForm: false });
  });

  it('Ja / Nein: die IDs von Ja und Nein bleiben, die freie Antwort kommt als dritte Option dazu', async () => {
    const id = await neu();
    const jn = feld({ typ: 'janein', antworten: [], frei: undefined });
    await feldSpeichern(id, 'person', jn);
    const [ja, nein] = ctFeld(id, 'f1')!.options as { id: string; name: string }[];
    await feldSpeichern(id, 'person', { ...jn, frei: { name: 'Noch nicht', textfeld: 'ohne' } });
    const opt = ctFeld(id, 'f1')!.options as { id: string; name: string }[];
    expect(opt.map((o) => [o.id, o.name])).toEqual([
      [ja.id, 'Ja'],
      [nein.id, 'Nein'],
      [expect.any(String), 'Noch nicht'],
    ]);
  });
});

// ── F5c: Mehrfachauswahl als multiselect (gemessen 17.11.2026, messung-f5c-2026-11-17.md) ──
describe('Mehrfachauswahl in ChurchTools (F5c)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });
  const feld = (extra: Partial<Feld> = {}): Feld => ({
    id: 'f1',
    art: 'eigen',
    typ: 'multi',
    frage: 'Bereiche',
    hilfe: '',
    zustand: 'freiwillig',
    antworten: ['Küche', 'Technik', 'Programm'],
    ...extra,
  });
  const ctFeld = (id: number) => {
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    return gruppen.get(id)!.felder.find((f) => f.id === e.ctFelder.f1)!;
  };
  const optionen = (id: number) => ctFeld(id).options as { id: string; name: string }[];

  it('neu: eine Spalte multiselect mit den Antworten als Optionen', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', feld());
    expect(ctFeld(id).fieldTypeCode).toBe('multiselect');
    expect(optionen(id).map((o) => o.name)).toEqual(['Küche', 'Technik', 'Programm']);
  });

  it('umbenannt behält die Antwort ihre Nummer; eine schon gewählte entfernte bleibt verborgen', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', feld());
    const [kueche, technik, programm] = optionen(id);
    mitglieder.set(id, [
      {
        groupMemberStatus: 'active',
        fields: [{ id: ctFeld(id).id, value: [kueche.id, programm.id] }],
      },
    ]);
    const e = await feldSpeichern(id, 'person', feld({ antworten: ['Küche', 'Technik und Ton'] }), [
      { text: 'Küche', altId: kueche.id },
      { text: 'Technik und Ton', altId: technik.id },
    ]);
    expect(optionen(id).map((o) => [o.id, o.name])).toEqual([
      [kueche.id, 'Küche'],
      [technik.id, 'Technik und Ton'],
      [programm.id, 'Programm'],
    ]);
    expect(e.formular.person.find((f) => f.id === 'f1')!.verborgen).toEqual(['Programm']);
  });

  it('Altbestand: eine Text-Spalte bleibt Text – ohne Optionen, ohne Fehler', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', feld());
    // So wie vor F5c angelegt.
    Object.assign(ctFeld(id), { fieldTypeCode: 'text', options: undefined });
    await feldSpeichern(id, 'person', feld({ frage: 'Bereiche (neu)' }));
    expect(ctFeld(id)).toMatchObject({ fieldTypeCode: 'text', name: 'Bereiche (neu)' });
    expect(ctFeld(id).options).toBeUndefined();
  });
});

describe('Adresse in den Personenfeldern (F4)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Camp', teamId: 7, artId: 5, vorlage: 'einfach' });
  const adresse = (zustand: Feld['zustand'] = 'freiwillig'): Feld => ({
    ...EMPFOHLEN.find((x) => x.id === 'adresse')!.feld,
    zustand,
  });
  const imFormular = (id: number) => [...(gruppen.get(id)!.personenfelder ?? [])].sort();
  const ids = (id: number) => {
    const f = einstellungenLesen(gruppen.get(id)!.note)!.formular;
    return { anmeldung: f.anmeldung.map((x) => x.id), person: f.person.map((x) => x.id) };
  };
  const schreibend = () =>
    aufrufe.filter((a) => !a.startsWith('GET') && a.includes('/memberfields/person/'));

  it('einfügen: Straße, PLZ und Ort kommen ins Anmeldeformular – keine Spalte, nicht Pflicht', async () => {
    const id = await neu();
    const vorher = gruppen.get(id)!.felder.length;
    await feldSpeichern(id, 'anmeldung', adresse('pflicht'), undefined, null);
    expect(imFormular(id)).toEqual(['city', 'street', 'zip']);
    expect(gruppen.get(id)!.felder).toHaveLength(vorher);
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(e.formular.anmeldung.find((f) => f.id === 'adresse')?.zustand).toBe('pflicht');
    expect(e.ctFelder.adresse).toBeUndefined();
    expect(schreibend()).toEqual([
      `PUT /groups/${id}/memberfields/person/41`,
      `PUT /groups/${id}/memberfields/person/61`,
      `PUT /groups/${id}/memberfields/person/71`,
    ]);
  });

  it('nicht Pflicht in ChurchTools: requiredInRegistrationForm ist immer false', async () => {
    const id = await neu();
    const bodies: unknown[] = [];
    const vorher = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if (String(input).includes('/memberfields/person/'))
        bodies.push(JSON.parse(String(init?.body)));
      return vorher(input, init);
    });
    await feldSpeichern(id, 'anmeldung', adresse('pflicht'), undefined, null);
    expect(bodies).toHaveLength(3);
    for (const b of bodies) expect(b).toMatchObject({ requiredInRegistrationForm: false });
  });

  it('noch einmal speichern ändert in ChurchTools nichts', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', adresse(), undefined, null);
    aufrufe.length = 0;
    await feldSpeichern(id, 'person', adresse(), undefined, null);
    expect(schreibend()).toEqual([]);
    expect(ids(id).person).toContain('adresse');
    expect(ids(id).anmeldung).not.toContain('adresse');
  });

  it('herausnehmen: die drei Personenfelder kommen aus dem Anmeldeformular, der Baustein bleibt ausgeschaltet', async () => {
    const id = await neu();
    await feldSpeichern(id, 'anmeldung', adresse(), undefined, null);
    expect(await feldEntfernen(id, 'adresse')).toEqual({ art: 'ausgeblendet', antworten: 0 });
    expect(imFormular(id)).toEqual([]);
    expect(
      einstellungenLesen(gruppen.get(id)!.note)!.formular.anmeldung.find((f) => f.id === 'adresse')
        ?.zustand,
    ).toBe('aus');
  });

  it('die Nummern kommen aus /fields; darf man die Liste nicht lesen (403), gelten die eingebauten', async () => {
    const id = await neu();
    feldListe = 403;
    await feldSpeichern(id, 'anmeldung', adresse(), undefined, null);
    expect(imFormular(id)).toEqual(['city', 'street', 'zip']);
    expect(schreibend()).toEqual([
      `PUT /groups/${id}/memberfields/person/4`,
      `PUT /groups/${id}/memberfields/person/6`,
      `PUT /groups/${id}/memberfields/person/7`,
    ]);
  });

  it('beim Freigeben nachgezogen (Kopie): fehlen die Felder, kommen sie ins Anmeldeformular', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', adresse(), undefined, null);
    gruppen.get(id)!.personenfelder = [];
    await pflichtNachziehen(id);
    expect(imFormular(id)).toEqual(['city', 'street', 'zip']);
  });

  it('ohne den Baustein nimmt das Freigeben nichts heraus, was die Leitung in ChurchTools eingestellt hat', async () => {
    const id = await neu();
    gruppen.get(id)!.personenfelder = ['street'];
    await pflichtNachziehen(id);
    expect(imFormular(id)).toEqual(['street']);
  });

  it('übernimmt ChurchTools es nicht, gibt es einen Fehler – und die Einstellungen bleiben, wie sie waren', async () => {
    const id = await neu();
    schlucken.add('PERSONENFELD');
    await expect(feldSpeichern(id, 'anmeldung', adresse(), undefined, null)).rejects.toThrow(
      'die Adresse im Anmeldeformular',
    );
    expect(ids(id).anmeldung).not.toContain('adresse');
  });
});

describe('Anrede im Personenfeld sexId (E77)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Camp', teamId: 7, artId: 5, vorlage: 'einfach' });
  const anrede = (zustand: Feld['zustand'] = 'freiwillig'): Feld => ({
    ...EMPFOHLEN.find((x) => x.id === 'anrede')!.feld,
    zustand,
  });
  const adresse = (): Feld => ({ ...EMPFOHLEN.find((x) => x.id === 'adresse')!.feld });
  const imFormular = (id: number) => [...(gruppen.get(id)!.personenfelder ?? [])].sort();
  const formular = (id: number) => einstellungenLesen(gruppen.get(id)!.note)!;
  const schreibend = () =>
    aufrufe.filter((a) => !a.startsWith('GET') && a.includes('/memberfields/person/'));

  it('einfügen: sexId kommt ins Anmeldeformular – keine Spalte, nicht Pflicht in ChurchTools', async () => {
    const id = await neu();
    const vorher = gruppen.get(id)!.felder.length;
    const bodies: unknown[] = [];
    const fetchVorher = vi.mocked(globalThis.fetch).getMockImplementation()!;
    vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      if (String(input).includes('/memberfields/person/'))
        bodies.push(JSON.parse(String(init?.body)));
      return fetchVorher(input, init);
    });
    await feldSpeichern(id, 'person', anrede('pflicht'), undefined, null);
    expect(imFormular(id)).toEqual(['sexId']);
    expect(schreibend()).toEqual([`PUT /groups/${id}/memberfields/person/91`]);
    expect(bodies).toEqual([expect.objectContaining({ requiredInRegistrationForm: false })]);
    expect(gruppen.get(id)!.felder).toHaveLength(vorher);
    expect(formular(id).formular.person.find((f) => f.id === 'anrede')?.zustand).toBe('pflicht');
    expect(formular(id).ctFelder.anrede).toBeUndefined();
  });

  it('herausnehmen: sexId kommt aus dem Anmeldeformular, der Baustein bleibt ausgeschaltet', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', anrede(), undefined, null);
    expect(await feldEntfernen(id, 'anrede')).toEqual({ art: 'ausgeblendet', antworten: 0 });
    expect(imFormular(id)).toEqual([]);
    expect(formular(id).formular.person.find((f) => f.id === 'anrede')?.zustand).toBe('aus');
  });

  it('Nummer aus /fields; ohne Leserecht (403) die eingebaute 9', async () => {
    const id = await neu();
    feldListe = 403;
    await feldSpeichern(id, 'person', anrede(), undefined, null);
    expect(schreibend()).toEqual([`PUT /groups/${id}/memberfields/person/9`]);
    expect(imFormular(id)).toEqual(['sexId']);
  });

  it('fehlt sexId in /fields, gilt die 9 nur für die Anrede – die Adresse behält ihre Nummern', async () => {
    const id = await neu();
    feldListe = (feldListe as { id: number; key: string }[]).filter((f) => f.key !== 'sexId');
    await feldSpeichern(id, 'person', anrede(), undefined, null);
    await feldSpeichern(id, 'anmeldung', adresse(), undefined, null);
    expect(schreibend()).toEqual([
      `PUT /groups/${id}/memberfields/person/9`,
      `PUT /groups/${id}/memberfields/person/41`,
      `PUT /groups/${id}/memberfields/person/61`,
      `PUT /groups/${id}/memberfields/person/71`,
    ]);
  });

  it('beim Freigeben nachgezogen (Kopie): fehlt sexId, kommt es ins Anmeldeformular', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', anrede(), undefined, null);
    gruppen.get(id)!.personenfelder = [];
    await pflichtNachziehen(id);
    expect(imFormular(id)).toEqual(['sexId']);
  });

  it('übernimmt ChurchTools es nicht, gibt es einen Fehler – und die Einstellungen bleiben, wie sie waren', async () => {
    const id = await neu();
    schlucken.add('PERSONENFELD');
    await expect(feldSpeichern(id, 'person', anrede(), undefined, null)).rejects.toThrow(
      'die Anrede im Anmeldeformular',
    );
    expect(formular(id).formular.person.map((f) => f.id)).not.toContain('anrede');
  });
});

// ── F6a: Liste mit Zeilen in ChurchTools (E1: lesbar + „(Daten)“ + Zahl-Feld für die Summe) ──
describe('Liste mit Zeilen in ChurchTools (F6a)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });
  const liste = (summe = true, extra: Partial<Feld> = {}): Feld => ({
    id: 'f1',
    art: 'eigen',
    typ: 'liste',
    frage: 'Was bringst du mit?',
    hilfe: '',
    zustand: 'pflicht',
    antworten: [],
    kurz: 'Inventar',
    liste: {
      spalten: [
        { id: 'a', name: 'Gegenstand', art: 'text' },
        { id: 'b', name: 'Wert', art: 'zahl', einheit: '€', ...(summe ? { summe: true } : {}) },
      ],
      max: 10,
    },
    ...extra,
  });
  const ctFeld = (id: number, schluessel: string) => {
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    return gruppen.get(id)!.felder.find((f) => f.id === e.ctFelder[schluessel]);
  };
  const schluessel = (id: number) =>
    Object.keys(einstellungenLesen(gruppen.get(id)!.note)!.ctFelder).filter((k) =>
      k.startsWith('f1'),
    );

  it('neu: langer Text, „(Daten)“ als langer Text und die Summe als Zahl – die weiteren Spalten nie Pflicht in ChurchTools', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', liste());
    expect(ctFeld(id, 'f1')).toMatchObject({
      name: 'Was bringst du mit?',
      fieldTypeCode: 'textarea',
      useInRegistrationForm: true,
      securityLevel: 3,
    });
    expect(ctFeld(id, 'f1.daten')).toMatchObject({
      name: 'Was bringst du mit? (Daten)',
      fieldTypeCode: 'textarea',
      useInRegistrationForm: true,
      requiredInRegistrationForm: false,
      securityLevel: 3,
    });
    expect(ctFeld(id, 'f1.summe')).toMatchObject({
      name: 'Inventar – Summe Wert',
      fieldTypeCode: 'number',
      useInRegistrationForm: true,
      requiredInRegistrationForm: false,
    });
  });

  it('„Summe zeigen“ aus: das Zahl-Feld kommt aus dem Anmeldeformular, bleibt aber; wieder an → dieselbe Spalte', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', liste());
    const summe = ctFeld(id, 'f1.summe')!;
    await feldSpeichern(id, 'person', liste(false));
    expect(ctFeld(id, 'f1.summe')).toMatchObject({ id: summe.id, useInRegistrationForm: false });
    expect(ctFeld(id, 'f1.daten')).toMatchObject({ useInRegistrationForm: true });
    await feldSpeichern(id, 'person', liste());
    expect(ctFeld(id, 'f1.summe')).toMatchObject({ id: summe.id, useInRegistrationForm: true });
  });

  it('Kurzname geändert → die Summen-Spalte heißt mit (dieselbe Nummer)', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', liste());
    const summe = ctFeld(id, 'f1.summe')!;
    await feldSpeichern(id, 'person', liste(true, { kurz: 'Geräte' }));
    expect(ctFeld(id, 'f1.summe')).toMatchObject({ id: summe.id, name: 'Geräte – Summe Wert' });
  });

  it('entfernt, noch niemand geantwortet: alle drei Spalten gelöscht, keine Schlüssel mehr', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', liste());
    const nummern = ['f1', 'f1.daten', 'f1.summe'].map((k) => ctFeld(id, k)!.id);
    expect(await feldEntfernen(id, 'f1')).toEqual({ art: 'geloescht' });
    expect(gruppen.get(id)!.felder.filter((f) => nummern.includes(f.id))).toEqual([]);
    expect(schluessel(id)).toEqual([]);
  });

  it('Fragetyp Liste → Text: „(Daten)“ und Summe gehen mit, der Text bekommt seine Spalte', async () => {
    const id = await neu();
    await feldSpeichern(id, 'person', liste());
    const alt = ['f1.daten', 'f1.summe'].map((k) => ctFeld(id, k)!.id);
    const { liste: _weg, ...ohne } = liste();
    await feldTypAendern(id, { ...ohne, typ: 'text' });
    expect(gruppen.get(id)!.felder.filter((f) => alt.includes(f.id))).toEqual([]);
    expect(schluessel(id)).toEqual(['f1']);
    expect(ctFeld(id, 'f1')).toMatchObject({ fieldTypeCode: 'text' });
  });

  it('F3c nachgezogen: eine gelöschte Frage nimmt auch die Spalte ihrer freien Antwort mit (vorher blieb sie als Waise)', async () => {
    const id = await neu();
    const frage: Feld = {
      id: 'f1',
      art: 'eigen',
      typ: 'radio',
      frage: 'Gemeinde',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: ['A', 'B'],
      frei: { name: 'Sonstiges', textfeld: 'auf' },
    };
    await feldSpeichern(id, 'person', frage);
    const frei = ctFeld(id, 'f1.frei')!.id;
    await feldEntfernen(id, 'f1');
    expect(gruppen.get(id)!.felder.some((f) => f.id === frei)).toBe(false);
    expect(schluessel(id)).toEqual([]);
  });
});

describe('Adresse des Formulars in den Einstellungen der Veranstaltung (L2b, E113)', () => {
  const ADRESSE = 'https://anmeldung.example/';
  const adresseIn = (id: number) => einstellungenLesen(gruppen.get(id)!.note)!.formularAdresse;
  const neu = () =>
    legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'freizeit' });

  it('Anlegen schreibt sie (beide Schreibvorgänge) – auch in die Sicherung', async () => {
    gemeinde.adresse = ADRESSE;
    const id = await neu();
    expect(adresseIn(id)).toBe(ADRESSE);
    const notizen = gruppen.get(id)!.felder.map((f) => f.note);
    expect(sicherungLesen(notizen)?.formularAdresse).toBe(ADRESSE);
  });

  it('ohne Adresse in der Gemeinde: kein Feld (nicht leer geschrieben)', async () => {
    const id = await neu();
    expect('formularAdresse' in einstellungenLesen(gruppen.get(id)!.note)!).toBe(false);
  });

  it('jede Änderung der Einstellungen (Speichern, Preise, Bezahlung, Umbenennen) trägt sie nach', async () => {
    const id = await neu();
    expect(adresseIn(id)).toBeUndefined();
    gemeinde.adresse = ADRESSE;
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }));
    expect(adresseIn(id)).toBe(ADRESSE);
    // Umbenennen schreibt die Einstellungen (Verwendungszweck) ebenfalls.
    gemeinde.adresse = 'https://neu.example/';
    await umbenennen(id, 'Essen 2');
    expect(adresseIn(id)).toBe('https://neu.example/');
  });

  it('Kopieren: die neue Veranstaltung bekommt die aktuelle Adresse, nicht die der Quelle', async () => {
    gemeinde.adresse = ADRESSE;
    const quelle = await neu();
    gemeinde.adresse = 'https://neu.example/';
    const kopie = await kopiereVeranstaltung(quelle, 'Essen 2027');
    expect(adresseIn(kopie)).toBe('https://neu.example/');
    expect(adresseIn(quelle)).toBe(ADRESSE);
  });

  it('Rückgängig (wiederherstellen) schreibt sie ebenfalls', async () => {
    const id = await neu();
    const alt = {
      name: 'Essen',
      statusId: gruppen.get(id)!.status,
      einstellungen: einstellungenLesen(gruppen.get(id)!.note)!,
      anmeldung: { maxPlaetze: null, warteliste: false, ab: null, bis: null },
    };
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 9 }));
    gemeinde.adresse = ADRESSE;
    await wiederherstellen(id, alt);
    expect(einstellungenLesen(gruppen.get(id)!.note)!.loeschfristMonate).toBe(
      alt.einstellungen.loeschfristMonate,
    );
    expect(adresseIn(id)).toBe(ADRESSE);
  });

  it('Reparieren aus der Sicherung und die Umstellung vom alten Format schreiben sie ebenfalls', async () => {
    const id = await neu();
    gemeinde.adresse = ADRESSE;
    gruppen.get(id)!.note = 'Treffpunkt ist der Parkplatz.';
    await einstellungenVon(id);
    expect(adresseIn(id)).toBe(ADRESSE);
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    gemeinde.adresse = 'https://neu.example/';
    gruppen.get(id)!.note = EINSTELLUNGEN_KENNUNG + JSON.stringify(e);
    await einstellungenVon(id);
    expect(adresseIn(id)).toBe('https://neu.example/');
  });

  it('antwortet ChurchTools nicht oder sieht man die Einstellung nicht, bleibt die bisherige Adresse – nichts geht verloren', async () => {
    gemeinde.adresse = ADRESSE;
    const id = await neu();
    gemeinde.wirft = true;
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 8 }));
    expect(adresseIn(id)).toBe(ADRESSE);
    gemeinde.wirft = false;
    gemeinde.adresse = null;
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 9 }));
    expect(adresseIn(id)).toBe(ADRESSE);
  });

  it('eine Vorlage nimmt sie nicht mit (gehört zur Gemeinde, nicht zur Vorlage)', async () => {
    gemeinde.adresse = ADRESSE;
    const id = await neu();
    expect('formularAdresse' in alsVorlage(einstellungenLesen(gruppen.get(id)!.note)!)).toBe(false);
  });
});

describe('Einladungsgruppe in den Einstellungen der Veranstaltung (L4, E115)', () => {
  const gruppeIn = (id: number) => einstellungenLesen(gruppen.get(id)!.note)!.einladungGruppe;
  const neu = () =>
    legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'freizeit' });

  it('ohne Einladung in der Gemeinde: kein Feld – das Formular zeigt keinen Haken', async () => {
    const id = await neu();
    expect('einladungGruppe' in einstellungenLesen(gruppen.get(id)!.note)!).toBe(false);
  });

  it('Anlegen und jede Änderung schreiben die Nummer – wie die Formular-Adresse', async () => {
    gemeinde.einladung = 77;
    const id = await neu();
    expect(gruppeIn(id)).toBe(77);
    gemeinde.einladung = 78;
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }));
    expect(gruppeIn(id)).toBe(78);
  });

  it('antwortet ChurchTools nicht, bleibt die bisherige Nummer', async () => {
    gemeinde.einladung = 77;
    const id = await neu();
    gemeinde.wirft = true;
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 8 }));
    expect(gruppeIn(id)).toBe(77);
  });

  it('eine Vorlage nimmt sie nicht mit', async () => {
    gemeinde.einladung = 77;
    const id = await neu();
    expect('einladungGruppe' in alsVorlage(einstellungenLesen(gruppen.get(id)!.note)!)).toBe(false);
  });
});

describe('Leitung in den Einstellungen der Veranstaltung (R2-1)', () => {
  const leitungIn = (id: number) => einstellungenLesen(gruppen.get(id)!.note)!.leitung;
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });
  const LEITER = 35;
  const TEILNEHMER = 32;
  const dabei = (personId: number, groupTypeRoleId: number) => ({
    personId,
    groupTypeRoleId,
    groupMemberStatus: 'active',
  });

  it('jede Änderung schreibt die Nummern der Leitung – Teilnehmende nicht, sortiert, jede einmal', async () => {
    const id = await neu();
    mitglieder.set(id, [
      dabei(5, LEITER),
      dabei(6, TEILNEHMER),
      dabei(3, LEITER),
      dabei(5, LEITER),
    ]);
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }));
    expect(leitungIn(id)).toEqual([3, 5]);
  });

  it('steht auch in der Sicherung (sonst käme sie beim Reparieren nicht zurück)', async () => {
    const id = await neu();
    mitglieder.set(id, [dabei(5, LEITER)]);
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }));
    const notizen = gruppen.get(id)!.felder.map((f) => f.note);
    expect(sicherungLesen(notizen)?.leitung).toEqual([5]);
  });

  it('keine Leitung (mehr): das Feld fällt weg – nicht leer geschrieben', async () => {
    const id = await neu();
    mitglieder.set(id, [dabei(5, LEITER)]);
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }));
    expect(leitungIn(id)).toEqual([5]);
    mitglieder.set(id, [dabei(6, TEILNEHMER)]);
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 8 }));
    expect('leitung' in einstellungenLesen(gruppen.get(id)!.note)!).toBe(false);
  });

  it.each([
    ['ChurchTools antwortet nicht (502)', 502 as const],
    ['kein Recht an den Mitgliedern (403)', 403 as const],
  ])(
    '%s: die bisherige Angabe bleibt stehen – ein Aussetzer löscht sie nicht',
    async (_n, status) => {
      const id = await neu();
      mitglieder.set(id, [dabei(5, LEITER)]);
      await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }));
      mitglieder.set(id, status);
      await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 8 }));
      expect(leitungIn(id)).toEqual([5]);
      expect(einstellungenLesen(gruppen.get(id)!.note)!.loeschfristMonate).toBe(8);
    },
  );

  it('Kopieren: die Leitung der Quelle kommt nicht mit – auch nicht, wenn die Mitglieder der Kopie nicht lesbar sind', async () => {
    const quelle = await neu();
    mitglieder.set(quelle, [dabei(5, LEITER)]);
    await aendereEinstellungen(quelle, (e) => ({ ...e, loeschfristMonate: 7 }));
    expect(leitungIn(quelle)).toEqual([5]);
    // Die Kopie bekommt die nächste Nummer – ihre Mitglieder sind (wie bei einem Aussetzer) nicht lesbar.
    mitglieder.set(naechste, 502);
    const kopie = await kopiereVeranstaltung(quelle, 'Essen 2027');
    expect('leitung' in einstellungenLesen(gruppen.get(kopie)!.note)!).toBe(false);
    expect(leitungIn(quelle)).toEqual([5]);
  });

  it('Kopieren: die Kopie bekommt IHRE Leitung', async () => {
    const quelle = await neu();
    mitglieder.set(quelle, [dabei(5, LEITER)]);
    await aendereEinstellungen(quelle, (e) => ({ ...e, loeschfristMonate: 7 }));
    mitglieder.set(naechste, [dabei(8, LEITER)]);
    const kopie = await kopiereVeranstaltung(quelle, 'Essen 2027');
    expect(leitungIn(kopie)).toEqual([8]);
  });

  it('eine Vorlage nimmt sie nicht mit', async () => {
    const id = await neu();
    mitglieder.set(id, [dabei(5, LEITER)]);
    await aendereEinstellungen(id, (e) => ({ ...e, loeschfristMonate: 7 }));
    expect(leitungIn(id)).toEqual([5]);
    expect('leitung' in alsVorlage(einstellungenLesen(gruppen.get(id)!.note)!)).toBe(false);
  });

  it('Freigeben (anmeldenVorbereiten): nach der Wahl der Leitung stehen ihre Nummern in den Einstellungen', async () => {
    const id = await neu();
    expect(leitungIn(id)).toBeUndefined();
    await anmeldenVorbereiten(id, [1, 4], { statusId: 2, campusId: 0, departmentId: 1 });
    expect(leitungIn(id)).toEqual([1, 4]);
  });
});

describe('„Für wen?“ (L3)', () => {
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });

  it('speichern: flach im PATCH, nachgelesen – kopfVon zeigt es danach', async () => {
    const id = await neu();
    expect((await kopfVon(id)).fuerWen).toEqual({ zielgruppeId: null, altersgruppeIds: [] });
    await speichereFuerWen(id, { zielgruppeId: 3, altersgruppeIds: [1, 4] });
    expect(gruppen.get(id)!.fuerWen).toEqual({ targetGroupId: 3, ageGroupIds: [1, 4] });
    expect((await kopfVon(id)).fuerWen).toEqual({ zielgruppeId: 3, altersgruppeIds: [1, 4] });
    // Zurück auf „für alle“.
    await speichereFuerWen(id, { zielgruppeId: null, altersgruppeIds: [] });
    expect((await kopfVon(id)).fuerWen).toEqual({ zielgruppeId: null, altersgruppeIds: [] });
  });

  it('übernimmt ChurchTools es nicht (200, aber nichts gespeichert), steht „nicht übernommen“ da', async () => {
    const id = await neu();
    schlucken.add('FUERWEN');
    await expect(
      speichereFuerWen(id, { zielgruppeId: 3, altersgruppeIds: [] }),
    ).rejects.toBeInstanceOf(NichtUebernommen);
  });

  it('403 (Leitung ohne Gruppenrecht): eine verständliche Meldung, nichts geändert', async () => {
    const id = await neu();
    schlucken.add('FUERWEN403');
    const e = await speichereFuerWen(id, { zielgruppeId: 3, altersgruppeIds: [] }).catch(
      (x: unknown) => x,
    );
    expect(e).toMatchObject({ status: 403 });
    expect((e as Error).message).toContain('in ChurchTools bearbeiten darf');
    expect(gruppen.get(id)!.fuerWen).toBeUndefined();
  });

  it('Rückgängig: wiederherstellen schreibt „Für wen?“ nur zurück, wenn es sich unterscheidet', async () => {
    const id = await neu();
    const vorher = {
      name: 'Essen',
      statusId: gruppen.get(id)!.status,
      einstellungen: await einstellungenVon(id),
      anmeldung: await anmeldungVon(id),
      fuerWen: { zielgruppeId: null, altersgruppeIds: [] as number[] },
    };
    await speichereFuerWen(id, { zielgruppeId: 3, altersgruppeIds: [1] });
    await wiederherstellen(id, vorher);
    expect((await kopfVon(id)).fuerWen).toEqual({ zielgruppeId: null, altersgruppeIds: [] });
    // Unverändert: kein weiterer PATCH (eine Leitung ohne Recht bekäme sonst grundlos ein 403).
    const davor = aufrufe.filter((a) => a === `PATCH /groups/${id}`).length;
    await wiederherstellen(id, vorher);
    expect(aufrufe.filter((a) => a === `PATCH /groups/${id}`).length).toBe(davor);
  });

  it('Stammdaten: Zielgruppen und Altersgruppen (Zeilen ohne Nummer fallen weg)', async () => {
    expect(await ladeFuerWenStammdaten()).toEqual({
      zielgruppen: [
        { id: 2, name: 'men', nameTranslated: 'Männer' },
        { id: 3, name: 'women', nameTranslated: 'Frauen' },
      ],
      altersgruppen: [{ id: 1, name: '0-12', start: 0, end: 12 }],
    });
  });

  it('Stammdaten: 403 = nicht lesbar (null); ein anderer Fehler wirft – nie „es gibt keine“', async () => {
    stammdatenStatus = 403;
    expect(await ladeFuerWenStammdaten()).toBeNull();
    for (const st of [404, 502]) {
      stammdatenStatus = st;
      await expect(ladeFuerWenStammdaten()).rejects.toMatchObject({ status: st });
    }
  });
});

/**
 * **E129 – eigene Ansichten in der Ablage der Erweiterung, nicht in der Beschreibung** (die ist ohne Anmeldung lesbar).
 * Gegen die echten Wege (`einstellungenVon`, `aendereEinstellungen`, Kopie, Vorlage, Löschen) und den nachgestellten Speicher.
 */
describe('Ansichten in der Ablage (E129)', () => {
  const KUECHE: EigeneAnsicht = {
    id: 'kueche',
    name: 'Küchenteam',
    filter: [{ spalte: 'betrag', ab: 10, bis: null }],
  };
  const MUELLER: EigeneAnsicht = {
    id: 'mueller',
    name: 'Familie',
    filter: [{ spalte: 'name', text: 'enthaelt', suche: 'Müller' }],
  };
  const neu = () => legeVeranstaltungAn({ name: 'Essen', teamId: 7, artId: 5, vorlage: 'einfach' });
  /** Eine Veranstaltung von vor E129: die Ansichten stehen noch in der Beschreibung. */
  async function alteVeranstaltung(ansichten: EigeneAnsicht[] = [MUELLER]) {
    const id = await neu();
    const g = gruppen.get(id)!;
    g.note = einstellungenAlsText({ ...einstellungenLesen(g.note)!, ansichten });
    return id;
  }
  const inBeschreibung = (id: number) => einstellungenLesen(gruppen.get(id)!.note)?.ansichten;
  /** Was die Ablage für diese Veranstaltung hält (`undefined` = kein Wert). */
  const inAblage = (id: number) => {
    const w = ablage.werte.find(
      (x) => (JSON.parse(x.value) as { art?: string }).art === `anmeldungen-ansichten-${id}`,
    );
    return w
      ? (JSON.parse(w.value) as { inhalt: { ansichten: EigeneAnsicht[] } }).inhalt.ansichten
      : undefined;
  };
  const kontaktAendern = (id: number) =>
    aendereEinstellungen(id, (x) => ({ ...x, kontakt: 'info@beispiel.de' }));

  it('eine neue Ansicht landet in der Ablage, nicht in der Beschreibung – und wird von dort gelesen', async () => {
    const id = await neu();
    await aendereEinstellungen(id, (x) => ({ ...x, ansichten: [MUELLER] }));
    expect(inAblage(id)).toEqual([MUELLER]);
    expect(inBeschreibung(id)).toBeUndefined();
    expect(gruppen.get(id)!.note).not.toContain('Müller');
    expect((await einstellungenVon(id)).ansichten).toEqual([MUELLER]);
  });

  it('alte Ansichten in der Beschreibung werden weiter gelesen, solange die Ablage keinen Wert hat', async () => {
    const id = await alteVeranstaltung();
    expect((await einstellungenVon(id)).ansichten).toEqual([MUELLER]);
  });

  it('Umzug beim nächsten Speichern (auch einem fremden): erst in die Ablage, nachgelesen – dann aus der Beschreibung', async () => {
    const id = await alteVeranstaltung();
    await kontaktAendern(id);
    expect(inAblage(id)).toEqual([MUELLER]);
    expect(inBeschreibung(id)).toBeUndefined();
    expect((await einstellungenVon(id)).kontakt).toBe('info@beispiel.de');
    expect((await einstellungenVon(id)).ansichten).toEqual([MUELLER]);
  });

  it.each([
    [
      'ChurchTools antwortet beim Schreiben nicht (503)',
      () => (ablage.scheitert = { methode: 'POST', status: 503 }),
    ],
    ['ChurchTools sagt OK und speichert nichts', () => (ablage.verschlucken = true)],
    ['die Ablage ist noch nicht eingerichtet', () => (ablage.kategorien = [])],
  ])(
    'Umzug klappt nicht (%s) → die Ansichten bleiben in der Beschreibung, das Speichern geht durch',
    async (_, stoeren) => {
      const id = await alteVeranstaltung();
      stoeren();
      await kontaktAendern(id);
      expect(inBeschreibung(id)).toEqual([MUELLER]);
      expect(einstellungenLesen(gruppen.get(id)!.note)?.kontakt).toBe('info@beispiel.de');
      expect(inAblage(id)).toBeUndefined();
    },
  );

  it('Umbenennen (liest die Beschreibung direkt) – antwortet ChurchTools beim Modul nicht, geht es trotzdem durch', async () => {
    const id = await alteVeranstaltung();
    ablage.moduleFehler = 503;
    await umbenennen(id, 'Gemeindeessen');
    const e = einstellungenLesen(gruppen.get(id)!.note)!;
    expect(e.bezahlung.zweck).toContain('Gemeindeessen');
    expect(e.ansichten).toEqual([MUELLER]);
  });

  it('Drosselung beim Umzug (429) → ChurchTools bremst alles: Speichern scheitert, die Ansichten bleiben in der Beschreibung', async () => {
    const id = await alteVeranstaltung();
    const vorher = gruppen.get(id)!.note;
    ablage.scheitert = { methode: 'POST', status: 429 };
    await expect(kontaktAendern(id)).rejects.toBeInstanceOf(ApiError);
    expect(gruppen.get(id)!.note).toBe(vorher);
    expect(inBeschreibung(id)).toEqual([MUELLER]);
  });

  it('ein gespeicherter Wert gilt – auch leer: alte Ansichten aus der Beschreibung kommen nicht zurück', async () => {
    const id = await alteVeranstaltung();
    await aendereEinstellungen(id, (x) => ({ ...x, ansichten: [] }));
    expect(inAblage(id)).toEqual([]);
    expect(inBeschreibung(id)).toBeUndefined();
    // Selbst wenn die Beschreibung sie (z. B. aus einem älteren Stand) wieder trüge: Die Ablage gilt.
    const g = gruppen.get(id)!;
    g.note = einstellungenAlsText({ ...einstellungenLesen(g.note)!, ansichten: [MUELLER] });
    expect((await einstellungenVon(id)).ansichten).toEqual([]);
    // … und das nächste fremde Speichern nimmt sie heraus, ohne die Ablage zu überschreiben.
    await kontaktAendern(id);
    expect(inBeschreibung(id)).toBeUndefined();
    expect(inAblage(id)).toEqual([]);
  });

  it('Lesen der Ablage scheitert vorübergehend → `einstellungenVon` wirft (nie „keine Ansichten“), nichts wird geschrieben', async () => {
    const id = await neu();
    await aendereEinstellungen(id, (x) => ({ ...x, ansichten: [MUELLER] }));
    ablage.scheitert = { methode: 'GET', status: 503 };
    const vorher = gruppen.get(id)!.note;
    await expect(einstellungenVon(id)).rejects.toBeInstanceOf(ApiError);
    await expect(kontaktAendern(id)).rejects.toBeInstanceOf(ApiError);
    expect(gruppen.get(id)!.note).toBe(vorher);
    ablage.scheitert = null;
    expect(inAblage(id)).toEqual([MUELLER]);
  });

  it('eine geänderte Ansicht, die nicht in die Ablage kommt, wirft – und landet NIE in der Beschreibung', async () => {
    const id = await neu();
    const vorher = gruppen.get(id)!.note;
    ablage.scheitert = { methode: 'POST', status: 503 };
    await expect(
      aendereEinstellungen(id, (x) => ({ ...x, ansichten: [MUELLER] })),
    ).rejects.toBeInstanceOf(ApiError);
    expect(gruppen.get(id)!.note).toBe(vorher);
    ablage.scheitert = null;
    ablage.kategorien = [];
    await expect(
      aendereEinstellungen(id, (x) => ({ ...x, ansichten: [MUELLER] })),
    ).rejects.toMatchObject({ status: 403 });
    expect(gruppen.get(id)!.note).toBe(vorher);
  });

  it('Reparieren aus einer älteren Sicherung überschreibt die Ablage nicht – die alten Ansichten gelten nur als Umzug', async () => {
    const id = await alteVeranstaltung();
    // Ablage noch nicht eingerichtet: Die Sicherung bekommt die alten Ansichten mit (wie vor E129).
    ablage.kategorien = [];
    await kontaktAendern(id);
    const alteSicherung = structuredClone(gruppen.get(id)!.felder);
    expect(sicherungLesen(gruppen.get(id)!.felder.map((f) => f.note))?.ansichten).toEqual([
      MUELLER,
    ]);
    ablage.kategorien = [{ id: ANSICHTEN_KAT, shorty: 'anmeldungen-ansichten' }];
    await aendereEinstellungen(id, (x) => ({ ...x, ansichten: [KUECHE] }));
    // Die Sicherung steht (z. B. nach einem Aussetzer) noch auf dem alten Stand; jemand bearbeitet die Beschreibung in CT.
    gruppen.get(id)!.felder = alteSicherung;
    gruppen.get(id)!.note = 'Treffpunkt ist der Parkplatz.';
    expect((await einstellungenVon(id)).ansichten).toEqual([KUECHE]);
    expect(inAblage(id)).toEqual([KUECHE]);
    expect(inBeschreibung(id)).toBeUndefined();
  });

  it('jede Veranstaltung hat ihren eigenen Wert', async () => {
    const a = await neu();
    const b = await neu();
    await aendereEinstellungen(a, (x) => ({ ...x, ansichten: [KUECHE] }));
    await aendereEinstellungen(b, (x) => ({ ...x, ansichten: [MUELLER] }));
    expect((await einstellungenVon(a)).ansichten).toEqual([KUECHE]);
    expect((await einstellungenVon(b)).ansichten).toEqual([MUELLER]);
  });

  it('eine eigene Vorlage mit Ansichten → die neue Veranstaltung hat sie in der Ablage, nicht in der Beschreibung', async () => {
    const id = await legeVeranstaltungAn({
      name: 'Freizeit',
      teamId: 7,
      artId: 5,
      vorlage: { ...neueEinstellungen('einfach'), ansichten: [KUECHE] },
    });
    expect(inBeschreibung(id)).toBeUndefined();
    expect(inAblage(id)).toEqual([KUECHE]);
  });

  it('kopiert von einer Veranstaltung, deren Ansichten noch in der Beschreibung stehen → die Kopie zieht sie um', async () => {
    const quelle = await alteVeranstaltung([KUECHE]);
    const kopie = await kopiereVeranstaltung(quelle, 'Essen 2027');
    expect(inBeschreibung(kopie)).toBeUndefined();
    expect(inAblage(kopie)).toEqual([KUECHE]);
  });

  it('endgültig gelöscht → die Einteilung ist weg, auch wenn die Ansichten scheitern – und umgekehrt', async () => {
    const einteilung = (id: number) =>
      ablage.werte.filter((w) => w.value.includes(`"anmeldungen-einteilung-${id}"`)).length;
    const beides = async () => {
      const id = await neu();
      await aendereEinstellungen(id, (x) => ({ ...x, ansichten: [MUELLER] }));
      ablage.werte.push({
        id: ablage.naechster++,
        dataCategoryId: ANSICHTEN_KAT,
        value: JSON.stringify({
          art: `anmeldungen-einteilung-${id}`,
          fassung: 1,
          version: 1,
          inhalt: { einteilungen: [] },
        }),
      });
      return id;
    };
    /** Nur das Löschen des Werts mit dieser Art scheitert. */
    const scheitertBei = (art: string) => {
      const echt = vi.mocked(globalThis.fetch).getMockImplementation()!;
      vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
        const nr = Number(/customdatavalues\/(\d+)$/.exec(new URL(String(input)).pathname)?.[1]);
        return init?.method === 'DELETE' &&
          ablage.werte.find((w) => w.id === nr)?.value.includes(art)
          ? new Response('{}', { status: 503 })
          : echt(input, init);
      });
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const eins = await beides();
    await loeschenEndgueltig(eins);
    expect([einteilung(eins), inAblage(eins)]).toEqual([0, undefined]);

    const zwei = await beides();
    scheitertBei('anmeldungen-ansichten-');
    await loeschenEndgueltig(zwei);
    expect([einteilung(zwei), inAblage(zwei)]).toEqual([0, [MUELLER]]);

    ct();
    const drei = await beides();
    scheitertBei('anmeldungen-einteilung-');
    await loeschenEndgueltig(drei);
    expect([einteilung(drei), inAblage(drei)]).toEqual([1, undefined]);
    expect(warn).toHaveBeenCalledWith(
      'Einteilung der gelöschten Veranstaltung nicht entfernt.',
      expect.anything(),
    );
    warn.mockRestore();
  });

  it('endgültig gelöscht → auch die Ansichten sind weg; scheitert das, bleibt das Löschen trotzdem gültig', async () => {
    const id = await neu();
    await aendereEinstellungen(id, (x) => ({ ...x, ansichten: [MUELLER] }));
    await loeschenEndgueltig(id);
    expect(inAblage(id)).toBeUndefined();
    const zwei = await neu();
    await aendereEinstellungen(zwei, (x) => ({ ...x, ansichten: [MUELLER] }));
    ablage.scheitert = { methode: 'DELETE', status: 503 };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await loeschenEndgueltig(zwei);
    expect(gruppen.has(zwei)).toBe(false);
    expect(warn).toHaveBeenCalledWith(
      'Ansichten der gelöschten Veranstaltung nicht entfernt.',
      expect.anything(),
    );
    warn.mockRestore();
  });
});
