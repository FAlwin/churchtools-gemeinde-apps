import { formularAdresseAus } from './oeffentlich';
import { describe, expect, it } from 'vitest';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { z } from 'zod';
import {
  BESCHREIBUNG_MAX,
  EINSTELLUNGEN_KENNUNG,
  HINWEIS_SATZ,
  SICHERUNG_MAX,
  VERWEIS,
  einstellungenPacken,
  einstellungenEntpacken,
  istAltesFormat,
  platzBelegt,
  sicherungLesen,
  sicherungTeile,
  sichtbarerText,
  traegtEinstellungen,
  alterAm,
  ctAblage,
  ctZusatzSpalten,
  zusatzSchluessel,
  einstellungenAlsText,
  LEITUNG_MAX,
  istLeitung,
  einstellungenLesen,
  feldFehler,
  geburtsdatumAn,
  nurText,
  pruefeAntworten,
  zuLang,
  pruefeFormular,
  setzeGeburtsdatum,
  standardFormular,
  type Feld,
  type OeffentlicheEinstellungen,
} from './formular';
import { STANDARD_BEZAHLUNG } from './bezahlung';
import { GRUPPENFELD_MAX } from './feldwert';
import { STANDARD_ABSCHNITT_FARBEN, abschnittFarbenVon, mitVorgaben } from './gestaltung';
import { ausBase64url, base64url } from '../ct/packen';
import { neueEinstellungen } from './vorlagen';
import { kurzname, moeglicheQuellen } from './bedingungen';

/** Formular-Modell (#474). Die ChurchTools-Regeln dahinter sind in A0 an der Test-Instanz gemessen. */

function eigen(typ: Feld['typ'], frage: string, extra: Partial<Feld> = {}): Feld {
  return {
    id: `q${frage.length}`,
    art: 'eigen',
    typ,
    frage,
    hilfe: '',
    zustand: 'freiwillig',
    antworten: [],
    ...extra,
  };
}

describe('standardFormular und Geburtsdatum', () => {
  it('Name, E-Mail und Datenschutz sind Pflicht, Geburtsdatum standardmäßig aus', () => {
    const f = standardFormular();
    expect(f.anmeldung.filter((x) => x.zustand === 'pflicht').map((x) => x.id)).toEqual([
      'name',
      'mail',
      'price',
      'priv',
    ]);
    expect(geburtsdatumAn(f)).toBe(false);
    expect(pruefeFormular(f)).toEqual([]);
  });

  it('Vorgaben für Kinder-Events', () => {
    const f = standardFormular({ geburtsdatum: true, telefon: 'pflicht', foto: 'pflicht' });
    expect(geburtsdatumAn(f)).toBe(true);
    expect(f.anmeldung.find((x) => x.id === 'tel')?.zustand).toBe('pflicht');
    expect(f.person.find((x) => x.id === 'foto')?.zustand).toBe('pflicht');
  });

  it('Geburtsdatum an und aus – nur „Pflicht“ oder „aus“, nie „freiwillig“', () => {
    const an = setzeGeburtsdatum(standardFormular(), true);
    expect(an.person.find((x) => x.id === 'birth')?.zustand).toBe('pflicht');
    expect(geburtsdatumAn(setzeGeburtsdatum(an, false))).toBe(false);
  });
});

describe('alterAm (Stichtag = erster Tag der Veranstaltung)', () => {
  it('Geburtstag am Stichtag zählt schon', () => {
    expect(alterAm('2019-12-28', '2026-12-28')).toBe(7);
  });
  it('Geburtstag einen Tag später zählt noch nicht', () => {
    expect(alterAm('2019-12-29', '2026-12-28')).toBe(6);
  });
  it('Geburtstag im späteren Monat', () => {
    expect(alterAm('2019-05-04', '2026-01-01')).toBe(6);
  });
  it('ohne oder mit unsinnigem Datum gibt es kein Alter', () => {
    expect(alterAm('', '2026-12-28')).toBeNull();
    expect(alterAm('2030-01-01', '2026-12-28')).toBeNull();
  });
});

