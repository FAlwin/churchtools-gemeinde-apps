import { gemeindeZeitzone, tagAusIso, uhrText } from '@shared/ct/zeit';
import { tagPunkt } from '@shared/ct/datum';

/**
 * **„Aus CSV einlesen“ in der Demo** (Z4, nur zum Entwickeln). Gewählt mit `?csv=` neben `?demo`; unten rechts liegen dann zwei
 * Beispieldateien zum Herunterladen, passend zu den Demo-Terminen:
 *
 * - `alles` – jedes Schreiben klappt.
 * - `recht` – das Recht „Abwesenheiten verwalten“ fehlt.
 * - `fehler` – die Abwesenheit von Anna Klassen lehnt ChurchTools ab (403), auf die von Spike Musiker antwortet es nicht (503).
 *
 * „Licht“ heißt hier „Klavier“ und gehört zur Musik: So gibt es zwei Kim Test in verschiedenen Diensten (unterscheidbar) und
 * zwei Toni Muster im selben (nicht unterscheidbar).
 */
const ART = new URLSearchParams(window.location.search).get('csv');

interface DemoTermin {
  id: number;
  name: string;
  startDate: string;
}
interface Eintrag {
  id: number;
  personId: number;
  [feld: string]: unknown;
}
type Antwort = { status: number; data?: unknown; message?: string } | null;
type Mitglieder = (...p: [number, string][]) => { data: unknown[] };

function beispiele(termine: readonly DemoTermin[]): [string, string][] {
  const zone = gemeindeZeitzone();
  const teile = (id: number) => {
    const t = termine.find((x) => x.id === id)!;
    return {
      tag: tagPunkt(tagAusIso(t.startDate, zone)),
      uhr: uhrText(t.startDate, zone),
      name: t.name,
    };
  };
  const kopf = (id: number) => Object.values(teile(id)).join(' ');
  const t105 = teile(105);
  const jeTermin = [
    [
      'Name',
      kopf(101),
      kopf(102),
      kopf(103),
      kopf(104),
      `${t105.tag} 12:00 Mittagsgebet`,
      'Bemerkung',
    ],
    ['Alwin Friesen', 'Ja', 'Vielleicht', 'Ja', 'Ja', 'Ja', 'Beispiel'],
    ['Spike Musiker', 'Kann nicht', 'Ja', 'weiß nicht', '', 'Ja', ''],
    ['Anna Klassen', 'Ja', 'Ja', 'Kann nicht', '', '', ''],
    ['Clara Dyck', 'Vielleicht', 'Ja', 'Ja', '', '', ''],
    ['Kim Test', 'Ja', '', '', '', '', ''],
    ['Kim Test', 'Vielleicht', '', '', '', '', ''],
    ['Toni Muster', 'Ja', '', '', '', '', ''],
    ['Anna K.', 'Ja', '', '', '', '', ''],
  ];
  const t101 = teile(101);
  const spaltenUnklar = [
    ['Wer', 'Wann', 'Um', 'Was'],
    ['Anna Klassen', t101.tag, t101.uhr, 'Vielleicht'],
    ['Clara Dyck', t101.tag, t101.uhr, 'Ja'],
  ];
  const text = (z: string[][]) => z.map((x) => x.join(';')).join('\r\n');
  return [
    ['antworten-beispiel.csv', text(jeTermin)],
    ['spalten-unklar.csv', text(spaltenUnklar)],
  ];
}

