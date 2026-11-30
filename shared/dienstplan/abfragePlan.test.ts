import { describe, expect, it } from 'vitest';
import {
  abfragenAus,
  erinnerungsTage,
  erinnerungenAn,
  GRENZEN,
  STANDARD_PLAN,
  VORSCHLAG_PLAN,
  VORSCHLAG_PUNKTE,
  type Abfrage,
  type Erinnerungspunkt,
  type Erinnerungsplan,
} from './abfragen';
import { STANDARD_BETREFF, STANDARD_TEXT, STANDARD_TEXT_ABWESEND } from './abfrageMail';
import {
  artenZumHinzufuegen,
  belegteVorFristTage,
  entwurfAus,
  entwurfGeaendert,
  entwurfVon,
  mitErinnerungen,
  mailIstStandard,
  mitGeaendertemPunkt,
  mitNeuemPunkt,
  ohnePunkt,
  ordne,
  planFuerSpeicher,
  vorschau,
  wirksamerPlan,
} from './abfragePlan';

/** Die Art der Abfrage in den bisherigen Fällen – „Ja · Vielleicht · Nein“ (V-2: der Startwert). */
const Z = 'zusagen' as const;
const HEUTE = '2026-12-01';
const ABFRAGE: Abfrage = {
  id: 'x',
  von: '2027-02-01',
  bis: '2027-03-31',
  frist: '2027-01-05',
  oeffnen: '2026-12-01',
  termine: [1],
  gestartet: { personId: 1, name: 'A', zeit: 'z' },
  beendet: null,
};

describe('Liste aus dem geltenden Plan', () => {
  it('ohne eigenen Plan der Standard in fester Reihenfolge, Mail mit den Standardtexten', () => {
    const e = entwurfVon({ plan: VORSCHLAG_PLAN }, Z);
    expect(e.punkte).toEqual(VORSCHLAG_PUNKTE);
    expect(e.betreff).toBe(STANDARD_BETREFF);
    expect(e.text).toBe(STANDARD_TEXT);
  });

  it('ein eigener Plan wird übernommen', () => {
    const plan: Erinnerungsplan = {
      punkte: [{ art: 'frist' }, { art: 'oeffnen' }],
      mail: { betreff: 'B', text: 'T' },
    };
    const e = entwurfVon({ plan }, Z);
    expect(e.punkte).toEqual([{ art: 'oeffnen' }, { art: 'frist' }]);
    expect(e.betreff).toBe('B');
  });

  it('ordne: öffnen, vor der Frist (größtes n zuerst), Frist, nach der Frist', () => {
    const punkte: Erinnerungspunkt[] = [
      { art: 'nachFrist', alleTage: 1, hoechstens: 3 },
      { art: 'vorFrist', tage: 2 },
      { art: 'frist' },
      { art: 'vorFrist', tage: 7 },
      { art: 'oeffnen' },
    ];
    expect(ordne(punkte).map((p) => (p.art === 'vorFrist' ? `v${p.tage}` : p.art))).toEqual([
      'oeffnen',
      'v7',
      'v2',
      'frist',
      'nachFrist',
    ]);
  });
});

