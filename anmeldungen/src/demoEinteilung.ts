/**
 * **Nur zum Entwickeln:** die Gruppeneinteilung (H4) mit erfundenen Personen – „Sommerlager“, 20 Teilnehmer und zwei in
 * der Leitung. `?demo=einteilung` (drei Gruppen, sieben eingeteilt), `einteilung-neu` (noch keine, dazu ein Textfeld
 * „Stamm“), `einteilung-stoss` (beim ersten Speichern einer Person hat jemand anderes sie inzwischen umgesetzt),
 * `einteilung-blockstoss` (beim ersten Speichern eines Blocks hat jemand anderes ihn anders zusammengelegt),
 * `einteilung-nur` (darf nur einteilen), `einteilung-viele` (60 Teilnehmer, acht Gruppen, 24 eingeteilt),
 * `einteilung-zwei` (dazu eine zweite Einteilung „Workshop“, alle eingeteilt), `einteilung-mitarbeiter` (Frage „Ich komme
 * als …“, fünf weitere Mitarbeiter, Gruppe „Küche“ nur für sie; ein Kind steht versehentlich darin).
 * In `einteilung`, `-blockstoss`, `-viele` und `-zwei` gehören drei zusammen, drei warten, zwei sind angefragt, eine Person hat
 * abgesagt. Alles gilt bis zum Neuladen.
 */
import { EMPFOHLEN } from '@shared/anmeldung/baukasten';
import {
  einstellungenAlsText,
  setzeGeburtsdatum,
  type Feld as FormularFeld,
} from '@shared/anmeldung/formular';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';
import { einteilungArt, standAus, wertAus } from '@shared/anmeldung/einteilungAblage';

const ID = 7700;
const FELD = 9100;
const TEXTFELD = 9101;
const ZWEITES = 9102;
const FRAGE = 9103;
const LEITUNG = 16;
const TEILNEHMER = 15;

const TEILNEHMER_NAMEN = [
  ['Mia', 'Berg'],
  ['Leon', 'Ernst'],
  ['Leon', 'Weber'],
  ['Emma', 'Koch'],
  ['Ben', 'Krause'],
  ['Lina', 'Vogel'],
  ['Paul', 'Frank'],
  ['Ida', 'Sommer'],
  ['Maximilian', 'Haas'],
  ['Lotte', 'Winter'],
  ['Jonas', 'Brandt'],
  ['Clara', 'Seidel'],
  ['Anton', 'Lorenz'],
  ['Frieda', 'Schulte'],
  ['Theo', 'Albrecht'],
  ['Greta', 'Peters'],
  ['Karl', 'Jung'],
  ['Marie', 'Hartmann'],
  ['Oskar', 'Simon'],
  ['Johanna-Sophie', 'Brinkmann-Oberländer'],
];
const LEITUNG_NAMEN = [
  ['David', 'Lang'],
  ['Anna', 'Fuchs'],
];
/** Angemeldet über das Formular, mit ihrer Antwort auf „Ich komme als …“. */
const MITARBEITER_NAMEN = [
  ['Miriam', 'Kern', 'Mitarbeiter'],
  ['Tobias', 'Mohr', 'Mitarbeiter'],
  ['Svenja', 'Roth', 'Mitarbeiter'],
  ['Heike', 'Stein', 'Küche'],
  ['Markus', 'Thiel', 'Küche'],
];
/** Die zwanzig und dazu vierzig neue: dieselben Vornamen mit anderen Nachnamen. */
const VIELE_NAMEN = [
  ...TEILNEHMER_NAMEN,
  ...[7, 12].flatMap((v) =>
    TEILNEHMER_NAMEN.map(([vor], i) => [
      vor,
      TEILNEHMER_NAMEN[(i + v) % TEILNEHMER_NAMEN.length][1],
    ]),
  ),
];
const WARTEND = [
  ['Finn', 'Arnold'],
  ['Enno', 'Busch'],
  ['Wiebke', 'Dietrich'],
];
const ANGEFRAGT = [
  ['Nele', 'Ott'],
  ['Klara', 'Pohl'],
];
const ABGESAGT = { id: 7090, vor: 'Mara', nach: 'Keller' };
/** Alle übrigen Vornamen sind Jungen und Männer. */
const WEIBLICH = new Set(
  'Mia Emma Lina Ida Lotte Clara Frieda Greta Marie Johanna-Sophie Anna Wiebke Nele Klara Mara Miriam Svenja Heike'.split(
    ' ',
  ),
);
const personId = (i: number) => 7001 + i;

