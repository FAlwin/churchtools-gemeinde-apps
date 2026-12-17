import { describe, expect, it } from 'vitest';
import { CT, STRICHE, antworten, einstellungen } from './senden.testdaten';
import {
  PasstNicht,
  anmeldungAufbauen,
  aufschluesselungText,
  betragAus,
  buchungAus,
  mitLink,
  neueAnmeldeNr,
  ctWert,
  type CtFormular,
} from './senden';
import { GRUPPENFELD_MAX } from './feldwert';
import { pruefeAntworten, type Antworten, type OeffentlicheEinstellungen } from './formular';
import { kontaktnameEinsetzen } from './einzelnName';
import { listeAus, listeAusDaten, listeDaten, listeLesbar } from './zeilenListe';

const HEUTE = '2026-10-14';
const wert = (form: { id: string; value: string | string[] }[], id: string | number) =>
  form.find((x) => x.id === String(id))?.value;

describe('anmeldungAufbauen – Variante A', () => {
  it('Mitglied werden nur die Teilnehmenden; die Eltern (Kontakt) nicht', () => {
    const a = anmeldungAufbauen(einstellungen(), antworten(), { option: 0, extras: [] }, HEUTE, CT);
    expect(a.forms).toHaveLength(2);
    expect(a.forms.map((f) => `${String(wert(f.form, 2))} ${String(wert(f.form, 3))}`)).toEqual([
      'Jonas Beispiel',
      'Lena Beispiel',
    ]);
    // Alle mit der Adresse der Kontaktperson; Datenschutz je Person und oben.
    expect(a.forms.every((f) => wert(f.form, 14) === 'maria@beispiel.test')).toBe(true);
    expect(a.forms.every((f) => wert(f.form, -2) === 'true')).toBe(true);
    expect(a.hasAcceptedPrivacyForSelf).toBe(true);
  });

  it('„einmal je Anmeldung“ steht bei der ersten Person: Kontaktname, Telefon, Betrag, Aufschlüsselung', () => {
    const [erste, zweite] = anmeldungAufbauen(
      einstellungen(),
      antworten(),
      { option: 0, extras: [] },
      HEUTE,
      CT,
    ).forms;
    expect(wert(erste.form, 580)).toBe('Maria Beispiel');
    expect(wert(erste.form, 603)).toBe('0151 111');
    // 2 Kinder × 6 € = 12 € – von Hand gerechnet.
    expect(wert(erste.form, 585)).toBe('12,00 €');
    expect(wert(erste.form, 588)).toMatch(/Gesamt: 12,00 €$/);
    for (const id of [580, 603, 585, 588])
      expect(wert(zweite.form, id), String(id)).toBeUndefined();
    // Leere Bemerkung wird nicht geschickt.
    expect(wert(erste.form, 606)).toBeUndefined();
  });

  it('je Person: Geburtstag, eigene Felder; Ja/Nein als Options-ID', () => {
    const [erste, zweite] = anmeldungAufbauen(
      einstellungen(),
      antworten(),
      { option: 0, extras: [] },
      HEUTE,
      CT,
    ).forms;
    expect(wert(erste.form, 16)).toBe('2017-05-01');
    expect(wert(erste.form, 609)).toBe('Nüsse');
    expect(wert(erste.form, 612)).toBe('111');
    expect(wert(zweite.form, 612)).toBe('114');
    expect(wert(zweite.form, 609)).toBeUndefined();
  });

  it('Geburtsdatum aus → wird nicht geschickt, auch wenn ein Wert da ist', () => {
    const e = einstellungen();
    e.formular.person = e.formular.person.map((f) =>
      f.id === 'birth' ? { ...f, zustand: 'aus' as const } : f,
    );
    const [erste] = anmeldungAufbauen(e, antworten(), { option: 0, extras: [] }, HEUTE, CT).forms;
    expect(wert(erste.form, 16)).toBeUndefined();
  });

  it('fehlt ein Feld oder eine Antwort in ChurchTools → PasstNicht, statt still etwas zu verlieren', () => {
    const ohneAllergie = { ...CT, form: CT.form.filter((x) => x.id !== 609) };
    expect(() =>
      anmeldungAufbauen(
        einstellungen(),
        antworten(),
        { option: 0, extras: [] },
        HEUTE,
        ohneAllergie,
      ),
    ).toThrow(PasstNicht);
    const ohneKontakt = einstellungen();
    delete ohneKontakt.ctFelder.kontakt;
    expect(() =>
      anmeldungAufbauen(ohneKontakt, antworten(), { option: 0, extras: [] }, HEUTE, CT),
    ).toThrow(/kontakt/);
    const a = antworten();
    a.personen[0].foto = 'Vielleicht';
    expect(() =>
      anmeldungAufbauen(einstellungen(), a, { option: 0, extras: [] }, HEUTE, CT),
    ).toThrow(/Vielleicht/);
  });

  it('A6-2b: Erziehungsberechtigte lesbar und die Unterschrift in zwei Spalten – nur bei der ersten Person', () => {
    const [erste, zweite] = anmeldungAufbauen(
      einstellungen(),
      antworten(),
      { option: 0, extras: [] },
      HEUTE,
      CT,
    ).forms;
    expect(wert(erste.form, 615)).toBe(
      'Maria Beispiel, 0151 111\nTom Beispiel\n✓ erziehungsberechtigt und einverstanden',
    );
    // Unterschrieben hat die erste erziehungsberechtigte Person, am Tag der Anmeldung.
    expect(wert(erste.form, 618)).toBe('✓ Maria Beispiel, 14.10.2026');
    expect(wert(erste.form, 621)).toBe(STRICHE);
    for (const id of [615, 618, 621]) expect(wert(zweite.form, id), String(id)).toBeUndefined();
  });

  it('A6-2b: ohne Erziehungsberechtigte unterschreibt der Kontakt; ohne Unterschrift (freiwillig) keine der Spalten', () => {
    const e = einstellungen();
    e.formular.anmeldung = e.formular.anmeldung.map((f) =>
      f.id === 'eltern' ? { ...f, zustand: 'aus' as const } : f,
    );
    const [erste] = anmeldungAufbauen(e, antworten(), { option: 0, extras: [] }, HEUTE, CT).forms;
    expect(wert(erste.form, 615)).toBeUndefined();
    expect(wert(erste.form, 618)).toBe('✓ Maria Beispiel, 14.10.2026');
    const a = antworten();
    a.anmeldung.name = { vor: '', nach: '' };
    a.anmeldung.sign = { striche: '' };
    const [ohne] = anmeldungAufbauen(e, a, { option: 0, extras: [] }, HEUTE, CT).forms;
    expect(wert(ohne.form, 618)).toBeUndefined();
    expect(wert(ohne.form, 621)).toBeUndefined();
  });

  it('A6-2b: fehlt die Spalte für die Striche → PasstNicht (sonst wäre nur „✓“ gespeichert, ohne Unterschrift)', () => {
    const e = einstellungen();
    delete e.ctFelder['sign.daten'];
    expect(() => anmeldungAufbauen(e, antworten(), { option: 0, extras: [] }, HEUTE, CT)).toThrow(
      /Unterschrift \(Daten\)/,
    );
  });

  it('Auswahl und Extras als Namen', () => {
    const e = einstellungen();
    e.preis.grundpreis = {
      art: 'auswahl',
      betragCent: 0,
      gilt: 'person',
      auswahlName: 'Zimmer',
      optionen: [
        { name: '2-Bett', preisCent: 1000, kontingent: 0, belegt: 0, personenJe: 0 },
        { name: '4-Bett', preisCent: 800, kontingent: 0, belegt: 0, personenJe: 0 },
      ],
    };
    e.preis.extras = [
      { bezeichnung: 'Bettwäsche', preisCent: 500, gilt: 'person' },
      { bezeichnung: 'Bus', preisCent: 300, gilt: 'anmeldung' },
    ] as never;
    const [erste] = anmeldungAufbauen(
      e,
      antworten(),
      { option: 1, extras: [true, true] },
      HEUTE,
      CT,
    ).forms;
    expect(wert(erste.form, 591)).toBe('4-Bett');
    expect(wert(erste.form, 594)).toBe('Bettwäsche, Bus');
  });
});