describe('hinzufügen, entfernen, ändern', () => {
  it('Arten zum Hinzufügen: öffnen, Frist und nach der Frist je höchstens einmal, vor der Frist mehrfach', () => {
    expect(artenZumHinzufuegen(VORSCHLAG_PUNKTE)).toEqual(['vorFrist']);
    expect(artenZumHinzufuegen([])).toEqual(['oeffnen', 'vorFrist', 'frist', 'nachFrist']);
    expect(artenZumHinzufuegen([{ art: 'vorFrist', tage: 2 }])).toEqual([
      'oeffnen',
      'vorFrist',
      'frist',
      'nachFrist',
    ]);
  });

  it('hinzufügen ergibt den erwarteten, geordneten Plan; „vor der Frist“ nimmt einen freien Wert', () => {
    const ohneFrist = ohnePunkt(VORSCHLAG_PUNKTE, 2);
    expect(mitNeuemPunkt(ohneFrist, 'frist')).toEqual(ordne(VORSCHLAG_PUNKTE));
    const mit = mitNeuemPunkt(VORSCHLAG_PUNKTE, 'vorFrist');
    expect(mit.filter((p) => p.art === 'vorFrist')).toEqual([
      { art: 'vorFrist', tage: 3 },
      { art: 'vorFrist', tage: 2 },
    ]);
  });

  it('eine Art, die schon da ist, wird nicht ein zweites Mal hinzugefügt', () => {
    expect(mitNeuemPunkt(VORSCHLAG_PUNKTE, 'frist')).toEqual(VORSCHLAG_PUNKTE);
    expect(mitNeuemPunkt(VORSCHLAG_PUNKTE, 'oeffnen')).toEqual(VORSCHLAG_PUNKTE);
  });

  it('Grenze: bei GRENZEN.punkte Punkten geht nichts mehr dazu', () => {
    const voll: Erinnerungspunkt[] = Array.from({ length: GRENZEN.punkte }, (_, i) => ({
      art: 'vorFrist' as const,
      tage: i + 1,
    }));
    expect(artenZumHinzufuegen(voll)).toEqual([]);
    expect(mitNeuemPunkt(voll, 'vorFrist')).toEqual(voll);
  });

  it('entfernen nimmt genau den Punkt weg', () => {
    expect(ohnePunkt(VORSCHLAG_PUNKTE, 1)).toEqual([
      { art: 'oeffnen' },
      { art: 'frist' },
      { art: 'nachFrist', alleTage: 1, hoechstens: 3 },
    ]);
  });

  it('ändern: neuer Wert, geordnet; doppeltes „n Tage vor der Frist“ und Werte außerhalb der Grenzen werden abgelehnt', () => {
    const p: Erinnerungspunkt[] = [
      { art: 'vorFrist', tage: 2 },
      { art: 'vorFrist', tage: 5 },
    ];
    expect(belegteVorFristTage(p, 0)).toEqual([5]);
    expect(mitGeaendertemPunkt(p, 0, { art: 'vorFrist', tage: 9 })).toEqual([
      { art: 'vorFrist', tage: 9 },
      { art: 'vorFrist', tage: 5 },
    ]);
    expect(mitGeaendertemPunkt(p, 0, { art: 'vorFrist', tage: 5 })).toEqual(p);
    expect(mitGeaendertemPunkt(p, 0, { art: 'vorFrist', tage: GRENZEN.tage.max + 1 })).toEqual(p);
    expect(mitGeaendertemPunkt(p, 0, { art: 'vorFrist', tage: 0 })).toEqual(p);
    const n: Erinnerungspunkt[] = [{ art: 'nachFrist', alleTage: 1, hoechstens: 3 }];
    expect(
      mitGeaendertemPunkt(n, 0, {
        art: 'nachFrist',
        alleTage: 2,
        hoechstens: GRENZEN.hoechstens.max,
      }),
    ).toEqual([{ art: 'nachFrist', alleTage: 2, hoechstens: GRENZEN.hoechstens.max }]);
    expect(
      mitGeaendertemPunkt(n, 0, {
        art: 'nachFrist',
        alleTage: 1,
        hoechstens: GRENZEN.hoechstens.max + 1,
      }),
    ).toEqual(n);
  });
});

