import { describe, expect, it } from 'vitest';
import {
  altersgruppeText,
  aufzaehlung,
  fuerWenAus,
  fuerWenText,
  geschlechtDerZielgruppe,
  passtPerson,
  stammdatenAus,
  veranstaltungPasst,
  type FuerWenRegel,
} from './fuerWen';
import { nachPassen, offeneVeranstaltungAus, passtStand, personenAus } from './offene';
import { beschreibungMit, publicGroup, signUpPerson } from './offene.testdaten';

/** Die Veranstaltung so, wie CT sie liefert: Gruppe aus dem Erzeuger, Regel und Personen daraus gelesen. */
function veranstaltung(
  beginn: string | null,
  fuer: { targetGroup?: unknown; ageGroups?: unknown },
  personen: unknown[],
) {
  return offeneVeranstaltungAus(
    1,
    publicGroup('Test', beschreibungMit(beginn ? { beginn } : null), personen, fuer),
  )!;
}

const frauen = { id: 3, name: 'women', nameTranslated: 'Frauen' };
const maenner = { id: 2, name: 'men', nameTranslated: 'Männer' };
const gruppe = (id: number, name: string, start: number | null, end: number | null) => ({
  id,
  name,
  start,
  end,
});
const nurRegel = (z: FuerWenRegel['zielgruppe'], a: FuerWenRegel['altersgruppen'] = []) => ({
  zielgruppe: z,
  altersgruppen: a,
});

describe('Zielgruppe Männer/Frauen (E104)', () => {
  it('Frauen: nur sexId 2 passt, 1 nicht', () => {
    const r = nurRegel(frauen);
    expect(passtPerson(r, null, { sexId: 2 })).toBe(true);
    expect(passtPerson(r, null, { sexId: 1 })).toBe(false);
  });

  it('Männer: nur sexId 1 passt, 2 nicht', () => {
    const r = nurRegel(maenner);
    expect(passtPerson(r, null, { sexId: 1 })).toBe(true);
    expect(passtPerson(r, null, { sexId: 2 })).toBe(false);
  });

  it('entschieden wird am internen Namen (men/women), nicht an der Nummer und nicht am deutschen Namen', () => {
    expect(geschlechtDerZielgruppe({ id: 99, name: 'women', nameTranslated: 'Damen' })).toBe(2);
    expect(geschlechtDerZielgruppe({ id: 1, name: 'men', nameTranslated: 'Herren' })).toBe(1);
    // Ein deutscher Name allein macht keine Geschlechts-Zielgruppe.
    expect(geschlechtDerZielgruppe({ id: 3, name: 'x', nameTranslated: 'Frauen' })).toBeNull();
    expect(geschlechtDerZielgruppe({ id: 3, name: 'Frauen', nameTranslated: 'Frauen' })).toBeNull();
  });

  it('Jeder, Kinder, Jugendliche, keine Zielgruppe = für alle', () => {
    for (const z of [
      null,
      { id: 1, name: 'everyone', nameTranslated: 'Jeder' },
      { id: 4, name: 'kids', nameTranslated: 'Kinder' },
      { id: 5, name: 'juveniles', nameTranslated: 'Jugendliche' },
    ]) {
      expect(geschlechtDerZielgruppe(z)).toBeNull();
      expect(passtPerson(nurRegel(z), null, { sexId: 1 })).toBe(true);
      expect(passtPerson(nurRegel(z), null, { sexId: 2 })).toBe(true);
    }
  });

  it('unbekanntes Geschlecht (fehlt, null, 0) passt', () => {
    const r = nurRegel(frauen);
    for (const sexId of [undefined, null, 0]) expect(passtPerson(r, null, { sexId })).toBe(true);
  });
});

