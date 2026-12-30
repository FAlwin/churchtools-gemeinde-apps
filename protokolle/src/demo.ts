/**
 * **Nur zum Entwickeln** (`npm run dev -w protokolle`, dann `…/ccm/protokolle/?demo`): spielt die
 * ChurchTools-Antworten nach, in der Form, die an der Test-Instanz gemessen wurde (16.10. und 22.10.2026),
 * damit die Seite ohne Instanz zu sehen ist. Fälle: `?demo` (Admin; versteckte, eingerichtete Gruppe + nicht
 * eingerichtete), `?demo=mitglied` (kein Admin, also keine Einstellungen), `?demo=leer` (in keiner Gruppe),
 * `?demo=ohne-modul` (Erweiterung nicht installiert), `?demo=fehler` (ChurchTools antwortet nicht),
 * `?demo=pruefen` – Einstellungen → Gruppen → „Alle prüfen“ (ER-7b, `./demoPruefen`),
 * `?demo=einrichten-fehler` (Rechte setzen scheitert vorübergehend), `?demo=gesperrt` (am Entwurf schreibt gerade
 * Johann – Mitlesen und Übernehmen, S4-1). Wird nie mitgebaut (siehe `main.tsx`).
 *
 * Die Einstellungen (S2-2) schreiben hier in einen Speicher im Browser: Kategorien, Werte und Rechte bleiben bis
 * zum Neuladen – so lässt sich „Gruppe einrichten“ durchklicken.
 */
import { kategorieName } from '@shared/protokolle/gruppen';
import { kuerzelMitarbeit, kuerzelProtokolle, KUERZEL_VORLAGEN } from '@shared/protokolle/speicher';
import { STANDARD_VORLAGEN, startDokument, type Vorlage } from '@shared/protokolle/vorlagen';
import { BLOCKNOTE_DOKUMENT } from '@shared/protokolle/dokument.testdaten';
import { teileBauen } from '@shared/protokolle/speicher';
import {
  modusSetzen,
  neueAufgabe,
  notizHinzufuegen,
  statusSetzen,
  teilSetzen,
} from '@shared/protokolle/aufgaben';
import { neuerTerminStand } from '@shared/protokolle/terminStand';
import {
  abschnitt,
  neueThemenreihe,
  neueZeile,
  type ReiheZeile,
  type Themenreihe,
} from '@shared/protokolle/themenreihe';
import { praefix } from '@shared/protokolle/tabellenZeile';
import { neuerToDoVorschlag, vorschlagAblehnen } from '@shared/protokolle/todoVorschlag';
import { plusTage } from '@shared/ct/datum';
import { gemeindeZeitzone, heuteImKalender, ortszeitAus } from '@shared/ct/zeit';
import { pruefenAntwort, pruefenSeeden } from './demoPruefen';
import { punktVertagen } from '@shared/protokolle/vertagen';
import { ablehnen, NAECHSTE, neuerVorschlag, VORGEMERKT } from '@shared/protokolle/vorschlaege';
import type { Block } from '@shared/protokolle/dokument';
import { schnappschussWert } from '@shared/protokolle/anwesenheit';

/**
 * W16: `?demo=mitschreiben` – Alwin ist im Leitungsteam „Schreibt mit“ (Rolle 8); `?demo=mitglied` – liest den Entwurf, darf
 * das Gruppentreffen aber nicht sehen (403) und bekommt die Anwesenheit aus dem Schnappschuss im Protokoll. In beiden hängt
 * der Entwurf am Gruppentreffen 15.
 */
const MIT_TREFFEN = new Set(['mitschreiben', 'mitglied']);
const SCHNAPPSCHUSS = schnappschussWert({
  personen: [
    { person: 1, name: 'Alwin Friesen', status: 'da' },
    { person: 7, name: 'Johann Becker', status: 'da' },
    { person: 19, name: 'Peter Wiens', status: 'weg' },
    { person: 23, name: 'Daniel Schmidt', status: 'offen' },
  ],
});
const mitSchnappschuss = (dok: readonly Block[]): Block[] =>
  dok.map((b) =>
    b.type === 'verweis' && b.props?.art === 'anwesenheit'
      ? { ...b, props: { ...b.props, schnappschuss: SCHNAPPSCHUSS } }
      : b,
  );

/**
 * Drei Protokolle des Leitungsteams (S3-2, S3-4b): zwei freigegebene (das echte BlockNote-Dokument aus S0 und eins
 * mit Beschlüssen und Termin für die Suche) und ein Entwurf aus der Vorlage mit Beschluss, Aufgabe und Termin – im
 * echten Speicherformat (Kopf + Teile).
 */
function protokollWerte(
  kategorie: number,
  start: number,
  fall: string,
): { id: number; dataCategoryId: number; value: string }[] {
  let n = 0;
  const entwurf: Block[] = [
    ...startDokument(STANDARD_VORLAGEN[0], () => `d${++n}`),
    {
      id: 'd-b',
      type: 'beschluss',
      content: [{ type: 'text', text: 'Der Jugendraum wird im November gestrichen.', styles: {} }],
      children: [],
    },
    {
      id: 'd-a',
      type: 'aufgabe',
      props: { aufgabe: 'demo-a1' },
      content: [{ type: 'text', text: 'Farbe besorgen', styles: {} }],
      children: [],
    },
    {
      id: 'd-t',
      type: 'termin',
      props: { datum: '2026-11-14' },
      content: [{ type: 'text', text: 'Arbeitseinsatz', styles: {} }],
      children: [],
    },
    // W14 (Reiter „Termine“): eine Festplanung mit Terminen – mit Uhrzeit, ganztägig, schon im Kalender (Stand unten bei
    // „Mitarbeit“), mit ähnlichem Termin im Kalender (Heiligabend 2027) und einer „Nächsten Sitzung“, die nicht eingetragen wird.
    {
      id: 'd-f',
      type: 'heading',
      props: { level: 1 },
      content: [{ type: 'text', text: 'Feste 2027', styles: {} }],
      children: [],
    },
    ...(
      [
        ['d-t1', '2026-12-24', 'Heiligabend 2026, 15 Uhr'],
        ['d-t2', '2027-01-06', 'Gemeinde-Eislaufen'],
        ['d-t3', '2027-03-25', 'Gründonnerstag mit Abendmahl, 19 Uhr'],
        [DEMO_TERMIN_DRIN.block, '2027-04-24', 'Bibel-Action-Tag'],
        ['d-t5', '2027-12-24', 'Heiligabend, 16 Uhr'],
        ['d-t6', '2026-12-09', 'Nächste Sitzung'],
      ] as const
    ).map(
      ([id, datum, text]): Block => ({
        id,
        type: 'termin',
        props: { datum },
        content: [{ type: 'text', text, styles: {} }],
        children: [],
      }),
    ),
    // Baustein „Reihe“ (Jona-Reihe der Jugend) – die Reihe selbst liegt in „Mitarbeit“.
    {
      id: 'd-reihe-p',
      type: 'heading',
      props: { level: 1 },
      content: [{ type: 'text', text: 'Themenreihe Januar/Februar', styles: {} }],
      children: [],
    },
    { id: 'd-reihe', type: 'themenreihe', props: { reihe: DEMO_REIHE.id }, children: [] },
    {
      // Eine Terminliste mit einer Info-Zeile und einer Unterzeile (W13).
      id: 'd-tab',
      type: 'table',
      content: {
        type: 'tableContent',
        rows: [
          ['Datum', 'Was', 'Wer'],
          ['06.01.2027', 'Gemeinde Eislaufen', 'Alwin'],
          [`${praefix({ unter: false, info: true })}21.03.2027`, 'Ostern – Ferien', 'alle'],
          [`${praefix({ unter: true, info: false })}22.03.2027`, 'Osterfrühstück', 'Willi'],
          ['17.04.2027', 'Gemeindeputztag', 'Technik'],
        ].map((zeile) => ({
          cells: zeile.map((text) => [{ type: 'text', text, styles: {} }]),
        })),
      },
      children: [],
    },
    // V2 (Freigeben): ein Punkt ohne Notiz (laut Vorlage nicht jedes Mal) und einer nur mit Notizen vom letzten Mal.
    ...(
      [
        ['d-bau', 'heading', 'Bauvorhaben'],
        // Wörtlich aus der Vorlage – zählt nicht als Notiz.
        ['d-bau-text', 'paragraph', 'Was gibt es Neues von der Baustelle?'],
        ['vorschlag-demo-alt', 'heading', 'Schlüsselausgabe'],
        ['vorschlag-demo-alt-notiz-1', 'paragraph', 'Die neue Liste liegt im Büro.'],
      ] as const
    ).map(
      ([id, type, text]): Block => ({
        id,
        type,
        ...(type === 'heading' ? { props: { level: 1 } } : {}),
        content: [{ type: 'text', text, styles: {} }],
        children: [],
      }),
    ),
  ];
  const t = (text: string) => [{ type: 'text', text, styles: {} }];
  const september: Block[] = [
    { id: 's-p1', type: 'heading', props: { level: 1 }, content: t('Finanzen'), children: [] },
    {
      id: 's-b1',
      type: 'beschluss',
      content: t('Die Kollekte im Oktober geht an die Mission.'),
      children: [],
    },
    { id: 's-p2', type: 'heading', props: { level: 1 }, content: t('Technik'), children: [] },
    {
      id: 's-a1',
      type: 'paragraph',
      content: t('Der alte Beamer fällt immer wieder aus.'),
      children: [],
    },
    {
      id: 's-b2',
      type: 'beschluss',
      content: t('Zweites Beamer-Angebot wird angenommen.'),
      children: [],
    },
    { id: 's-p3', type: 'heading', props: { level: 1 }, content: t('Freizeit'), children: [] },
    {
      id: 's-b3',
      type: 'beschluss',
      content: t('Gemeindefreizeit 2027 im Hunsrück.'),
      children: [],
    },
    {
      id: 's-t1',
      type: 'termin',
      props: { datum: '2027-01-15' },
      content: t('Anmeldung zur Freizeit öffnet'),
      children: [],
    },
    // V1a: „Technik“ und dieser Punkt wurden hier vertagt (die Vorschläge dazu stehen bei `DEMO_VERTAGT`).
    {
      id: 's-p5',
      type: 'heading',
      props: { level: 1 },
      content: t('Neue Stühle für den Saal'),
      children: [],
    },
    {
      id: 's-n1',
      type: 'bulletListItem',
      content: t('Zwei Muster stehen im Foyer.'),
      children: [],
    },
    {
      id: 's-n2',
      type: 'bulletListItem',
      content: t('Das Angebot für 80 Stück steht noch aus.'),
      children: [],
    },
    // Ein freigegebenes Protokoll mit der Reihe: Die Reihe lässt sich trotzdem bearbeiten und übertragen (sie liegt in „Mitarbeit“).
    { id: 's-p4', type: 'heading', props: { level: 1 }, content: t('Jugend'), children: [] },
    { id: 's-r1', type: 'themenreihe', props: { reihe: DEMO_REIHE.id }, children: [] },
  ];
  const werte: string[] = [
    JSON.stringify({
      art: 'einstellung',
      fassung: 1,
      gruppe: 11,
      // W16: Stufen je Rolle mit `typ` (Rolle an der Mitgliedschaft) – `?demo=mitschreiben` liest daraus „Schreibt mit“.
      rollen:
        fall === 'mitschreiben'
          ? [
              { rolle: 1101, stufe: 'leitung', typ: 9 },
              { rolle: 1102, stufe: 'schreibtMit', typ: 8 },
            ]
          : [],
      // `?demo=direkt`: Vorschläge landen von selbst im Protokoll (S5-4).
      punkte: fall === 'direkt' ? 'direkt' : 'vorschlagen',
      kalender: 4,
    }),
  ];
  for (const [sitzung, status, beginn, dok] of [
    ['demo-okt', 'frei', '2026-10-14T17:00:00Z', BLOCKNOTE_DOKUMENT],
    ['demo-sept', 'frei', '2026-09-09T17:00:00Z', september],
    ['demo-entwurf', 'entwurf', '2026-10-21T17:00:00Z', entwurf],
  ] as const) {
    const mitTreffen = sitzung === 'demo-entwurf' && MIT_TREFFEN.has(fall);
    const t = teileBauen(mitTreffen ? mitSchnappschuss(dok) : dok, sitzung);
    werte.push(
      ...t.werte,
      JSON.stringify({
        art: 'protokoll',
        fassung: 1,
        sitzung,
        titel: 'Leitungssitzung',
        status,
        beginn,
        // Der Entwurf hängt an einem Termin mit Zu- und Absagen (S5-3: Vorbelegung der Anwesenheit), noch ohne Treffen.
        termin: sitzung === 'demo-entwurf' ? { kalender: 4, id: 121 } : null,
        treffen: mitTreffen ? 15 : null,
        freigabe: status === 'frei' ? { von: 1, am: '2026-10-15T08:00:00Z' } : null,
        sperre:
          fall === 'gesperrt' && status === 'entwurf'
            ? { von: 7, name: 'Johann', seit: new Date().toISOString(), fenster: 'demo' }
            : null,
        stand: t.stand,
      }),
    );
  }
  return werte.map((value, i) => ({ id: start + i, dataCategoryId: kategorie, value }));
}