describe('pruefeAntworten', () => {
  const f = standardFormular({ geburtsdatum: true });
  const gut = {
    anmeldung: { name: { vor: 'Anna', nach: 'Beispiel' }, mail: 'anna@example.org', priv: true },
    personen: [{ pname: { vor: 'Anna', nach: 'Beispiel' }, birth: '1988-04-12' }],
  };

  it('vollständige Anmeldung hat keine Lücken', () => {
    expect(pruefeAntworten({ wer: 'familie', formular: f }, gut)).toEqual([]);
  });

  it('meldet fehlende Pflichtangaben mit Pfad', () => {
    const fehlt = pruefeAntworten(
      { wer: 'familie', formular: f },
      {
        anmeldung: { name: { vor: '', nach: 'Beispiel' }, mail: '', priv: false },
        personen: [{ pname: { vor: 'Ben', nach: '' } }],
      },
    );
    expect(fehlt).toEqual([
      'anmeldung.name.vor',
      'anmeldung.mail',
      'anmeldung.priv',
      'personen.0.pname.nach',
      'personen.0.birth',
    ]);
  });

  it('eine ungültige E-Mail ist ein Fehler, auch wenn etwas drinsteht', () => {
    expect(
      pruefeAntworten(
        { wer: 'familie', formular: f },
        { ...gut, anmeldung: { ...gut.anmeldung, mail: 'anna@' } },
      ),
    ).toEqual(['anmeldung.mail']);
  });

  it('ohne Personen geht es nicht', () => {
    expect(pruefeAntworten({ wer: 'familie', formular: f }, { ...gut, personen: [] })).toEqual([
      'personen',
    ]);
  });

  it('A6-2b: Erziehungsberechtigte (erste Person ganz, Häkchen) und Unterschrift als Pflicht; freiwillig ohne Prüfung', () => {
    const k = neueEinstellungen('kinder').formular;
    const basis = {
      anmeldung: { ...gut.anmeldung, tel: '0151 1' },
      personen: [{ pname: { vor: 'Kim', nach: 'B' }, birth: '2017-01-01', foto: 'Ja' }],
    };
    expect(pruefeAntworten({ wer: 'familie', formular: k }, basis)).toEqual([
      'anmeldung.eltern.0.vor',
      'anmeldung.eltern.0.nach',
      'anmeldung.eltern.0.tel',
      'anmeldung.eltern.ok',
      'anmeldung.sign',
    ]);
    const voll = {
      ...basis,
      anmeldung: {
        ...basis.anmeldung,
        eltern: { personen: [{ vor: 'Erna', nach: 'M', tel: '0151' }], einverstanden: true },
        sign: { striche: 'u1;AAAA' },
      },
    };
    expect(pruefeAntworten({ wer: 'familie', formular: k }, voll)).toEqual([]);
    // Die zweite Person ist freiwillig – halb ausgefüllt ist kein Fehler.
    voll.anmeldung.eltern.personen.push({ vor: 'Tom', nach: '', tel: '' });
    expect(pruefeAntworten({ wer: 'familie', formular: k }, voll)).toEqual([]);
    const frei = {
      anmeldung: k.anmeldung.map((x) =>
        ['eltern', 'sign'].includes(x.id) ? { ...x, zustand: 'freiwillig' as const } : x,
      ),
      person: k.person,
    };
    expect(pruefeAntworten({ wer: 'familie', formular: frei }, basis)).toEqual([]);
  });

  it('Pflicht-Kästchen muss angekreuzt, Mehrfach-Pflicht mindestens eine Antwort haben', () => {
    const g = standardFormular();
    g.anmeldung.splice(
      3,
      0,
      eigen('check', 'Ich helfe beim Abbau', { id: 'q1', zustand: 'pflicht' }),
      eigen('multi', 'Was machst du mit?', { id: 'q2', zustand: 'pflicht', antworten: ['A', 'B'] }),
    );
    expect(
      pruefeAntworten(
        { wer: 'familie', formular: g },
        {
          anmeldung: { ...gut.anmeldung, q1: false, q2: [] },
          personen: [{ pname: { vor: 'A', nach: 'B' } }],
        },
      ),
    ).toEqual(['anmeldung.q1', 'anmeldung.q2']);
  });

  it('ausgeschaltete und freiwillige Felder werden nicht verlangt', () => {
    const g = standardFormular();
    expect(
      pruefeAntworten(
        { wer: 'familie', formular: g },
        {
          anmeldung: gut.anmeldung,
          personen: [{ pname: { vor: 'A', nach: 'B' } }],
        },
      ),
    ).toEqual([]);
  });
});

describe('ctAblage – nach den Messungen in A0', () => {
  it('F5c: Mehrere Antworten als echtes multiselect (anonym mit mehreren Werten, gemessen F0) – A0 maß noch Text', () => {
    expect(ctAblage(eigen('multi', 'Was?', { antworten: ['A', 'B'] }))).toEqual({
      ort: 'gruppenfeld',
      fieldTypeCode: 'multiselect',
      optionen: ['A', 'B'],
    });
  });
  it('Ja/Nein wird eine Auswahl mit genau „Ja“ und „Nein“', () => {
    expect(ctAblage(eigen('janein', 'Schwimmer?'))).toEqual({
      ort: 'gruppenfeld',
      fieldTypeCode: 'radioselect',
      optionen: ['Ja', 'Nein'],
    });
  });
  it('Name, E-Mail und Geburtsdatum sind Personenfelder; Hinweis, Preis, Datenschutz haben keins', () => {
    const f = standardFormular({ geburtsdatum: true });
    expect(f.anmeldung.map((x) => ctAblage(x).ort)).toEqual([
      'person',
      'person',
      'gruppenfeld',
      'gruppenfeld',
      'keins',
      'keins',
    ]);
    expect(ctAblage(f.person[1])).toEqual({ ort: 'person', feld: 'birthday' });
    expect(ctAblage(eigen('info', 'Hinweis')).ort).toBe('keins');
  });
  it('ein anderes Datum als das Geburtsdatum ist ein Gruppenfeld', () => {
    expect(ctAblage(eigen('date', 'Anreise'))).toEqual({
      ort: 'gruppenfeld',
      fieldTypeCode: 'date',
      optionen: [],
    });
  });
});

