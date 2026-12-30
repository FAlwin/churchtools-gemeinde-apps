import { describe, expect, it } from 'vitest';
import { anmeldungenAus, antwortText, einmalFelder, type MitgliedRoh } from './liste';
import { nachpruefen, pruefMitgliederAus } from './nachpruefung';
import { pruefeAntworten } from './formular';
import {
  BEZAHLT,
  BEZAHLT_AM,
  FELDER,
  HEUTE,
  NR,
  STICHTAG,
  ZAHLART,
  absage,
  dazu,
  e,
  mitglieder,
  stand,
} from './liste.testdaten';
import { CT_MIT_NR } from './liste.testdaten';
import { antworten } from './senden.testdaten';
import { anmeldungAufbauen, unterschriftAufPapier } from './senden';
import { bescheidMail, dazuPlan, zurueckPlan } from './bewegung';
import {
  fuerWeitere,
  handFelder,
  handFormular,
  handPlatz,
  handStart,
  mitUnterschrift,
} from './vonHand';

/**
 * Anmeldung von Hand (A7-4a). Geschrieben wird mit derselben Regel wie im Formular; die Liste und die Nachprüfung lesen
 * es danach so, als hätte sich die Familie selbst angemeldet.
 */
const JONAS = 10;
const ein = (x: ReturnType<typeof e>) => {
  const a = antworten();
  a.personen = a.personen.slice(0, 1);
  return { x, a };
};

/** Was ChurchTools nach dem `PUT` mit diesen Feldern als Mitglied liefert. */
function mitglied(
  felder: Record<number, string | string[]>,
  status: 'active' | 'waiting',
): MitgliedRoh {
  return {
    personId: JONAS,
    person: { domainAttributes: { firstName: 'Jonas', lastName: 'Beispiel' } },
    groupTypeRoleId: 32,
    groupMemberStatus: status,
    waitinglistPosition: status === 'waiting' ? 1 : null,
    memberStartDate: HEUTE,
    fields: Object.entries(felder).map(([id, value]) => ({ id: Number(id), value })),
  };
}