/** Heute um `stunde` Uhr Ortszeit – damit die Demo immer eine Sitzung „Heute“ hat. */
function heuteUm(stunde: number): string {
  const d = new Date();
  d.setHours(stunde, 0, 0, 0);
  return d.toISOString();
}

/** Vor `tage` Tagen um `stunde` Uhr Ortszeit – für „Frühere Treffen“: Treffen, die vor kurzem waren, egal wann die Demo läuft. */
function vorTagen(tage: number, stunde: number): string {
  const d = new Date();
  d.setDate(d.getDate() - tage);
  d.setHours(stunde, 0, 0, 0);
  return d.toISOString();
}

/**
 * **Frühere Treffen** (v1.0.1) für „Noch ohne Protokoll“ und „Protokoll nachtragen“:
 * - vor 2 Tagen Termin + Gruppentreffen (Zu- und Absagen) und vor 10 Tagen nur ein Gruppentreffen – beide im Block;
 * - 04.10. ein Termin ohne Treffen; 20.09. Termin + **abgeschlossenes** Gruppentreffen (Anwesenheit steht fest);
 * - 12.07. nur ein Gruppentreffen; August 2026: nichts (leerer Monat).
 */
function fruehereTreffen(): Pick<Speicher, 'termine' | 'treffen'> {
  const termin = (id: number, title: string, startDate: string, antworten: [number, string][]) => ({
    id,
    title,
    startDate,
    endDate: new Date(Date.parse(startDate) + 2 * 3_600_000).toISOString(),
    anfragen: antworten.map(([person, state]) => ({
      person: { domainIdentifier: String(person) },
      state,
    })),
  });
  const zwei = vorTagen(2, 17);
  return {
    termine: [
      termin(130, 'Leitungssitzung', zwei, [
        [1, 'accepted'],
        [7, 'accepted'],
        [19, 'accepted'],
        [23, 'declined'],
      ]),
      termin(131, 'Leitungssitzung', '2026-09-20T17:00:00Z', [
        [1, 'accepted'],
        [7, 'accepted'],
      ]),
      termin(132, 'Teamklausur', '2026-10-04T17:00:00Z', [
        [1, 'accepted'],
        [19, 'declined'],
      ]),
      // Der Entwurf vom 21.10. hängt an diesem Termin (S5-3) – hier, damit er sich auch nach dem Lesefenster lesen lässt.
      termin(121, 'Leitungssitzung', '2026-10-21T17:00:00Z', [
        [1, 'accepted'],
        [7, 'accepted'],
        [19, 'declined'],
        [23, 'pending'],
      ]),
    ],
    treffen: [
      { id: 40, startDate: zwei, isCanceled: false },
      { id: 41, startDate: vorTagen(10, 19), isCanceled: false },
      { id: 42, startDate: '2026-09-20T17:00:00Z', isCanceled: false },
      { id: 43, startDate: '2026-07-12T17:00:00Z', isCanceled: false },
    ],
  };
}

/** In `tage` Tagen um `stunde` Uhr Ortszeit – für die Termine, die sich zwei Gruppen im selben Kalender teilen (W4). */
function inTagen(tage: number, stunde: number): string {
  const d = new Date();
  d.setDate(d.getDate() + tage);
  d.setHours(stunde, 0, 0, 0);
  return d.toISOString();
}

/**
 * **Zwei Gruppen, ein Kalender** (W4, „Das Gruppentreffen entscheidet“): Leitungsteam (11) und Technik-Team (19) nutzen
 * beide Kalender 4. Termin 140 hat ein Gruppentreffen NUR im Technik-Team → im Leitungsteam nicht zu sehen; Termin 141
 * hat nirgends eins → in beiden zu sehen. (Termin 114 hat sein Treffen im Leitungsteam → im Technik-Team nicht zu sehen.)
 */
const TECHNIK_TERMIN = inTagen(5, 18);
const TECHNIK_TREFFEN = [{ id: 150, startDate: TECHNIK_TERMIN, isCanceled: false }];

/** Besprechungsanfragen wie in ChurchTools gemessen (S3-1 §2): Person als `domainIdentifier`, Antwort als `state`. */
const ANFRAGEN: Record<string, { person: { domainIdentifier: string }; state: string }[]> = {
  '140': [
    { person: { domainIdentifier: '1' }, state: 'accepted' },
    { person: { domainIdentifier: '19' }, state: 'accepted' },
  ],
  '141': [
    { person: { domainIdentifier: '1' }, state: 'accepted' },
    { person: { domainIdentifier: '19' }, state: 'pending' },
  ],
  '114': [
    { person: { domainIdentifier: '1' }, state: 'accepted' },
    { person: { domainIdentifier: '19' }, state: 'declined' },
  ],
  '121': [
    { person: { domainIdentifier: '1' }, state: 'accepted' },
    { person: { domainIdentifier: '7' }, state: 'accepted' },
    { person: { domainIdentifier: '19' }, state: 'declined' },
    { person: { domainIdentifier: '23' }, state: 'pending' },
  ],
  '120': [
    { person: { domainIdentifier: '1' }, state: 'accepted' },
    { person: { domainIdentifier: '19' }, state: 'accepted' },
    { person: { domainIdentifier: '23' }, state: 'pending' },
  ],
};

/**
 * **Reihe in Events** (Baustein „Reihe“): eine Jona-Reihe der Jugend mit fünf Abenden – über die Erzeuger gebaut. Die Events
 * dazu zeigen jeden Zustand des Fensters „In Events übertragen“: neu (mit Handtext in den Infos, der stehen bleibt), geändert
 * (alter Abschnitt), aktuell, ohne Recht (Kalender 9 hat kein „edit events“) und ohne Event (27.01. – Events liegen daneben).
 * Erfundene Namen.
 */
const ABEND = (id: string, datum: string, extra: Partial<ReiheZeile>): ReiheZeile => ({
  ...neueZeile(id, datum),
  ...extra,
});
const demoReihe = (alt = false) =>
  neueThemenreihe({
    id: 'demo-reihe-jona',
    gruppe: 11,
    name: 'Jona – Gott gibt nicht auf',
    von: 1,
    am: '2026-11-25T20:00:00Z',
    zeilen: [
      ABEND('ra', '2027-01-13', {
        eventId: 7001,
        eventTitel: 'Jugendabend',
        thema: alt ? 'Weglaufen' : 'Weglaufen vor Gott',
        wer: { personId: 1, name: 'Alwin Friesen' },
        bibelstelle: 'Jona 1',
      }),
      ABEND('rb', '2027-01-20', {
        eventId: 7002,
        eventTitel: 'Jugendabend',
        thema: 'Im Bauch des Fisches',
        wer: { personId: 7, name: 'Johann Becker' },
        bibelstelle: 'Jona 2',
        notiz: 'Lobpreis Team B, danach Spieleabend',
      }),
      ABEND('rc', '2027-01-27', {
        thema: 'Zweite Chance',
        wer: { personId: null, name: 'Sarah M.' },
        bibelstelle: 'Jona 3,1–5',
      }),
      ABEND('rd', '2027-02-03', {
        eventId: 7004,
        eventTitel: 'Jugendabend',
        thema: 'Ganz Ninive kehrt um',
        wer: { personId: 19, name: 'Peter Wiens' },
        bibelstelle: 'Jona 3,6–10',
        notiz: 'Gast: Jugendreferent',
      }),
      ABEND('re', '2027-02-10', {
        eventId: 7005,
        eventTitel: 'Jugendabend',
        thema: 'Gott gibt nicht auf',
        wer: { personId: 7, name: 'Johann Becker' },
        bibelstelle: 'Jona 4',
      }),
    ],
  });
const DEMO_REIHE = demoReihe();
/**
 * **Reihen des Technik-Teams** (Reiter „Reihen“): damit Gruppierung, Filter und das Feld „Gruppe“ in der Demo etwas zeigen –
 * eine vergangene Reihe (alle Abende mit Event) und eine kommende, von der erst ein Abend ein Event hat. Die Tage hängen an
 * „heute“, sie bleiben also vergangen bzw. kommend. Erfundene Namen.
 */