describe('Altersgruppen – Alter am ersten Tag (E104)', () => {
  const r = nurRegel(null, [gruppe(1, '0-12', 0, 12)]);
  const beginn = '2027-03-14';

  it('13. Geburtstag genau am Beginn: schon 13, passt nicht mehr', () => {
    expect(passtPerson(r, beginn, { geburt: '2014-03-14' })).toBe(false); // wird am Beginn 13
  });

  it('13. Geburtstag erst einen Tag nach dem Beginn: noch 12, passt', () => {
    expect(passtPerson(r, beginn, { geburt: '2014-03-15' })).toBe(true); // 13. Geburtstag erst am Tag danach
  });

  it('13. Geburtstag einen Tag vor dem Beginn: 13, passt nicht', () => {
    expect(passtPerson(r, beginn, { geburt: '2014-03-13' })).toBe(false);
  });

  it('untere Grenze 11–13: am Geburtstag zum Beginn ist man 11 (passt), einen Tag später geboren noch 10 (passt nicht)', () => {
    const g = nurRegel(null, [gruppe(1, '11-13', 11, 13)]);
    expect(passtPerson(g, beginn, { geburt: '2016-03-14' })).toBe(true);
    expect(passtPerson(g, beginn, { geburt: '2016-03-15' })).toBe(false);
  });

  it('mehrere Altersgruppen: eine davon reicht', () => {
    const g = nurRegel(null, [gruppe(1, '0-5', 0, 5), gruppe(2, '14-17', 14, 17)]);
    expect(passtPerson(g, beginn, { geburt: '2013-01-01' })).toBe(true); // 14
    expect(passtPerson(g, beginn, { geburt: '2023-01-01' })).toBe(true); // 4
    expect(passtPerson(g, beginn, { geburt: '2018-01-01' })).toBe(false); // 9: dazwischen
  });

  it('offene Grenzen: ohne Ende „ab“, ohne Anfang „bis“', () => {
    const ab = nurRegel(null, [gruppe(1, '18+', 18, null)]);
    expect(passtPerson(ab, beginn, { geburt: '2009-03-14' })).toBe(true); // genau 18
    expect(passtPerson(ab, beginn, { geburt: '2009-03-15' })).toBe(false); // 17
    const bis = nurRegel(null, [gruppe(1, 'bis 12', null, 12)]);
    expect(passtPerson(bis, beginn, { geburt: '2020-01-01' })).toBe(true);
    expect(passtPerson(bis, beginn, { geburt: '2000-01-01' })).toBe(false);
  });

  it('unbekanntes Geburtsdatum (fehlt, null, kaputt) passt; ohne Termin ebenso', () => {
    for (const geburt of [undefined, null, '', 'gestern']) {
      expect(passtPerson(r, beginn, { geburt })).toBe(true);
    }
    expect(passtPerson(r, null, { geburt: '1980-01-01' })).toBe(true);
  });

  it('Geschlecht und Alter müssen BEIDE passen', () => {
    const beide = nurRegel(frauen, [gruppe(1, '11-13', 11, 13)]);
    expect(passtPerson(beide, beginn, { sexId: 2, geburt: '2015-01-01' })).toBe(true); // 12
    expect(passtPerson(beide, beginn, { sexId: 1, geburt: '2015-01-01' })).toBe(false);
    expect(passtPerson(beide, beginn, { sexId: 2, geburt: '2000-01-01' })).toBe(false);
  });
});

describe('Regel aus CT lesen', () => {
  it('Zielgruppe und Altersgruppen aus information (gemessene Form)', () => {
    const roh = {
      targetGroup: { id: 3, name: 'women', nameTranslated: 'Frauen' },
      ageGroups: [{ id: 1, name: '11-13', start: 11, end: 13 }],
    };
    expect(fuerWenAus(roh)).toEqual({
      zielgruppe: { id: 3, name: 'women', nameTranslated: 'Frauen' },
      altersgruppen: [{ id: 1, name: '11-13', start: 11, end: 13 }],
    });
  });

  it('fehlt etwas oder ist kaputt, gilt die Veranstaltung für alle', () => {
    for (const x of [undefined, null, {}, { targetGroup: 'x', ageGroups: 5 }]) {
      expect(fuerWenAus(x)).toEqual({ zielgruppe: null, altersgruppen: [] });
    }
  });

  it('fehlende Grenzen bleiben offen (null), Zeilen ohne Nummer oder Namen fallen weg', () => {
    expect(
      fuerWenAus({
        ageGroups: [{ id: 2, name: '18+', start: 18 }, { name: 'ohne Nummer' }, { id: 3 }],
      }).altersgruppen,
    ).toEqual([{ id: 2, name: '18+', start: 18, end: null }]);
  });
});