describe('Felder', () => {
  it('dieselben Felder wie das Formular – nur die gezeichnete Unterschrift fehlt', () => {
    const { x, a } = ein(e());
    const hand = handFelder(x, a, { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'HAND01',
      mitPlatz: true,
      papier: null,
    });
    const formular = anmeldungAufbauen(x, a, { option: 0, extras: [] }, HEUTE, CT_MIT_NR, {
      nr: 'HAND01',
      mitPlatz: [true],
    }).forms[0].form.filter((f) => f.type === 'custom');
    const sign = x.ctFelder.sign;
    const daten = x.ctFelder['sign.daten'];
    expect(hand).toEqual(
      Object.fromEntries(
        formular
          .filter((f) => Number(f.id) !== sign && Number(f.id) !== daten)
          .map((f) => [Number(f.id), f.value]),
      ),
    );
    expect(hand[x.ctFelder.betrag]).toBe('6,00 €');
    expect(hand[NR]).toBe('HAND01');
  });

  it('F1b: von Hand wird Ausgeblendetes nicht geschrieben – dieselbe Regel wie im Formular', () => {
    const { x, a } = ein(e());
    // Die Quelle muss davor stehen: Fotos nach vorn.
    const foto = x.formular.person.find((f) => f.id === 'foto')!;
    x.formular.person = [
      x.formular.person[0],
      foto,
      ...x.formular.person.slice(1).filter((f) => f !== foto),
    ];
    x.formular.person = x.formular.person.map((f) =>
      f.id === 'allergy'
        ? {
            ...f,
            bed: {
              modus: 'eine' as const,
              regeln: [{ feld: 'foto', op: 'ist' as const, wert: 'Nein' }],
            },
          }
        : f,
    );
    const hand = handFelder(x, a, { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'HAND01',
      mitPlatz: true,
      papier: null,
    });
    expect(a.personen[0].allergy).toBe('Nüsse'); // Jonas: Fotos „Ja“ → Allergien ausgeblendet
    expect(hand[x.ctFelder.allergy]).toBeUndefined();
    expect(hand[x.ctFelder.foto]).toBeDefined();
    // Gegenfall: Fotos „Nein“ → Allergien sichtbar und geschrieben.
    a.personen[0].foto = 'Nein';
    const sichtbar = handFelder(x, a, { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'HAND01',
      mitPlatz: true,
      papier: null,
    });
    expect(sichtbar[x.ctFelder.allergy]).toBe('Nüsse');
  });

  it('Unterschrift auf Papier: vermerkt mit Name und Tag, ohne Striche', () => {
    const { x, a } = ein(e());
    delete a.anmeldung.sign;
    const papier = unterschriftAufPapier('Alwin Friesen', '2026-10-22');
    expect(papier).toBe('✓ auf Papier – vermerkt von Alwin Friesen, 22.10.2026');
    const hand = handFelder(x, a, { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'HAND01',
      mitPlatz: true,
      papier,
    });
    expect([hand[x.ctFelder.sign], hand[x.ctFelder['sign.daten']]]).toEqual([papier, undefined]);
    // Ohne Papier bleibt die Unterschrift leer.
    expect(
      handFelder(x, a, { option: 0, extras: [] }, HEUTE, FELDER, {
        nr: 'HAND01',
        mitPlatz: true,
        papier: null,
      })[x.ctFelder.sign],
    ).toBeUndefined();
  });

  it('Warteliste → Betrag 0 mit Zeile „Warteliste“; Liste und Nachprüfung lesen es wie eine Formular-Anmeldung', () => {
    const { x, a } = ein(e());
    const felder = handFelder(x, a, { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'HAND02',
      mitPlatz: false,
      papier: null,
    });
    expect([felder[x.ctFelder.betrag], felder[x.ctFelder.aufschluesselung]]).toEqual([
      '0,00 €',
      'Jonas Beispiel: Warteliste – Betrag folgt beim Nachrücken',
    ]);
    const roh = [mitglied(felder, 'waiting')];
    const [l] = anmeldungenAus(x, stand(roh), STICHTAG);
    expect([l.nr, l.wer, l.personen[0].status]).toEqual(['HAND02', 'Maria Beispiel', 'wartet']);
    const n = nachpruefen(x, pruefMitgliederAus(x, stand(roh)), { belegt: 0, wartend: 1, max: 10 });
    expect(n.betraege).toEqual([]);

    const mitPlatz = handFelder(x, a, { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'HAND03',
      mitPlatz: true,
      papier: null,
    });
    const roh2 = [mitglied(mitPlatz, 'active')];
    expect(anmeldungenAus(x, stand(roh2), STICHTAG)[0].betragCent).toBe(600);
    expect(
      nachpruefen(x, pruefMitgliederAus(x, stand(roh2)), { belegt: 1, wartend: 0, max: 10 })
        .betraege,
    ).toEqual([]);
  });
});

describe('Fragen', () => {
  it('ohne Datenschutz-Häkchen und Unterschrift; Name, Geburtstag, E-Mail aus ChurchTools', () => {
    const x = e();
    expect(mitUnterschrift(x.formular)).toBe(true);
    const f = handFormular(x.formular);
    expect(
      [...f.anmeldung, ...f.person].some((y) => y.typ === 'privacy' || y.typ === 'price'),
    ).toBe(false);
    // Am Telefon hat nicht jede Familie eine E-Mail-Adresse.
    expect(f.anmeldung.find((y) => y.typ === 'email')?.zustand).toBe('freiwillig');
    expect(mitUnterschrift(f)).toBe(false);
    const start = handStart(x, {
      vor: 'Jonas',
      nach: 'Beispiel',
      geburtstag: '2017-05-01',
      email: 'maria@beispiel.test',
      adresse: null,
    });
    expect(start.personen[0]).toMatchObject({
      pname: { vor: 'Jonas', nach: 'Beispiel' },
      birth: '2017-05-01',
    });
    // Kinder-Event: Angemeldet von füllen die Eltern aus – bis dahin fehlt es.
    expect(pruefeAntworten({ wer: 'familie', formular: f }, start)).toContain('anmeldung.name.vor');
    const fertig = {
      ...start,
      anmeldung: {
        ...start.anmeldung,
        name: { vor: 'Maria', nach: 'Beispiel' },
        tel: '0151 111',
        eltern: antworten().anmeldung.eltern,
      },
      personen: [{ ...start.personen[0], foto: 'Ja' }],
    };
    expect(pruefeAntworten({ wer: 'familie', formular: f }, fertig)).toEqual([]);
  });
});