const TECHNIK_TAGE = {
  schulung: [-70, -63, -56],
  advent: [14, 21, 28],
};
const technikTag = (n: number) => plusTage(heuteImKalender(), n);
const DEMO_REIHEN_TECHNIK = (): Themenreihe[] => [
  neueThemenreihe({
    id: 'demo-reihe-schulung',
    gruppe: 19,
    name: 'Tontechnik-Schulung',
    von: 19,
    am: '2026-09-01T18:00:00Z',
    zeilen: [
      ABEND('sa', technikTag(TECHNIK_TAGE.schulung[0]), {
        eventId: 7101,
        eventTitel: 'Technik-Abend',
        thema: 'Mischpult Grundlagen',
        wer: { personId: 19, name: 'Peter Wiens' },
      }),
      ABEND('sb', technikTag(TECHNIK_TAGE.schulung[1]), {
        eventId: 7102,
        eventTitel: 'Technik-Abend',
        thema: 'Mikrofone und Monitor',
        wer: { personId: 19, name: 'Peter Wiens' },
      }),
      ABEND('sc', technikTag(TECHNIK_TAGE.schulung[2]), {
        eventId: 7103,
        eventTitel: 'Technik-Abend',
        thema: 'Probe mit der Band',
        wer: { personId: 7, name: 'Johann Becker' },
      }),
    ],
  }),
  neueThemenreihe({
    id: 'demo-reihe-advent',
    gruppe: 19,
    name: 'Technik im Advent',
    von: 19,
    am: '2026-11-20T18:00:00Z',
    zeilen: [
      ABEND('aa', technikTag(TECHNIK_TAGE.advent[0]), {
        eventId: 7104,
        eventTitel: 'Technik-Abend',
        thema: 'Beamer und Folien',
        wer: { personId: 7, name: 'Johann Becker' },
      }),
      ABEND('ab', technikTag(TECHNIK_TAGE.advent[1]), {
        thema: 'Licht für das Krippenspiel',
        wer: { personId: null, name: 'Tobias K.' },
      }),
      ABEND('ac', technikTag(TECHNIK_TAGE.advent[2]), { thema: 'Aufbau Heiligabend' }),
    ],
  }),
];
/** Ein Event, wie `GET /events/{id}` es liefert – nur die Felder, die die Reihe liest. */
interface DemoEvent {
  id: number;
  name: string;
  startDate: string;
  description: string;
  isCanceled: boolean;
  kalender: number;
  /** Nur bei Events, die ein Termin angelegt hat. */
  appointmentId?: number;
}
const DEMO_JUGEND_EVENTS = (): DemoEvent[] => [
  ...[
    [7101, TECHNIK_TAGE.schulung[0]],
    [7102, TECHNIK_TAGE.schulung[1]],
    [7103, TECHNIK_TAGE.schulung[2]],
    [7104, TECHNIK_TAGE.advent[0]],
  ].map(([id, tag]) => ({
    id,
    name: 'Technik-Abend',
    startDate: `${technikTag(tag)}T18:30:00Z`,
    description: '',
    isCanceled: false,
    kalender: 4,
  })),
  {
    id: 7001,
    name: 'Jugendabend',
    startDate: '2027-01-13T18:30:00Z',
    description: abschnitt(demoReihe(true), 0),
    isCanceled: false,
    kalender: 4,
  },
  {
    id: 7002,
    name: 'Jugendabend',
    startDate: '2027-01-20T18:30:00Z',
    description: 'Treffpunkt ab 19 Uhr im Jugendraum.',
    isCanceled: false,
    kalender: 4,
  },
  {
    id: 7004,
    name: 'Jugendabend',
    startDate: '2027-02-03T18:30:00Z',
    description: '',
    isCanceled: false,
    kalender: 9,
  },
  {
    id: 7005,
    name: 'Jugendabend',
    startDate: '2027-02-10T18:30:00Z',
    description: abschnitt(DEMO_REIHE, 4),
    isCanceled: false,
    kalender: 4,
  },
  {
    id: 7006,
    name: 'Teenkreis',
    startDate: '2027-01-26T17:00:00Z',
    description: '',
    isCanceled: false,
    kalender: 4,
  },
  {
    id: 7007,
    name: 'Jugendleitung',
    startDate: '2027-01-28T18:30:00Z',
    description: '',
    isCanceled: false,
    kalender: 4,
  },
];

/** Ein Ablauf eines Events – die Demo kennt nur, was die Predigtserie braucht. */
interface DemoAblauf {
  series: string | null;
  gesperrt: boolean;
}
/**
 * **Abläufe für die Predigtserie** (Scheibe 4), so verteilt, dass jeder Zustand des Fensters „In Events übertragen“ vorkommt:
 * 7001 hat einen Ablauf ohne Serie (neu), 7002 eine andere Serie (ersetzt), 7004 liegt im Kalender 9 ohne „edit agenda“
 * (darfst du nicht), 7005 hat **keinen Ablauf** (Vorlage wählen); bei den Technik-Abenden ist 7101 abgeschlossen, 7102 schon
 * mit der richtigen Serie (aktuell), 7103 ohne Ablauf, 7104 ohne Serie. Erfundene Namen.
 */
const DEMO_ABLAEUFE = (): Map<number, DemoAblauf> =>
  new Map<number, DemoAblauf>([
    [7001, { series: null, gesperrt: false }],
    [7002, { series: 'Advent 2026', gesperrt: false }],
    [7004, { series: null, gesperrt: false }],
    [7101, { series: null, gesperrt: true }],
    [7102, { series: 'Tontechnik-Schulung', gesperrt: false }],
    [7104, { series: null, gesperrt: false }],
  ]);
/** Zwei Ablauf-Vorlagen – `GET /agendatemplates`. */
const DEMO_ABLAUF_VORLAGEN = [
  { id: 5001, name: 'Jugendabend', calendarId: 4, items: [{ id: 1 }, { id: 2 }, { id: 3 }] },
  { id: 5002, name: 'Standard', calendarId: 4, items: [{ id: 1 }, { id: 2 }] },
];

const DEMO_AUFGABE = statusSetzen(
  neueAufgabe({
    id: 'demo-a1',
    gruppe: 11,
    sitzung: 'demo-entwurf',
    text: 'Farbe besorgen',
    wer: [1],
    bis: '2026-11-01',
    von: 1,
    am: '2026-10-21T19:00:00Z',
  }),
  'arbeit',
  1,
  '2026-10-22T08:00:00Z',
);

/** To-Dos aus der Oktober-Sitzung – eins offen, eins überfällig, eins erledigt: für „Offene To-Dos“ im Entwurf (S4-3a). */
const FRUEHERE_AUFGABEN = [
  neueAufgabe({
    id: 'demo-o1',
    gruppe: 11,
    sitzung: 'demo-okt',
    text: 'Angebote für den Beamer einholen',
    wer: [7],
    bis: '2026-10-20',
    von: 1,
    am: '2026-10-14T19:00:00Z',
  }),
  neueAufgabe({
    id: 'demo-o2',
    gruppe: 11,
    sitzung: 'demo-okt',
    text: 'Schlüssel beim Hausmeister abholen',
    extern: 'Hausmeister Müller',
    von: 1,
    am: '2026-10-14T19:00:00Z',
  }),
  statusSetzen(
    neueAufgabe({
      id: 'demo-o3',
      gruppe: 11,
      sitzung: 'demo-okt',
      text: 'Raum für die Klausur buchen',
      wer: [1],
      von: 1,
      am: '2026-10-14T19:00:00Z',
    }),
    'erledigt',
    1,
    '2026-10-18T09:00:00Z',
  ),
];

/**
 * **Fällige To-Dos für mich** (Hinweis auf fällige To-Dos): eins überfällig, eins in zwei Tagen fällig – relativ zu heute,
 * damit Band und roter Zähler in der Demo immer zu sehen sind. Ohne Sitzung (frei angelegt).
 */
const FAELLIGE_AUFGABEN = [
  neueAufgabe({
    id: 'demo-f1',
    gruppe: 11,
    sitzung: null,
    text: 'Einladung für den Gemeindeabend verschicken',
    wer: [1],
    bis: plusTage(heuteImKalender(), -4),
    von: 1,
    am: '2026-10-21T19:00:00Z',
  }),
  neueAufgabe({
    id: 'demo-f2',
    gruppe: 11,
    sitzung: null,
    text: 'Raum für Samstag vorbereiten',
    wer: [1],
    bis: plusTage(heuteImKalender(), 2),
    von: 1,
    am: '2026-10-21T19:00:00Z',
  }),
];

/**
 * **„Jeder für sich“** (W8a): Alle vier Mitglieder des Leitungsteams sollen ihre Abwesenheiten eintragen, zwei haben es schon
 * getan (Johann, Peter) – für mich fehlt es noch (Haken „mein Teil“, Hinweis „2 von 4 fertig“). Über die Erzeuger gebaut, nicht als
 * Literal – so bleibt die Demo stimmig, wenn sich das Datenmodell ändert.
 */
const JEDER_AUFGABE = teilSetzen(
  teilSetzen(
    modusSetzen(
      neueAufgabe({
        id: 'demo-j1',
        gruppe: 11,
        sitzung: null,
        text: 'Abwesenheiten bis Ende Januar in ChurchTools eintragen',
        wer: [1, 7, 19, 23],
        bis: plusTage(heuteImKalender(), 8),
        von: 1,
        am: '2026-10-21T19:00:00Z',
      }),
      true,
      1,
      '2026-10-21T19:00:00Z',
    ),
    7,
    true,
    7,
    '2026-10-22T08:00:00Z',
  ),
  19,
  true,
  19,
  '2026-10-23T08:00:00Z',
);

/**
 * **Die Fälle der neuen Karte** (W8b): Frist heute und morgen, Notizen (eine als Zeile auf der Karte), erledigt von jemandem,
 * „Jeder für sich“ ganz erledigt, dazu zwei To-Dos des Technik-Teams (dann steht die Gruppe auf der Karte). Relativ zu
 * heute, damit die Fristen in Worten immer zu sehen sind; über die Erzeuger gebaut.
 */