describe('pruefeFormular', () => {
  it('eine Auswahl braucht mindestens zwei Antworten, ein eigenes Feld eine Frage', () => {
    const f = standardFormular();
    f.person.push(
      eigen('select', 'Größe', { id: 'q9', antworten: ['S'] }),
      eigen('text', '', { id: 'q8' }),
    );
    expect(pruefeFormular(f)).toEqual([
      '„Größe“: Bitte mindestens zwei Antworten eintragen.',
      'Bitte eine Frage eintragen.',
    ]);
  });
  it('Text-Bausteine (A5): Trennlinie ohne Text ist in Ordnung, Überschrift und Hinweis brauchen einen', () => {
    const f = standardFormular();
    f.person.push(
      eigen('trenner', '', { id: 'q7' }),
      eigen('ueberschrift', ' ', { id: 'q6' }),
      eigen('info', 'Bitte Sonnencreme mitbringen', { id: 'q5' }),
    );
    expect(pruefeFormular(f)).toEqual(['Bitte einen Text eintragen.']);
    // Einzeln, weil `pruefeFormular` gleiche Meldungen zusammenfasst – sonst fiele eine leere Trennlinie hier nicht auf.
    expect(feldFehler(eigen('trenner', '', { id: 'q7' }))).toBeNull();
    expect(feldFehler(eigen('info', '', { id: 'q5' }))).toBe('Bitte einen Text eintragen.');
  });
  it('Text-Bausteine haben keine Spalte und keine Pflicht – auch auf „Pflicht“ gesetzt nicht', () => {
    for (const typ of ['info', 'ueberschrift', 'trenner'] as const) {
      expect(nurText(typ)).toBe(true);
      expect(ctAblage(eigen(typ, 'x'))).toEqual({ ort: 'keins' });
    }
    expect(nurText('text')).toBe(false);
    const f = standardFormular();
    f.person.push(eigen('ueberschrift', 'Zum Kind', { id: 'q4', zustand: 'pflicht' }));
    expect(
      pruefeAntworten({ wer: 'familie', formular: f }, { anmeldung: {}, personen: [{}] }),
    ).not.toContain('personen.0.q4');
  });
  it('ohne E-Mail ist das Formular ungültig', () => {
    const f = standardFormular();
    f.anmeldung = f.anmeldung.filter((x) => x.id !== 'mail');
    expect(pruefeFormular(f)).toContain('Name, E-Mail und Datenschutz müssen dabei sein.');
  });
});