describe('Platz', () => {
  const lage = { belegt: 5, max: 10, wartende: 0, warteliste: true };
  it('frei und niemand wartet → Platz', () => {
    expect(handPlatz(lage, false)).toMatchObject({
      status: 'active',
      anheben: null,
      wuerdeWarten: false,
      gesperrt: false,
    });
  });
  it('jemand wartet → hinten an, auch bei freien Plätzen; trotzdem → Platz, ohne die Grenze anzuheben', () => {
    const l = { ...lage, wartende: 2 };
    expect(handPlatz(l, false)).toMatchObject({ status: 'waiting', warteplatz: 3, anheben: null });
    expect(handPlatz(l, true)).toMatchObject({ status: 'active', anheben: null });
  });
  it('voll → Warteliste; mit Ja erst die Grenze; ohne Warteliste und ohne Ja gesperrt', () => {
    const voll = { ...lage, belegt: 10 };
    const anheben = { personen: { von: 10, auf: 11 } };
    expect(handPlatz(voll, false)).toMatchObject({ status: 'waiting', warteplatz: 1, anheben });
    expect(handPlatz(voll, true)).toMatchObject({ status: 'active', anheben, gesperrt: false });
    const ohne = { ...voll, warteliste: false };
    expect(handPlatz(ohne, false)).toMatchObject({ anheben, gesperrt: true, wuerdeWarten: false });
    expect(handPlatz(ohne, true)).toMatchObject({ status: 'active', anheben, gesperrt: false });
  });
  it('unbegrenzt → Platz', () => {
    expect(handPlatz({ ...lage, max: null, belegt: 99 }, false).status).toBe('active');
  });
});

describe('Mail', () => {
  it('Platz: Betrag mit Bankdaten und Anmelde-Nr.; Warteliste: Platz in der Warteliste, ohne Betrag', () => {
    const x = e();
    x.bezahlung = { ...x.bezahlung, kontoinhaber: 'Gemeinde e.V.', iban: 'XXTEST', fristTage: 0 };
    const basis = {
      art: 'angemeldet' as const,
      veranstaltung: 'Kinderfreizeit',
      x: { email: 'maria@beispiel.test', wer: 'Maria Beispiel', nr: 'HAND01' },
      person: { vor: 'Jonas', nach: 'Beispiel' },
      rueckzahlungCent: 0,
      heute: '2026-10-22',
    };
    const platz = bescheidMail(x, { ...basis, betragCent: 600, warteplatz: null });
    expect(platz.betreff).toBe('Kinderfreizeit: Anmeldung für Jonas');
    expect(platz.text).toMatch(
      /angemeldet – Jonas ist dabei\.\n\nEure Anmelde-Nr\.: HAND01\n\nBitte überweise 6,00 €:/,
    );
    const warte = bescheidMail(x, { ...basis, betragCent: 0, warteplatz: 2 });
    expect(warte.betreff).toBe('Kinderfreizeit: Anmeldung für Jonas (Warteliste)');
    expect(warte.text).toMatch(/Warteliste \(Platz 2\)/);
    expect(warte.text).not.toMatch(/überweise/);
  });
});