const jetztTag = (n: number) => `${plusTage(heuteImKalender(), n)}T09:00:00Z`;
/** „Jeder für sich“, alle vier haben abgehakt (an verschiedenen Tagen). */
const ALLE_FERTIG = [1, 7, 19, 23].reduce(
  (a, p, i) => teilSetzen(a, p, true, p, jetztTag(-6 + i)),
  modusSetzen(
    neueAufgabe({
      id: 'demo-w4',
      gruppe: 11,
      sitzung: null,
      text: 'Fotos für den Jahresrückblick abgeben',
      wer: [1, 7, 19, 23],
      von: 1,
      am: '2026-11-01T19:00:00Z',
    }),
    true,
    1,
    '2026-11-01T19:00:00Z',
  ),
);
const W8B_LEITUNG = [
  {
    // Notiz „auf der Karte“ (Zeile unter dem Titel) und aus einer Sitzung (Symbol).
    ...notizHinzufuegen(
      neueAufgabe({
        id: 'demo-w1',
        gruppe: 11,
        sitzung: 'demo-okt',
        text: 'Liedblätter für Weihnachten drucken',
        wer: [19, 7, 23, 1],
        bis: plusTage(heuteImKalender(), 0),
        von: 1,
        am: '2026-10-21T19:00:00Z',
      }),
      'Vorlage liegt im Wiki unter „Weihnachten 2026“.',
      7,
      jetztTag(-2),
    ),
    karte: { notiz: true },
  },
  notizHinzufuegen(
    notizHinzufuegen(
      neueAufgabe({
        id: 'demo-w2',
        gruppe: 11,
        sitzung: null,
        text: 'Mikrofon-Akkus nachbestellen',
        wer: [19],
        bis: plusTage(heuteImKalender(), 1),
        von: 1,
        am: '2026-10-21T19:00:00Z',
      }),
      'Angebot liegt vor.',
      19,
      jetztTag(-3),
    ),
    'Bestellung geht heute raus.',
    19,
    jetztTag(-1),
  ),
  statusSetzen(
    neueAufgabe({
      id: 'demo-w3',
      gruppe: 11,
      sitzung: null,
      text: 'Raum für die Klausur buchen und die Tische stellen',
      wer: [19],
      bis: plusTage(heuteImKalender(), -6),
      von: 1,
      am: '2026-11-01T19:00:00Z',
    }),
    'erledigt',
    19,
    jetztTag(-3),
  ),
  ALLE_FERTIG,
];
const W8B_TECHNIK = [
  neueAufgabe({
    id: 'demo-t1',
    gruppe: 19,
    sitzung: null,
    text: 'Kabelkiste beschriften',
    wer: [19, 7],
    bis: plusTage(heuteImKalender(), 3),
    von: 1,
    am: '2026-10-21T19:00:00Z',
  }),
  statusSetzen(
    neueAufgabe({
      id: 'demo-t2',
      gruppe: 19,
      sitzung: null,
      text: 'Farbe für die Bühnenkante besorgen',
      wer: [1],
      bis: plusTage(heuteImKalender(), 12),
      von: 1,
      am: '2026-10-21T19:00:00Z',
    }),
    'arbeit',
    1,
    jetztTag(-2),
  ),
  // W9a (Rechte im To-Do): zum Zeigen der Mitglieder-Sicht (`?demo=mitglied`) – eins ohne Zuständigen („Das mache ich“)
  // und eins mit mir und Peter („geteilt“: nur abhaken und Notiz).
  neueAufgabe({
    id: 'demo-t3',
    gruppe: 19,
    sitzung: null,
    text: 'Ersatzkabel für den Beamer besorgen',
    bis: plusTage(heuteImKalender(), 5),
    von: 1,
    am: '2026-10-21T19:00:00Z',
  }),
  neueAufgabe({
    id: 'demo-t4',
    gruppe: 19,
    sitzung: null,
    text: 'Tonanlage vor Weihnachten durchchecken',
    wer: [1, 19],
    bis: plusTage(heuteImKalender(), 9),
    von: 19,
    am: '2026-10-21T19:00:00Z',
  }),
  // W9b (To-Do-Vorschläge): zwei offene – einer von Peter, einer von mir (ändern, zurückziehen) – und ein abgelehnter von mir
  // von vor drei Tagen. Sie stehen nur im Bereich „Vorgeschlagen“ und sind keine To-Dos.
  neuerToDoVorschlag({
    id: 'demo-tv1',
    gruppe: 19,
    text: 'Kabel im Technikraum neu ordnen',
    bis: plusTage(heuteImKalender(), 14),
    warum: 'Beim Aufbau suchen wir jedes Mal ewig.',
    von: { person: 19, name: 'Peter Wiens' },
    am: '2026-11-18T18:00:00Z',
  }),
  neuerToDoVorschlag({
    id: 'demo-tv2',
    gruppe: 19,
    text: 'Stativ für die zweite Kamera anschaffen',
    bis: null,
    warum: '',
    von: { person: 1, name: 'Alwin Friesen' },
    am: '2026-11-19T18:00:00Z',
  }),
  vorschlagAblehnen(
    neuerToDoVorschlag({
      id: 'demo-tv3',
      gruppe: 19,
      text: 'Neuen Mischpulttisch kaufen',
      bis: null,
      warum: 'Der alte ist zu klein.',
      von: { person: 1, name: 'Alwin Friesen' },
      am: '2026-11-10T18:00:00Z',
    }),
    'Haben wir schon – liegt im Technikschrank.',
    { person: 7, name: 'Johann Becker' },
    // Immer „vor drei Tagen“, damit die Demo die Gruppe „Abgelehnt“ zeigt, wann immer man sie öffnet.
    new Date(Date.now() - 3 * 86_400_000).toISOString(),
  ),
];

/**
 * Vorschläge (S5-4, W8c): zwei für den Entwurf vom 21.10. (Kasten beim Schreiben), einer von mir „für die nächste Sitzung“
 * (ändern, zurückziehen), ein übernommener (steht nur als Marke an der Sitzung „Kommend“) und ein abgelehnter mit
 * Begründung von vor drei Tagen (Gruppe „Abgelehnt“, 7 Tage sichtbar).
 */
const ENTWURF_ZIEL = {
  art: 'sitzung' as const,
  beginn: '2026-10-21T17:00:00Z',
  termin: { kalender: 4, id: 121 },
  treffen: null,
  sitzung: 'demo-entwurf',
};
const DEMO_VORSCHLAEGE = [
  neuerVorschlag({
    id: 'demo-v1',
    gruppe: 11,
    titel: 'Neue Beamer-Halterung im Saal',
    text: 'Die alte wackelt, ein Angebot liegt vor (ca. 180 €).',
    ziel: ENTWURF_ZIEL,
    ich: { person: 19, name: 'Peter Wiens' },
    am: '2026-10-19T18:00:00Z',
  }),
  neuerVorschlag({
    id: 'demo-v2',
    gruppe: 11,
    titel: 'Kinderbetreuung beim Gemeindeessen',
    text: '',
    ziel: ENTWURF_ZIEL,
    ich: { person: 23, name: 'Daniel Schmidt' },
    am: '2026-10-20T18:00:00Z',
  }),
  neuerVorschlag({
    id: 'demo-v3',
    gruppe: 11,
    titel: 'Jahresplanung 2027',
    text: 'Termine für Freizeiten und Taufe festlegen.',
    ziel: NAECHSTE,
    ich: { person: 1, name: 'Alwin Friesen' },
    am: '2026-11-02T18:00:00Z',
  }),
  // W17: „Noch keine Sitzung – nur vormerken“ – wartet unter „Vorgemerkt“, bis jemand ihm eine Sitzung gibt.
  neuerVorschlag({
    id: 'demo-v6',
    gruppe: 11,
    titel: 'Neue Liederbücher für die Jugend',
    text: 'Irgendwann im Frühjahr besprechen – kein fester Termin nötig.',
    ziel: VORGEMERKT,
    ich: { person: 19, name: 'Peter Wiens' },
    am: '2026-11-04T18:00:00Z',
  }),
  ablehnen(
    neuerVorschlag({
      id: 'demo-v4',
      gruppe: 11,
      titel: 'Parkplatz-Beschilderung',
      text: '',
      ziel: { ...ENTWURF_ZIEL, beginn: '2026-10-14T17:00:00Z', termin: null, sitzung: 'demo-okt' },
      ich: { person: 1, name: 'Alwin Friesen' },
      am: '2026-10-10T18:00:00Z',
    }),
    'Klären wir mit dem Vermieter, nicht im Leitungskreis.',
    { person: 7, name: 'Johann Becker' },
    // Immer „vor drei Tagen“, damit die Demo die Gruppe „Abgelehnt“ zeigt, wann immer man sie öffnet.
    new Date(Date.now() - 3 * 86_400_000).toISOString(),
  ),
  {
    ...neuerVorschlag({
      id: 'demo-v5',
      gruppe: 11,
      titel: 'Gemeindefreizeit 2027 – Haus anfragen',
      text: 'Das Haus in Hachenburg ist für Pfingsten noch frei.',
      ziel: ENTWURF_ZIEL,
      ich: { person: 23, name: 'Daniel Schmidt' },
      am: '2026-10-18T18:00:00Z',
    }),
    stand: 'angenommen' as const,
  },
];

/**
 * V1a: zwei im September vertagte Punkte, offen für den Entwurf – „Neue Stühle für den Saal“ schon zum zweiten Mal. Das Ziel ist
 * ausdrücklich der Entwurf: „nächste Sitzung“ fände ihn nicht, sein Tag liegt je nach Heute schon zurück.
 */
const DEMO_VERTAGT = (
  [
    ['s-p2', 'Technik', 1],
    ['s-p5', 'Neue Stühle für den Saal', 2],
  ] as const
).map(([punkt, titel, mal]) => {
  const v = punktVertagen(undefined, {
    gruppe: 11,
    sitzung: 'demo-sept',
    beginn: '2026-09-09T17:00:00Z',
    punkt,
    titel,
    vorschlaege: [],
    ich: { person: 7, name: 'Johann Becker' },
    am: '2026-09-09T19:00:00Z',
  });
  return { ...v, ziel: ENTWURF_ZIEL, vertagt: { ...v.vertagt!, mal } };
});

/** Der Termin-Baustein, der in der Demo schon im Kalender steht (Reiter „Termine“, W14) – Gemeindeleitung, ganztägig. */
const DEMO_TERMIN_DRIN = { sitzung: 'demo-entwurf', block: 'd-t4', kalenderTermin: 160 };

/** Im Kalender 4, am Tag der Entwurfs-Zeile „Heiligabend, 16 Uhr“: der Doppelt-Fall. Nur bei einer Abfrage genau dieses Tags. */
const KALENDER_AM_TAG = [
  {
    tag: '2027-12-24',
    id: 161,
    titel: 'Heiligabend – Familiengottesdienst',
    beginn: '2027-12-24T09:00:00Z',
  },
  // Reihe „Technik im Advent“ (Technik-Team): am letzten Abend steht im Kalender schon so ein Termin – „Events für … Abende
  // anlegen“ legt dort nichts an und sagt es (Reihe, Scheibe 3). Der Tag hängt wie die Reihe an „heute“.
  {
    tag: technikTag(TECHNIK_TAGE.advent[2]),
    id: 162,
    titel: 'Technik im Advent – Aufbau Heiligabend',
    beginn: `${technikTag(TECHNIK_TAGE.advent[2])}T18:30:00Z`,
  },
  {
    tag: '2027-04-24',
    id: DEMO_TERMIN_DRIN.kalenderTermin,
    titel: 'Bibel-Action-Tag',
    beginn: '2027-04-24',
  },
];

const MODUL = 20;
/** Schlüssel der Rechte wie gemessen (Modul 24, S2-1); die Nummern sind nur für die Demo. */
const RECHTE = ['view', 'view custom category', 'create custom category', 'edit custom category'];
const DATEN = ['view custom data', 'create custom data', 'edit custom data', 'delete custom data'];

const mitglied = (id: number, title: string, rolle = 8) => ({
  group: { domainIdentifier: String(id), title, domainAttributes: { note: null } },
  groupTypeRoleId: rolle,
  groupMemberStatus: 'active',
  memberEndDate: null,
});