describe('ctWert – jede Feldart', () => {
  const ct = { id: 1, type: 'custom', name: 'x', options: [{ id: 7, name: 'Kids' }] };
  const feld = (typ: string) =>
    ({
      id: 'f',
      art: 'eigen',
      typ,
      frage: 'F',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: ['Kids'],
    }) as never;
  it('Ankreuzen 1, sonst nichts; Mehrfachauswahl als IDs (multiselect) oder als Text (alte Spalte); Auswahl als ID; leer → null', () => {
    expect(ctWert(feld('check'), true, ct)).toBe('1');
    expect(ctWert(feld('check'), false, ct)).toBeNull();
    // F5c: Ein multiselect hat Optionen – die Liste ihrer Nummern; die alte Text-Spalte (ohne Optionen) „A, B“.
    const mehrfach = {
      ...ct,
      options: [
        { id: 7, name: 'Kids' },
        { id: 8, name: 'Minis' },
      ],
    };
    expect(ctWert(feld('multi'), ['Minis', ' Kids '], mehrfach)).toEqual(['8', '7']);
    expect(() => ctWert(feld('multi'), ['Teens'], mehrfach)).toThrow(PasstNicht);
    expect(ctWert(feld('multi'), ['A', 'B'], { ...ct, options: [] })).toBe('A, B');
    expect(ctWert(feld('multi'), [], ct)).toBeNull();
    expect(ctWert(feld('radio'), 'Kids', ct)).toBe('7');
    expect(ctWert(feld('select'), ' Kids ', ct)).toBe('7');
    expect(ctWert(feld('text'), '  ', ct)).toBeNull();
    expect(ctWert(feld('number'), '3', ct)).toBe('3');
  });
});

