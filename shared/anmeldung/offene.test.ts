import { describe, expect, it } from 'vitest';
import { einstellungenLesen } from './formular';
import {
  chipsAus,
  etikettenAus,
  nachBeginn,
  offeneVeranstaltungAus,
  personenAus,
  type AnmeldePerson,
} from './offene';
import { beschreibungMit, publicGroup, signUpPerson } from './offene.testdaten';
import { terminZeile } from './termin';

describe('personenAus – signUpPersons lesen', () => {
  it('Nummer, Name, Vorname (erstes Wort des Titels) und Stand', () => {
    expect(
      personenAus([
        signUpPerson(201, 'Anna Muster', 'NOT_CLICKED'),
        signUpPerson(202, 'Ben Muster', 'IN_GROUP'),
        signUpPerson(203, 'Lia Maria Muster', 'REQUESTED'),
      ]),
    ).toEqual([
      { id: 201, name: 'Anna Muster', vorname: 'Anna', stand: 'NOT_CLICKED' },
      { id: 202, name: 'Ben Muster', vorname: 'Ben', stand: 'IN_GROUP' },
      { id: 203, name: 'Lia Maria Muster', vorname: 'Lia', stand: 'REQUESTED' },
    ]);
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