describe('Einstellungen in der Gruppen-Beschreibung', () => {
  function einstellungen(): OeffentlicheEinstellungen {
    return {
      termin: {
        beginn: '2026-12-28T15:00',
        ende: '2027-01-02T11:00',
        ort: 'Haus Lutzenberg',
        terminId: 812,
      },
      preis: {
        grundpreis: {
          art: 'auswahl',
          betragCent: 0,
          gilt: 'person',
          auswahlName: 'Zimmertyp',
          optionen: [
            { name: '4-Bett-Zimmer', preisCent: 6552, kontingent: 5, belegt: 0, personenJe: 0 },
          ],
        },
        alter: [{ von: 0, bis: 2, art: 'frei', wert: 0 }],
        anpassungen: [],
        extras: [{ bezeichnung: 'Bettwäsche leihen', preisCent: 800, gilt: 'person' }],
      },
      formular: standardFormular({ geburtsdatum: true }),
      gestaltung: mitVorgaben({
        vorlage: 'karte',
        farbe: '#c9a54a',
        feldstil: 'linie',
        knoepfe: 'eckig',
        text: 'Gemeinsam ins neue Jahr.',
      }),
      ctFelder: { tel: 12, betrag: 33 },
      wer: 'familie',
      plaetze: { zeigen: 'knapp', knappUnter: 10 },
      loeschfristMonate: 6,
      bezahlung: {
        kontoinhaber: 'Gemeinde e.V.',
        iban: 'DE89370400440532013000',
        bic: '',
        fristTage: 14,
        zweck: 'Silvester [Nachname]',
        ohneZahlarten: ['PayPal'],
      },
      kontakt: 'freizeit@gemeinde.test',
      preiseGeaendert: '2026-10-01',
    };
  }

  it('hin und zurück ergibt dasselbe – sichtbar nur der Hinweissatz, der Code als unsichtbare Markdown-Zeile', () => {
    const text = einstellungenAlsText(einstellungen());
    const [sichtbar, , zeile, ...rest] = text.split('\n');
    expect(sichtbar).toBe(HINWEIS_SATZ);
    // Eine Markdown-Link-Definition – ChurchTools zeigt sie nicht an (gemessen 13.10.2026).
    expect(zeile).toMatch(/^\[anmeldung\]: #v2:[A-Za-z0-9_-]+$/);
    expect(rest).toEqual([]);
    expect(einstellungenLesen(text)).toEqual(einstellungen());
  });

  it('eigener Text in ChurchTools bleibt stehen; die Zeile wird darunter gesetzt', () => {
    const alt = einstellungenAlsText(einstellungen());
    const zeile = alt.split('\n').at(-1)!;
    const vomTeam = `Treffpunkt ist der Parkplatz.\n\n${zeile}`;
    expect(sichtbarerText(vomTeam)).toBe('Treffpunkt ist der Parkplatz.');
    const neu = einstellungenAlsText(einstellungen(), sichtbarerText(vomTeam));
    expect(neu.startsWith('Treffpunkt ist der Parkplatz.\n\n' + VERWEIS)).toBe(true);
    // Die Zeile darf irgendwo stehen – auch mitten im Text.
    expect(einstellungenLesen(`oben\n${zeile}\nunten`)).toEqual(einstellungen());
    expect(sichtbarerText(null)).toBe(HINWEIS_SATZ);
    expect(sichtbarerText(zeile)).toBe(HINWEIS_SATZ);
  });

  it('Adresse des Formulars (L2b): eine gültige wird gelesen, jede ungültige fällt beim LESEN weg, ältere Einstellungen ohne Feld bleiben gültig', () => {
    // Am Packen vorbei geschrieben (so könnte ein Fremder die Beschreibung bearbeiten): einmal im alten Format, einmal als v2.
    const v1 = (a: unknown) =>
      einstellungenLesen(
        EINSTELLUNGEN_KENNUNG + JSON.stringify({ ...einstellungen(), formularAdresse: a }),
      );
    const v2 = (a: unknown) =>
      einstellungenLesen(
        `${VERWEIS}${base64url(deflateSync(strToU8(JSON.stringify({ ...einstellungen(), formularAdresse: a }))))}`,
      );
    // Schema und Lesen aus einer Hand: Was `formularAdresseAus` ergibt, bleibt unverändert stehen.
    const gut = formularAdresseAus('anmeldung.beispiel.de/anmelden')!;
    for (const lesen of [v1, v2]) {
      expect(lesen(gut)?.formularAdresse).toBe(gut);
      for (const schlecht of [
        'javascript:alert(1)',
        'http://anmeldung.beispiel.de/',
        'https://nutzer:geheim@anmeldung.beispiel.de/',
        'https://anmeldung.beispiel.de/?x=1',
        'kein link',
        '',
        42,
      ]) {
        const e = lesen(schlecht);
        // Die übrigen Einstellungen bleiben lesbar – nur das Feld fällt weg.
        expect(e).toEqual(einstellungen());
        expect(e?.formularAdresse).toBeUndefined();
      }
    }
    // Schreiben und wieder lesen; und ohne Feld (ältere Einstellungen) ändert sich nichts.
    expect(
      einstellungenLesen(einstellungenAlsText({ ...einstellungen(), formularAdresse: gut })),
    ).toEqual({ ...einstellungen(), formularAdresse: gut });
    expect(einstellungenLesen(einstellungenAlsText(einstellungen()))).toEqual(einstellungen());
  });

  it('das alte, sichtbare Format (bis A4) wird weiter gelesen – und als alt erkannt', () => {
    const v1 = EINSTELLUNGEN_KENNUNG + JSON.stringify(einstellungen());
    expect(einstellungenLesen(v1)).toEqual(einstellungen());
    expect(istAltesFormat(v1)).toBe(true);
    expect(istAltesFormat(einstellungenAlsText(einstellungen()))).toBe(false);
    // Beim Umstellen verschwindet der alte Block aus dem sichtbaren Text.
    expect(sichtbarerText(v1)).toBe(HINWEIS_SATZ);
  });

  it('traegtEinstellungen: altes und neues Format, auch kaputt – ein normaler Text nicht', () => {
    expect(traegtEinstellungen(einstellungenAlsText(einstellungen()))).toBe(true);
    expect(traegtEinstellungen(EINSTELLUNGEN_KENNUNG + '{kaputt')).toBe(true);
    expect(traegtEinstellungen(`${HINWEIS_SATZ}\n\n${VERWEIS}AAAA`)).toBe(true);
    expect(traegtEinstellungen('Wir essen gemeinsam.')).toBe(false);
    expect(traegtEinstellungen(null)).toBe(false);
  });

  it('gepackt passt eine große Freizeit, die ungepackt zu lang war (A5-Messung: 5.532 Zeichen)', () => {
    const e = einstellungen();
    for (let i = 0; i < 10; i++)
      e.formular.person.push(
        eigen('select', `Eine typische Frage Nummer ${i} an alle Teilnehmenden?`, {
          id: `g${i}`,
          hilfe: 'Ein kurzer Hilfetext dazu',
          antworten: ['Antwort eins', 'Antwort zwei', 'Antwort drei', 'Antwort vier'],
        }),
      );
    e.gestaltung.text = 'Wir freuen uns auf euch! Bringt gute Laune und warme Sachen mit. '.repeat(
      12,
    );
    expect(JSON.stringify(e).length).toBeGreaterThan(BESCHREIBUNG_MAX);
    expect(einstellungenAlsText(e).length).toBeLessThan(BESCHREIBUNG_MAX / 2);
    expect(platzBelegt(e)).toBeLessThan(0.5);
  });

  it('zu lang → Fehler mit Zahl statt still abgeschnitten', () => {
    const e = einstellungen();
    e.formular.person.push(
      ...Array.from({ length: 20 }, (_, i) =>
        eigen('textarea', `Frage ${i}`, { id: `l${i}`, hilfe: unpackbar(390, i) }),
      ),
    );
    expect(() => einstellungenAlsText(e)).toThrow(`erlaubt sind ${BESCHREIBUNG_MAX}`);
  });

  it('eine normale Beschreibung ist keine Einstellung', () => {
    expect(einstellungenLesen('Wir essen gemeinsam nach dem Gottesdienst.')).toBeNull();
    expect(einstellungenLesen(null)).toBeNull();
  });

  it('ohne Datum (Entwurf) geht, ein Datum in anderer Schreibweise nicht', () => {
    const ohne = { ...einstellungen(), termin: null };
    expect(einstellungenLesen(einstellungenAlsText(ohne))).toEqual(ohne);
    const falsch = {
      ...einstellungen(),
      termin: { ...einstellungen().termin!, beginn: '28.12.2026' },
    };
    expect(() => einstellungenAlsText(falsch)).toThrow();
    expect(einstellungenLesen(EINSTELLUNGEN_KENNUNG + JSON.stringify(falsch))).toBeNull();
  });

  it('ältere Einstellungen ohne später hinzugekommene Angaben bleiben lesbar (mit Standardwert)', () => {
    const {
      termin: _t,
      loeschfristMonate: _l,
      bezahlung: _b,
      kontakt: _k,
      preiseGeaendert: _p,
      ...alt
    } = einstellungen();
    const gelesen = einstellungenLesen(EINSTELLUNGEN_KENNUNG + JSON.stringify(alt));
    expect(gelesen?.termin).toBeNull();
    expect(gelesen?.loeschfristMonate).toBe(3);
    // Seit A4: ohne Bankverbindung, 14 Tage, Zweck nur mit Nachnamen.
    expect(gelesen?.bezahlung).toEqual(STANDARD_BEZAHLUNG);
    // Seit A6-4: ohne Kontakt; seit A6-5c: ohne Datum der Preisänderung.
    expect(gelesen?.kontakt).toBe('');
    expect(gelesen?.preiseGeaendert).toBeNull();
  });

  it('A6-5b: Optionen ohne „Personen je …“ (vor dem 17.10.2026 gespeichert) bleiben lesbar', () => {
    const e = einstellungen();
    const alt = JSON.parse(JSON.stringify(e)) as Record<string, unknown> & {
      preis: { grundpreis: { optionen: Record<string, unknown>[] } };
    };
    alt.preis.grundpreis.optionen = [
      { name: '4-Bett-Zimmer', preisCent: 6552, kontingent: 5, belegt: 0 },
    ];
    const gelesen = einstellungenLesen(EINSTELLUNGEN_KENNUNG + JSON.stringify(alt));
    expect(gelesen?.preis.grundpreis.optionen[0].personenJe).toBe(0);
    // Jede gelesene Veranstaltung bekommt ihr eigenes Objekt – sonst änderte eine die nächste mit.
    const zweite = einstellungenLesen(EINSTELLUNGEN_KENNUNG + JSON.stringify(alt));
    expect(zweite?.bezahlung).not.toBe(gelesen?.bezahlung);
    expect(gelesen?.bezahlung).not.toBe(STANDARD_BEZAHLUNG);
  });

  it('kaputtes oder manipuliertes JSON wird abgelehnt, ohne zu werfen – in beiden Formaten', () => {
    expect(einstellungenLesen(EINSTELLUNGEN_KENNUNG + '{kaputt')).toBeNull();
    expect(einstellungenLesen(`${VERWEIS}kaputt`)).toBeNull();
    const e = einstellungen() as unknown as { gestaltung: { farbe: string } };
    e.gestaltung.farbe = 'red;background:url(javascript:alert(1))';
    expect(einstellungenLesen(EINSTELLUNGEN_KENNUNG + JSON.stringify(e))).toBeNull();
    // Dasselbe gepackt (an der Prüfung vorbei gepackt): beim Lesen abgelehnt.
    const roh = btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify(e)))))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(einstellungenLesen(`${VERWEIS}${roh}`)).toBeNull();
    expect(() => einstellungenPacken(e as unknown as OeffentlicheEinstellungen)).toThrow();
  });

  describe('Sicherung in den Feldbeschreibungen (A5)', () => {
    it('zurückgelesen in beliebiger Reihenfolge; fremde Notizen stören nicht', () => {
      const text = einstellungenAlsText(einstellungen());
      const teile = sicherungTeile(text)!;
      expect(teile.length).toBeGreaterThanOrEqual(1);
      expect(sicherungLesen([null, 'Hinweis vom Team', ...teile, ''])).toEqual(einstellungen());
    });

    it('große Einstellungen: mehrere Teile, jeder höchstens 1.024 Zeichen; fehlt einer → nichts', () => {
      const e = einstellungen();
      e.gestaltung.text = unpackbar(700, 7);
      for (let i = 0; i < 4; i++)
        e.formular.person.push(
          eigen('text', unpackbar(150, i), { id: `s${i}`, hilfe: unpackbar(300, i + 9) }),
        );
      const teile = sicherungTeile(einstellungenAlsText(e))!;
      expect(teile.length).toBeGreaterThan(1);
      for (const t of teile) expect(t.length).toBeLessThanOrEqual(SICHERUNG_MAX);
      expect(sicherungLesen([...teile].reverse())).toEqual(e);
      expect(sicherungLesen(teile.slice(1))).toBeNull();
    });

    it('ohne Code in der Beschreibung gibt es nichts zu sichern', () => {
      expect(sicherungTeile('Nur ein Text.')).toBeNull();
    });
  });
});

