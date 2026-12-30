/**
 * **Nur zum Entwickeln:** `?demo=begrenzung` – zwei Veranstaltungen mit „höchstens … Anmeldungen“ (G3). Der Familientag ist
 * genau voll, eine Familie wartet; zur Hüttenfreizeit kamen vor der Sperre zwei Anmeldungen zu viel. In beiden steht in
 * ChurchTools noch keine Sperre – beim Öffnen der Startseite wird gezählt und nachgezogen (bis zum Neuladen).
 */
import { einstellungenAlsText } from '@shared/anmeldung/formular';
import { GAESTE_OHNE_ZAHL } from '@shared/anmeldung/begrenzung';
import { neueEinstellungen } from '@shared/anmeldung/vorlagen';

const SPALTEN = { nr: 74, kontakt: 75 };
const NAMEN = [
  ['Anders', ['Miriam', 'Paul', 'Lotte', 'Emil']],
  ['Berger', ['Sven', 'Ida', 'Karl']],
  ['Conrad', ['Judith', 'Mats']],
  ['Döring', ['Frank', 'Nele', 'Jan', 'Pia', 'Tim']],
  ['Ebert', ['Sabine']],
  ['Falk', ['Heiko', 'Rosa', 'Ben']],
  ['Graf', ['Anja', 'Leo']],
] as const;

/** Die ersten `n` Familien haben einen Platz, die nächste wartet (`wartet`). */
function familien(n: number, wartet: boolean, ab: number, seit: string) {
  let id = ab;
  return {
    data: NAMEN.slice(0, n + (wartet ? 1 : 0)).flatMap(([nach, vornamen], i) =>
      vornamen.map((vor, j) => ({
        personId: id++,
        person: { domainAttributes: { firstName: vor, lastName: nach } },
        groupTypeRoleId: 15,
        groupMemberStatus: i < n ? 'active' : 'waiting',
        waitinglistPosition: i < n ? null : j + 1,
        memberStartDate: seit,
        fields: [
          { id: 74, value: `FAM00${i + 1}` },
          ...(j === 0 ? [{ id: 75, value: `${vor} ${nach}` }] : []),
        ],
      })),
    ),
    meta: { pagination: { lastPage: 1 } },
  };
}

/** Gruppen und Mitglieder für `demoStarten`; `tag` und `utc` rechnen dort relativ zu heute. */
export function begrenzungDemo(
  tag: (abHeute: number, uhr?: string) => string,
  utc: (lokal: string) => string,
) {
  const gruppe = (name: string, beginn: string, anmeldungen: number, personen: number | null) => ({
    name,
    parent: 9,
    status: 1,
    note: einstellungenAlsText({
      ...neueEinstellungen('einfach'),
      wer: 'familie',
      termin: { beginn, ende: null, ort: 'Gemeindesaal', terminId: null },
      ctFelder: SPALTEN,
      plaetze: GAESTE_OHNE_ZAHL,
      begrenzung: { anmeldungen, personen },
    }),
    settings: {
      maxMembers: personen,
      allowWaitinglist: true,
      signUpOpeningDate: utc(tag(-6)),
      signUpClosingDate: utc(tag(20)),
      newMember: { statusId: 2, campusId: 0, departmentId: 1 },
    },
    felder: [
      { id: 74, name: 'Anmelde-Nr.' },
      { id: 75, name: 'Angemeldet von' },
    ],
  });
  const seit = tag(-3).slice(0, 10);
  return [
    {
      id: 64,
      gruppe: gruppe('Familientag', tag(25, '10:00'), 5, 40),
      mitglieder: familien(5, true, 1000, seit),
    },
    {
      id: 67,
      gruppe: gruppe('Hüttenfreizeit', tag(45, '17:00'), 5, null),
      mitglieder: familien(7, false, 1100, seit),
    },
  ];
}