describe('buchungAus – dieselbe Buchung für Anzeige und Speichern', () => {
  it('Alter am ersten Tag nur, wenn das Geburtsdatum abgefragt wird', () => {
    const e = einstellungen();
    expect(buchungAus(e, antworten(), { option: 0, extras: [] }, HEUTE).alter).toEqual([9, 7]);
    e.formular.person = e.formular.person.map((f) =>
      f.id === 'birth' ? { ...f, zustand: 'aus' as const } : f,
    );
    expect(buchungAus(e, antworten(), { option: 0, extras: [] }, HEUTE).alter).toEqual([
      null,
      null,
    ]);
  });
  it('Aufschlüsselung: eine Zeile je Posten, Summe darunter', () => {
    expect(
      aufschluesselungText({
        posten: [
          { text: 'Grundpreis', hinweis: '2 × 6,00 €', betragCent: 1200 },
          { text: 'Frühbucher', hinweis: '', betragCent: -200 },
          { text: 'Gilt nicht', hinweis: '', betragCent: null },
        ],
        gesamtCent: 1000,
        ausgebucht: false,
      }),
    ).toBe('Grundpreis (2 × 6,00 €): 12,00 €\nFrühbucher: −2,00 €\nGesamt: 10,00 €');
  });
});

describe('A6-5a (#612): Anmelde-Nr. und Betrag nur für Personen mit Platz', () => {
  const MIT_NR: CtFormular = {
    ...CT,
    form: [...CT.form, { id: 700, type: 'custom', name: 'Anmelde-Nr.' }],
  };
  const mitNr = () => {
    const e = einstellungen();
    e.ctFelder = { ...e.ctFelder, nr: 700 };
    return e;
  };
  const wahl = { option: 0, extras: [] };

  it('die Nr. steht bei JEDER Person, derselbe Wert', () => {
    const [erste, zweite] = anmeldungAufbauen(mitNr(), antworten(), wahl, HEUTE, MIT_NR, {
      nr: '7K2P9X',
    }).forms;
    expect([wert(erste.form, 700), wert(zweite.form, 700)]).toEqual(['7K2P9X', '7K2P9X']);
  });

  it('ältere Veranstaltung ohne das Feld → ohne Nr., kein Fehler', () => {
    const [erste] = anmeldungAufbauen(einstellungen(), antworten(), wahl, HEUTE, CT, {
      nr: '7K2P9X',
    }).forms;
    expect(erste.form.some((x) => x.value === '7K2P9X')).toBe(false);
  });

  it('Lena wartet → Betrag nur für Jonas, Aufschlüsselung nennt Lena', () => {
    const [erste, zweite] = anmeldungAufbauen(einstellungen(), antworten(), wahl, HEUTE, CT, {
      mitPlatz: [true, false],
    }).forms;
    expect(wert(erste.form, 585)).toBe('6,00 €');
    expect(wert(erste.form, 588)).toMatch(
      /Gesamt: 6,00 €\nLena Beispiel: Warteliste – Betrag folgt beim Nachrücken$/,
    );
    expect(wert(zweite.form, 585)).toBeUndefined();
  });

  it('alle warten → Betrag 0, nur die Wartelisten-Zeilen – auch keine Gebühr je Anmeldung', () => {
    const e = einstellungen();
    e.preis.grundpreis.gilt = 'anmeldung';
    expect(betragAus(e, antworten(), wahl, HEUTE, [true, false]).gesamtCent).toBe(600);
    const b = betragAus(e, antworten(), wahl, HEUTE, [false, false]);
    expect([b.gesamtCent, b.posten, b.warten]).toEqual([
      0,
      [],
      ['Jonas Beispiel', 'Lena Beispiel'],
    ]);
  });

  it('ohne Angabe zählen alle (wie bisher)', () => {
    expect(betragAus(einstellungen(), antworten(), wahl, HEUTE).gesamtCent).toBe(1200);
  });

  it('neueAnmeldeNr: sechs Zeichen ohne verwechselbare (0, O, 1, I, L)', () => {
    for (let i = 0; i < 200; i++) expect(neueAnmeldeNr()).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
  });
});