interface Speicher {
  kategorien: { id: number; shorty: string; name: string; customModuleId: number }[];
  werte: Map<number, { id: number; dataCategoryId: number; value: string }[]>;
  rechte: Map<number, Set<string>>;
  naechste: number;
  /** In der Demo festgelegte Sitzungen (S5-2): Termine mit Anfragen und Gruppentreffen des Leitungsteams. */
  termine: {
    id: number;
    title: string;
    startDate: string;
    endDate: string;
    anfragen: { person: { domainIdentifier: string }; state: string }[];
    /** Anmeldung (W15-5) – wie ChurchTools am Termin zeigt; fehlt = `null`. */
    signup?: Record<string, number | null> | null;
    /** Das Bild am Termin (Feld „Bild“) – wie ChurchTools es als `appointment.image` zeigt; fehlt = `null`. */
    image?: { id: number; name: string; imageUrl: string } | null;
  }[];
  treffen: { id: number; startDate: string; isCanceled: boolean }[];
  /** Anwesenheit je Gruppentreffen (S5-3) – Person → `present` / `absent`; fehlt = `unsure`. */
  anwesenheit: Map<number, Map<number, string>>;
  /** Abgeschlossene Gruppentreffen (S6-1, bei der Freigabe). */
  abgeschlossen: Set<number>;
  /** Gelöschte Gruppentreffen (W6, „Protokoll löschen“) – ChurchTools antwortet danach 404. */
  geloescht: Set<number>;
  /** Beiträge in Gruppen (S6-2, „In der Gruppe Bescheid geben“). */
  beitraege: { id: number; groupId: number; title: string; content: string }[];
  /** Termin-Vorlagen (W15-1, „Als Vorlage speichern“) – wie ChurchTools sie liefert. */
  vorlagen: Record<string, unknown>[];
  /** Ressourcen-Buchungen (W15-2) – von `POST …/appointments` angelegt, von `GET /bookings` gelesen. */
  buchungen: { resourceId: number; appointmentId: number }[];
  /** Gruppen, die ChurchTools für Anmeldungen anlegt (W15-5) – von `POST …/appointments` angelegt, von `GET /groups` gelesen. */
  gruppen: { id: number; name: string; groupTypeId: number; terminId: number }[];
  /**
   * Events für den Baustein „Reihe“ – `GET /events`, `GET`/`PATCH /events/{id}` (nur `description` ändert sich).
   * Die Events, die `POST …/appointments` (W15-3, Reihe Scheibe 3) anlegt, kommen **hierher** (mit `appointmentId`): so findet
   * `eventsNachlesen` sie, und die Reihe kann sie lesen und übertragen – wie bei ChurchTools ist es dasselbe Event.
   */
  jugendEvents: DemoEvent[];
  /**
   * Abläufe der Events (Predigtserie, Scheibe 4) – `GET`/`PUT /events/{id}/agenda`; ein Event ohne Eintrag hat **keinen Ablauf**
   * (404, wie bei ChurchTools). `PUT` mit `?template_id=` legt an, mit `{ series }` setzt die Serie (nur sie).
   */
  ablaeufe: Map<number, DemoAblauf>;
}

/**
 * Drei Gruppentypen für den Reiter „Anmeldung“ (W15-5): „Dienst“ darf die Leitung nicht anlegen (Recht
 * `create groups of grouptype` nennt nur 1 und 5) – so zeigt die Demo, dass die Auswahl nur erlaubte Typen führt.
 */
const DEMO_GRUPPENTYPEN = [
  { id: 1, name: 'Kleingruppe', nameTranslated: 'Kleingruppe' },
  { id: 2, name: 'Dienst', nameTranslated: 'Dienst' },
  { id: 5, name: 'Anmeldung', nameTranslated: 'Anmeldung' },
];
/** Gruppen je Gruppentyp – die Auswahl „Gruppe als Kopiervorlage“ (1 bis 3 je Typ). */
const DEMO_VORLAGEGRUPPEN = [
  { id: 301, name: 'Hauskreis Nord', groupTypeId: 1 },
  { id: 302, name: 'Jugendkreis', groupTypeId: 1 },
  { id: 303, name: 'Küchenteam', groupTypeId: 2 },
  { id: 304, name: 'Anmeldung Freizeit (Vorlage)', groupTypeId: 5 },
  { id: 305, name: 'Anmeldung Fest (Vorlage)', groupTypeId: 5 },
  { id: 306, name: 'Anmeldung Kurs (Vorlage)', groupTypeId: 5 },
];

/**
 * Die Einzeltermine einer täglichen oder wöchentlichen Serie aus dem Rumpf des `POST` (Beginn UTC, `repeatUntil`) – mehr
 * kennt die Demo nicht; sonst nur der Beginn. Für die Gruppen, die ChurchTools beim Anmelden sofort anlegt.
 */
function demoVorkommen(rumpf: Record<string, unknown>): string[] {
  const beginn = String(rumpf.startDate);
  const schritt = rumpf.repeatId === 1 ? 1 : rumpf.repeatId === 7 ? 7 : 0;
  const bis = typeof rumpf.repeatUntil === 'string' ? rumpf.repeatUntil : '';
  const f =
    typeof rumpf.repeatFrequency === 'number' && rumpf.repeatFrequency > 0
      ? rumpf.repeatFrequency
      : 1;
  const liste = [beginn];
  for (let n = 1; schritt && bis && n < 200; n++) {
    const b = new Date(Date.parse(beginn) + n * f * schritt * 86_400_000).toISOString();
    if (b.slice(0, 10) > bis) break;
    liste.push(b.replace('.000Z', 'Z'));
  }
  return liste;
}

/**
 * Fünf Ressourcen für den Reiter „Ressourcen“ (W15-2) – Formen wie gemessen. Saal und Küche darf die Leitung auch
 * verwalten (Status wählbar), Beamer, Stühle (80 Stück) und Bus nur buchen (Status fest „Wartet auf Bestätigung“).
 */
const DEMO_RESSOURCEN = [
  { id: 1, name: 'Saal', resourceTypeId: 10, quantity: 1, isAutoAccept: false },
  { id: 2, name: 'Küche', resourceTypeId: 10, quantity: 1, isAutoAccept: false },
  { id: 3, name: 'Beamer', resourceTypeId: 11, quantity: 1, isAutoAccept: true },
  { id: 4, name: 'Stühle', resourceTypeId: 11, quantity: 80, isAutoAccept: true },
  { id: 5, name: 'Bus', resourceTypeId: 12, quantity: 1, isAutoAccept: false },
];
const DEMO_RESSOURCEN_TYPEN = [
  { id: 10, name: 'Raum', nameTranslated: 'Raum' },
  { id: 11, name: 'Gegenstand', nameTranslated: 'Gegenstand' },
  { id: 12, name: 'Fahrzeug', nameTranslated: 'Fahrzeug' },
];

/** Zwei Eventvorlagen für den Reiter „Events“ (W15-3) – die erste mit der Nummer 0, wie „Standard“ in ChurchTools (gemessen). */
const DEMO_EVENTVORLAGEN = [
  { id: 0, templateName: 'Standard', calendarId: 4 },
  { id: 3, templateName: 'Gottesdienst mit Abendmahl', calendarId: 4 },
];

/** Zwei Termin-Vorlagen für den Kalender „Gemeindeleitung“ (W15-1) – Formen wie gemessen (`messung-w15-0`). */
const DEMO_VORLAGEN: Record<string, unknown>[] = [
  {
    id: 901,
    calendarId: 4,
    title: 'Gottesdienst',
    subtitle: 'Sonntag',
    description: 'Wir feiern gemeinsam Gottesdienst.',
    isInternal: false,
    allDay: false,
    startTime: '10:00',
    duration: 5400,
    repeatId: 7,
    repeatFrequency: 1,
    repeatDuration: 86400 * 56,
    address: { name: 'Gemeindehaus', street: 'Hauptstraße 1', zip: '53797', city: 'Lohmar' },
    tags: [],
    // Buchungen im Altformat von ChurchTools (W15-2): Zahlen als Text.
    bookings: [
      { resource_id: '1', minpre: '150', minpost: '60', status_id: 2 },
      { resource_id: '3', minpre: '30', minpost: '15', status_id: 2 },
    ],
  },
  {
    id: 902,
    calendarId: 4,
    title: 'Monatliches Treffen',
    allDay: false,
    startTime: '19:30',
    duration: 7200,
    repeatId: 32,
    repeatFrequency: 1,
    repeatOptionId: 1,
    repeatDuration: 86400 * 180,
    tags: [],
  },
];

/** V2: Die Leitungssitzung hat hier einen Punkt, bei dem „Kommt jedes Mal“ ausgeschaltet ist. */
const mitEinmaligem = (v: Vorlage): Vorlage => ({
  ...v,
  bloecke: [
    ...v.bloecke,
    {
      id: 'l-bau',
      type: 'heading',
      props: { level: 1 },
      content: [{ type: 'text', text: 'Bauvorhaben', styles: {} }],
      children: [],
    },
    {
      id: 'l-bau-text',
      type: 'paragraph',
      content: [{ type: 'text', text: 'Was gibt es Neues von der Baustelle?', styles: {} }],
      children: [],
    },
  ],
  einmalig: ['l-bau'],
});

function speicherAnlegen(fall: string): Speicher {
  const k = (id: number, shorty: string, name: string) => ({
    id,
    shorty,
    name,
    customModuleId: MODUL,
  });
  return {
    kategorien:
      fall === 'leer'
        ? []
        : [
            k(60, kuerzelProtokolle(11), kategorieName('Protokolle', 'Leitungsteam')),
            k(61, kuerzelMitarbeit(11), kategorieName('Mitarbeit', 'Leitungsteam')),
            k(70, kuerzelProtokolle(7), kategorieName('Protokolle', 'Jugendleitung')),
            k(80, kuerzelProtokolle(19), kategorieName('Protokolle', 'Technik-Team')),
            k(81, kuerzelMitarbeit(19), kategorieName('Mitarbeit', 'Technik-Team')),
            k(5, KUERZEL_VORLAGEN, 'Vorlagen'),
          ],
    // Die Kategorie „Vorlagen“ (5) mit den drei Standard-Vorlagen, wie nach dem ersten Einrichten (S2-3).
    werte: new Map(
      fall === 'leer'
        ? []
        : [
            [60, protokollWerte(60, 600, fall)],
            [
              61,
              [
                DEMO_AUFGABE,
                ...FRUEHERE_AUFGABEN,
                ...FAELLIGE_AUFGABEN,
                JEDER_AUFGABE,
                ...W8B_LEITUNG,
                ...DEMO_VORSCHLAEGE,
                ...DEMO_VERTAGT,
                DEMO_REIHE,
                // W14: „Bibel-Action-Tag“ steht schon im Gemeindeleitung-Kalender (ganztägig).
                neuerTerminStand(
                  { gruppe: 11, sitzung: DEMO_TERMIN_DRIN.sitzung, block: DEMO_TERMIN_DRIN.block },
                  'imKalender',
                  {
                    kalender: 4,
                    id: DEMO_TERMIN_DRIN.kalenderTermin,
                    name: 'Gemeindeleitung',
                    zeit: 'ganztägig',
                  },
                  1,
                  '2026-11-21T08:00:00Z',
                ),
              ].map((x, i) => ({
                id: 700 + i,
                dataCategoryId: 61,
                value: JSON.stringify(x),
              })),
            ],
            // Technik-Team (W4): eingerichtet, derselbe Kalender 4 wie das Leitungsteam.
            [
              80,
              [
                {
                  art: 'einstellung',
                  fassung: 1,
                  gruppe: 19,
                  rollen: [],
                  punkte: 'vorschlagen',
                  kalender: 4,
                },
              ].map((x, i) => ({ id: 800 + i, dataCategoryId: 80, value: JSON.stringify(x) })),
            ],
            [
              81,
              [...W8B_TECHNIK, ...DEMO_REIHEN_TECHNIK()].map((x, i) => ({
                id: 900 + i,
                dataCategoryId: 81,
                value: JSON.stringify(x),
              })),
            ],
            [
              5,
              STANDARD_VORLAGEN.map((v, i) => ({
                id: 500 + i,
                dataCategoryId: 5,
                value: JSON.stringify(i === 0 ? mitEinmaligem(v) : v),
              })),
            ],
          ],
    ),
    rechte: new Map(),
    naechste: 100,
    ...fruehereTreffen(),
    anwesenheit: new Map(),
    abgeschlossen: new Set([42]),
    geloescht: new Set(),
    beitraege: [],
    vorlagen: [...DEMO_VORLAGEN],
    buchungen: [],
    gruppen: [],
    jugendEvents: DEMO_JUGEND_EVENTS(),
    ablaeufe: DEMO_ABLAEUFE(),
  };
}