/** Text, der sich kaum packen lässt (Zufall mit festem Startwert) – für „zu lang“ trotz Packen. */
function unpackbar(n: number, start: number): string {
  let x = start + 1;
  let t = '';
  while (t.length < n) {
    x = (x * 1103515245 + 12345) % 2147483648;
    t += String.fromCharCode(33 + (x % 90));
  }
  return t;
}

// ── F5a: Antworten bis 255 Zeichen (gemessen F0, 08.11.2026) ──
describe('Leitung in den Einstellungen (R2-1)', () => {
  const lesen = (leitung: unknown) =>
    einstellungenEntpacken(
      einstellungenPacken({ ...neueEinstellungen('einfach'), leitung } as never),
    );

  it('gültige Nummern überstehen Packen und Lesen', () => {
    expect(lesen([3, 5])?.leitung).toEqual([3, 5]);
    expect(
      einstellungenLesen(einstellungenAlsText({ ...neueEinstellungen('einfach'), leitung: [9] }))
        ?.leitung,
    ).toEqual([9]);
  });

  it('eine kaputte Angabe fällt weg – die Einstellungen bleiben gültig', () => {
    for (const kaputt of [
      [0],
      [-1],
      [1.5],
      ['7'],
      'x',
      5,
      [1, 'a'],
      Array.from({ length: LEITUNG_MAX + 1 }, (_, i) => i + 1),
    ]) {
      const e = lesen(kaputt);
      expect(e, JSON.stringify(kaputt)).not.toBeNull();
      expect(e?.leitung, JSON.stringify(kaputt)).toBeUndefined();
    }
  });

  it('istLeitung: nur wer in der Liste steht; ohne Angabe niemand', () => {
    expect(istLeitung({ leitung: [3, 5] }, 5)).toBe(true);
    expect(istLeitung({ leitung: [3, 5] }, 4)).toBe(false);
    expect(istLeitung({}, 5)).toBe(false);
    expect(istLeitung({ leitung: [] }, 5)).toBe(false);
  });
});

