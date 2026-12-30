import { describe, expect, it } from 'vitest';
import { CT, antworten, einstellungen } from './senden.testdaten';
import { PasstNicht, anmeldungAufbauen, type CtFormular } from './senden';
import {
  ANREDE_CT,
  ANREDE_WORTE,
  anredeAntwort,
  anredeAus,
  anredeFeld,
  anredeOffen,
  anredeVonPerson,
  anredeWert,
  anredenVon,
  mitWorten,
} from './anrede';
import { handFelder, handStart } from './vonHand';
import { BEREICH_FEST, EMPFOHLEN } from './baukasten';
import { neueEinstellungen } from './vorlagen';
import {
  ctAblage,
  einstellungenEntpacken,
  einstellungenPacken,
  pruefeAntworten,
  type Feld,
  type OeffentlicheEinstellungen,
} from './formular';
import { anmeldungenAus, mitgliederstandAus, type PersonDaten } from './liste';
import { FELDER, HEUTE, PERSONEN, STICHTAG, e, mitglieder } from './liste.testdaten';
import { frageAntwort, fragen, frageSchluessel, teilnehmerZelle } from './druckliste';
import { mailFragen } from './mailAntworten';
import { antwortAlsText, teamFragen } from './teamMail';
import { antwortenAus, bedingungsBefunde } from './antwortenAusListe';

/**
 * **E77 Anrede** (gemessen M18 09.12.2026): Frau / Herr je Person, ins Personenfeld `sexId` (2 / 1) – derselbe Weg wie
 * die Adresse (F4). Leere Antworten werden nie geschickt; angezeigt wird nur „Frau“ oder „Herr“.
 */
const WAHL = { option: 0, extras: [] };
/** Das ChurchTools-Formular mit der Anrede – Nummer wie auf der Test-Instanz (M18). */
const CT_ANREDE: CtFormular = {
  ...CT,
  form: [...CT.form, { id: 9, type: 'person', name: 'sexId' }],
};
const baustein = (zustand: Feld['zustand'] = 'freiwillig'): Feld => ({
  ...EMPFOHLEN.find((x) => x.id === 'anrede')!.feld,
  zustand,
});
/** Die Einstellungen mit der Anrede bei den Personen – vor den festen Feldern am Ende, wie im Baukasten. */
function mitAnrede(
  zustand?: Feld['zustand'],
  x: OeffentlicheEinstellungen = einstellungen(),
): OeffentlicheEinstellungen {
  const liste = x.formular.person;
  x.formular.person = [...liste.slice(0, 1), baustein(zustand), ...liste.slice(1)];
  return x;
}
const wert = (form: { id: string; type: string; value: string | string[] }[], id: number) =>
  form.find((y) => y.id === String(id) && y.type === 'person')?.value;

