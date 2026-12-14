import { describe, expect, it } from 'vitest';
import { einstellungenLesen } from './formular';
import {
  chipsAus,
  etikettenAus,
  kannAnmelden,
  nachBeginn,
  offeneVeranstaltungAus,
  ohneVergangene,
  personenAus,
  standWort,
  type AnmeldePerson,
} from './offene';
import { beschreibungMit, publicGroup, signUpPerson } from './offene.testdaten';
import { terminZeile } from './termin';

describe('personenAus – Geburtstag aus formData (L2b)', () => {
  const roh = (formData: unknown) =>
    personenAus([signUpPerson(202, 'Ben Muster', 'NOT_CLICKED', formData)])[0];

  it('ein Datum als JJJJ-MM-TT wird übernommen (auch mit Uhrzeit dahinter)', () => {
    expect(roh({ birthday: '2015-06-02' }).geburtstag).toBe('2015-06-02');
    expect(roh({ birthday: '2015-06-02T00:00:00Z' }).geburtstag).toBe('2015-06-02');
  });

  it('fehlt er oder hat er eine andere Form, bleibt er leer – nie etwas Erratenes', () => {
    for (const x of [
      undefined,
      null,
      {},
      { birthday: '' },
      { birthday: '02.06.2015' },
      { birthday: 5 },
      'x',
    ]) {
      expect('geburtstag' in roh(x)).toBe(false);
    }
  });
});

describe('personenAus – signUpPersons lesen', () => {
  it('Nummer, Name, Vorname (erstes Wort des Titels) und Stand', () => {
    expect(
      personenAus([
        signUpPerson(201, 'Anna Muster', 'NOT_CLICKED'),
        signUpPerson(202, 'Ben Muster', 'IN_GROUP'),
        signUpPerson(203, 'Lia Maria Muster', 'REQUESTED'),
      ]),
    ).toEqual([
      { id: 201, name: 'Anna Muster', vorname: 'Anna', nachname: 'Muster', stand: 'NOT_CLICKED' },
      { id: 202, name: 'Ben Muster', vorname: 'Ben', nachname: 'Muster', stand: 'IN_GROUP' },
      // Ohne `lastName` gilt der Rest des Titels – Vor- und Nachname zusammen ergeben wieder den Namen.
      {
        id: 203,
        name: 'Lia Maria Muster',
        vorname: 'Lia',
        nachname: 'Maria Muster',
        stand: 'REQUESTED',
      },
    ]);
  });

  it('der Nachname aus domainAttributes.lastName hat Vorrang', () => {
    const p = signUpPerson(5, 'Dr. Ada von Muster', 'IN_GROUP');
    (p.person as Record<string, unknown>).domainAttributes = {
      firstName: 'Ada',
      lastName: 'von Muster',
    };
    expect(personenAus([p])[0]).toMatchObject({ vorname: 'Ada', nachname: 'von Muster' });
  });

  it('der Vorname aus domainAttributes.firstName hat Vorrang', () => {
    const p = signUpPerson(5, 'Dr. Ada Muster', 'IN_GROUP');
    (p.person as Record<string, unknown>).domainAttributes = { firstName: 'Ada' };
    expect(personenAus([p])[0].vorname).toBe('Ada');
  });

  it('ein unbekannter Stand zeigt nichts an (NOT_CLICKED); Unlesbares fällt einzeln weg', () => {
    const liste = personenAus([
      signUpPerson(1, 'Eins Muster', 'WAS_NEUES'),
      { person: { title: 'Ohne Nummer' }, status: 'IN_GROUP' },
      { person: { title: ' ', domainIdentifier: '7' }, status: 'IN_GROUP' },
      null,
      signUpPerson(2, 'Zwei Muster', 'IN_GROUP'),
    ]);
    expect(liste.map((p) => [p.id, p.stand])).toEqual([
      [1, 'NOT_CLICKED'],
      [2, 'IN_GROUP'],
    ]);
  });

  it('keine Liste → keine Personen (nie eine Ausnahme)', () => {
    expect(personenAus(undefined)).toEqual([]);
    expect(personenAus({})).toEqual([]);
  });
});