describe('lange Antworten (F5a)', () => {
  const mitAntwort = (laenge: number): OeffentlicheEinstellungen => {
    const e = neueEinstellungen('freizeit');
    e.formular.person.push({
      id: 'f1',
      art: 'eigen',
      typ: 'radio',
      frage: 'Woche',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: ['a'.repeat(laenge), 'b'],
      frei: { name: 'c'.repeat(laenge), textfeld: 'auf' },
    });
    return e;
  };

  it('255 Zeichen gehen durch – Antwort und freie Antwort, gespeichert und wieder gelesen', () => {
    const e = mitAntwort(255);
    expect(einstellungenLesen(einstellungenAlsText(e))).toEqual(e);
  });

  it('256 Zeichen nicht – schon das Speichern lehnt sie ab', () => {
    expect(() => einstellungenAlsText(mitAntwort(256))).toThrow();
  });
});

// ── F6b: Höchstlänge von Texten (M9: ohne Login kürzt ChurchTools still auf 4.000 Zeichen) ──
describe('lange Texte (F6b)', () => {
  const mit = (...felder: Feld[]) => {
    const e = neueEinstellungen('einfach');
    e.formular.anmeldung.splice(2, 0, ...felder);
    return e.formular;
  };
  const antw = (extra: Record<string, unknown>) => ({
    anmeldung: { name: { vor: 'A', nach: 'B' }, mail: 'a@b.de', priv: true, ...extra } as never,
    personen: [{ pname: { vor: 'A', nach: 'B' } }],
  });
  const bem = eigen('textarea', 'Bemerkungen', { id: 'bem' });
  const kurz = eigen('text', 'Gemeinde', { id: 'gem', zustand: 'pflicht' });

  it('4.000 Zeichen gehen, 4.001 halten auf – auch freiwillig, Leerraum an den Enden zählt nicht', () => {
    const f = mit(bem, kurz);
    const voll = 'ä'.repeat(GRUPPENFELD_MAX);
    expect(
      pruefeAntworten({ wer: 'familie', formular: f }, antw({ bem: `  ${voll}\n`, gem: voll })),
    ).toEqual([]);
    expect(
      pruefeAntworten({ wer: 'familie', formular: f }, antw({ bem: `${voll}x`, gem: `${voll}x` })),
    ).toEqual(['anmeldung.bem.lang', 'anmeldung.gem.lang']);
    expect(zuLang(`${voll}x`)).toBe(true);
    expect(zuLang(` ${voll} `)).toBe(false);
  });

  it('der Text einer freien Antwort genauso – unter `.freilang`', () => {
    const wahl = eigen('radio', 'Gemeinde', {
      id: 'gw',
      antworten: ['ECG'],
      frei: { name: 'Andere', textfeld: 'auf' },
    });
    const f = mit(wahl);
    expect(
      pruefeAntworten(
        { wer: 'familie', formular: f },
        antw({ gw: 'Andere', 'gw.frei': 'x'.repeat(GRUPPENFELD_MAX + 1) }),
      ),
    ).toEqual(['anmeldung.gw.freilang']);
  });
});