describe('„geändert?“ und was gespeichert wird', () => {
  it('ohne Änderung: nicht geändert, Plan wie Standard wird als null gespeichert', () => {
    const e = entwurfVon({ plan: null }, Z);
    expect(entwurfGeaendert(e, { plan: null }, Z)).toBe(false);
    expect(planFuerSpeicher(e, Z)).toBeNull();
  });

  it('entfernen und wieder hinzufügen ist gleich dem gelesenen Stand (feste Reihenfolge); „an“ ist nie der Standard', () => {
    const e = entwurfVon({ plan: VORSCHLAG_PLAN }, Z);
    const wieder = { ...e, punkte: mitNeuemPunkt(ohnePunkt(e.punkte, 2), 'frist') };
    expect(entwurfGeaendert(wieder, { plan: VORSCHLAG_PLAN }, Z)).toBe(false);
    // R-6: Der Standard ist „aus“ – ein Plan mit Punkten wird immer ausdrücklich gespeichert.
    expect(planFuerSpeicher(wieder, Z)).toEqual({ punkte: ordne(VORSCHLAG_PUNKTE), mail: null });
  });

  it('geänderte Punkte: eigener Plan, Mail bleibt null (Standardtext)', () => {
    const e = entwurfVon({ plan: VORSCHLAG_PLAN }, Z);
    const neu = { ...e, punkte: ohnePunkt(e.punkte, 1) };
    expect(entwurfGeaendert(neu, { plan: VORSCHLAG_PLAN }, Z)).toBe(true);
    expect(planFuerSpeicher(neu, Z)).toEqual({
      punkte: [
        { art: 'oeffnen' },
        { art: 'frist' },
        { art: 'nachFrist', alleTage: 1, hoechstens: 3 },
      ],
      mail: null,
    });
  });

  it('eigener Betreff: gespeichert mit Standardtext darunter; leer = Standard; getrimmt', () => {
    const e = entwurfVon({ plan: null }, Z);
    expect(planFuerSpeicher({ ...e, betreff: '  Hallo  ' }, Z)?.mail).toEqual({
      betreff: 'Hallo',
      text: STANDARD_TEXT,
    });
    expect(planFuerSpeicher({ ...e, betreff: '   ' }, Z)).toBeNull();
    expect(planFuerSpeicher({ ...e, text: '' }, Z)).toBeNull();
  });

  it('gespeicherter, aber dem Standard gleicher Plan gilt nicht als geändert', () => {
    const plan = { punkte: [...VORSCHLAG_PUNKTE].reverse(), mail: null };
    expect(entwurfGeaendert(entwurfAus(plan, Z), { plan }, Z)).toBe(false);
  });

  it('alles, was gespeichert würde, nimmt das Schema wieder an (sonst wäre es später „unlesbar“)', () => {
    const e = entwurfVon({ plan: null }, Z);
    for (const neu of [
      { ...e, punkte: [] },
      { ...e, betreff: 'B', text: 'T' },
      { ...e, punkte: mitNeuemPunkt(e.punkte, 'vorFrist') },
    ]) {
      const inhalt = {
        plan: planFuerSpeicher(neu, Z),
        abfragen: [],
        einrichtung: null,
        verfuegbarkeit: 'zusagen' as const,
      };
      expect(abfragenAus(inhalt)).not.toBeNull();
    }
  });

  it('wirksamerPlan schreibt die Mail aus (für Vorschau und Vergleich)', () => {
    expect(wirksamerPlan(entwurfVon({ plan: null }, Z), Z).mail).toEqual({
      betreff: STANDARD_BETREFF,
      text: STANDARD_TEXT,
    });
  });
});

describe('Standard-Mail je Art („Nur abwesend“)', () => {
  it('ohne eigene Mail zeigt der Entwurf den Standardtext der Art', () => {
    expect(entwurfVon({ plan: null }, 'abwesend').text).toBe(STANDARD_TEXT_ABWESEND);
    expect(entwurfVon({ plan: null }, 'zusagen').text).toBe(STANDARD_TEXT);
    expect(wirksamerPlan(entwurfVon({ plan: null }, 'abwesend'), 'abwesend').mail?.text).toBe(
      STANDARD_TEXT_ABWESEND,
    );
  });

  it('nur die Art umgestellt (Text nie angefasst): kein geänderter Plan, gespeichert wird null – kein „eigener“ alter Standardtext', () => {
    const alt = entwurfVon({ plan: null }, 'zusagen'); // Entwurf noch mit dem Zusagen-Text
    expect(entwurfGeaendert(alt, { plan: null }, 'abwesend')).toBe(false);
    expect(planFuerSpeicher(alt, 'abwesend')).toBeNull();
    expect(wirksamerPlan(alt, 'abwesend').mail?.text).toBe(STANDARD_TEXT_ABWESEND);
    expect(mailIstStandard(alt)).toBe(true);
  });

  it('eigener Betreff, Text nie angefasst: gespeichert wird ohne Text-Festlegung (mail: null nur bei Standard-Betreff)', () => {
    const e = { ...entwurfVon({ plan: null }, 'abwesend'), betreff: 'Bitte bis {frist}' };
    expect(mailIstStandard(e)).toBe(false);
    expect(planFuerSpeicher(e, 'abwesend')?.mail).toEqual({
      betreff: 'Bitte bis {frist}',
      text: STANDARD_TEXT_ABWESEND,
    });
  });

  it('ein eigener Text bleibt in jeder Art eigener Text', () => {
    const e = {
      ...entwurfVon({ plan: null }, 'zusagen'),
      text: 'Hallo {vorname}, bitte eintragen.',
    };
    expect(entwurfGeaendert(e, { plan: null }, 'abwesend')).toBe(true);
    expect(planFuerSpeicher(e, 'abwesend')?.mail?.text).toBe('Hallo {vorname}, bitte eintragen.');
    expect(entwurfAus(planFuerSpeicher(e, 'abwesend')!, 'zusagen').text).toBe(
      'Hallo {vorname}, bitte eintragen.',
    );
  });

  it('ein gespeicherter Text, der wörtlich ein Standardtext ist, zeigt den der Art', () => {
    const plan: Erinnerungsplan = {
      punkte: [...VORSCHLAG_PUNKTE],
      mail: { betreff: 'Eigener Betreff', text: STANDARD_TEXT },
    };
    expect(entwurfAus(plan, 'abwesend').text).toBe(STANDARD_TEXT_ABWESEND);
    expect(entwurfAus(plan, 'abwesend').betreff).toBe('Eigener Betreff');
  });
});