describe('offeneVeranstaltungAus – nur Gruppen der Erweiterung', () => {
  const termin = { beginn: '2026-11-21T10:00', ende: null, ort: 'Gemeindehaus' };

  it('erkennt die Gruppe an den Einstellungen der Beschreibung (der Erzeuger schreibt sie)', () => {
    const note = beschreibungMit(termin);
    // Gegenprobe, dass die Testdaten wirklich unsere Einstellungen tragen – sonst prüfte der Test nichts.
    expect(einstellungenLesen(note)).not.toBeNull();
    const v = offeneVeranstaltungAus(
      601,
      publicGroup('Frauentreff', note, [signUpPerson(1, 'Anna Muster', 'NOT_CLICKED')]),
    );
    expect(v).toMatchObject({ id: 601, name: 'Frauentreff', tag: '2026-11-21' });
    expect(v?.personen).toHaveLength(1);
  });

  it('Datum und Ort kommen aus der Zeile des öffentlichen Formulars (terminZeile)', () => {
    const v = offeneVeranstaltungAus(601, publicGroup('Frauentreff', beschreibungMit(termin)))!;
    expect(v.wann).toBe(terminZeile(v.veranstaltung.einstellungen));
    expect(v.wann).toBe('Sa, 21.11.2026 · Gemeindehaus');
  });

  it('mehrtägig: mit dem Endtag; ohne Termin: „Termin folgt“ und kein Sortier-Tag', () => {
    const mehr = offeneVeranstaltungAus(
      1,
      publicGroup('Freizeit', beschreibungMit({ ...termin, ende: '2026-11-23T14:00' })),
    )!;
    expect(mehr.wann).toBe('Sa, 21.11.2026 – Mo, 23.11.2026 · Gemeindehaus');
    const ohne = offeneVeranstaltungAus(2, publicGroup('Später', beschreibungMit(null)))!;
    expect(ohne.wann).toBe('Termin folgt');
    expect(ohne.tag).toBeNull();
  });

  it('eine Gruppe ohne unsere Einstellungen ist keine Veranstaltung der Erweiterung', () => {
    expect(
      offeneVeranstaltungAus(650, publicGroup('Hauskreis', 'Wir treffen uns montags.')),
    ).toBeNull();
    expect(offeneVeranstaltungAus(651, publicGroup('Ohne Notiz', null))).toBeNull();
    expect(offeneVeranstaltungAus(652, null)).toBeNull();
  });
});

describe('nachBeginn', () => {
  const v = (id: number, name: string, beginn: string | null) =>
    offeneVeranstaltungAus(
      id,
      publicGroup(name, beschreibungMit(beginn ? { beginn: `${beginn}T10:00` } : null)),
    )!;

  it('früheste zuerst, ohne Termin ans Ende, gleicher Tag nach Name', () => {
    const liste = nachBeginn([
      v(1, 'Ohne', null),
      v(2, 'Spät', '2026-12-24'),
      v(3, 'Zebra', '2026-11-21'),
      v(4, 'Affe', '2026-11-21'),
    ]);
    expect(liste.map((x) => x.name)).toEqual(['Affe', 'Zebra', 'Spät', 'Ohne']);
  });

  it('ändert die übergebene Liste nicht', () => {
    const roh = [v(1, 'B', '2026-12-01'), v(2, 'A', '2026-11-01')];
    nachBeginn(roh);
    expect(roh.map((x) => x.name)).toEqual(['B', 'A']);
  });
});

describe('chipsAus – „Für wen?“ von der ersten Veranstaltung mit Personen', () => {
  const mit = (id: number, personen: unknown[]) =>
    offeneVeranstaltungAus(id, publicGroup(`V${id}`, beschreibungMit(null), personen))!;

  it('nimmt die erste Veranstaltung, die Personen nennt', () => {
    const liste = [
      mit(1, []),
      mit(2, [signUpPerson(9, 'Anna Muster', 'NOT_CLICKED')]),
      mit(3, [signUpPerson(8, 'Fremd Muster', 'NOT_CLICKED')]),
    ];
    expect(chipsAus(liste).map((p) => p.id)).toEqual([9]);
  });

  it('keine Veranstaltung oder keine Personen → leer', () => {
    expect(chipsAus([])).toEqual([]);
    expect(chipsAus([mit(1, [])])).toEqual([]);
  });
});