describe('Person dazu (A7-4b)', () => {
  it('eigene Zahlung wie beim Nachrücken; Liste und Nachprüfung lesen sie mit', () => {
    const x = e();
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    const [a] = anmeldungenAus(x, stand(roh), STICHTAG);
    const plan = dazuPlan(x, a, { vor: 'Paul', geburtstag: '2018-04-03' }, true, '2026-10-22');
    expect(plan.zahlung?.betragCent).toBe(600);
    expect(plan.zahlung?.aufschluesselung.split('\n')[0]).toBe('Dazu angemeldet am 22.10.2026');

    // Geschrieben: nur Felder der Person + Nr. (Kontakt, Auswahl, Zahlung der Anmeldung bleiben bei Jonas) + Zahlung.
    const antw = antworten();
    antw.personen = [{ pname: { vor: 'Paul', nach: 'Beispiel' }, birth: '2018-04-03', foto: 'Ja' }];
    const felder = handFelder(x, antw, { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'AAAAAA',
      mitPlatz: true,
      papier: null,
      nurPerson: true,
    });
    expect([felder[x.ctFelder.kontakt], felder[x.ctFelder.betrag], felder[x.ctFelder.tel]]).toEqual(
      [undefined, undefined, undefined],
    );
    expect(felder[NR]).toBe('AAAAAA');
    felder[x.ctFelder.betrag] = '6,00 €';
    felder[x.ctFelder.aufschluesselung] = plan.zahlung!.aufschluesselung;
    const paul = {
      ...mitglied(felder, 'active'),
      personId: 12,
      person: { domainAttributes: { firstName: 'Paul', lastName: 'Beispiel' } },
    };
    const st = stand([...roh, paul]);
    const [nachher] = anmeldungenAus(x, st, STICHTAG);
    expect(nachher.zahlungen.map((z) => [z.name, z.wofuer, z.betragCent])).toEqual([
      ['Jonas', 'anmeldung', 600],
      ['Paul', 'dazu', 600],
    ]);
    expect(nachher.zahlungBei).toBe(JONAS);
    // Auch wenn ChurchTools Paul vor Jonas liefert.
    expect(anmeldungenAus(x, stand([paul, ...roh]), STICHTAG)[0].zahlungBei).toBe(JONAS);
    expect(
      nachpruefen(x, pruefMitgliederAus(x, st), { belegt: 2, wartend: 1, max: 10 }).betraege,
    ).toEqual([]);
  });

  it('mit Auswahl: Die Nachprüfung nimmt sie von der ersten Person – auch wenn ChurchTools Paul zuerst liefert', () => {
    // Bei einem Festpreis ist egal, wer als „erste“ gilt; die Auswahl steht aber nur bei ihr (Gegenprobe 22.10.2026).
    const x = e();
    x.preis.grundpreis = {
      art: 'auswahl',
      betragCent: 0,
      gilt: 'person',
      auswahlName: 'Zimmer',
      optionen: [{ name: 'Zelt', preisCent: 600, kontingent: 0, belegt: 0, personenJe: 0 }],
    };
    const roh = mitglieder('AAAAAA', [true, false], JONAS);
    roh[0].fields!.push({ id: x.ctFelder.auswahl, value: 'Zelt' });
    const [a] = anmeldungenAus(x, stand(roh), STICHTAG);
    const plan = dazuPlan(x, a, { vor: 'Paul', geburtstag: '2018-04-03' }, true, HEUTE);
    expect(plan).toMatchObject({ auswahlFehlt: false, zahlung: { betragCent: 600 } });
    const paul: MitgliedRoh = {
      personId: 12,
      person: { domainAttributes: { firstName: 'Paul', lastName: 'Beispiel' } },
      groupTypeRoleId: 32,
      groupMemberStatus: 'active',
      memberStartDate: HEUTE,
      fields: [
        { id: NR, value: 'AAAAAA' },
        { id: x.ctFelder.betrag, value: '6,00 €' },
        { id: x.ctFelder.aufschluesselung, value: plan.zahlung!.aufschluesselung },
      ],
    };
    for (const reihe of [
      [...roh, paul],
      [paul, ...roh],
    ])
      expect(
        nachpruefen(x, pruefMitgliederAus(x, stand(reihe)), { belegt: 2, wartend: 1, max: 10 })
          .betraege,
      ).toEqual([]);
  });

  it('wer wartet, zahlt beim Nachrücken – keine Zahlung; kostenlos – keine Zahlung', () => {
    const x = e();
    const [a] = anmeldungenAus(x, stand(mitglieder('AAAAAA', [true, false], JONAS)), STICHTAG);
    expect(dazuPlan(x, a, { vor: 'Paul', geburtstag: null }, false, HEUTE).zahlung).toBeNull();
    x.preis.grundpreis.betragCent = 0;
    expect(dazuPlan(x, a, { vor: 'Paul', geburtstag: null }, true, HEUTE).zahlung).toBeNull();
  });
});