// ── F6a: Liste mit Zeilen im Formular-Modell ──
describe('Liste mit Zeilen (F6a)', () => {
  const liste = (extra: Partial<Feld> = {}): Feld =>
    eigen('liste', 'Was bringst du mit?', {
      id: 'inv',
      liste: {
        spalten: [
          { id: 'a', name: 'Gegenstand', art: 'text' },
          { id: 'b', name: 'Wert', art: 'zahl', einheit: '€', summe: true },
        ],
        max: 10,
      },
      ...extra,
    });
  const mitListe = (f: Feld): OeffentlicheEinstellungen => {
    const e = neueEinstellungen('einfach');
    e.formular.anmeldung.splice(2, 0, f);
    return e;
  };
  const antwortenMit = (w: unknown) => ({
    anmeldung: { name: { vor: 'A', nach: 'B' }, mail: 'a@b.de', priv: true, inv: w as never },
    personen: [{ pname: { vor: 'A', nach: 'B' } }],
  });

  it('pruefeAntworten: angefangene Zeile hält auch bei „freiwillig“ auf – Pfad je Zelle', () => {
    const e = mitListe(liste());
    expect(pruefeAntworten(e, antwortenMit({ zeilen: [{ a: 'Zelt' }] }))).toEqual([
      'anmeldung.inv.0.b',
    ]);
    expect(pruefeAntworten(e, antwortenMit({ zeilen: [{}] }))).toEqual([]);
  });

  it('pruefeAntworten: Pflicht ohne vollständige Zeile → das Feld selbst', () => {
    const e = mitListe(liste({ zustand: 'pflicht' }));
    expect(pruefeAntworten(e, antwortenMit(undefined))).toEqual(['anmeldung.inv']);
    expect(pruefeAntworten(e, antwortenMit({ zeilen: [{ a: 'Zelt', b: '150' }] }))).toEqual([]);
  });

  it('feldFehler und pruefeFormular kennen die Regeln der Spalten', () => {
    expect(feldFehler(liste())).toBeNull();
    expect(feldFehler(liste({ liste: undefined }))).toMatch(/mindestens eine Spalte/);
    expect(pruefeFormular(mitListe(liste({ liste: { spalten: [], max: 10 } })).formular)).toEqual([
      '„Was bringst du mit?“: Bitte mindestens eine Spalte anlegen.',
    ]);
  });

  it('ctAblage: lesbarer langer Text; weitere Spalten „(Daten)“ und – mit Summe – ein Zahl-Feld (E1)', () => {
    expect(ctAblage(liste())).toEqual({
      ort: 'gruppenfeld',
      fieldTypeCode: 'textarea',
      optionen: [],
    });
    expect(ctZusatzSpalten(liste({ kurz: 'Inventar' }))).toEqual([
      { schluessel: 'inv.daten', name: 'Was bringst du mit? (Daten)', fieldTypeCode: 'textarea' },
      { schluessel: 'inv.summe', name: 'Inventar – Summe Wert', fieldTypeCode: 'number' },
    ]);
    const ohneSumme = liste();
    ohneSumme.liste!.spalten[1].summe = false;
    expect(ctZusatzSpalten(ohneSumme).map((z) => z.schluessel)).toEqual(['inv.daten']);
  });

  it('Summen-Spalte ohne Kurzname: die Frage, gekürzt wie überall (`kurzname`)', () => {
    const lang = liste({
      frage: 'Was bringst du alles privat mit ins Zeltlager und auf die Fahrt?',
    });
    expect(kurzname(lang)).toMatch(/…$/);
    expect(ctZusatzSpalten(lang)[1].name).toBe(`${kurzname(lang)} – Summe Wert`);
  });

  it('zusatzSchluessel: alle weiteren Spalten eines Felds in ctFelder – auch alte', () => {
    expect(
      zusatzSchluessel({ inv: 1, 'inv.daten': 2, 'inv.summe': 3, inv2: 4, 'f1.frei': 5 }, 'inv'),
    ).toEqual(['inv.daten', 'inv.summe']);
  });

  it('die Spalten überleben Speichern und Lesen der Einstellungen (Schema)', () => {
    const e = mitListe(liste({ kurz: 'Inventar' }));
    expect(einstellungenLesen(einstellungenAlsText(e))).toEqual(e);
  });

  it('keine Quelle einer Bedingung, keine freie Antwort', () => {
    const f = liste();
    const ziel = eigen('text', 'Danach', { id: 'z' });
    const e = mitListe(f);
    e.formular.anmeldung.splice(3, 0, ziel);
    // Davor steht auch Telefon (Text) – das taugt als Quelle, die Liste nicht.
    expect(moeglicheQuellen(e.formular, ziel).map((x) => x.id)).not.toContain('inv');
    expect(moeglicheQuellen(e.formular, ziel).length).toBeGreaterThan(0);
    expect(feldFehler({ ...f, frei: { name: 'Sonstiges', textfeld: 'auf' } })).toMatch(
      /nur bei Auswahlfragen/,
    );
  });
});