describe('etikettenAus – Stand der Personen → Etikett', () => {
  const p = (vorname: string, stand: AnmeldePerson['stand']): AnmeldePerson => ({
    id: vorname.length,
    name: `${vorname} Muster`,
    vorname,
    nachname: 'Muster',
    stand,
  });

  it('eine Person: IN_GROUP „angemeldet“ (grün), REQUESTED „angefragt“ (blau), ohne Vornamen', () => {
    expect(etikettenAus([p('Anna', 'IN_GROUP')])).toEqual([{ text: 'angemeldet', ton: 'gruen' }]);
    expect(etikettenAus([p('Anna', 'REQUESTED')])).toEqual([{ text: 'angefragt', ton: 'blau' }]);
  });

  it('NOT_CLICKED gibt kein Etikett', () => {
    expect(etikettenAus([p('Anna', 'NOT_CLICKED')])).toEqual([]);
    expect(etikettenAus([])).toEqual([]);
  });

  it('mehrere Personen: je Person ein Etikett mit Vornamen, nur wer einen Stand hat', () => {
    expect(
      etikettenAus([p('Anna', 'NOT_CLICKED'), p('Ben', 'IN_GROUP'), p('Lia', 'REQUESTED')]),
    ).toEqual([
      { text: 'Ben: angemeldet', ton: 'gruen' },
      { text: 'Lia: angefragt', ton: 'blau' },
    ]);
  });

  it('auch bei mehreren Personen ohne Stand: kein Etikett', () => {
    expect(etikettenAus([p('Anna', 'NOT_CLICKED'), p('Ben', 'NOT_CLICKED')])).toEqual([]);
  });

  it('der Stand wird gegen die Erzeuger gelesen: signUpPersons → personenAus → Etikett', () => {
    const v = offeneVeranstaltungAus(
      602,
      publicGroup('Kindertag', beschreibungMit(null), [
        signUpPerson(201, 'Anna Muster', 'NOT_CLICKED'),
        signUpPerson(202, 'Ben Muster', 'IN_GROUP'),
      ]),
    )!;
    expect(etikettenAus(v.personen).map((e) => e.text)).toEqual(['Ben: angemeldet']);
  });
});

describe('ohneVergangene – E111: Vergangenes ausblenden', () => {
  const v = (name: string, termin: Parameters<typeof beschreibungMit>[0]) =>
    offeneVeranstaltungAus(1, publicGroup(name, beschreibungMit(termin)))!;
  const namen = (l: ReturnType<typeof ohneVergangene>) => l.map((x) => x.name);
  const liste = [
    v('Gestern vorbei', { beginn: '2026-12-10T10:00' }),
    v('Heute', { beginn: '2026-12-11T10:00' }),
    v('Mehrtägig, noch im Gang', { beginn: '2026-12-09T10:00', ende: '2026-12-12T14:00' }),
    v('Mehrtägig, gestern zu Ende', { beginn: '2026-12-08T10:00', ende: '2026-12-10T14:00' }),
    v('Später', { beginn: '2027-01-05T10:00' }),
    v('Ohne Termin', null),
  ];

  it('Ende (ohne Ende: Beginn) vor heute fällt weg; am Tag selbst und später bleibt es; ohne Termin bleibt es', () => {
    expect(namen(ohneVergangene(liste, '2026-12-11'))).toEqual([
      'Heute',
      'Mehrtägig, noch im Gang',
      'Später',
      'Ohne Termin',
    ]);
  });

  it('`heute` ist ein Parameter: einen Tag später fällt „Heute“ weg', () => {
    expect(namen(ohneVergangene(liste, '2026-12-12'))).toEqual([
      'Mehrtägig, noch im Gang',
      'Später',
      'Ohne Termin',
    ]);
  });

  it('der letzte Tag kommt aus letzterTagVon (Termin-Regel), nicht aus einer eigenen Rechnung', () => {
    expect(liste[2].letzterTag).toBe('2026-12-12');
    expect(liste[0].letzterTag).toBe('2026-12-10');
    expect(liste[5].letzterTag).toBeNull();
  });
});