/** Ändert `antworten` (Mitglieder, Dienste, Recht) und liefert die Antworten auf Abwesenheiten – `null` ohne `?csv=`. */
export function csvImportDemo(
  antworten: Record<string, unknown>,
  termine: readonly DemoTermin[],
  mitglieder: Mitglieder,
): (methode: string, url: URL, rumpf: unknown) => Promise<Response | null> {
  if (ART === null) return () => Promise.resolve(null);
  const daten = <T>(pfad: string) => (antworten[pfad] as { data: T }).data;
  daten<unknown[]>('/api/groups/9/members').push(
    ...mitglieder([61, 'Kim Test'], [63, 'Toni Muster'], [64, 'Toni Muster']).data,
  );
  antworten['/api/groups/10/members'] = mitglieder([62, 'Kim Test']);
  antworten['/api/groups/10/absences'] = { data: [] };
  const sehen = { churchservice: { '+view absence': true } };
  daten<Record<string, unknown>>('/api/permissions/internal/groups')['10'] = sehen;
  const licht = daten<Record<string, unknown>[]>('/api/services').find((d) => d.id === 7);
  Object.assign(licht!, { name: 'Klavier', serviceGroupId: 4, groupIds: [10] });
  const global = daten<Record<string, unknown>>('/api/permissions/global');
  global.churchservice = {
    ...(global.churchservice as object),
    'manage absent': ART !== 'recht',
  };

  const leiste = document.createElement('div');
  leiste.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:1;display:grid;gap:4px;font:12px sans-serif'; // prettier-ignore
  for (const [name, text] of beispiele(termine)) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv' }));
    a.download = name;
    a.textContent = `Demo: ${name}`;
    leiste.append(a);
  }
  document.body.append(leiste);

  const angelegt: Eintrag[] = [];
  const anfrage = (methode: string, url: URL, rumpf: unknown): Antwort => {
    const gruppe = /^\/api\/groups\/(\d+)\/absences$/.exec(url.pathname)?.[1];
    if (gruppe && methode === 'GET') {
      const da = (antworten[url.pathname] as { data: unknown[] } | undefined)?.data ?? [];
      const dabei = daten<{ personId: number }[]>(`/api/groups/${gruppe}/members`);
      return {
        status: 200,
        data: [...da, ...angelegt.filter((a) => dabei.some((m) => m.personId === a.personId))],
      };
    }
    const m = /^\/api\/persons\/(\d+)\/absences(?:\/(\d+))?$/.exec(url.pathname);
    if (!m) return null;
    const personId = Number(m[1]);
    const eigene = angelegt.filter((a) => a.personId === personId);
    if (methode === 'GET' && m[2]) {
      const e = eigene.find((a) => a.id === Number(m[2]));
      return e ? { status: 200, data: e } : null;
    }
    if (methode === 'GET') {
      // Dieselben wie in den Gruppen – der Import liest je Person, die Vorschau je Gruppe.
      const fest = ['7', '9'].flatMap((g) =>
        daten<{ person: { domainIdentifier: string } }[]>(`/api/groups/${g}/absences`).filter(
          (x) => Number(x.person.domainIdentifier) === personId,
        ),
      );
      return { status: 200, data: [...fest, ...eigene] };
    }
    if (methode !== 'POST') return null;
    if (ART === 'fehler' && personId === 46) return { status: 403, message: 'Keine Berechtigung' };
    if (ART === 'fehler' && personId === 19) return { status: 503 };
    const r = rumpf as Record<string, string | null | undefined>;
    const tag = (feld: string, zeit: string) =>
      r[feld] ?? tagAusIso(r[zeit] ?? '', gemeindeZeitzone());
    const neu: Eintrag = {
      id: 700 + angelegt.length,
      personId,
      person: { title: '', domainIdentifier: String(personId) },
      absenceReason: { id: Number(r.absenceReasonId), name: 'absent.reason.absence', nameTranslated: 'Abwesend' }, // prettier-ignore
      comment: r.comment ?? '',
      startDate: tag('startDate', 'startTime'),
      endDate: tag('endDate', 'endTime'),
      startTime: r.startTime ?? null,
      endTime: r.endTime ?? null,
    };
    angelegt.push(neu);
    return { status: 201, data: neu };
  };
  return async (methode, url, rumpf) => {
    const r = anfrage(methode, url, rumpf);
    if (!r) return null;
    // Langsam genug, um den Fortschritt zu sehen.
    if (methode === 'POST') await new Promise((f) => setTimeout(f, 1500));
    const { status, ...inhalt } = r;
    return new Response(JSON.stringify(inhalt), { status });
  };
}
