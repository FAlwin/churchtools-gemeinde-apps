/**
 * **Nur zum Entwickeln** (`npm run dev -w anmelden`, dann `http://localhost:5195/ccm/anmelden/?demo`): spielt die
 * ChurchTools-Antworten nach, in der Form, die an der Test-Instanz gemessen wurde (Messung L1, 11.12.2026), damit die
 * Seite ohne Instanz zu sehen ist. Wird nie mitgebaut (`main.tsx`). Alle Namen sind erfunden. Fälle:
 *  - `?demo` – Anna Muster (angemeldet), darf Ben und Lia mit anmelden; fünf Veranstaltungen: Frauentreff (nur Frauen),
 *    Kindertag (Altersgruppe 0–12, Ben „angemeldet“), Gemeindefreizeit (Lia „angefragt“), Lobpreisabend (Anna ist Leitung: „Leitung“ statt „angemeldet“), Männerfrühstück (passt zu niemandem: liegt zugeklappt unter „Weitere offene Veranstaltungen“) – dazu eine offene Gruppe, die NICHT
 *    zu den Anmeldungen gehört (Hauskreis: steht in `/groups`, aber ohne unsere Einstellungen – sie darf nicht erscheinen).
 *  - `?demo=leer` – nichts offen: „Gerade ist nichts offen …“.
 *  - `?demo=fehler` – ChurchTools antwortet nicht (502): Meldung mit „Erneut versuchen“ (ein neuer Versuch scheitert
 *    in der Demo wieder).
 *  - `?demo=anfragen` / `?demo=anfragen-nein` (H3) – in allen Veranstaltungen bestätigt die Leitung jede Anmeldung: Eine
 *    Anfrage hält ihren Platz (ja) oder nicht (nein). Wo keine Grenze steht, sind es 40 Plätze, 38 belegt.
 * Die Beschreibungen entstehen mit `einstellungenAlsText` – wie im Betrieb.
 *
 * **L2 – Anmelden im Fenster:** Die Veranstaltungen haben Fragen und Preise, damit das Fenster durchzuspielbar ist:
 * Kindertag mit „Weitere Personen“ und 6 € je Person, die Gemeindefreizeit ist voll (Warteliste, 90 €), die übrigen
 * kosten nichts. **Abgeschickt wird in der Demo nichts**: Der Sender ist ausgetauscht (`senderSetzen`) und meldet nach
 * einem Moment „angemeldet“ bzw. „Warteliste“ zurück – die Antworten `token`/`form`/`signup` gibt es nicht.
 */
import { einstellungenAlsText, type OeffentlicheEinstellungen } from '@shared/anmeldung/formular';
import { platzPlan, platzStandAus } from '@shared/anmeldung/oeffentlich';
import { personenNamen, type Abgeschickt } from '@shared/anmeldung/senden';
import { mitKasten } from '@shared/anmeldung/teilnehmende';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { senderSetzen, type Auftrag } from './senden';