describe('Vorschau', () => {
  it('Beispiel: Tage aus erinnerungsTage mit Frist in 14 Tagen, Beginn 28 Tage danach, Öffnen heute', () => {
    const plan = VORSCHLAG_PLAN;
    const v = vorschau(plan, null, HEUTE);
    expect(v.echt).toBe(false);
    expect(v.kopf).toBe('Beispiel: Frist Di, 15.12., Zeitraum ab Di, 12.01.');
    const erwartet = erinnerungsTage(
      plan,
      { ...ABFRAGE, frist: '2026-12-15', von: '2027-01-12', bis: '2027-02-11', oeffnen: HEUTE },
      HEUTE,
    );
    expect(v.tage).toEqual(erwartet);
    expect(v.tage).toEqual([
      '2026-12-01',
      '2026-12-13',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
    ]);
  });

  it('läuft eine Abfrage, zählen deren echte Tage – mit dem bearbeiteten Plan', () => {
    const plan: Erinnerungsplan = { punkte: [{ art: 'frist' }], mail: null };
    const v = vorschau(plan, ABFRAGE, HEUTE);
    expect(v.echt).toBe(true);
    expect(v.kopf).toBe('Läuft gerade: Frist Di, 05.01., Zeitraum ab Mo, 01.02.');
    expect(v.tage).toEqual(['2027-01-05']);
  });

  it('ohne Punkte keine Tage', () => {
    expect(vorschau({ punkte: [], mail: null }, null, HEUTE).tage).toEqual([]);
  });
});

describe('Schalter „Erinnerungen per Mail“ (R-6)', () => {
  it('der Standard ist „aus“: keine Punkte; ein Dokument ohne eigenen Plan zeigt eine leere Liste', () => {
    expect(STANDARD_PLAN.punkte).toEqual([]);
    expect(erinnerungenAn(STANDARD_PLAN.punkte)).toBe(false);
    expect(entwurfVon({ plan: null }, Z).punkte).toEqual([]);
  });

  it('aus mit Standard-Mail wird als „plan: null“ gespeichert – kein eigener Plan', () => {
    const e = entwurfVon({ plan: null }, Z);
    expect(planFuerSpeicher(e, Z)).toBeNull();
    expect(
      planFuerSpeicher(mitErinnerungen(entwurfVon({ plan: VORSCHLAG_PLAN }, Z), false), Z),
    ).toBeNull();
  });

  it('einschalten füllt den Vorschlag und speichert einen eigenen Plan; ein Doppel-Schalten ist wieder „aus“', () => {
    const an = mitErinnerungen(entwurfVon({ plan: null }, Z), true);
    expect(an.punkte).toEqual(ordne(VORSCHLAG_PUNKTE));
    expect(erinnerungenAn(an.punkte)).toBe(true);
    expect(planFuerSpeicher(an, Z)).toEqual({ punkte: ordne(VORSCHLAG_PUNKTE), mail: null });
    expect(entwurfGeaendert(an, { plan: null }, Z)).toBe(true);
    expect(planFuerSpeicher(mitErinnerungen(an, false), Z)).toBeNull();
  });

  it('ein eigener Mailtext bleibt beim Ausschalten erhalten: Plan ohne Punkte, mit Mail', () => {
    const e = { ...entwurfVon({ plan: VORSCHLAG_PLAN }, Z), betreff: 'Eigener Betreff' };
    const aus = mitErinnerungen(e, false);
    expect(planFuerSpeicher(aus, Z)).toEqual({
      punkte: [],
      mail: { betreff: 'Eigener Betreff', text: STANDARD_TEXT },
    });
    // Und wieder eingelesen: der Entwurf behält den Betreff, bleibt aber „aus“.
    const gelesen = entwurfVon({ plan: planFuerSpeicher(aus, Z) }, Z);
    expect(gelesen.betreff).toBe('Eigener Betreff');
    expect(erinnerungenAn(gelesen.punkte)).toBe(false);
  });
});