describe('Link zu „Deine Anmeldung“ (A9-1)', () => {
  const MIT_LINK: CtFormular = {
    ...CT,
    form: [...CT.form, { id: 630, type: 'custom', name: 'Anmelde-Schlüssel' }],
  };
  it('mit dem Feld: kommt nur über mitLink dazu – je Person mit ihrem eigenen Schlüssel', () => {
    const e = einstellungen();
    e.ctFelder = { ...e.ctFelder, schluessel: 630 };
    const a = anmeldungAufbauen(e, antworten(), { option: 0, extras: [] }, HEUTE, MIT_LINK);
    expect(a.linkFeld).toBe('630');
    // Ohne Schlüssel noch kein Wert – den kennt erst, wer die Person absendet.
    expect(a.forms.some((f) => wert(f.form, 630) !== undefined)).toBe(false);
    const [erste, zweite] = a.forms.map((f, i) => mitLink(a, f, `L${i}`));
    expect([wert(erste.form, 630), wert(zweite.form, 630)]).toEqual(['L0', 'L1']);
    // Die übrigen Werte bleiben unverändert.
    expect(erste.form.slice(0, -1)).toEqual(a.forms[0].form);
  });
  it('ältere Veranstaltung ohne das Feld: kein Link, kein Fehler', () => {
    const a = anmeldungAufbauen(einstellungen(), antworten(), { option: 0, extras: [] }, HEUTE, CT);
    expect(a.linkFeld).toBeNull();
    expect(mitLink(a, a.forms[0], 'L')).toBe(a.forms[0]);
  });
});