const ICH_KOMME_ALS: FormularFeld = {
  id: 'als',
  art: 'eigen',
  typ: 'radio',
  frage: 'Ich komme als …',
  hilfe: '',
  zustand: 'pflicht',
  antworten: ['Teilnehmer', 'Mitarbeiter', 'Küche'],
};

interface Feld {
  id: number;
  name: string;
  fieldTypeCode: string;
  options?: { id: string; name: string }[];
}

export function einteilungDemo(
  fall: string,
  tag: (abHeute: number, uhr?: string) => string,
  utc: (lokal: string) => string,
) {
  if (!/^einteilung(-(neu|stoss|blockstoss|nur|viele|zwei|mitarbeiter))?$/.test(fall)) return null;
  const rand = /^einteilung(-(blockstoss|viele|zwei))?$/.test(fall);
  const viele = fall === 'einteilung-viele';
  const mitMa = fall === 'einteilung-mitarbeiter';
  const teilnehmer = viele ? VIELE_NAMEN : TEILNEHMER_NAMEN;
  const gruppenNamen = viele
    ? ['Adler', 'Biber', 'Füchse', 'Dachse', 'Eulen', 'Hirsche', 'Luchse', 'Otter']
    : ['Adler', 'Biber', 'Füchse', ...(mitMa ? ['Küche'] : [])];
  const eingeteilt = viele ? 24 : 7;
  const neu = fall === 'einteilung-neu';
  let nummer = 9200;
  const optionen = (namen: string[]) => namen.map((name) => ({ id: String(nummer++), name }));
  const felder: Feld[] = [
    neu
      ? { id: TEXTFELD, name: 'Stamm', fieldTypeCode: 'text' }
      : {
          id: FELD,
          name: 'Gruppe',
          fieldTypeCode: 'select',
          options: optionen(gruppenNamen),
        },
  ];
  const zweites: Feld | null =
    fall === 'einteilung-zwei'
      ? {
          id: ZWEITES,
          name: 'Workshop',
          fieldTypeCode: 'select',
          options: optionen(['Gitarre', 'Kochen', 'Sport', 'Basteln']),
        }
      : null;
  if (zweites) felder.push(zweites);
  const frage: Feld | null = mitMa
    ? {
        id: FRAGE,
        name: 'Ich komme als …',
        fieldTypeCode: 'radioselect',
        options: optionen(['Teilnehmer', 'Mitarbeiter', 'Küche']),
      }
    : null;
  if (frage) felder.push(frage);
  const mitglieder = [...teilnehmer, ...LEITUNG_NAMEN].map(([vor, nach], i) => {
    const wert = neu
      ? { id: TEXTFELD, value: ['Adler', 'Biber', 'Füchse'][i % 3] }
      : { id: FELD, value: i < eingeteilt ? felder[0].options![i % gruppenNamen.length].id : null };
    return {
      personId: personId(i),
      person: { domainAttributes: { firstName: vor, lastName: nach } },
      groupTypeRoleId: i < teilnehmer.length ? TEILNEHMER : LEITUNG,
      groupMemberStatus: 'active',
      memberStartDate: tag(-3).slice(0, 10),
      fields: [wert, ...(zweites ? [{ id: ZWEITES, value: zweites.options![i % 4].id }] : [])],
    };
  });
  if (frage) {
    const nr = (name: string) => frage.options!.find((o) => o.name === name)!.id;
    for (const m of mitglieder)
      if (m.groupTypeRoleId === TEILNEHMER) m.fields.push({ id: FRAGE, value: nr('Teilnehmer') });
    const gruppen = felder[0].options!;
    MITARBEITER_NAMEN.forEach(([vor, nach, als], i) =>
      mitglieder.push({
        personId: personId(mitglieder.length),
        person: { domainAttributes: { firstName: vor, lastName: nach } },
        groupTypeRoleId: TEILNEHMER,
        groupMemberStatus: 'active',
        memberStartDate: tag(-3).slice(0, 10),
        // Miriam bei Adler, Tobias bei Biber, Heike in der Küche.
        fields: [
          { id: FELD, value: [gruppen[0].id, gruppen[1].id, null, gruppen[3].id, null][i] },
          { id: FRAGE, value: nr(als) },
        ],
      }),
    );
  }
  if (rand)
    [...WARTEND, ...ANGEFRAGT].forEach(([vor, nach], i) => {
      const wartet = i < WARTEND.length;
      mitglieder.push({
        personId: personId(teilnehmer.length + LEITUNG_NAMEN.length + i),
        person: { domainAttributes: { firstName: vor, lastName: nach } },
        groupTypeRoleId: TEILNEHMER,
        groupMemberStatus: wartet ? 'waiting' : 'requested',
        memberStartDate: tag(-2).slice(0, 10),
        fields: [{ id: FELD, value: null }],
        ...(wartet ? { waitinglistPosition: i + 1 } : {}),
      });
    });
  let gestossen = false;

  const e = neueEinstellungen('freizeit');
  /** Der Baustein „Anrede“ bei jeder Person – daraus „Mädchen“ und „Jungen“ beim Eingrenzen. */
  function mitAnrede(f: typeof e.formular): typeof e.formular {
    const anrede = EMPFOHLEN.find((x) => x.id === 'anrede')!.feld;
    return {
      ...f,
      person: [f.person[0], anrede, ...(mitMa ? [ICH_KOMME_ALS] : []), ...f.person.slice(1)],
    };
  }

  const gruppe = {
    name: 'Sommerlager',
    parent: 9,
    status: 1,
    note: einstellungenAlsText({
      ...e,
      ...(mitMa ? { ctFelder: { ...e.ctFelder, [ICH_KOMME_ALS.id]: FRAGE } } : {}),
      formular: mitAnrede(setzeGeburtsdatum(e.formular, true)),
      termin: {
        beginn: tag(60, '15:00'),
        ende: tag(67, '12:00'),
        ort: 'Zeltplatz',
        terminId: null,
      },
    }),
    settings: {
      maxMembers: null,
      allowWaitinglist: false,
      signUpOpeningDate: utc(tag(-20)),
      signUpClosingDate: utc(tag(30)),
      newMember: { statusId: 2, campusId: 0, departmentId: 1 },
    },
    felder: [],
  };

  const feldAus = (rumpf: Record<string, unknown>) => ({
    ...(rumpf as unknown as Feld),
    options: (rumpf.options as { id?: string; name: string }[]).map((o) => ({
      id: o.id ?? String(nummer++),
      name: o.name,
    })),
  });

  const vornameVon = (id: number): string =>
    id === ABGESAGT.id
      ? ABGESAGT.vor
      : (mitglieder.find((m) => m.personId === id)?.person.domainAttributes.firstName ?? '');

  /** `null`: nicht unsere Anfrage – dann antwortet `demo.ts`. */
  function antworten(
    pfad: string,
    methode: string,
    body: Record<string, unknown>,
    url: URL,
  ): { daten: unknown; status?: number } | null {
    const ids = url.searchParams.getAll('ids[]').map(Number);
    if (pfad === '/persons' && ids.length && ids.every((i) => i >= 7001 && i < 7100))
      return {
        daten: {
          data: ids.map((id) => ({
            id,
            // Kinder von 8 bis 13 Jahren, die Leitung erwachsen.
            birthday: `${Number(tag(0).slice(0, 4)) - (id < personId(teilnehmer.length) ? 8 + (id % 6) : 30)}-0${1 + (id % 9)}-15`,
            sexId: WEIBLICH.has(vornameVon(id)) ? 2 : 1,
            imageUrl: null,
            ...(id === ABGESAGT.id ? { firstName: ABGESAGT.vor, lastName: ABGESAGT.nach } : {}),
          })),
        },
      };
    if (rand && pfad === `/groups/${ID}/members/history`) {
      const war = (status: string) => ({
        membershipStatus: status,
        fields: { Gruppe: gruppenNamen[0] },
      });
      return {
        daten: {
          data: [
            {
              id: 1,
              memberId: ABGESAGT.id,
              previous: war('active'),
              current: null,
              meta: { createdDate: utc(tag(-1)), createdPerson: { id: 1 } },
            },
          ],
        },
      };
    }
    // „Jemand anderes“ hat den Block eben anders zusammengelegt: Sein Wert steht da, unserer kommt nicht durch.
    if (
      fall === 'einteilung-blockstoss' &&
      !gestossen &&
      methode === 'PUT' &&
      /\/customdatacategories\/55\/customdatavalues\/\d+$/.test(pfad)
    ) {
      gestossen = true;
      const w = JSON.parse(String(body.value)) as {
        von: unknown;
        inhalt: { einteilungen: { zusammen: number[][] }[] };
      };
      w.von = typeof w.von === 'object' && w.von ? { ...w.von, personId: 2 } : 2;
      w.inhalt.einteilungen[0].zusammen = [[...block, personId(teilnehmer.length - 4)]];
      eintrag!.value = JSON.stringify(w);
      return { daten: {}, status: 409 };
    }
    if (pfad === `/permissions/internal/groups/${ID}`)
      return {
        daten: {
          data: {
            churchdb: {
              '+see persons': 3,
              '+see group member fields': 3,
              '+edit group member fields': 3,
              '+edit basic group memberships': true,
              '+add person': true,
              '+remove from group': true,
              '+admin group member fields': fall !== 'einteilung-nur',
              '+edit group infos': fall !== 'einteilung-nur',
              '+edit group basic settings': fall !== 'einteilung-nur',
            },
          },
        },
      };
    if (pfad === `/groups/${ID}/memberfields`)
      return { daten: { data: felder.map((field) => ({ type: 'group', field })) } };
    const feld = new RegExp(`^/groups/${ID}/memberfields/group(?:/(\\d+))?$`).exec(pfad);
    if (feld && methode === 'POST') {
      const id = FELD + felder.length + 1;
      felder.push({ ...feldAus(body), id });
      return { daten: { data: { id } }, status: 201 };
    }
    if (feld && methode === 'PATCH') {
      const f = felder.find((x) => x.id === Number(feld[1]));
      if (!f) return { daten: {}, status: 404 };
      f.options = feldAus(body).options;
      // Wie ChurchTools: Was wegfällt, nimmt seine Zuordnungen mit.
      for (const m of mitglieder)
        for (const x of m.fields)
          if (x.id === f.id && !f.options.some((o) => o.id === x.value)) x.value = null;
      return { daten: { data: {} } };
    }
    if (pfad === `/groups/${ID}/members`)
      return {
        daten: {
          data: structuredClone(mitglieder),
          meta: { pagination: { lastPage: 1 } },
        },
      };
    const einer = new RegExp(`^/groups/${ID}/members/(\\d+)$`).exec(pfad);
    if (!einer) return null;
    const m = mitglieder.find((x) => x.personId === Number(einer[1]));
    if (!m) return { daten: {}, status: 404 };
    if (methode === 'GET') return { daten: { data: m } };
    if (methode !== 'PATCH') return null;
    for (const [id, value] of Object.entries((body.fields ?? {}) as Record<string, unknown>)) {
      let neuerWert = value as string | null;
      const f = felder.find((x) => x.id === Number(id));
      const da = m.fields.find((x) => x.id === Number(id));
      if (fall === 'einteilung-stoss' && !gestossen) {
        gestossen = true;
        // „Jemand anderes“ war gleichzeitig dran: Es steht eine dritte Gruppe da.
        neuerWert = f?.options?.find((o) => o.id !== value && o.id !== da?.value)?.id ?? neuerWert;
      }
      if (da) da.value = neuerWert;
      else m.fields.push({ id: Number(id), value: neuerWert });
    }
    return { daten: { data: {} } };
  }

  const block = (viele ? [24, 25, 26] : [8, 9, 19]).map(personId);
  const start = standAus(felder[0].options ?? [], null, {});
  if (frage) {
    start.gruppen[3].fuer = 'ma';
    start.personen.mitarbeiter = {
      feld: FRAGE,
      antworten: frage.options!.slice(1).map((o) => o.id),
    };
  }
  /** Der gespeicherte Wert in der Ablage – daran erkennt die Erweiterung, dass es eine Einteilung gibt. */
  const eintrag = neu
    ? null
    : {
        value: JSON.stringify({
          ...einteilungArt(ID),
          version: 1,
          zeit: utc(tag(-2)),
          von: 1,
          inhalt: {
            einteilungen: [
              wertAus({ ...start, zusammen: rand ? [block] : [] }, null, FELD),
              ...(zweites ? [wertAus(standAus(zweites.options!, null, {}), null, ZWEITES)] : []),
            ],
          },
        }),
      };

  return { id: ID, feld: neu ? null : FELD, gruppe, mitglieder, eintrag, antworten };
}