describe('Leitung (R2-1): ChurchTools zählt Leiter als „in der Gruppe“', () => {
  const personen = [
    signUpPerson(201, 'Anna Muster', 'IN_GROUP'),
    signUpPerson(202, 'Ben Muster', 'IN_GROUP'),
    signUpPerson(203, 'Lia Muster', 'NOT_CLICKED'),
  ];
  const veranstaltung = (leitung?: number[]) =>
    offeneVeranstaltungAus(
      604,
      publicGroup('Lobpreisabend', beschreibungMit(null, leitung ? { leitung } : {}), personen),
    )!;

  it('wer in der Leitung steht, bekommt „Leitung“ statt „angemeldet“ – die anderen behalten ihr Wort', () => {
    const v = veranstaltung([201]);
    expect(v.personen.map((p) => p.stand)).toEqual(['LEITUNG', 'IN_GROUP', 'NOT_CLICKED']);
    expect(etikettenAus(v.personen)).toEqual([
      { text: 'Anna: Leitung', ton: 'blau' },
      { text: 'Ben: angemeldet', ton: 'gruen' },
    ]);
  });

  it('der Stand kommt gegen die Erzeuger aus den Einstellungen (Schreiben → Lesen), nicht aus einem Literal', () => {
    expect(einstellungenLesen(beschreibungMit(null, { leitung: [201] }))?.leitung).toEqual([201]);
  });

  it('ohne Angabe in der Veranstaltung (alte Veranstaltung): alles wie bisher', () => {
    expect(veranstaltung().personen.map((p) => p.stand)).toEqual([
      'IN_GROUP',
      'IN_GROUP',
      'NOT_CLICKED',
    ]);
  });

  it('wer nicht „in der Gruppe“ ist, bleibt, wie ChurchTools es nennt – „Leitung“ ersetzt nur „angemeldet“', () => {
    const v = offeneVeranstaltungAus(
      1,
      publicGroup('X', beschreibungMit(null, { leitung: [203] }), personen),
    )!;
    expect(v.personen.find((p) => p.id === 203)?.stand).toBe('NOT_CLICKED');
  });

  it('das Wort ist EINES für Liste und Fenster (standWort); „Anmelden“ bleibt nur bei NOT_CLICKED', () => {
    expect(standWort('LEITUNG')).toEqual({ text: 'Leitung', ton: 'blau' });
    expect(kannAnmelden({ personen: veranstaltung([201]).personen })).toBe(true);
    expect(kannAnmelden({ personen: veranstaltung([201]).personen.slice(0, 2) })).toBe(false);
  });
});

describe('kannAnmelden und standWort', () => {
  const p = (stand: AnmeldePerson['stand']): AnmeldePerson => ({
    id: 1,
    name: 'A M',
    vorname: 'A',
    nachname: 'M',
    stand,
  });

  it('Anmelden gibt es, solange jemand noch nicht dabei ist', () => {
    expect(kannAnmelden({ personen: [p('NOT_CLICKED')] })).toBe(true);
    expect(kannAnmelden({ personen: [p('IN_GROUP'), p('NOT_CLICKED')] })).toBe(true);
  });

  it('alle schon dabei (angemeldet oder angefragt) oder keine Personen: kein „Anmelden“', () => {
    expect(kannAnmelden({ personen: [p('IN_GROUP'), p('REQUESTED')] })).toBe(false);
    expect(kannAnmelden({ personen: [] })).toBe(false);
  });

  it('das Wort zum Stand ist dasselbe wie in den Etiketten der Zeile', () => {
    expect(standWort('IN_GROUP')).toEqual({ text: 'angemeldet', ton: 'gruen' });
    expect(standWort('REQUESTED')).toEqual({ text: 'angefragt', ton: 'blau' });
    expect(standWort('NOT_CLICKED')).toBeNull();
    expect(etikettenAus([p('IN_GROUP')])[0]).toEqual(standWort('IN_GROUP'));
  });
});