describe('Baustein „Anrede“ (E77)', () => {
  it('ist ein Personenfeld je Person – keine Spalte in der Mitgliederliste', () => {
    expect(ctAblage(baustein())).toEqual({ ort: 'person', feld: 'anrede' });
    expect(EMPFOHLEN.find((x) => x.id === 'anrede')).toMatchObject({
      name: 'Anrede / Geschlecht',
      bereich: 'person',
      feld: { typ: 'anrede', art: 'standard', zustand: 'freiwillig' },
    });
    expect(BEREICH_FEST.anrede).toBe('person');
  });

  it('Frau → 2, Herr → 1 (sexId in ChurchTools); alles andere wird nicht geschickt', () => {
    expect(ANREDE_CT).toBe('sexId');
    expect(anredenVon(baustein()).map((a) => [a.name, anredeWert(a.name)])).toEqual([
      ['Frau', '2'],
      ['Herr', '1'],
    ]);
    for (const w of [undefined, '', ' ', 'divers', true, ['Frau']])
      expect(anredeWert(w)).toBeNull();
    expect(anredeAus('Herr', {})).toBe('Herr');
    expect(anredeAus('herr', {})).toBeNull();
  });

  it('aus dem Profil: 2 → Frau, 1 → Herr; 0, 3, fehlt → keine Antwort (nie „unbekannt“)', () => {
    expect(anredeVonPerson({ sexId: 2 }, {})).toBe('Frau');
    expect(anredeVonPerson({ sexId: 1 }, {})).toBe('Herr');
    expect(anredeVonPerson({ sexId: '2' }, {})).toBe('Frau');
    for (const sexId of [0, 3, null, undefined, 'x'])
      expect(anredeVonPerson({ sexId }, {})).toBeNull();
    expect(anredeVonPerson(null, {})).toBeNull();
  });

  it('offen (darf nachgetragen werden) nur ohne Angabe: fehlt oder 0 – „divers“ zählt als Angabe', () => {
    expect(anredeOffen({})).toBe(true);
    expect(anredeOffen({ sexId: null })).toBe(true);
    expect(anredeOffen({ sexId: 0 })).toBe(true);
    for (const sexId of [1, 2, 3]) expect(anredeOffen({ sexId })).toBe(false);
  });

  it('der eingeschaltete Baustein und die Antwort einer Person – ausgeschaltet keiner', () => {
    expect(anredeFeld(mitAnrede().formular)?.id).toBe('anrede');
    expect(anredeFeld(mitAnrede('aus').formular)).toBeNull();
    expect(anredeFeld(einstellungen().formular)).toBeNull();
    const a = antworten();
    a.personen[1].anrede = 'Frau';
    expect(anredeAntwort(mitAnrede().formular, a, 1)).toBe('Frau');
    expect(anredeAntwort(mitAnrede('aus').formular, a, 1)).toBeUndefined();
  });
});

describe('Pflicht (E77)', () => {
  it('Pflicht: jede Person braucht eine Anrede; freiwillig: leer ist in Ordnung', () => {
    const a = antworten();
    a.personen[0].anrede = 'Herr';
    expect(pruefeAntworten(mitAnrede('pflicht'), a)).toEqual(['personen.1.anrede']);
    a.personen[1].anrede = 'Frau';
    expect(pruefeAntworten(mitAnrede('pflicht'), a)).toEqual([]);
    expect(pruefeAntworten(mitAnrede(), antworten())).toEqual([]);
  });
});

describe('Absenden (E77)', () => {
  it('jede Person bekommt ihre Anrede ins Personenfeld sexId (Frau 2, Herr 1)', () => {
    const a = antworten();
    a.personen[0].anrede = 'Herr';
    a.personen[1].anrede = 'Frau';
    const [jonas, lena] = anmeldungAufbauen(mitAnrede(), a, WAHL, HEUTE, CT_ANREDE).forms;
    expect(wert(jonas.form, 9)).toBe('1');
    expect(wert(lena.form, 9)).toBe('2');
  });

  it('ohne Antwort oder ausgeschaltet: kein sexId – eine leere Antwort würde das Profil leeren', () => {
    const a = antworten();
    a.personen[0].anrede = 'Herr';
    const [jonas, lena] = anmeldungAufbauen(mitAnrede(), a, WAHL, HEUTE, CT_ANREDE).forms;
    expect(wert(jonas.form, 9)).toBe('1');
    expect(wert(lena.form, 9)).toBeUndefined();
    const aus = anmeldungAufbauen(mitAnrede('aus'), a, WAHL, HEUTE, CT_ANREDE).forms;
    expect(aus.flatMap((f) => f.form.filter((y) => y.id === '9'))).toEqual([]);
  });

  it('fehlt das Feld im ChurchTools-Formular, wird nichts geschickt (PasstNicht)', () => {
    const a = antworten();
    a.personen[0].anrede = 'Frau';
    expect(() => anmeldungAufbauen(mitAnrede(), a, WAHL, HEUTE, CT)).toThrow(PasstNicht);
  });
});