describe('Person dazu ist eine weitere Person (A2-3b)', () => {
  /** „Weitere Personen“ mit „Fotos“ als Pflicht und nur für die erste Person. */
  const familie = () => {
    const x = { ...e(), wer: 'familie' as const };
    x.formular.person = x.formular.person.map((f) =>
      f.id === 'foto' ? { ...f, zustand: 'pflicht' as const, nurErste: true as const } : f,
    );
    return x;
  };
  const paul = () => {
    const antw = antworten();
    antw.personen = [{ pname: { vor: 'Paul', nach: 'Beispiel' }, birth: '2018-04-03', foto: 'Ja' }];
    return antw;
  };

  it('ohne die Fragen „nur für die erste Person“: nicht gefragt, nicht geprüft, nicht geschickt', () => {
    const x = familie();
    const hf = { ...x, formular: handFormular(fuerWeitere(x).formular) };
    expect(hf.formular.person.some((f) => f.id === 'foto')).toBe(false);
    const a = paul();
    delete a.personen[0].foto;
    expect(pruefeAntworten(hf, a)).not.toContain('personen.0.foto');
    const felder = handFelder(x, paul(), { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'AAAAAA',
      mitPlatz: true,
      papier: null,
      nurPerson: true,
    });
    expect(felder[x.ctFelder.foto]).toBeUndefined();
    // Gegenprobe: Eine neue Anmeldung von Hand ist Person 1 – dort wird gefragt und geschickt.
    const neu = handFelder(x, paul(), { option: 0, extras: [] }, HEUTE, FELDER, {
      nr: 'AAAAAA',
      mitPlatz: true,
      papier: null,
    });
    expect(neu[x.ctFelder.foto]).toBeDefined();
  });

  it('Kinder: der Haken wirkt nicht – Person dazu wird gefragt wie bisher', () => {
    const x = { ...familie(), wer: 'kinder' as const };
    expect(fuerWeitere(x).formular.person.some((f) => f.id === 'foto')).toBe(true);
  });
});