describe('F1b: Was die Person nicht mehr gesehen hat, kommt nicht nach ChurchTools', () => {
  const wahl = { option: 0, extras: [] };
  /** Eine Bedingung schaut nur nach vorn – die Quelle muss davor stehen. */
  const nachVorn = <T extends { id: string }>(liste: T[], id: string): T[] => [
    liste[0],
    liste.find((f) => f.id === id)!,
    ...liste.slice(1).filter((f) => f.id !== id),
  ];
  /** Allergien nur, wenn Fotos erlaubt sind (sinnlos, aber schlicht); Telefon nur mit Bemerkung. */
  function mitBedingungen() {
    const e = einstellungen();
    e.formular.person = nachVorn(e.formular.person, 'foto');
    e.formular.anmeldung = nachVorn(e.formular.anmeldung, 'note');
    const nurWenn = (feld: string, op: 'ist' | 'ausgefuellt', wert?: string) => ({
      modus: 'eine' as const,
      regeln: [{ feld, op, ...(wert === undefined ? {} : { wert }) }],
    });
    e.formular.person = e.formular.person.map((f) =>
      f.id === 'allergy' ? { ...f, bed: nurWenn('foto', 'ist', 'Ja') } : f,
    );
    e.formular.anmeldung = e.formular.anmeldung.map((f) =>
      f.id === 'tel' ? { ...f, bed: nurWenn('note', 'ausgefuellt') } : f,
    );
    return e;
  }

  it('ausgeblendete Fragen fehlen – je Person und beim Kontakt; sichtbare stehen da', () => {
    const a = antworten();
    a.personen[1].allergy = 'Gluten'; // Lena: Fotos „Nein“ → Allergien ausgeblendet
    const [jonas, lena] = anmeldungAufbauen(mitBedingungen(), a, wahl, HEUTE, CT).forms;
    expect(wert(jonas.form, 609)).toBe('Nüsse');
    expect(wert(lena.form, 609)).toBeUndefined();
    expect(wert(jonas.form, 603)).toBeUndefined(); // Bemerkung leer → Telefon ausgeblendet
    a.anmeldung.note = 'Kommt später';
    expect(wert(anmeldungAufbauen(mitBedingungen(), a, wahl, HEUTE, CT).forms[0].form, 603)).toBe(
      '0151 111',
    );
  });

  it('eine gesperrte Antwort wird nicht gespeichert', () => {
    const e = mitBedingungen();
    e.formular.person = e.formular.person.map((f) =>
      f.id === 'foto'
        ? {
            ...f,
            antwortBed: {
              Ja: {
                modus: 'eine' as const,
                regeln: [{ feld: 'birth', op: 'ausgefuellt' as const }],
                art: 'grau' as const,
              },
            },
          }
        : f,
    );
    const a = antworten();
    delete a.personen[0].birth;
    const [jonas] = anmeldungAufbauen(e, a, wahl, HEUTE, CT).forms;
    expect(wert(jonas.form, 612)).toBeUndefined();
    expect(wert(jonas.form, 609)).toBeUndefined(); // und damit auch die Allergien (zweite Stufe)
  });

  it('ein ausgeblendetes Geburtsdatum zählt nicht im Betrag – angezeigt wie gespeichert', () => {
    const e = einstellungen();
    e.formular.person = nachVorn(e.formular.person, 'foto').map((f) =>
      f.id === 'birth'
        ? {
            ...f,
            bed: {
              modus: 'eine' as const,
              regeln: [{ feld: 'foto', op: 'ist' as const, wert: 'Ja' }],
            },
          }
        : f,
    );
    expect(buchungAus(e, antworten(), wahl, HEUTE).alter).toEqual([9, null]);
  });
});