/** Ein Tag relativ zu heute, damit die Demo nie veraltet. */
function tag(abHeute: number, uhr: string): string {
  const d = new Date(Date.now() + abHeute * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${uhr}`;
}

const beschreibung = (
  beginn: string,
  ende: string | null,
  ort: string,
  aendern: (e: OeffentlicheEinstellungen) => OeffentlicheEinstellungen = (e) => e,
) =>
  einstellungenAlsText(
    aendern({
      ...neueEinstellungen('einfach'),
      termin: { beginn, ende, ort, terminId: null },
      // Wie im Betrieb (L2b): „Anmeldungen“ schreibt die Adresse beim Speichern in die Veranstaltung.
      formularAdresse: 'https://anmeldung.beispiel.example/',
    }),
  );

/** Mit „Weitere Personen“ und einem festen Preis je Person (Cent). */
const mitPreis =
  (cent: number) =>
  (e: OeffentlicheEinstellungen): OeffentlicheEinstellungen => ({
    ...mitKasten(e, 'weitere'),
    preis: {
      ...e.preis,
      grundpreis: { art: 'fest', betragCent: cent, gilt: 'person', auswahlName: '', optionen: [] },
    },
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
    // ChurchTools nennt Geburtstag und Geschlecht, wo es sie kennt (L2b, L3) – bei Ben beides, bei Lia nur das
    // Geschlecht; Anna steht im Profil (`/whoami`).
    ...(p.id === 202 ? { formData: { birthday: '2015-06-02', sexId: 1 } } : {}),
    ...(p.id === 203 ? { formData: { sexId: 2 } } : {}),
  }));

interface DemoGruppe {
  id: number;
  name: string;
  note: string | null;
  staende: [Stand, Stand, Stand];
  /** Plätze: Grenze und Belegung – fehlt: unbegrenzt. */
  plaetze?: { max: number; belegt: number };
  /** Zielgruppe und Altersgruppen, wie `/publicgroups` sie in `information` nennt (L3). */
  fuerWen?: { targetGroup?: unknown; ageGroups?: unknown };
}

const GRUPPEN: DemoGruppe[] = [
  {
    id: 601,
    name: 'Frauentreff',
    note: beschreibung(tag(9, '19:00'), null, 'Gemeindehaus'),
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'],
    // L3: Zielgruppe „Frauen“ – passt für Anna und Lia, Ben (Junge) nicht.
    fuerWen: { targetGroup: { id: 3, name: 'women', nameTranslated: 'Frauen' } },
  },
  {
    id: 602,
    name: 'Kindertag',
    note: beschreibung(
      tag(16, '10:00'),
      tag(16, '16:00'),
      'Spielplatz am Bach, Donrath',
      mitPreis(600),
    ),
    staende: ['NOT_CLICKED', 'IN_GROUP', 'NOT_CLICKED'],
    // L3: Altersgruppe 0–12 – Anna (im Fenster grau, nicht vorgewählt) passt nicht, Lia (Alter unbekannt) schon.
    fuerWen: { ageGroups: [{ id: 1, name: '0-12', start: 0, end: 12 }] },
  },
  {
    id: 603,
    name: 'Gemeindefreizeit',
    note: beschreibung(
      tag(60, '17:00'),
      tag(62, '14:00'),
      'Freizeitheim Eifelblick',
      mitPreis(9000),
    ),
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'REQUESTED'],
    plaetze: { max: 40, belegt: 40 },
  },
  {
    id: 604,
    name: 'Lobpreisabend',
    // R2-1: Anna leitet den Abend – ChurchTools zählt sie als „in der Gruppe“, die Liste sagt „Leitung“ statt „angemeldet“.
    note: beschreibung(tag(23, '19:30'), null, 'Kirche', (e) => ({ ...e, leitung: [201] })),
    staende: ['IN_GROUP', 'NOT_CLICKED', 'NOT_CLICKED'],
  },
  // L3: passt zu niemandem (Männer ab 18: Anna und Lia sind Frauen, Ben ist ein Kind) – steht zugeklappt unter „Weitere“.
  {
    id: 605,
    name: 'Männerfrühstück',
    note: beschreibung(tag(30, '08:30'), null, 'Gemeindehaus'),
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'],
    fuerWen: {
      targetGroup: { id: 2, name: 'men', nameTranslated: 'Männer' },
      ageGroups: [{ id: 4, name: '18+', start: 18, end: null }],
    },
  },
  // Offen für Mitglieder, aber keine Anmeldung der Erweiterung: kein Etikett, kein Eintrag in der Liste.
  {
    id: 650,
    name: 'Hauskreis Nord',
    note: 'Wir treffen uns montags.',
    staende: ['NOT_CLICKED', 'NOT_CLICKED', 'NOT_CLICKED'],
  },
];

/** Plätze und Anfragen einer Gruppe, wie `/publicgroups/{id}` sie meldet – je Fall der Demo. */
function plaetzeRoh(g: DemoGruppe | undefined, fall: string) {
  const anfragen = fall.startsWith('anfragen');
  const plaetze = g?.plaetze ?? (anfragen ? { max: 40, belegt: 38 } : undefined);
  return {
    maxMemberCount: plaetze?.max ?? null,
    currentMemberCount: plaetze?.belegt ?? null,
    allowWaitinglist: true,
    autoAccept: !anfragen,
    signUpCountsTowardsSeats: fall !== 'anfragen-nein',
  };
}

/** Der Sender der Demo: kein Netz – nach einem Moment hat jede gewählte Person einen Platz oder steht auf der Warteliste. */
const demoSenden =
  (fall: string) =>
  (a: Auftrag): Promise<Abgeschickt> => {
    const g = GRUPPEN.find((x) => x.id === a.gruppeId);
    const stand = platzStandAus(plaetzeRoh(g, fall));
    const plan = platzPlan(stand, a.antworten.personen.length);
    const namen = personenNamen(a.e, a.antworten);
    const reihe = a.nur ?? a.antworten.personen.map((_, i) => i);
    return new Promise((fertig) =>
      setTimeout(
        () =>
          fertig({
            mail: 'anna.muster@beispiel.example',
            personen: reihe.map((i) => ({
              index: i,
              name: namen[i],
              ergebnis:
                plan[i] !== 'platz' ? 'warteliste' : stand.anfrage ? 'angefragt' : 'angemeldet',
            })),
            ...(stand.anfrage ? { anfrage: true as const } : {}),
          }),
        600,
      ),
    );
  };

export function demoStarten(fall: string): void {
  senderSetzen(demoSenden(fall));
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
    if (pfad === '/whoami')
      return antwort({
        id: 201,
        firstName: 'Anna',
        lastName: 'Muster',
        email: 'anna.muster@beispiel.example',
        birthday: '1985-03-14',
        sexId: 2,
      });
    // `/info` liefert den Namen ohne `data`-Hülle.
    if (pfad === '/info')
      return Promise.resolve(Response.json({ siteName: 'Beispielgemeinde e. V.' }));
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
        information: { note: g.note, ...g.fuerWen },
        canSignUp: true,
        ...plaetzeRoh(g, fall),
        signUpPersons: signUpPersons(g.staende),
      });
    }
    return antwort(null, 404);
  };
}
