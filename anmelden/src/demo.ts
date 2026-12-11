/**
 * **Nur zum Entwickeln** (`npm run dev -w anmelden`, dann `http://localhost:5195/ccm/anmelden/?demo`): spielt die
 * ChurchTools-Antworten nach, in der Form, die an der Test-Instanz gemessen wurde (Messung L1, 11.12.2026), damit die
 * Seite ohne Instanz zu sehen ist. Wird nie mitgebaut (`main.tsx`). Alle Namen sind erfunden. Fälle:
 *  - `?demo` – Anna Muster (angemeldet), darf Ben und Lia mit anmelden; vier Veranstaltungen: Frauentreff,
 *    Kindertag (Ben „angemeldet“), Gemeindefreizeit (Lia „angefragt“), Lobpreisabend – dazu eine offene Gruppe, die NICHT
 *    zu den Anmeldungen gehört (Hauskreis: steht in `/groups`, aber ohne unsere Einstellungen – sie darf nicht erscheinen).
 *  - `?demo=leer` – nichts offen: „Gerade ist nichts offen …“.
 *  - `?demo=fehler` – ChurchTools antwortet nicht (502): Meldung mit „Erneut versuchen“ (ein neuer Versuch scheitert
 *    in der Demo wieder).
 * Die Beschreibungen entstehen mit `einstellungenAlsText` – wie im Betrieb.
 */
import { einstellungenAlsText } from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';

/** Ein Tag relativ zu heute, damit die Demo nie veraltet. */
function tag(abHeute: number, uhr: string): string {
  const d = new Date(Date.now() + abHeute * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${uhr}`;
}

const beschreibung = (beginn: string, ende: string | null, ort: string) =>
  einstellungenAlsText({
    ...neueEinstellungen('einfach'),
    termin: { beginn, ende, ort, terminId: null },
  });

type Stand = 'IN_GROUP' | 'REQUESTED' | 'NOT_CLICKED';

const PERSONEN = [
  { id: 201, vorname: 'Anna', name: 'Anna Muster' },
  { id: 202, vorname: 'Ben', name: 'Ben Muster' },
  { id: 203, vorname: 'Lia', name: 'Lia Muster' },
];

const signUpPersons = (staende: [Stand, Stand, Stand]) =>
  PERSONEN.map((p, i) => ({
    person: {
      title: p.name,
      domainType: 'person',
      domainIdentifier: String(p.id),
      domainAttributes: { firstName: p.vorname },
    },
    status: staende[i],
  }));

interface DemoGruppe {
  id: number;
  name: string;
  note: string | null;
  staende: [Stand, Stand, Stand];
}

const GRUPPEN: DemoGruppe[] = [
  {
    id: 601,
    name: 'Frauentreff',
    note: beschreibung(tag(9, '19:00'), null, 'Gemeindehaus'),
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'],
  },
  {
    id: 602,
    name: 'Kindertag',
    note: beschreibung(tag(16, '10:00'), tag(16, '16:00'), 'Spielplatz am Bach, Donrath'),
    staende: ['NOT_CLICKED', 'IN_GROUP', 'NOT_CLICKED'],
  },
  {
    id: 603,
    name: 'Gemeindefreizeit',
    note: beschreibung(tag(60, '17:00'), tag(62, '14:00'), 'Freizeitheim Eifelblick'),
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'REQUESTED'],
  },
  {
    id: 604,
    name: 'Lobpreisabend',
    note: beschreibung(tag(23, '19:30'), null, 'Kirche'),
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'],
  },
  // Offen für Mitglieder, aber keine Anmeldung der Erweiterung: kein Etikett, kein Eintrag in der Liste.
  {
    id: 650,
    name: 'Hauskreis Nord',
    note: 'Wir treffen uns montags.',
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'],
  },
];

export function demoStarten(fall: string): void {
  // ChurchTools gibt der Erweiterung einen Behälter mit fester Höhe (gemessen 07.10.2026); auf der nackten
  // Entwicklerseite übernimmt das `body`, sonst hätte die App die Höhe 0.
  document.body.style.cssText = 'margin: 0; height: 100vh;';

  const antwort = (daten: unknown, status = 200) =>
    Promise.resolve(
      new Response(JSON.stringify({ data: daten }), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

  window.fetch = (input) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const pfad = url.pathname.replace(/^.*\/api/, '');
    if (pfad === '/csrftoken') return antwort('demo-csrf');
    if (pfad === '/whoami') return antwort({ id: 201, firstName: 'Anna', lastName: 'Muster' });
    if (pfad === '/groups') {
      if (fall === 'fehler') return antwort(null, 502);
      if (fall === 'leer') return antwort([]);
      return antwort(GRUPPEN.map((g) => ({ id: g.id, name: g.name })));
    }
    const gruppe = /^\/publicgroups\/(\d+)$/.exec(pfad);
    if (gruppe) {
      const g = GRUPPEN.find((x) => x.id === Number(gruppe[1]));
      if (!g) return antwort(null, 404);
      return antwort({
        id: g.id,
        name: g.name,
        information: { note: g.note },
        canSignUp: true,
        signUpPersons: signUpPersons(g.staende),
      });
    }
    return antwort(null, 404);
  };
}