// ── B4d: Farbreihe für „Abschnitte bunt“ (E92 c) ──
describe('Gestaltung: abschnittFarben (B4d)', () => {
  const mitReihe = (reihe: unknown) => {
    const e = neueEinstellungen('freizeit');
    return { ...e, gestaltung: { ...e.gestaltung, bunt: true, abschnittFarben: reihe } };
  };
  /** Den gepackten Code als JSON öffnen, ändern und wieder packen – so entsteht, was ein anderes Paket schreiben könnte. */
  const umschreiben = (code: string, aendere: (g: Record<string, unknown>) => void) => {
    const roh = JSON.parse(strFromU8(inflateSync(ausBase64url(code)))) as {
      gestaltung: Record<string, unknown>;
    };
    aendere(roh.gestaltung);
    return base64url(deflateSync(strToU8(JSON.stringify(roh)), { level: 9 }));
  };

  it('ohne Angabe gilt die Standardreihe, und nichts wird gespeichert', () => {
    const e = neueEinstellungen('freizeit');
    const code = einstellungenPacken(e);
    const roh = JSON.parse(strFromU8(inflateSync(ausBase64url(code))));
    expect('abschnittFarben' in roh.gestaltung).toBe(false);
    const zurueck = einstellungenEntpacken(code)!;
    expect(zurueck.gestaltung.abschnittFarben).toBeUndefined();
    expect(abschnittFarbenVon(zurueck.gestaltung)).toEqual([...STANDARD_ABSCHNITT_FARBEN]);
  });

  it('alte gepackte Einstellungen ohne die Angabe lesen sich gleich', () => {
    const e = neueEinstellungen('freizeit');
    const alt = umschreiben(einstellungenPacken(e), (g) => delete g.abschnittFarben);
    expect(einstellungenEntpacken(alt)).toEqual(einstellungenEntpacken(einstellungenPacken(e)));
  });

  it('eine gesetzte Reihe wird gespeichert und gelesen', () => {
    const e = mitReihe(['#112233', '#445566', '#778899', '#aabbcc']);
    const zurueck = einstellungenEntpacken(einstellungenPacken(e as OeffentlicheEinstellungen))!;
    expect(zurueck.gestaltung.abschnittFarben).toEqual([
      '#112233',
      '#445566',
      '#778899',
      '#aabbcc',
    ]);
  });

  it('Platz: sechs Farben kosten gepackt höchstens 80 Zeichen mehr (gemessen: +71 bei sechs verschiedenen, +47 bei der wiederholten Standardreihe)', () => {
    const packen = (reihe: unknown) =>
      einstellungenPacken(mitReihe(reihe) as OeffentlicheEinstellungen).length;
    const ohne = packen(undefined);
    const sechs = packen(['#112233', '#445566', '#778899', '#aabbcc', '#ddeeff', '#ff0000']);
    expect(sechs - ohne).toBeLessThanOrEqual(80);
  });

  it('beim Speichern fällt eine ungültige Reihe weg (kein Wurf, kein Verlust der übrigen Angaben)', () => {
    const roh = (reihe: unknown) =>
      einstellungenEntpacken(einstellungenPacken(mitReihe(reihe) as OeffentlicheEinstellungen))!;
    for (const reihe of [Array(7).fill('#112233'), ['rot'], []])
      expect(roh(reihe).gestaltung.abschnittFarben).toBeUndefined();
  });

  it.each([
    ['sieben Farben', Array(7).fill('#112233')],
    ['kein Hex', ['rot', '#112233']],
    ['leer', []],
    ['kein Feld', 'blau'],
  ])('kaputte Reihe (%s) fällt beim Lesen weg – die Einstellungen bleiben', (_n, reihe) => {
    const e = neueEinstellungen('freizeit');
    const code = umschreiben(einstellungenPacken(e), (g) => (g.abschnittFarben = reihe));
    const zurueck = einstellungenEntpacken(code);
    expect(zurueck).not.toBeNull();
    expect(zurueck!.gestaltung.abschnittFarben).toBeUndefined();
    expect(zurueck!.gestaltung.farbe).toBe(e.gestaltung.farbe);
  });

  it('ein älteres Paket kennt die Angabe nicht: zod lässt sie weg, es gilt die Standardreihe', () => {
    // Nachgestellt: dasselbe Schema wie vor B4d (ohne das Feld) – zod entfernt unbekannte Angaben (Zeile „Unbekannte
    // Angaben … lässt zod weg“ in `formular.ts`).
    const altesSchema = z
      .object({
        vorlage: z.literal('klassisch'),
        farbe: z.string(),
        feldstil: z.string(),
        knoepfe: z.string(),
        text: z.string(),
      })
      .transform((g) => mitVorgaben(g as never));
    const neu = {
      vorlage: 'klassisch',
      farbe: '#00616e',
      feldstil: 'kasten',
      knoepfe: 'leicht',
      text: '',
      bunt: true,
      abschnittFarben: ['#112233'],
    };
    const gelesen = altesSchema.parse(neu);
    expect(gelesen.abschnittFarben).toBeUndefined();
    expect(abschnittFarbenVon(gelesen)).toEqual([...STANDARD_ABSCHNITT_FARBEN]);
  });
});