/** Die Mitglieder des Leitungsteams – für „Wer kümmert sich?“ und die Anwesenheit dieselben. */
const LEITUNGSTEAM: [number, string, string][] = [
  [1, 'Alwin', 'Friesen'],
  [7, 'Johann', 'Becker'],
  [19, 'Peter', 'Wiens'],
  [23, 'Daniel', 'Schmidt'],
];

/** Weitere Personen der Gemeinde (nicht im Leitungsteam) – nur für die Namenssuche in „Mit KI füllen“. */
const DEMO_PERSONEN: [number, string, string][] = [
  [31, 'Maria', 'Dück'],
  [32, 'Anna', 'Klassen'],
  [33, 'Viktor', 'Neumann'],
  [34, 'David', 'Penner'],
  [35, 'Lea', 'Janzen'],
];

const ROLLEN: Record<number, { id: number; nameTranslated: string; isLeader: boolean }[]> = {
  7: [
    { id: 701, nameTranslated: 'Leiter', isLeader: true },
    { id: 702, nameTranslated: 'Mitarbeiter', isLeader: false },
    { id: 703, nameTranslated: 'Teilnehmer', isLeader: false },
  ],
  11: [
    { id: 1101, nameTranslated: 'Leiter', isLeader: true },
    { id: 1102, nameTranslated: 'Teilnehmer', isLeader: false },
  ],
  19: [
    { id: 1901, nameTranslated: 'Leiter', isLeader: true },
    { id: 1902, nameTranslated: 'Teilnehmer', isLeader: false },
  ],
};

/** Ein Event, wie ChurchTools es liefert. */
const eventAntwort = (e: DemoEvent) => ({
  id: e.id,
  name: e.name,
  startDate: e.startDate,
  description: e.description === '' ? null : e.description,
  isCanceled: e.isCanceled,
  ...(e.appointmentId !== undefined ? { appointmentId: e.appointmentId } : {}),
  calendar: { domainType: 'calendar', domainIdentifier: String(e.kalender) },
  adminIds: [],
});

type Antwort = { status: number; data?: unknown; meta?: unknown } | null;