describe('Veranstaltung als Ganzes – aus Erzeugern gebaut', () => {
  const ada = signUpPerson(1, 'Ada Muster', 'NOT_CLICKED', { sexId: 2, birthday: '1985-05-05' });
  const ben = signUpPerson(2, 'Ben Muster', 'NOT_CLICKED', { sexId: 1, birthday: '2018-02-02' });
  const cleo = signUpPerson(3, 'Cleo Muster', 'NOT_CLICKED', { sexId: 2, birthday: '2014-01-01' });
  const frauenZ = { targetGroup: { id: 3, name: 'women', nameTranslated: 'Frauen' } };

  it('Frauen: passt für Ada (Ben nicht) – das Etikett nennt nur, wer passt', () => {
    const v = veranstaltung('2027-03-14T09:00', frauenZ, [ada, ben]);
    expect(passtStand(v)).toEqual({ passt: true, etikett: 'passt für Ada' });
  });

  it('mehrere passende Personen: „Ada und Cleo“, bei dreien mit Komma', () => {
    const v = veranstaltung('2027-03-14T09:00', frauenZ, [ada, ben, cleo]);
    expect(passtStand(v).etikett).toBe('passt für Ada und Cleo');
    expect(aufzaehlung(['Ada', 'Ben', 'Cleo'])).toBe('Ada, Ben und Cleo');
  });

  it('passt niemand, passt die Veranstaltung nicht – kein Etikett', () => {
    const v = veranstaltung('2027-03-14T09:00', frauenZ, [ben]);
    expect(passtStand(v)).toEqual({ passt: false, etikett: null });
  });

  it('Altersgruppe 0–12: Ben (9) passt, Ada nicht', () => {
    const v = veranstaltung(
      '2027-03-14T09:00',
      { ageGroups: [{ id: 1, name: '0-12', start: 0, end: 12 }] },
      [ada, ben],
    );
    expect(passtStand(v)).toEqual({ passt: true, etikett: 'passt für Ben' });
  });

  it('unbekannte Daten (kein formData) passen – bei den Kindern fehlt es meist', () => {
    const v = veranstaltung('2027-03-14T09:00', frauenZ, [
      signUpPerson(9, 'Dora Muster', 'NOT_CLICKED'),
    ]);
    expect(passtStand(v)).toEqual({ passt: true, etikett: 'passt für Dora' });
  });

  it('für alle: passt, aber nichts zu sagen', () => {
    expect(passtStand(veranstaltung('2027-03-14T09:00', {}, [ada, ben]))).toEqual({
      passt: true,
      etikett: null,
    });
    // „Kinder“ als Zielgruppe ohne Altersgruppe schließt niemanden aus.
    expect(
      passtStand(
        veranstaltung(
          '2027-03-14T09:00',
          { targetGroup: { id: 4, name: 'kids', nameTranslated: 'Kinder' } },
          [ada],
        ),
      ),
    ).toEqual({ passt: true, etikett: null });
  });

  it('wer schon angemeldet ist, zählt nicht; sind alle dabei, bleibt die Veranstaltung wie bisher oben', () => {
    const adaDabei = signUpPerson(1, 'Ada Muster', 'IN_GROUP', { sexId: 2 });
    // Nur Ben ist anmeldbar, und er passt nicht zu „Frauen“.
    expect(passtStand(veranstaltung('2027-03-14T09:00', frauenZ, [adaDabei, ben])).passt).toBe(
      false,
    );
    // Alle dabei: nichts zu beurteilen.
    expect(passtStand(veranstaltung('2027-03-14T09:00', frauenZ, [adaDabei]))).toEqual({
      passt: true,
      etikett: null,
    });
    // CT nennt keine Personen.
    expect(veranstaltungPasst(fuerWenAus(frauenZ), null, [])).toEqual({
      passt: true,
      etikett: null,
    });
  });

  it('Sortieren: Passendes oben in der alten Reihenfolge, der Rest in „weitere“', () => {
    const a = veranstaltung('2027-03-14T09:00', frauenZ, [ben]); // passt nicht
    const b = veranstaltung('2027-03-15T09:00', {}, [ben]);
    const c = veranstaltung('2027-03-16T09:00', frauenZ, [ada]);
    const { passend, weitere } = nachPassen([a, b, c]);
    expect(passend).toEqual([b, c]);
    expect(weitere).toEqual([a]);
  });

  it('personenAus nimmt Geschlecht nur bei 1/2 aus formData', () => {
    const p = personenAus([
      signUpPerson(1, 'A B', 'NOT_CLICKED', { sexId: 2 }),
      signUpPerson(2, 'C D', 'NOT_CLICKED', { sexId: 0 }),
      signUpPerson(3, 'E F', 'NOT_CLICKED', { sexId: '1' }),
      signUpPerson(4, 'G H', 'NOT_CLICKED'),
    ]);
    expect(p.map((x) => x.sexId)).toEqual([2, undefined, 1, undefined]);
    expect('sexId' in p[1]).toBe(false);
  });
});

describe('Stammdaten lesen (gemessen 14.12.2026)', () => {
  it('Zielgruppen mit internem und übersetztem Namen, Altersgruppen mit Grenzen; kaputte Zeilen fallen weg', () => {
    expect(
      stammdatenAus(
        [
          { id: 3, name: 'women', nameTranslated: 'Frauen', sortKey: 3 },
          { id: 9, name: 'ohne-uebersetzung' },
          { name: 'ohne Nummer' },
        ],
        [{ id: 1, name: '0-12', nameTranslated: '0-12', sortKey: 1, start: 0, end: 12 }, 'x'],
      ),
    ).toEqual({
      zielgruppen: [
        { id: 3, name: 'women', nameTranslated: 'Frauen' },
        { id: 9, name: 'ohne-uebersetzung', nameTranslated: 'ohne-uebersetzung' },
      ],
      altersgruppen: [{ id: 1, name: '0-12', start: 0, end: 12 }],
    });
    expect(stammdatenAus(null, undefined)).toEqual({ zielgruppen: [], altersgruppen: [] });
  });
});

describe('Text der Regel', () => {
  it('Zielgruppe und Altersgruppen; nichts = null', () => {
    expect(fuerWenText(nurRegel(null))).toBeNull();
    expect(fuerWenText(nurRegel(frauen))).toBe('Frauen');
    expect(fuerWenText(nurRegel(frauen, [gruppe(1, '11-13', 11, 13)]))).toBe(
      'Frauen · 11–13 Jahre',
    );
    expect(fuerWenText(nurRegel(null, [gruppe(1, '0-5', 0, 5), gruppe(2, '18+', 18, null)]))).toBe(
      '0–5 Jahre oder ab 18 Jahren',
    );
    expect(altersgruppeText(gruppe(3, 'Teens', null, null))).toBe('Teens');
  });
});