describe('F6b: Liste mit Zeilen absenden', () => {
  /** Kinder-Event mit der Liste „Was bringst du mit?“ (Was · Anzahl · Wert in € mit Summe) im Kontakt-Teil. */
  const mitListe = (summe = true) => {
    const e = einstellungen();
    e.formular.anmeldung.splice(2, 0, {
      id: 'inv',
      art: 'eigen',
      typ: 'liste',
      frage: 'Was bringst du mit?',
      hilfe: '',
      zustand: 'freiwillig',
      antworten: [],
      liste: {
        spalten: [
          { id: 'a', name: 'Was', art: 'text' },
          { id: 'b', name: 'Anzahl', art: 'zahl' },
          { id: 'c', name: 'Wert', art: 'zahl', einheit: '€', ...(summe ? { summe: true } : {}) },
        ],
        max: 10,
      },
    });
    e.ctFelder = {
      ...e.ctFelder,
      inv: 900,
      'inv.daten': 901,
      ...(summe ? { 'inv.summe': 902 } : {}),
    };
    const ct: CtFormular = {
      ...CT,
      form: [
        ...CT.form,
        { id: 900, type: 'custom', name: 'Was bringst du mit?' },
        { id: 901, type: 'custom', name: 'Was bringst du mit? (Daten)' },
        { id: 902, type: 'custom', name: 'Was bringst du mit? – Summe Wert' },
      ],
    };
    return { e, ct };
  };
  const ZEILEN: Record<string, string>[] = [
    { a: 'Zelt für 4 Personen', b: '1', c: '150' },
    {},
    { a: 'Kocher', b: '2', c: '1.234,5' },
  ];

  it('schreibt lesbar, „(Daten)“ und die Summe mit Punkt – bei der ersten Person, leere Zeilen fallen weg', () => {
    const { e, ct } = mitListe();
    const a = antworten();
    a.anmeldung.inv = { zeilen: ZEILEN };
    const [erste, zweite] = anmeldungAufbauen(e, a, { option: 0, extras: [] }, HEUTE, ct).forms;
    const l = e.formular.anmeldung.find((f) => f.id === 'inv')!.liste!;
    const liste = { zeilen: ZEILEN };
    expect(wert(erste.form, 900)).toBe(listeLesbar(l, liste));
    expect(wert(erste.form, 900)).toBe(
      'Was · Anzahl · Wert (€)\nZelt für 4 Personen · 1 · 150,00\nKocher · 2 · 1.234,50',
    );
    expect(wert(erste.form, 901)).toBe(listeDaten(l, liste));
    // „(Daten)“ öffnet die Liste wieder – dieselben vollständigen Zeilen.
    expect(listeAusDaten(l, String(wert(erste.form, 901)))?.zeilen).toEqual([
      { a: 'Zelt für 4 Personen', b: '1', c: '150' },
      { a: 'Kocher', b: '2', c: '1234,5' },
    ]);
    expect(wert(erste.form, 902)).toBe('1384.5');
    for (const id of [900, 901, 902]) expect(wert(zweite.form, id), String(id)).toBeUndefined();
  });

  it('ohne „Summe zeigen“ kein Zahl-Feld', () => {
    const { e, ct } = mitListe(false);
    const a = antworten();
    a.anmeldung.inv = { zeilen: ZEILEN };
    const [erste] = anmeldungAufbauen(e, a, { option: 0, extras: [] }, HEUTE, ct).forms;
    expect(wert(erste.form, 901)).toBeTruthy();
    expect(wert(erste.form, 902)).toBeUndefined();
  });

  it('ohne vollständige Zeile wird nichts geschickt – auch keine Summe 0', () => {
    const { e, ct } = mitListe();
    const a = antworten();
    a.anmeldung.inv = { zeilen: [{}, { a: '', b: '', c: '' }] };
    const [erste] = anmeldungAufbauen(e, a, { option: 0, extras: [] }, HEUTE, ct).forms;
    for (const id of [900, 901, 902]) expect(wert(erste.form, id), String(id)).toBeUndefined();
  });

  it('„(Daten)“ über 4.000 Zeichen → PasstNicht, nie gekürzt abgeschickt (ohne Login kürzt ChurchTools still, M9)', () => {
    const { e, ct } = mitListe();
    e.formular.anmeldung.find((f) => f.id === 'inv')!.liste!.max = 50;
    const a = antworten();
    a.anmeldung.inv = {
      zeilen: Array.from({ length: 40 }, (_, i) => ({
        a: `${'x'.repeat(90)} ${i}`,
        b: '1',
        c: '2',
      })),
    };
    const l = e.formular.anmeldung.find((f) => f.id === 'inv')!.liste!;
    expect(listeDaten(l, listeAus(a.anmeldung.inv)).length).toBeGreaterThan(GRUPPENFELD_MAX);
    expect(() => anmeldungAufbauen(e, a, { option: 0, extras: [] }, HEUTE, ct)).toThrow(
      /zu lang zum Speichern/,
    );
  });

  it('fehlt die Spalte „(Daten)“ in ChurchTools → PasstNicht, nie still nur der lesbare Text', () => {
    const { e, ct } = mitListe();
    ct.form = ct.form.filter((x) => x.id !== 901);
    const a = antworten();
    a.anmeldung.inv = { zeilen: ZEILEN };
    expect(() => anmeldungAufbauen(e, a, { option: 0, extras: [] }, HEUTE, ct)).toThrow(PasstNicht);
  });
});