describe('Zurückholen (A7-4c)', () => {
  /** Was ChurchTools nach dem `PUT` mit diesen Feldern als Mitglied liefert. */
  const zurueck = (
    personId: number,
    vor: string,
    felder: Record<number, string | string[]>,
  ): MitgliedRoh => ({
    personId,
    person: { domainAttributes: { firstName: vor, lastName: 'Beispiel' } },
    groupTypeRoleId: 32,
    groupMemberStatus: 'active',
    memberStartDate: '2026-10-22',
    fields: Object.entries(felder).map(([id, value]) => ({ id: Number(id), value })),
  });

  it('Anmeldung besteht noch: Antworten von damals (Auswahl wieder als Nummer), eigene Zahlung, nichts Einmaliges', () => {
    const x = e();
    const [jonas, lena] = mitglieder('AAAAAA', [true, false], JONAS);
    const verlauf = [
      dazu(JONAS, '2026-10-17'),
      dazu(11, '2026-10-17'),
      absage(lena, '2026-10-19', 1),
    ];
    const st = stand([jonas], verlauf);
    // Wie wenn die Absagende die erste war: Kontakt und Auswahl stehen in ihren Antworten – jetzt hat sie jemand anderes.
    const b = {
      ...st.absagen[0],
      werte: { ...st.absagen[0].werte, [x.ctFelder.kontakt]: 'Maria Beispiel' },
    };
    const plan = zurueckPlan(x, b, anmeldungenAus(x, st, STICHTAG), FELDER, true, '2026-10-22');
    expect(plan.zuAnmeldung?.nr).toBe('AAAAAA');
    expect(plan.felder[x.ctFelder.foto]).toBe('114');
    expect(plan.felder[NR]).toBe('AAAAAA');
    expect(plan.felder[x.ctFelder.kontakt]).toBeUndefined();
    expect(plan.zahlung).toMatchObject({ betragCent: 600 });
    expect(plan.zahlung!.aufschluesselung.split('\n')[0]).toBe('Zurückgeholt am 22.10.2026');

    const nachher = stand([jonas, zurueck(11, 'Lena', plan.felder)], verlauf);
    const [a] = anmeldungenAus(x, nachher, STICHTAG);
    expect(a.zahlungen.map((z) => [z.name, z.wofuer, z.betragCent])).toEqual([
      ['Jonas', 'anmeldung', 600],
      ['Lena', 'zurueck', 600],
    ]);
    expect(
      nachpruefen(x, pruefMitgliederAus(x, nachher), { belegt: 2, wartend: 0, max: 10 }).betraege,
    ).toEqual([]);
  });

  it('allein: trägt die Anmeldung wieder – Zahlung neu und offen, Hinweis „war bezahlt“; Warteliste → 0 €', () => {
    const x = e();
    const [jonas] = mitglieder('BBBBBB', [true, false], JONAS, { bezahlt: true });
    const verlauf = [dazu(JONAS, '2026-10-17'), absage(jonas, '2026-10-19', 1)];
    const st = stand([], verlauf);
    const [b] = st.absagen;
    expect([b.angemeldetAm, b.geburtstag]).toEqual(['2026-10-17', '2017-05-01']);
    const plan = zurueckPlan(x, b, [], FELDER, true, '2026-10-22');
    expect(plan.zuAnmeldung).toBeNull();
    expect(plan.warBezahlt).toBe('am 18.10.2026 (Bar)');
    expect(plan.felder[x.ctFelder.kontakt]).toBe('Maria Beispiel');
    expect([plan.felder[BEZAHLT], plan.felder[BEZAHLT_AM], plan.felder[ZAHLART]]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(plan.zahlung?.betragCent).toBe(600);
    expect(plan.zahlung!.aufschluesselung.split('\n').at(-1)).toBe('Zurückgeholt am 22.10.2026');

    const nachher = stand([zurueck(JONAS, 'Jonas', plan.felder)], verlauf);
    const [a] = anmeldungenAus(x, nachher, STICHTAG);
    expect([a.zahlungBei, a.betragCent, a.zahlungOffen]).toEqual([JONAS, 600, true]);
    expect(
      nachpruefen(x, pruefMitgliederAus(x, nachher), { belegt: 1, wartend: 0, max: 10 }).betraege,
    ).toEqual([]);

    const wartet = zurueckPlan(x, b, [], FELDER, false, '2026-10-22');
    expect(wartet.zahlung).toEqual({
      betragCent: 0,
      aufschluesselung:
        'Jonas Beispiel: Warteliste – Betrag folgt beim Nachrücken\nZurückgeholt am 22.10.2026',
    });
  });

  it('eine Antwort, die es nicht mehr gibt, bleibt leer und wird genannt', () => {
    const x = e();
    const [jonas] = mitglieder('BBBBBB', [true, false], JONAS);
    const st = stand([], [dazu(JONAS, '2026-10-17'), absage(jonas, '2026-10-19', 1)]);
    const b = {
      ...st.absagen[0],
      werte: { ...st.absagen[0].werte, [x.ctFelder.foto]: 'Vielleicht' },
    };
    const plan = zurueckPlan(x, b, [], FELDER, true, HEUTE);
    expect(plan.felder[x.ctFelder.foto]).toBeUndefined();
    expect(plan.verloren).toEqual(['Dürfen Fotos veröffentlicht werden?: Vielleicht']);
  });
});

describe('F6b: Liste mit Zeilen von Hand', () => {
  const LISTE = {
    spalten: [
      { id: 'a', name: 'Was', art: 'text' as const },
      { id: 'b', name: 'Wert', art: 'zahl' as const, summe: true },
    ],
    max: 10,
  };
  /** Eine Liste im Kontakt-Teil (900–902) und eine je Person (910–912), mit ihren Spalten in ChurchTools. */
  const mitListen = () => {
    const x = e();
    const feld = (id: string, frage: string) => ({
      id,
      art: 'eigen' as const,
      typ: 'liste' as const,
      frage,
      hilfe: '',
      zustand: 'freiwillig' as const,
      antworten: [],
      liste: LISTE,
    });
    x.formular.anmeldung.splice(2, 0, feld('inv', 'Was bringst du mit?'));
    x.formular.person.push(feld('gep', 'Gepäck'));
    x.ctFelder = {
      ...x.ctFelder,
      inv: 900,
      'inv.daten': 901,
      'inv.summe': 902,
      gep: 910,
      'gep.daten': 911,
      'gep.summe': 912,
    };
    const felder = new Map(FELDER);
    for (const [id, name] of [
      [900, 'Was bringst du mit?'],
      [901, 'Was bringst du mit? (Daten)'],
      [902, 'Was bringst du mit? – Summe Wert'],
      [910, 'Gepäck'],
      [911, 'Gepäck (Daten)'],
      [912, 'Gepäck – Summe Wert'],
    ] as const)
      felder.set(id, { id, name, fieldTypeCode: 'textarea' });
    return { x, felder };
  };

  it('dieselbe Regel wie das Formular: lesbar, „(Daten)“, Summe – und die Tabelle liest den lesbaren Text', () => {
    const { x, felder } = mitListen();
    const { a } = ein(x);
    a.anmeldung.inv = { zeilen: [{ a: 'Zelt', b: '150' }] };
    a.personen[0].gep = { zeilen: [{ a: 'Schlafsack', b: '2,5' }, {}] };
    const hand = handFelder(x, a, { option: 0, extras: [] }, HEUTE, felder, {
      nr: 'HAND01',
      mitPlatz: true,
      papier: null,
    });
    expect([hand[900], hand[902], hand[910], hand[912]]).toEqual([
      'Was · Wert\nZelt · 150',
      '150',
      'Was · Wert\nSchlafsack · 2,5',
      '2.5',
    ]);
    expect(JSON.parse(String(hand[911]))).toEqual({
      v: 1,
      s: ['a', 'b'],
      z: [['Schlafsack', 2.5]],
    });
    // Tabelle, Fenster und Druckliste lesen sie über „(Daten)“ (F6c, `antwortText`) – nie „[object Object]“.
    const [anm] = anmeldungenAus(x, stand([mitglied(hand, 'active')]), STICHTAG);
    const gep = x.formular.person.find((f) => f.id === 'gep')!;
    expect(antwortText(gep, anm.personen[0].werte, x.ctFelder)).toBe(
      'Was · Wert\nSchlafsack · 2,5',
    );
  });

  it('Person dazu: ihre Liste ja, die Liste der Anmeldung samt „(Daten)“ und Summe nicht', () => {
    const { x, felder } = mitListen();
    const { a } = ein(x);
    a.anmeldung.inv = { zeilen: [{ a: 'Zelt', b: '150' }] };
    a.personen[0].gep = { zeilen: [{ a: 'Schlafsack', b: '2' }] };
    const hand = handFelder(x, a, { option: 0, extras: [] }, HEUTE, felder, {
      nr: 'HAND01',
      mitPlatz: true,
      papier: null,
      nurPerson: true,
    });
    expect([hand[900], hand[901], hand[902]]).toEqual([undefined, undefined, undefined]);
    expect(hand[911]).toBeTruthy();
    expect(einmalFelder(x)).toEqual(expect.arrayContaining([900, 901, 902]));
    expect(einmalFelder(x)).not.toContain(911);
  });
});