function antwort(
  fall: string,
  s: Speicher,
  methode: string,
  pfad: string,
  rumpf: Record<string, unknown>,
  abfrage = new URLSearchParams(),
): Antwort {
  if (fall === 'fehler' && pfad.endsWith('/customdatacategories')) return { status: 502 };
  const eigene = fall === 'pruefen' && pruefenAntwort(methode, pfad, abfrage, RECHTE, DATEN);
  if (eigene) return eigene;
  if (pfad === '/api/csrftoken') return { status: 200, data: 'demo' };
  if (pfad === '/api/whoami')
    return { status: 200, data: { id: 1, firstName: 'Alwin', lastName: 'Friesen' } };
  if (pfad === '/api/info')
    return { status: 200, data: { siteName: 'Evangeliumschristen-Gemeinde e.V.' } };
  if (pfad === '/api/permissions/global')
    return {
      status: 200,
      data: {
        churchcore: { 'administer persons': fall !== 'mitglied' },
        // Kalender, in die man Termine anlegen darf (W14, Reiter „Termine“): die Leitung ja, ein Mitglied in keinen.
        churchcal: {
          'edit category': fall === 'mitglied' ? [] : [4, 2],
          // W15-1: Termin-Vorlagen speichern und neue Tags anlegen – die Leitung ja, ein Mitglied nein.
          ...(fall === 'mitglied'
            ? {}
            : { 'edit calendar entry template': [4, 2], 'admin appointment tags': true }),
        },
        // W15-2: Ressourcen buchen (alle fünf) und davon Saal + Küche verwalten – ein Mitglied darf nichts.
        churchresource:
          fall === 'mitglied'
            ? {}
            : { 'create bookings': [1, 2, 3, 4, 5], 'administer bookings': [1, 2] },
        // W15-3: Events anlegen nur im Kalender 4 („Gemeindeleitung“), nicht im Kalender 2 – so zeigt die Demo, dass der Reiter
        // „Events“ je gewähltem Kalender kommt und geht. Ein Mitglied darf keine.
        // Predigtserie (Scheibe 4): Abläufe bearbeiten ebenfalls nur im Kalender 4 – im Kalender 9 zeigt die Reihe „darfst du nicht“.
        churchservice: {
          'edit events': fall === 'mitglied' ? [] : [4],
          'edit agenda': fall === 'mitglied' ? [] : [4],
        },
        // W15-5: Gruppen anlegen nur in zwei der drei Gruppentypen (Dienst nicht) – ein Mitglied in keinem, dann fehlt der Reiter.
        churchdb: { 'create groups of grouptype': fall === 'mitglied' ? [] : [1, 5] },
        // Die Leitung schreibt Protokolle (S4-1); als Mitglied nur „Mitarbeit“.
        protokolle: {
          'view custom data': [60, 61, 70, 80, 81, 5],
          ...Object.fromEntries(
            ['create custom data', 'edit custom data', 'delete custom data'].map((k) => [
              k,
              fall === 'mitglied' ? [61, 81] : [60, 61, 80, 81],
            ]),
          ),
        },
      },
    };
  // Alle sichtbaren Personen für „Mit KI füllen“ (S8-2): die Mitglieder des Leitungsteams und ein paar andere – mit
  // `meta.pagination`, wie ChurchTools seitenweise liefert. Die Namen passen zum Beispiel-Transkript im Entwurf.
  if (pfad === '/api/persons')
    return {
      status: 200,
      data: [
        ...LEITUNGSTEAM.map(([id, firstName, lastName]) => ({ id, firstName, lastName })),
        ...DEMO_PERSONEN.map(([id, firstName, lastName]) => ({ id, firstName, lastName })),
      ],
      meta: { pagination: { total: 9, limit: 200, current: 1, lastPage: 1 } },
    };
  // Mitglieder für „Wer kümmert sich?“ (S4-2) – Form wie gemessen (Organigramm O2).
  if (/^\/api\/groups\/\d+\/members$/.test(pfad))
    return {
      status: 200,
      data: LEITUNGSTEAM.map(([personId, vor, nach]) => ({
        personId,
        person: { title: `${vor} ${nach}` },
        groupTypeRoleId: 9,
        groupMemberStatus: 'active',
        memberEndDate: null,
      })),
    };
  if (pfad === '/api/group/roles')
    return {
      status: 200,
      data: [
        { id: 8, isLeader: false },
        { id: 9, isLeader: true },
      ],
    };
  // Das Leitungsteam ist versteckt: es fehlt hier (S0, 403) und kommt nur über die Kategorien.
  if (pfad === '/api/persons/1/groups')
    return {
      status: 200,
      data:
        fall === 'leer'
          ? []
          : [
              mitglied(19, 'Technik-Team', 9),
              mitglied(7, 'Jugendleitung'),
              // W16: als „Schreibt mit“ sichtbar Mitglied (mit 10119 sieht man die versteckte Gruppe).
              ...(fall === 'mitschreiben' ? [mitglied(11, 'Leitungsteam', 8)] : []),
            ],
    };
  // Anmeldung (W15-5): Gruppentypen, Gruppen eines Typs (Kopiervorlage und die, die ChurchTools beim Anlegen erzeugt).
  if (pfad === '/api/group/grouptypes') return { status: 200, data: DEMO_GRUPPENTYPEN };
  if (pfad === '/api/groups' && abfrage.has('group_type_ids[]')) {
    const typen = abfrage.getAll('group_type_ids[]').map(Number);
    return {
      status: 200,
      data: [...DEMO_VORLAGEGRUPPEN, ...s.gruppen].filter((g) => typen.includes(g.groupTypeId)),
      meta: { pagination: { lastPage: 1 } },
    };
  }
  if (pfad === '/api/groups')
    return {
      status: 200,
      data: [
        { id: 7, name: 'Jugendleitung', settings: { isHidden: false } },
        { id: 11, name: 'Leitungsteam', settings: { isHidden: true } },
        { id: 19, name: 'Technik-Team', settings: { isHidden: false } },
      ],
    };
  // Termin-Vorlagen und Tags (W15-1): Lesen und „Als Vorlage speichern“ (legt keinen Termin an).
  if (pfad === '/api/calendars/appointments/templates') {
    if (methode === 'POST') {
      const id = s.naechste++;
      s.vorlagen.push({ ...rumpf, id });
      return { status: 201, data: { id } };
    }
    return { status: 200, data: s.vorlagen };
  }
  if (pfad === '/api/eventtemplates') return { status: 200, data: DEMO_EVENTVORLAGEN };
  if (pfad === '/api/events') {
    const von = abfrage.get('from') ?? '';
    const bis = abfrage.get('to') ?? '9999';
    return {
      status: 200,
      data: [
        ...s.jugendEvents
          .filter((x) => x.startDate.slice(0, 10) >= von && x.startDate.slice(0, 10) <= bis)
          .map(eventAntwort),
      ],
    };
  }
  // Abläufe der Events (Predigtserie, Scheibe 4) – VOR der Event-Weiche, die nur `/events/{id}` kennt.
  if (pfad === '/api/agendatemplates') return { status: 200, data: DEMO_ABLAUF_VORLAGEN };
  const ablaufZiel = /^\/api\/events\/(\d+)\/agenda$/.exec(pfad);
  if (ablaufZiel) {
    const id = Number(ablaufZiel[1]);
    const e = s.jugendEvents.find((x) => x.id === id);
    if (!e) return { status: 404, data: { message: 'Event nicht gefunden' } };
    const gelesen = (a: DemoAblauf) => ({
      status: 200,
      data: {
        id: 900 + id,
        calendarId: e.kalender,
        eventStartPosition: 0,
        isLocked: a.gesperrt,
        series: a.series,
        items: [],
      },
    });
    const a = s.ablaeufe.get(id);
    if (methode === 'GET')
      return a ? gelesen(a) : { status: 404, data: { message: 'Ablauf nicht gefunden' } };
    // Wie ChurchTools: nur mit „edit agenda“ für den Kalender, ein abgeschlossener Ablauf lehnt wie ein fehlendes Recht ab.
    if (e.kalender !== 4 || a?.gesperrt)
      return {
        status: 403,
        // `messageKey`: erst daran erkennt die Verbindung ein 403 von ChurchTools als „kein Recht“ (`istCtVerbot`).
        data: {
          messageKey: 'error.forbidden',
          message: 'Forbidden',
          translatedMessage: 'Dafür fehlt dir das Recht.',
        },
      };
    if (abfrage.has('template_id')) {
      if (!DEMO_ABLAUF_VORLAGEN.some((v) => v.id === Number(abfrage.get('template_id'))))
        return { status: 404, data: { message: 'Vorlage nicht gefunden' } };
      const neu = a ?? { series: null, gesperrt: false };
      s.ablaeufe.set(id, neu);
      return gelesen(neu);
    }
    if (!a) return { status: 404, data: { message: 'Ablauf nicht gefunden' } };
    // `{ series }` allein: gekürzt, leer = keine, höchstens 100 Zeichen (gemessen 27./28.11.2026); sonst bleibt alles stehen.
    if ('series' in rumpf) {
      const t = typeof rumpf.series === 'string' ? rumpf.series.trim() : '';
      if (t.length > 100) return { status: 400, data: { message: 'Die Serie ist zu lang.' } };
      a.series = t === '' ? null : t;
    }
    return gelesen(a);
  }
  // Ein Event lesen und die Infos ändern (Baustein „Reihe“): wie ChurchTools nur mit Recht für den Kalender (403 sonst);
  // `PATCH` ändert nur, was im Rumpf steht (#1239): `isCanceled` bleibt, wie es ist.
  const eventZiel = /^\/api\/events\/(\d+)$/.exec(pfad);
  if (eventZiel) {
    const e = s.jugendEvents.find((x) => x.id === Number(eventZiel[1]));
    if (!e) return { status: 404, data: { message: 'Event nicht gefunden' } };
    if (methode === 'PATCH') {
      if (e.kalender !== 4)
        return {
          status: 403,
          data: {
            message: 'Dafür fehlt dir das Recht.',
            translatedMessage: 'Dafür fehlt dir das Recht.',
          },
        };
      if ('description' in rumpf)
        e.description = typeof rumpf.description === 'string' ? rumpf.description : '';
    }
    return { status: 200, data: eventAntwort(e) };
  }
  if (pfad === '/api/resources') return { status: 200, data: DEMO_RESSOURCEN };
  if (pfad === '/api/resourcetypes') return { status: 200, data: DEMO_RESSOURCEN_TYPEN };
  if (pfad === '/api/bookings') {
    const ress = abfrage.getAll('resource_ids[]').map(Number);
    return {
      status: 200,
      data: s.buchungen
        .filter((b) => ress.includes(b.resourceId))
        .map((b) => ({
          booking: { base: { id: b.appointmentId * 10, appointment: { id: b.appointmentId } } },
        })),
    };
  }
  if (pfad === '/api/tags/appointment')
    return {
      status: 200,
      data: [
        { id: 1, name: 'Jugend' },
        { id: 2, name: 'Gemeinde' },
      ],
    };
  // Kalender 4: Termine mit Besprechungsanfrage (Sitzungen; einer heute für „Heute“ auf der Startseite) und einer
  // ohne (fällt weg); Treffen zur selben Minute wie 114.
  if (pfad === '/api/calendars/appointments') {
    // W14: Termine genau dieses Tages (Abfrage `from`=`to`) – für „steht schon da?“; ganztägig kommt nur der Tag.
    const tag = abfrage.get('from') === abfrage.get('to') ? abfrage.get('from') : null;
    return {
      status: 200,
      data: [
        ...KALENDER_AM_TAG.filter((t) => t.tag === tag).map((t) => ({
          base: { id: t.id, title: t.titel, calendar: { id: 4 } },
          calculated: { startDate: t.beginn },
        })),
        ...s.termine.map((t) => ({
          base: { id: t.id, title: t.title, calendar: { id: 4 } },
          calculated: { startDate: t.startDate, endDate: t.endDate },
        })),
        {
          base: { id: 120, title: 'Gebetsabend', calendar: { id: 4 } },
          calculated: { startDate: heuteUm(19) },
        },
        {
          base: { id: 114, title: 'Leitungssitzung', calendar: { id: 4 } },
          calculated: { startDate: '2027-03-17T17:00:00Z' },
        },
        // Geteilter Kalender (W4): 140 mit Gruppentreffen nur im Technik-Team, 141 ohne Gruppentreffen.
        {
          base: { id: 140, title: 'Technik-Treffen', calendar: { id: 4 } },
          calculated: { startDate: TECHNIK_TERMIN },
        },
        {
          base: { id: 141, title: 'Teamabend', calendar: { id: 4 } },
          calculated: { startDate: inTagen(8, 18) },
        },
        {
          base: { id: 117, title: 'Raumputz', calendar: { id: 4 } },
          calculated: { startDate: '2027-03-20T09:00:00Z' },
        },
      ],
    };
  }
  // Nächste Sitzung festlegen (S5-2): wer anlegt, hat sofort zugesagt; die anderen sind offen (gemessen 28.10.2026).
  if (/^\/api\/calendars\/\d+\/appointments$/.test(pfad) && methode === 'POST') {
    const id = s.naechste++;
    s.termine.push({
      id,
      title: String(rumpf.title),
      startDate: String(rumpf.startDate),
      endDate: String(rumpf.endDate),
      anfragen: ((rumpf.meetingrequests as { inviteeId: number }[] | undefined) ?? []).map((a) => ({
        person: { domainIdentifier: String(a.inviteeId) },
        state: a.inviteeId === 1 ? 'accepted' : 'pending',
      })),
    });
    // Wie ChurchTools: Die Antwort enthält die Buchungen nicht – sie stehen erst in `GET /bookings`.
    for (const b of (rumpf.bookings as { resourceId: number }[] | undefined) ?? [])
      s.buchungen.push({ resourceId: Number(b.resourceId), appointmentId: id });
    // Anmeldung (W15-5): `signup` steht am Termin, und ChurchTools legt SOFORT je Einzeltermin zwischen heute und „heute +
    // Tage im Voraus“ eine Gruppe „<Titel> – TT.MM.JJJJ, HH:MM“ an (gemessen 25.11.2026).
    const signup = rumpf.signup as Record<string, number> | undefined;
    if (signup) {
      s.termine[s.termine.length - 1].signup = {
        signupGroupTypeId: signup.signupGroupTypeId ?? null,
        signupDaysForwardNo: signup.signupDaysForwardNo ?? null,
        signupTemplateGroupId: signup.signupTemplateGroupId ?? null,
        signupDaysArchiveGroupNo: signup.signupDaysArchiveGroupNo ?? null,
      };
      const heute = heuteImKalender();
      const bis = plusTage(heute, signup.signupDaysForwardNo ?? 0);
      for (const b of demoVorkommen(rumpf)) {
        const ort = ortszeitAus(b, gemeindeZeitzone());
        const tag = ort.slice(0, 10);
        if (tag >= heute && tag <= bis)
          s.gruppen.push({
            id: s.naechste++,
            name: `${String(rumpf.title)} – ${tag.split('-').reverse().join('.')}, ${ort.slice(11, 16)}`,
            groupTypeId: Number(signup.signupGroupTypeId),
            terminId: id,
          });
      }
    }
    // Events (W15-3): wie ChurchTools nur mit der Antwort „201“ – gelesen wird `GET /events`. Der Name des Events ist der
    // Titel des Termins, es liegt im Kalender des Termins.
    for (const x of (rumpf.events as { startDate: string }[] | undefined) ?? [])
      s.jugendEvents.push({
        id: s.naechste++,
        appointmentId: id,
        name: String(rumpf.title),
        startDate: x.startDate,
        description: '',
        isCanceled: false,
        kalender: Number(rumpf.calendarId),
      });
    return { status: 201, data: { id } };
  }
  // Bild eines Termins (gemessen 26.11.2026): `POST /files/appointment_image/{id}` – die Demo nimmt es an (der Dateiname
  // steht nur im Rumpf des echten Uploads, hier „bild“) und zeigt es danach am Termin.
  const bildZiel = /^\/api\/files\/appointment_image\/(\d+)$/.exec(pfad);
  if (bildZiel && methode === 'POST') {
    const t = s.termine.find((x) => x.id === Number(bildZiel[1]));
    if (!t) return { status: 404, data: { message: 'weg' } };
    t.image = { id: s.naechste++, name: 'bild', imageUrl: '' };
    return { status: 200, data: [t.image] };
  }
  // Personen suchen („Im Auftrag von“): wie `GET /search?query=…&domain_types[]=person`.
  if (pfad === '/api/search') {
    const q = (abfrage.get('query') ?? '').toLowerCase();
    return {
      status: 200,
      data: [...LEITUNGSTEAM, ...DEMO_PERSONEN]
        .filter(([, vor, nach]) => `${vor} ${nach}`.toLowerCase().includes(q))
        .map(([id]) => ({ domainType: 'person', domainIdentifier: String(id) })),
    };
  }
  const termin = /^\/api\/calendars\/\d+\/appointments\/(\d+)$/.exec(pfad);
  const neuerTermin = termin && s.termine.find((t) => t.id === Number(termin[1]));
  // Termin löschen (W6): in der Demo nur die hier festgelegten – die festen Beispieltermine kennt der Einzelabruf nicht.
  if (neuerTermin && methode === 'DELETE') {
    s.termine.splice(s.termine.indexOf(neuerTermin), 1);
    // Wie ChurchTools (gemessen 25.11.2026): Die Gruppen der Anmeldung gehen mit dem Termin.
    s.gruppen = s.gruppen.filter((g) => g.terminId !== neuerTermin.id);
    return { status: 204 };
  }
  if (neuerTermin) return { status: 200, data: { appointment: neuerTermin } };
  // Reiter „Termine“ prüft eingetragene Termine auf 404 (gelöscht): die festen Beispieltermine gibt es also – Einzelabruf 200.
  const fester =
    termin && methode === 'GET' && KALENDER_AM_TAG.find((t) => t.id === Number(termin[1]));
  if (fester)
    return {
      status: 200,
      data: { appointment: { id: fester.id, title: fester.titel, startDate: fester.beginn } },
    };
  const anfragen = /^\/api\/calendars\/\d+\/appointments\/(\d+)\/meetingrequests$/.exec(pfad);
  if (anfragen)
    return {
      status: 200,
      data:
        ANFRAGEN[anfragen[1]] ??
        s.termine.find((t) => t.id === Number(anfragen[1]))?.anfragen ??
        [],
    };
  // Anwesenheit (S5-3) – Formen wie gemessen (`messung-s5-3-2026-11-05.md`).
  const einTreffen = /^\/api\/groups\/11\/meetings\/(\d+)(\/members)?$/.exec(pfad);
  // Gruppentreffen löschen (W6): weg ist weg – Einzelabruf und Liste kennen es danach nicht mehr.
  if (einTreffen && !einTreffen[2] && methode === 'DELETE') {
    const id = Number(einTreffen[1]);
    s.geloescht.add(id);
    s.treffen = s.treffen.filter((t) => t.id !== id);
    return { status: 204 };
  }
  if (einTreffen && !einTreffen[2] && s.geloescht.has(Number(einTreffen[1])))
    return { status: 404, data: { message: 'weg' } };
  // W16: ein Mitglied darf die Anwesenheit in ChurchTools nicht sehen (nur 10111/10124).
  if (einTreffen && methode === 'GET' && fall === 'mitglied')
    return { status: 403, data: { message: 'Forbidden', messageKey: 'error.forbidden.view' } };
  if (einTreffen && methode === 'GET') {
    const id = Number(einTreffen[1]);
    const stand = s.anwesenheit.get(id);
    if (!einTreffen[2])
      return {
        status: 200,
        data: {
          id,
          startDate: s.treffen.find((t) => t.id === id)?.startDate ?? '2026-10-21T17:00:00Z',
          isCompleted: s.abgeschlossen.has(id),
          isCanceled: false,
          comment: null,
          hasEditingStarted: !!stand,
        },
      };
    return {
      status: 200,
      data: LEITUNGSTEAM.map(([personId, firstName, lastName]) => ({
        personId,
        status: stand?.get(personId) ?? 'unsure',
        member: {
          person: { title: `${firstName} ${lastName}`, domainAttributes: { firstName, lastName } },
        },
      })),
    };
  }
  // Abschließen bei der Freigabe (S6-1) – wie gemessen (S6-0): ganzer Rumpf mit `startDate`.
  if (einTreffen && !einTreffen[2] && methode === 'PUT') {
    if (!rumpf.startDate) return { status: 400, data: null };
    if (rumpf.isCompleted) s.abgeschlossen.add(Number(einTreffen[1]));
    else s.abgeschlossen.delete(Number(einTreffen[1]));
    return { status: 200, data: {} };
  }
  const checkin = /^\/api\/groups\/11\/checkin\/(\d+)$/.exec(pfad);
  const austragen = /^\/api\/groups\/11\/meetings\/(\d+)\/members\/(\d+)$/.exec(pfad);
  if ((checkin && methode === 'POST') || (austragen && methode === 'DELETE')) {
    const id = checkin ? Number(rumpf.groupMeetingId) : Number(austragen![1]);
    const person = Number((checkin ?? austragen!)[checkin ? 1 : 2]);
    const stand = s.anwesenheit.get(id) ?? new Map<number, string>();
    stand.set(
      person,
      checkin ? 'present' : typeof rumpf.status === 'string' ? rumpf.status : 'absent',
    );
    s.anwesenheit.set(id, stand);
    return { status: 200, data: {} };
  }
  const treffen = /^\/api\/groups\/(\d+)\/meetings$/.exec(pfad);
  if (treffen && treffen[1] === '11' && methode === 'POST') {
    const id = s.naechste++;
    s.treffen.push({ id, startDate: String(rumpf.startDate), isCanceled: false });
    return { status: 201, data: { id } };
  }
  if (treffen && treffen[1] === '19' && methode === 'GET')
    return { status: 200, data: TECHNIK_TREFFEN };
  if (treffen)
    return treffen[1] === '11'
      ? {
          status: 200,
          data: [{ id: 15, startDate: '2027-03-17T17:00:00Z', isCanceled: false }, ...s.treffen]
            .filter((t) => !s.geloescht.has(t.id))
            .map((t) => ({ ...t, isCompleted: s.abgeschlossen.has(t.id) })),
        }
      : {
          status: 403,
          data: { message: 'Forbidden to see group', messageKey: 'error.forbidden.view' },
        };
  const rollen = /^\/api\/groups\/(\d+)\/roles$/.exec(pfad);
  if (rollen) return { status: 200, data: ROLLEN[Number(rollen[1])] ?? [] };
  // W15-4: Gruppenkalender haben den Reiter „Besprechungsanfragen“, der Gemeindekalender (`church`) nicht.
  if (pfad === '/api/calendars')
    return {
      status: 200,
      data: [
        { id: 4, name: 'Gemeindeleitung', type: 'group' },
        { id: 2, name: 'Gottesdienst', type: 'church' },
      ],
    };
  // Kandidaten wie gemessen: Alwin einmal ohne Gruppe und einmal als Gruppenmitglied (doppelt – die App entdoppelt).
  if (pfad === '/api/calendars/4/meetingrequest/candidates')
    return {
      status: 200,
      data: [
        {
          type: 'person',
          person: { title: 'Alwin Friesen', domainType: 'person', domainIdentifier: '1' },
        },
        ...[
          [1, 'Alwin Friesen'],
          [19, 'Spike Musiker'],
          [20, 'Anna Beispiel'],
          [21, 'Ben Muster'],
        ].map(([id, title]) => ({
          type: 'groupMember',
          groupName: 'Leitungsteam',
          person: { title, domainType: 'person', domainIdentifier: String(id) },
        })),
      ],
    };
  if (pfad === '/api/permissions/definitions')
    return {
      status: 200,
      data: {
        modules: [
          {
            key: 'churchcal',
            permissions: [
              { authId: 403, key: 'view category' },
              { authId: 404, key: 'edit category' },
            ],
          },
          {
            key: 'protokolle',
            permissions: [...RECHTE, ...DATEN].map((key, i) => ({ authId: 2060 + i, key })),
          },
        ],
      },
    };
  const recht = /^\/api\/permissions\/group_role\/(\d+)$/.exec(pfad);
  if (recht) {
    const rolle = Number(recht[1]);
    const set = s.rechte.get(rolle) ?? new Set<string>();
    s.rechte.set(rolle, set);
    if (methode === 'GET')
      return {
        status: 200,
        data: [...set].map((x) => {
          const [authId, dataId] = x.split(':');
          return {
            authId: Number(authId),
            dataId: dataId === '-' ? null : Number(dataId),
            type: 'grant',
          };
        }),
      };
    if (fall === 'einrichten-fehler') return { status: 503 };
    const schluessel = `${String(rumpf.authId)}:${(rumpf.dataId as number[] | undefined)?.[0] ?? '-'}`;
    if (methode === 'PUT') set.add(schluessel);
    if (methode === 'DELETE') set.delete(schluessel);
    return { status: 204 };
  }
  if (pfad === '/api/custommodules')
    return {
      status: 200,
      data:
        fall === 'ohne-modul'
          ? [{ id: 10, shorty: 'musik-app' }]
          : [
              { id: 10, shorty: 'musik-app' },
              { id: MODUL, shorty: 'protokolle' },
            ],
    };
  if (pfad === `/api/custommodules/${MODUL}/customdatacategories`) {
    if (methode === 'POST') {
      s.kategorien.push({
        id: s.naechste++,
        shorty: String(rumpf.shorty),
        name: String(rumpf.name),
        customModuleId: MODUL,
      });
      return { status: 201, data: {} };
    }
    return { status: 200, data: s.kategorien };
  }
  const wert =
    /^\/api\/custommodules\/\d+\/customdatacategories\/(\d+)\/customdatavalues(?:\/(\d+))?$/.exec(
      pfad,
    );
  if (wert) {
    const kategorie = Number(wert[1]);
    const liste = s.werte.get(kategorie) ?? [];
    s.werte.set(kategorie, liste);
    if (methode === 'POST')
      liste.push({ id: s.naechste++, dataCategoryId: kategorie, value: String(rumpf.value) });
    const w = liste.find((x) => x.id === Number(wert[2]));
    if (methode === 'PUT' && w) w.value = String(rumpf.value);
    if (methode === 'DELETE' && w) liste.splice(liste.indexOf(w), 1);
    if (methode === 'DELETE') return { status: 204 };
    return { status: methode === 'POST' ? 201 : 200, data: methode === 'GET' ? liste : {} };
  }
  // Beiträge (S6-2) – wie gemessen 11.11.2026: `/post/groups` nennt die Gruppen, in denen man schreiben darf
  // (Fall `ohne-beitraege`: keine), `POST /posts` liefert die ID, `GET /posts/{id}` liest nach.
  if (pfad === '/api/post/groups')
    return {
      status: 200,
      data:
        fall === 'ohne-beitraege'
          ? []
          : [{ group: { title: 'Leitungsteam', domainIdentifier: '11' }, type: 'postPossible' }],
    };
  if (pfad === '/api/posts' && methode === 'POST') {
    const b = {
      id: s.naechste++,
      groupId: Number(rumpf.groupId),
      title: String(rumpf.title),
      content: String(rumpf.content),
    };
    s.beitraege.push(b);
    return { status: 201, data: b };
  }
  const beitrag = /^\/api\/posts\/(\d+)$/.exec(pfad);
  if (beitrag && methode === 'GET') {
    const b = s.beitraege.find((x) => x.id === Number(beitrag[1]));
    return b ? { status: 200, data: b } : { status: 404, data: null };
  }
  return null;
}