describe('Nur für die erste Person (A2-3b, E86)', () => {
  /** „Fotos“ als Pflicht und nur für die erste Person – sonst die Testdaten, wie sie sind. */
  const mitNurErste = (wer: OeffentlicheEinstellungen['wer'], haken = true) => {
    const e = einstellungen();
    e.wer = wer;
    e.formular.person = e.formular.person.map((f) =>
      f.id === 'foto'
        ? { ...f, zustand: 'pflicht' as const, ...(haken ? { nurErste: true as const } : {}) }
        : f,
    );
    return e;
  };
  const aufbauen = (e: OeffentlicheEinstellungen, a: Antworten) =>
    anmeldungAufbauen(e, a, { option: 0, extras: [] }, HEUTE, CT).forms;

  it('Familie: die Pflichtfrage hält Person 2 nicht auf – bei Person 1 schon', () => {
    const e = mitNurErste('familie');
    const a = antworten();
    delete a.personen[1].foto;
    expect(pruefeAntworten(e, a)).not.toContain('personen.1.foto');
    delete a.personen[0].foto;
    expect(pruefeAntworten(e, a)).toContain('personen.0.foto');
  });

  it('Familie: für Person 2 geht nichts dafür mit – auch keine stehengebliebene Antwort', () => {
    const e = mitNurErste('familie');
    const a = antworten(); // Lena hat noch „Nein“ bei den Fotos
    const [erste, zweite] = aufbauen(e, a);
    expect(wert(erste.form, 612)).toBe('111');
    expect(wert(zweite.form, 612)).toBeUndefined();
    // Gegenprobe: ohne den Haken geht Lenas Antwort mit.
    expect(wert(aufbauen(mitNurErste('familie', false), a)[1].form, 612)).toBe('114');
  });

  it('Gegenprobe: bei „Kinder“ und „einzeln“ wirkt ein stehengebliebener Haken nicht – Daten wie ohne ihn', () => {
    for (const wer of ['kinder', 'einzeln'] as const) {
      const a = antworten();
      expect(aufbauen(mitNurErste(wer), a), wer).toEqual(aufbauen(mitNurErste(wer, false), a));
      delete a.personen[1].foto;
      expect(pruefeAntworten(mitNurErste(wer), a), wer).toContain('personen.1.foto');
    }
  });

  it('Familie: Person 1 ist, wer ausfüllt – derselbe Name bei „Angemeldet von“ und beim ersten Mitglied', () => {
    const e = { ...einstellungen(), wer: 'familie' as const };
    const roh = antworten();
    // Wie ein Gast: Bei Person 1 steht kein Namensfeld (`personNameVersteckt`), also kein Name.
    delete roh.personen[0].pname;
    const [erste, zweite] = aufbauen(e, kontaktnameEinsetzen(e, roh));
    expect(wert(erste.form, 580)).toBe('Maria Beispiel');
    expect(`${String(wert(erste.form, 2))} ${String(wert(erste.form, 3))}`).toBe('Maria Beispiel');
    expect(wert(zweite.form, 2)).toBe('Lena');
  });
});