describe('Von Hand (E77)', () => {
  const person = (sexId?: number) => ({
    vor: 'Jonas',
    nach: 'Beispiel',
    geburtstag: null,
    email: null,
    adresse: null,
    ...(sexId === undefined ? {} : { sexId }),
  });

  it('vorbelegt mit der Anrede aus dem Profil – ohne (0, divers, neue Person) bleibt sie leer', () => {
    expect(handStart(mitAnrede(), person(2)).personen[0].anrede).toBe('Frau');
    expect(handStart(mitAnrede(), person(1)).personen[0].anrede).toBe('Herr');
    for (const p of [person(0), person(3), person()])
      expect(handStart(mitAnrede(), p).personen[0].anrede).toBeUndefined();
    expect(handStart(mitAnrede('aus'), person(2)).personen[0].anrede).toBeUndefined();
  });

  it('die Gruppenfelder von Hand scheitern nicht an einer Anrede (sexId steht im Formular von Hand)', () => {
    const x = mitAnrede(undefined, e());
    const a = handStart(x, person(2));
    expect(() =>
      handFelder(x, a, WAHL, HEUTE, FELDER, { nr: 'HAND01', mitPlatz: true, papier: null }),
    ).not.toThrow();
  });
});

describe('Anzeige aus dem Profil (E77)', () => {
  /** Jonas (10) Herr, Lena (11) ohne Angabe im Profil. */
  const personen = (lena?: number) =>
    new Map<number, PersonDaten>([
      [10, { ...PERSONEN.get(10)!, sexId: 1 }],
      [11, { ...PERSONEN.get(11)!, ...(lena === undefined ? {} : { sexId: lena }) }],
    ]);
  const liste = (x: OeffentlicheEinstellungen, p = personen()) =>
    anmeldungenAus(
      x,
      mitgliederstandAus(mitglieder('AAAAAA', [true, true], 10), [], FELDER, new Set([35]), p),
      STICHTAG,
    );
  const x = () => mitAnrede(undefined, e());
  const schluessel = frageSchluessel(baustein());

  it('ist eine Frage des Katalogs (Tabelle, Druckliste, Team-Mail), solange sie im Formular ist', () => {
    expect(fragen(x()).map((f) => f.id)).toContain('anrede');
    expect(teamFragen(x()).map((f) => f.id)).toContain('anrede');
    expect(fragen(mitAnrede('aus', e())).map((f) => f.id)).not.toContain('anrede');
  });

  it('je Person „Frau“/„Herr“ aus dem Profil – 0, 3 oder nicht zu sehen bleibt leer', () => {
    const y = x();
    const [a] = liste(y, personen(2));
    expect(a.personen.map((p) => teilnehmerZelle(y, schluessel, a, p))).toEqual(['Herr', 'Frau']);
    for (const lena of [0, 3, undefined]) {
      const [b] = liste(y, personen(lena));
      expect(teilnehmerZelle(y, schluessel, b, b.personen[1])).toBe('');
    }
    // In der Zeile der Anmeldung gibt es Fragen je Person nicht.
    expect(frageAntwort(y, y.formular.person.find((f) => f.id === 'anrede')!, a, null)).toBeNull();
  });

  it('nicht in den Mail-Bausteinen – was ChurchTools dafür einsetzt, ist nicht gemessen', () => {
    expect(mailFragen(x()).map((f) => f.id)).not.toContain('anrede');
  });

  it('Team-Mail: die Antwort aus dem Formular, nur „Frau“ oder „Herr“', () => {
    expect(antwortAlsText(baustein(), { anrede: 'Frau' })).toBe('Frau');
    expect(antwortAlsText(baustein(), { anrede: 'kaputt' })).toBeNull();
    expect(antwortAlsText(baustein(), {})).toBeNull();
  });

  it('nicht im Rückweg der Antworten – die Anrede im Profil meldet die Nachprüfung nicht', () => {
    const y = x();
    const l = liste(y, personen(2));
    expect(antwortenAus(y, l[0]).personen.every((p) => p.anrede === undefined)).toBe(true);
    expect(bedingungsBefunde(y, l)).toEqual([]);
  });
});