export function demoStarten(fall: string): void {
  // ChurchTools gibt der Erweiterung einen Behälter mit fester Höhe; auf der nackten Entwicklerseite übernimmt
  // das `body`, sonst hätte die App die Höhe 0.
  document.body.style.cssText = 'margin: 0; height: 100vh;';
  const speicher = speicherAnlegen(fall);
  if (fall === 'pruefen') pruefenSeeden(speicher, MODUL, RECHTE, DATEN);
  // Dateien (Feld „Bild“) lädt `ctHochladen` per `XMLHttpRequest` hoch – nicht über `fetch`. Die Demo nimmt sie an.
  class DemoUpload {
    status = 0;
    responseText = '';
    withCredentials = false;
    upload = { onprogress: null as unknown, onload: null as (() => void) | null };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private pfad = '';
    open(_methode: string, adresse: string): void {
      this.pfad = new URL(adresse, window.location.href).pathname;
    }
    setRequestHeader(): void {}
    abort(): void {}
    getAllResponseHeaders(): string {
      return 'content-type: application/json';
    }
    send(): void {
      setTimeout(() => {
        const a = antwort(fall, speicher, 'POST', this.pfad, {});
        this.status = a?.status ?? 404;
        this.responseText = JSON.stringify({ data: a?.data ?? null });
        this.upload.onload?.();
        this.onload?.();
      }, 40);
    }
  }
  window.XMLHttpRequest = DemoUpload as unknown as typeof XMLHttpRequest;
  window.fetch = async (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const methode = (init?.method ?? 'GET').toUpperCase();
    const rumpf =
      typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
    // Schreiben dauert in ChurchTools spürbar (Einrichten ~10 s) – etwas davon, damit „Wird eingerichtet …“ zu sehen ist.
    if (methode !== 'GET') await new Promise((r) => setTimeout(r, 40));
    // „Alle prüfen“: so langsam, dass Fortschritt und „Anhalten“ zu sehen sind.
    else if (fall === 'pruefen') await new Promise((r) => setTimeout(r, 120));
    const a = antwort(fall, speicher, methode, url.pathname, rumpf, url.searchParams);
    if (!a) return new Response('{"message":"Nicht im Demo"}', { status: 404 });
    // `/info` kommt von ChurchTools ohne die Hülle `{ data: … }` (gemessen, `shared/ct/info.ts`).
    // Fehler kommen von ChurchTools ohne Hülle (`messageKey` oben – daran erkennt `fehlerAus` ein Verbot).
    const daten =
      url.pathname === '/api/info' || a.status >= 400
        ? a.data
        : { data: a.data ?? null, ...(a.meta ? { meta: a.meta } : {}) };
    return new Response(a.status === 204 ? null : JSON.stringify(daten), {
      status: a.status,
      headers: { 'Content-Type': 'application/json' },
    });
  };
}