describe('Antworten „weiblich / männlich“', () => {
  const geschlecht = (): Feld => ({ ...baustein(), worte: 'geschlecht', frage: 'Geschlecht' });
  const mitGeschlecht = (x: OeffentlicheEinstellungen = einstellungen()) => {
    const liste = x.formular.person;
    x.formular.person = [...liste.slice(0, 1), geschlecht(), ...liste.slice(1)];
    return x;
  };

  it('ohne Angabe bleibt es bei „Frau / Herr“ – mit ihr gelten weiblich (2) und männlich (1)', () => {
    expect(anredenVon(baustein()).map((a) => a.name)).toEqual(['Frau', 'Herr']);
    expect(anredenVon(geschlecht()).map((a) => [a.name, anredeWert(a.name)])).toEqual([
      ['weiblich', '2'],
      ['männlich', '1'],
    ]);
    expect(anredeVonPerson({ sexId: 2 }, geschlecht())).toBe('weiblich');
    expect(anredeVonPerson({ sexId: 1 }, geschlecht())).toBe('männlich');
    for (const sexId of [0, 3]) expect(anredeVonPerson({ sexId }, geschlecht())).toBeNull();
  });

  it('eine Antwort aus dem anderen Wort-Paar (umgestellt, Formular noch offen) zählt weiter', () => {
    expect(anredeWert('Frau')).toBe('2');
    expect(anredeAus('Frau', geschlecht())).toBe('weiblich');
    expect(anredeAus('männlich', baustein())).toBe('Herr');
    expect(anredeAus('divers', geschlecht())).toBeNull();
  });

  it('die Vorgabe-Frage zieht mit, hin und zurück – eine selbst geschriebene bleibt', () => {
    expect(mitWorten({ frage: 'Anrede' }, 'geschlecht')).toEqual({
      worte: 'geschlecht',
      frage: 'Geschlecht',
    });
    expect(mitWorten({ worte: 'geschlecht', frage: 'Geschlecht' }, 'anrede')).toEqual({
      worte: undefined,
      frage: 'Anrede',
    });
    expect(mitWorten({ frage: 'Junge oder Mädchen?' }, 'geschlecht').frage).toBe(
      'Junge oder Mädchen?',
    );
    expect(mitWorten({ worte: 'geschlecht', frage: 'Anrede' }, 'anrede').frage).toBe('Anrede');
    expect(ANREDE_WORTE.geschlecht.frage).toBe('Geschlecht');
  });

  it('die Wahl übersteht das Speichern in ChurchTools', () => {
    const code = einstellungenPacken(mitGeschlecht(neueEinstellungen('kinder')));
    const zurueck = einstellungenEntpacken(code)!;
    expect(anredeFeld(zurueck.formular)?.worte).toBe('geschlecht');
  });

  it('gewählt wird weiblich/männlich, nach sexId geht 2/1 – ebenso vorbelegt, in Tabelle und Team-Mail', () => {
    const x = mitGeschlecht();
    const a = antworten();
    a.personen[0].anrede = 'männlich';
    a.personen[1].anrede = 'weiblich';
    const [jonas, lena] = anmeldungAufbauen(x, a, WAHL, HEUTE, CT_ANREDE).forms;
    expect([wert(jonas.form, 9), wert(lena.form, 9)]).toEqual(['1', '2']);
    expect(antwortAlsText(geschlecht(), a.personen[1])).toBe('weiblich');

    const person = { vor: 'Jonas', nach: 'Beispiel', geburtstag: null, email: null, adresse: null };
    expect(handStart(x, { ...person, sexId: 1 }).personen[0].anrede).toBe('männlich');

    const y = mitGeschlecht(e());
    const [anm] = anmeldungenAus(
      y,
      mitgliederstandAus(
        mitglieder('AAAAAA', [true, true], 10),
        [],
        FELDER,
        new Set([35]),
        new Map<number, PersonDaten>([
          [10, { ...PERSONEN.get(10)!, sexId: 1 }],
          [11, { ...PERSONEN.get(11)!, sexId: 2 }],
        ]),
      ),
      STICHTAG,
    );
    const schluessel = frageSchluessel(geschlecht());
    expect(anm.personen.map((p) => teilnehmerZelle(y, schluessel, anm, p))).toEqual([
      'männlich',
      'weiblich',
    ]);
  });
});
