import { describe, expect, it } from 'vitest';
import {
  BEREICH_FEST,
  EMPFOHLEN,
  beantworteteIds,
  bausteinFeld,
  bereichVon,
  darf,
  einordnen,
  hakenSperre,
  kastenSperre,
  naechsteId,
  neueFeldKennung,
  kastenSetzen,
  standardStelle,
} from './baukasten';
import { standardFormular, type Feld, type Formular } from './formular';
import { kastenStelle, reihe } from './teilnehmende';
import { neueEinstellungen } from './vorlagen';
import { KURZ_MAX, ueberschrift } from './bedingungen';

const ids = (f: Formular) => ({
  anmeldung: f.anmeldung.map((x) => x.id),
  person: f.person.map((x) => x.id),
});

describe('Baukasten: einordnen (A5)', () => {
  const grund = () => {
    const f = standardFormular();
    f.person.push(bausteinFeld('text', 'f1'), bausteinFeld('janein', 'f2'));
    return f;
  };

  it('vor ein Feld, ans Ende und in den anderen Bereich', () => {
    let f = einordnen(grund(), 'f2', 'person', 'f1');
    expect(ids(f).person).toEqual(['pname', 'birth', 'allergy', 'foto', 'f2', 'f1']);
    f = einordnen(f, 'f2', 'anmeldung', standardStelle(f, 'anmeldung', 'f2'));
    // Standardstelle der Anmeldung = vor Bemerkungen, Preis und Datenschutz.
    expect(ids(f).anmeldung).toEqual(['name', 'mail', 'tel', 'f2', 'note', 'price', 'priv']);
    expect(ids(f).person).not.toContain('f2');
  });

  it('alles ist verschiebbar – auch Name und E-Mail (Alwin: „Ich möchte alles verschieben können“)', () => {
    expect(ids(einordnen(grund(), 'mail', 'anmeldung', 'name')).anmeldung).toEqual([
      'mail',
      'name',
      'tel',
      'note',
      'price',
      'priv',
    ]);
    expect(ids(einordnen(grund(), 'f1', 'person', 'pname')).person[0]).toBe('f1');
    // Name, E-Mail und der Name jeder Person bleiben in ihrem Bereich – in den anderen lassen sie sich nicht legen.
    const f = grund();
    expect(einordnen(f, 'mail', 'person', null)).toBe(f);
    expect(einordnen(f, 'pname', 'anmeldung', null)).toBe(f);
  });

  it('A2-3a: die Stelle entscheidet über oder unter dem Kasten – vor kastenStelle darüber, ganz unten darunter', () => {
    const f = grund();
    const lage = (fo: Formular) => {
      const r = reihe(fo);
      return { oben: r.oben.map((x) => x.id), unten: r.unten.map((x) => x.id) };
    };
    // Vor den Preis (die Stelle des Kastens): ans Ende der oberen Fragen.
    expect(lage(einordnen(f, 'f1', 'anmeldung', 'price'))).toEqual({
      oben: ['name', 'mail', 'tel', 'note', 'f1'],
      unten: ['price', 'priv'],
    });
    // Ganz unten: unter den Datenschutz – unter dem Kasten.
    expect(lage(einordnen(f, 'f1', 'anmeldung', null))).toEqual({
      oben: ['name', 'mail', 'tel', 'note'],
      unten: ['price', 'priv', 'f1'],
    });
    // Zwischen Preis und Datenschutz: unter dem Kasten.
    expect(lage(einordnen(f, 'f1', 'anmeldung', 'priv'))).toEqual({
      oben: ['name', 'mail', 'tel', 'note'],
      unten: ['price', 'f1', 'priv'],
    });
    // Zurück nach oben: die Marke geht wieder weg.
    const unten = einordnen(f, 'f1', 'anmeldung', null);
    const wieder = einordnen(unten, 'f1', 'anmeldung', 'name');
    expect(wieder.anmeldung.find((x) => x.id === 'f1')?.unterKasten).toBeUndefined();
    // Zu den Personen: keine Marke.
    expect(einordnen(unten, 'f1', 'person', null).person.at(-1)?.unterKasten).toBeUndefined();
  });

  it('A2-3a: der Datenschutz ist frei – nach oben gezogen, bleibt der Preis unter dem Kasten (Lese-Übergang zuerst)', () => {
    const f = grund();
    const neu = einordnen(f, 'priv', 'anmeldung', 'name');
    expect(reihe(neu).oben.map((x) => x.id)).toEqual(['priv', 'name', 'mail', 'tel', 'note']);
    expect(reihe(neu).unten.map((x) => x.id)).toEqual(['price']);
    // Ohne gesetzte Marke hielte der Lese-Übergang den Datenschutz weiter unten fest.
    expect(neu.anmeldung.find((x) => x.id === 'price')?.unterKasten).toBe(true);
  });

  it('Standardstelle: vor die Bemerkungen, die Bemerkungen selbst wirklich ans Ende', () => {
    const f = grund();
    expect(standardStelle(f, 'anmeldung', 'f1')).toBe('note');
    const davor = einordnen(f, 'f1', 'anmeldung', standardStelle(f, 'anmeldung', 'f1'));
    expect(ids(davor).anmeldung).toEqual(['name', 'mail', 'tel', 'f1', 'note', 'price', 'priv']);
    const vorn = einordnen(f, 'note', 'anmeldung', 'name');
    expect(ids(vorn).anmeldung[0]).toBe('note');
    expect(standardStelle(vorn, 'anmeldung', 'note')).toBe('price');
    const hinten = einordnen(vorn, 'note', 'anmeldung', standardStelle(vorn, 'anmeldung', 'note'));
    expect(ids(hinten).anmeldung).toEqual(['name', 'mail', 'tel', 'note', 'price', 'priv']);
    // Die Bemerkungen selbst zählen nicht mit: Stehen sie schon unten, kommen sie wieder ans Ende (nicht „vor sich selbst“).
    expect(standardStelle(f, 'anmeldung', 'note')).toBe('price');
    // Bei den Personen: ans Ende.
    expect(standardStelle(f, 'person', 'f1')).toBeNull();
  });

  it('Preis und Datenschutz bewegen sich nicht', () => {
    const f = grund();
    for (const id of ['price', 'priv']) expect(einordnen(f, id, 'person', null)).toBe(f);
  });

  it('neues Feld wird eingefügt; ein unbekanntes ohne Feld ändert nichts', () => {
    const f = grund();
    const neu = bausteinFeld('date', 'f3');
    expect(ids(einordnen(f, 'f3', 'person', 'f1', neu)).person).toEqual([
      'pname',
      'birth',
      'allergy',
      'foto',
      'f3',
      'f1',
      'f2',
    ]);
    expect(einordnen(f, 'gibtsnicht', 'person', null)).toBe(f);
  });

  it('Geburtsdatum gehört zur Person, Bemerkungen zur Anmeldung – in den anderen Bereich lassen sie sich nicht legen', () => {
    const f = standardFormular();
    f.person = f.person.filter((x) => x.id !== 'birth');
    f.anmeldung = f.anmeldung.filter((x) => x.id !== 'note');
    const birth = EMPFOHLEN.find((x) => x.id === 'birth')!.feld;
    const note = EMPFOHLEN.find((x) => x.id === 'note')!.feld;
    expect(einordnen(f, 'birth', 'anmeldung', 'tel', birth)).toBe(f);
    expect(einordnen(f, 'note', 'person', 'pname', note)).toBe(f);
    expect(bereichVon(einordnen(f, 'birth', 'person', 'pname', birth), 'birth')).toBe('person');
    const mitNote = einordnen(f, 'note', 'anmeldung', standardStelle(f, 'anmeldung', 'note'), note);
    expect(ids(mitNote).anmeldung).toEqual(['name', 'mail', 'tel', 'note', 'price', 'priv']);
  });

  it('naechsteId, neue Kennung', () => {
    const f = grund();
    expect(naechsteId(f, 'f1')).toBe('f2');
    expect(naechsteId(f, 'f2')).toBeNull();
    expect(neueFeldKennung(f)).toBe('f3');
  });
});

describe('Empfohlene Bausteine (A5)', () => {
  it('feste Kennungen, je einmal; aus dem Grundformular übernommen, eingeschaltet', () => {
    const kennungen = EMPFOHLEN.map((x) => x.id);
    expect(new Set(kennungen).size).toBe(kennungen.length);
    const grund = standardFormular();
    for (const x of EMPFOHLEN) {
      expect(x.feld.id).toBe(x.id);
      expect(x.feld.art).toBe('standard');
      // Pflicht beim Einfügen: Geburtsdatum (Preise nach Alter) und die Bausteine für Kinder-Events (A6-2b).
      expect(x.feld.zustand).toBe(
        ['birth', 'eltern', 'sign'].includes(x.id) ? 'pflicht' : 'freiwillig',
      );
      const imGrund = [...grund.anmeldung, ...grund.person].find((f) => f.id === x.id);
      if (imGrund) expect(x.feld.frage).toBe(imGrund.frage);
    }
  });
});

describe('Kurznamen der Bausteine (Paket D, Fund 23)', () => {
  it('wo der Fragetext lang ist, bringt der Baustein einen kürzeren Kurznamen mit – in ein Kurzname-Feld passt er', () => {
    const mit = EMPFOHLEN.filter((x) => x.feld.kurz);
    expect(mit.map((x) => x.id).sort()).toEqual(['allergy', 'foto', 'health', 'notfall']);
    for (const x of mit) {
      expect(x.feld.kurz!.length).toBeLessThan(x.feld.frage.length);
      expect(x.feld.kurz!.length).toBeLessThanOrEqual(KURZ_MAX);
      expect(ueberschrift(x.feld)).toBe(x.feld.kurz);
    }
    // Kurze Fragen brauchen keinen.
    for (const x of EMPFOHLEN.filter((y) => !y.feld.kurz))
      expect(x.feld.frage.length).toBeLessThanOrEqual(21);
  });
});

describe('Neue Bausteine (A5)', () => {
  it('Auswahl mit zwei Antworten, Trennlinie ohne Text, Hinweis mit Mustertext', () => {
    expect(bausteinFeld('radio', 'f1').antworten).toHaveLength(2);
    expect(bausteinFeld('trenner', 'f1').frage).toBe('');
    expect(bausteinFeld('info', 'f1').hilfe).not.toBe('');
    expect(bausteinFeld('text', 'f1')).toMatchObject({ art: 'eigen', zustand: 'freiwillig' });
  });
});

describe('A2-2: darf – Gründe für „Nicht hier: …“', () => {
  const fo = () => {
    const f = standardFormular();
    f.person.push(bausteinFeld('text', 'f1'));
    f.anmeldung.splice(3, 0, bausteinFeld('text', 'f2'));
    return f;
  };
  const feld = (f: Formular, id: string) => [...f.anmeldung, ...f.person].find((x) => x.id === id)!;

  it('BEREICH_FEST: Telefon, Datenschutz und Preis gehören zur Anmeldung (neu in A2-2)', () => {
    expect(BEREICH_FEST.tel).toBe('anmeldung');
    expect(BEREICH_FEST.priv).toBe('anmeldung');
    expect(BEREICH_FEST.price).toBe('anmeldung');
  });

  it('feste Bereiche: jedes Feld aus BEREICH_FEST darf in seinen Bereich, nicht in den anderen', () => {
    const f = fo();
    for (const [id, bereich] of Object.entries(BEREICH_FEST)) {
      const was = [...f.anmeldung, ...f.person].find((x) => x.id === id);
      if (!was) continue;
      const anderer = bereich === 'anmeldung' ? 'person' : 'anmeldung';
      expect([id, darf({ formular: f }, was, { bereich, vorId: null })]).toEqual([id, null]);
      expect(darf({ formular: f }, was, { bereich: anderer, vorId: null }), id).toMatch(
        /gehört zu den Fragen/,
      );
    }
  });

  it('der Grund nennt die Frage und sagt, wohin sie gehört', () => {
    const f = fo();
    expect(darf({ formular: f }, feld(f, 'tel'), { bereich: 'person', vorId: null })).toBe(
      '„Telefon“ gehört zu den Fragen der Anmeldung (einmal je Anmeldung), nicht zu den Personen.',
    );
    expect(darf({ formular: f }, feld(f, 'birth'), { bereich: 'anmeldung', vorId: null })).toMatch(
      /^.Geburtsdatum. gehört zu den Fragen je Person/,
    );
  });

  it('A2-3a (E84): Preis nur an oder nach der Stelle des Kastens; Datenschutz und alles andere frei', () => {
    const f = fo();
    const preis = (vorId: string | null) =>
      darf({ formular: f }, feld(f, 'price'), { bereich: 'anmeldung', vorId });
    expect(preis('name')).toBe(
      'Der Preis rechnet aus den Personen darüber – er steht unter dem Kasten.',
    );
    expect(preis('note')).toMatch(/unter dem Kasten/);
    // An der Stelle des Kastens (ohne den Preis selbst ist das der Datenschutz) und ganz unten: ja.
    expect(preis('priv')).toBeNull();
    expect(preis(null)).toBeNull();
    for (const vorId of ['name', 'price', 'priv', null])
      expect(darf({ formular: f }, feld(f, 'priv'), { bereich: 'anmeldung', vorId })).toBeNull();
    const ziel = (vorId: string | null) =>
      darf({ formular: f }, feld(f, 'f2'), { bereich: 'anmeldung', vorId });
    expect(ziel('price')).toBeNull();
    expect(ziel(null)).toBeNull();
    expect(ziel('priv')).toBeNull();
    // Was `darf` erlaubt, legt `einordnen` auch ab – und der Preis landet unter dem Kasten.
    const runter = einordnen(f, 'price', 'anmeldung', null);
    expect(reihe(runter).unten.map((x) => x.id)).toEqual(['priv', 'price']);
    expect(einordnen(f, 'price', 'anmeldung', 'name')).toBe(f);
  });

  it('A2-3a: Preis – ein Formular ohne ihn sieht nicht wie ein älteres aus (keine neuen Marken beim Prüfen)', () => {
    // Datenschutz oben, Preis allein unter dem Kasten: Ohne den Preis trägt kein Feld eine Marke mehr.
    const f = einordnen(fo(), 'priv', 'anmeldung', 'name');
    const preis = (vorId: string | null) =>
      darf({ formular: f }, feld(f, 'price'), { bereich: 'anmeldung', vorId });
    expect(preis('priv')).toMatch(/unter dem Kasten/);
    expect(preis(null)).toBeNull();
  });

  it('eine Frage mit Antworten behält ihren Bereich – ohne die Angabe gilt das nicht', () => {
    const f = fo();
    const beantwortet = new Set(['f1', 'f2']);
    expect(
      darf({ formular: f, beantwortet }, feld(f, 'f1'), { bereich: 'anmeldung', vorId: 'tel' }),
    ).toBe('„Neue Frage“ hat schon Antworten – sie bleibt, wo sie ist.');
    expect(darf({ formular: f }, feld(f, 'f1'), { bereich: 'anmeldung', vorId: 'tel' })).toBeNull();
    // Im eigenen Bereich ist sie frei.
    expect(
      darf({ formular: f, beantwortet }, feld(f, 'f1'), { bereich: 'person', vorId: 'birth' }),
    ).toBeNull();
    expect(
      darf({ formular: f, beantwortet }, feld(f, 'f2'), { bereich: 'anmeldung', vorId: 'name' }),
    ).toBeNull();
  });

  it('ein Feld, das noch nicht im Formular steht, ist nie „beantwortet“', () => {
    const f = fo();
    const neu = bausteinFeld('text', 'f9');
    expect(
      darf({ formular: f, beantwortet: new Set(['f9']) }, neu, { bereich: 'person', vorId: null }),
    ).toBeNull();
  });

  it('der Kasten (A2-4): nur bei der Anmeldung, an oder vor dem Preis', () => {
    const f = fo();
    expect(darf({ formular: f }, 'kasten', { bereich: 'person', vorId: null })).toMatch(
      /gehört zu den Fragen der Anmeldung/,
    );
    expect(darf({ formular: f }, 'kasten', { bereich: 'anmeldung', vorId: 'name' })).toBeNull();
    expect(darf({ formular: f }, 'kasten', { bereich: 'anmeldung', vorId: 'price' })).toBeNull();
    expect(darf({ formular: f }, 'kasten', { bereich: 'anmeldung', vorId: 'priv' })).toMatch(
      /Der Preis rechnet aus den Personen/,
    );
    expect(darf({ formular: f }, 'kasten', { bereich: 'anmeldung', vorId: null })).toMatch(
      /Der Preis rechnet/,
    );
  });

  it('nur die ABSCHLIESSENDE Gruppe aus Preis und Datenschutz zählt – steht in einem älteren Formular etwas dahinter, ist es frei', () => {
    const f = standardFormular();
    f.anmeldung.push(bausteinFeld('text', 'spaeter'), bausteinFeld('text', 'ganzUnten'));
    const was = bausteinFeld('text', 'f5');
    expect(darf({ formular: f }, was, { bereich: 'anmeldung', vorId: 'ganzUnten' })).toBeNull();
    expect(darf({ formular: f }, was, { bereich: 'anmeldung', vorId: null })).toBeNull();
    expect(einordnen(f, 'f5', 'anmeldung', 'ganzUnten', was)).not.toBe(f);
  });

  it('kastenSperre: nur mit Anmeldungen gesperrt', () => {
    expect(kastenSperre(false)).toBeNull();
    expect(kastenSperre(true)).toMatch(
      /Es gibt schon Anmeldungen.*hinzufügen, entfernen oder tauschen/,
    );
  });
});

describe('A2-2: hakenSperre – „auch für weitere Personen“', () => {
  /** Zwei Personenfragen, die zweite hängt von der ersten ab (Bedingung „ist ausgefüllt“). */
  const mitBedingung = () => {
    const f = neueEinstellungen('einfach').formular;
    const quelle = { ...bausteinFeld('text', 'q1'), frage: 'Quelle' };
    const abhaengig: Feld = {
      ...bausteinFeld('text', 'q2'),
      frage: 'Abhängig',
      bed: { modus: 'alle', regeln: [{ feld: 'q1', op: 'ausgefuellt' }] },
    };
    return { ...f, person: [...f.person, quelle, abhaengig] };
  };
  const feld = (f: Formular, id: string) => f.person.find((x) => x.id === id)!;

  it('frei: eine Frage ohne Bedingungen und ohne Antworten', () => {
    const f = neueEinstellungen('einfach').formular;
    for (const x of f.person) expect(hakenSperre({ formular: f }, x)).toBeNull();
  });

  it('gesperrt mit Antworten – in beide Richtungen', () => {
    const f = neueEinstellungen('einfach').formular;
    const beantwortet = new Set(['allergy']);
    const allergy = feld(f, 'allergy');
    expect(hakenSperre({ formular: f, beantwortet }, allergy)).toMatch(/hat schon Antworten/);
    expect(hakenSperre({ formular: f, beantwortet }, { ...allergy, nurErste: true })).toMatch(
      /hat schon Antworten/,
    );
  });

  it('die Quelle einer angehakten Frage kann nicht auf „nur erste Person“ gestellt werden', () => {
    const f = mitBedingung();
    expect(hakenSperre({ formular: f }, feld(f, 'q1'))).toBe(
      '„Abhängig“ hängt von „Quelle“ ab – beide müssen für weitere Personen gefragt werden oder beide nur bei der ersten Person.',
    );
    // Die abhängige Frage selbst auf „nur erste“ zu stellen ist in Ordnung (die Quelle bleibt angehakt).
    expect(hakenSperre({ formular: f }, feld(f, 'q2'))).toBeNull();
  });

  it('die abhängige Frage kann nicht angehakt werden, solange ihre Quelle nur für die erste gilt', () => {
    const f = mitBedingung();
    const nurQuelle: Formular = {
      ...f,
      person: f.person.map((x) =>
        x.id === 'q1' || x.id === 'q2' ? { ...x, nurErste: true as const } : x,
      ),
    };
    // q2 ist „nur erste“, q1 auch: q2 anhaken wäre kaputt.
    expect(hakenSperre({ formular: nurQuelle }, feld(nurQuelle, 'q2'))).toMatch(/hängt von/);
    // Erst die Quelle anhaken geht.
    expect(hakenSperre({ formular: nurQuelle }, feld(nurQuelle, 'q1'))).toBeNull();
  });

  it('gesperrt wird nur, was NEU kaputt macht – eine schon vorhandene Lage sperrt nicht jeden Haken', () => {
    const f = mitBedingung();
    const kaputt: Formular = {
      ...f,
      person: f.person.map((x) => (x.id === 'q1' ? { ...x, nurErste: true as const } : x)),
    };
    // q1 ist „nur erste“, q2 (angehakt) hängt davon ab: schon kaputt. Ein fremder Haken bleibt frei …
    expect(hakenSperre({ formular: kaputt }, feld(kaputt, 'allergy'))).toBeNull();
    // … und q2 auf „nur erste“ zu stellen behebt es.
    expect(hakenSperre({ formular: kaputt }, feld(kaputt, 'q2'))).toBeNull();
  });
});

describe('A2-2: beantworteteIds', () => {
  it('Felder mit Antworten, auch über eine weitere Spalte (Unterschrift, Adresse)', () => {
    const f = neueEinstellungen('kinder').formular;
    const sign = f.anmeldung.find((x) => x.id === 'sign')!;
    expect(sign).toBeDefined();
    const ctFelder = { allergy: 10, tel: 11, 'sign.daten': 12 };
    const zaehler: Record<number, number> = { 10: 2, 11: 0, 12: 5 };
    const da = beantworteteIds(f, ctFelder, (c) => zaehler[c] ?? 0);
    expect([...da].sort()).toEqual(['allergy', 'sign']);
  });
});

describe('Baukasten: den Kasten setzen (A2-4)', () => {
  const formular = (): Formular => {
    const fo = neueEinstellungen('freizeit').formular;
    return {
      ...fo,
      anmeldung: [
        ...fo.anmeldung.slice(0, -2),
        { ...bausteinFeld('text', 'fa'), art: 'eigen' as const },
        ...fo.anmeldung.slice(-2),
      ],
    };
  };
  /** Alle Stellen, an die der Kasten soll – jede Kennung der Anmeldung und ganz unten. */
  const stellen = (fo: Formular): (string | null)[] => [...fo.anmeldung.map((f) => f.id), null];

  it('die Stelle landet in kastenStelle – und Preis wie Datenschutz stehen dort, wo darf es sagt', () => {
    const fo = formular();
    for (const vorId of stellen(fo)) {
      const erlaubt = darf({ formular: fo }, 'kasten', { bereich: 'anmeldung', vorId }) === null;
      const neu = kastenSetzen(fo, vorId);
      if (!erlaubt) {
        expect(neu).toBe(fo);
        continue;
      }
      // Dieselbe Frage gestellt an `darf` und an das, was `reihe` danach zeigt: Der Preis steht unter dem Kasten.
      expect(reihe(neu).unten.some((f) => f.typ === 'price')).toBe(true);
      if (vorId !== null) expect(kastenStelle(neu)).toBe(vorId);
      // Nichts geht verloren, nichts kommt dazu.
      expect(neu.anmeldung.map((f) => f.id).sort()).toEqual(fo.anmeldung.map((f) => f.id).sort());
      expect(neu.person).toEqual(fo.person);
    }
  });

  it('hinter dem Preis nicht – „der Kasten muss davor stehen“', () => {
    const fo = formular();
    expect(darf({ formular: fo }, 'kasten', { bereich: 'anmeldung', vorId: null })).toMatch(
      /davor/,
    );
    expect(kastenSetzen(fo, null)).toBe(fo);
    // Direkt vor dem Preis darf er.
    expect(kastenStelle(kastenSetzen(fo, 'price'))).toBe('price');
  });

  it('die Marken folgen der angezeigten Folge, nicht der Rohfolge der Liste', () => {
    const fo = formular();
    // Rohfolge: `note` steht vor `fa`, ist aber „unter dem Kasten“ – das Formular zeigt `fa` also vor `note`.
    const unter = new Set(['note', 'price', 'priv']);
    const verdreht: Formular = {
      ...fo,
      anmeldung: fo.anmeldung.map((f) =>
        unter.has(f.id) ? { ...f, unterKasten: true as const } : f,
      ),
    };
    expect(verdreht.anmeldung.map((f) => f.id).indexOf('note')).toBeLessThan(
      verdreht.anmeldung.map((f) => f.id).indexOf('fa'),
    );
    const angezeigt = [...reihe(verdreht).oben, ...reihe(verdreht).unten].map((f) => f.id);
    const neu = kastenSetzen(verdreht, 'price');
    expect(kastenStelle(neu)).toBe('price');
    // Die Felder stehen danach in der angezeigten Folge – alles vor dem Preis liegt über dem Kasten.
    expect(neu.anmeldung.map((f) => f.id)).toEqual(angezeigt);
    expect(reihe(neu).oben.map((f) => f.id)).toContain('fa');
    expect(reihe(neu).oben.map((f) => f.id)).toContain('note');
  });

  it('darf(…, „kasten“) rechnet mit der angezeigten Folge, nicht mit der Rohfolge: der Preis steht roh vor `fa`, angezeigt dahinter', () => {
    const fo = formular();
    const preis = fo.anmeldung.find((f) => f.typ === 'price')!;
    const ohnePreis = fo.anmeldung.filter((f) => f !== preis);
    const i = ohnePreis.findIndex((f) => f.id === 'fa');
    const roh: Formular = {
      ...fo,
      anmeldung: [
        ...ohnePreis.slice(0, i),
        { ...preis, unterKasten: true as const },
        ...ohnePreis.slice(i),
      ],
    };
    const priv = roh.anmeldung.map((f) =>
      f.typ === 'privacy' ? { ...f, unterKasten: true as const } : f,
    );
    const verdreht: Formular = { ...roh, anmeldung: priv };
    const ids = verdreht.anmeldung.map((f) => f.id);
    expect(ids.indexOf(preis.id)).toBeLessThan(ids.indexOf('fa'));
    const angezeigt = [...reihe(verdreht).oben, ...reihe(verdreht).unten].map((f) => f.id);
    expect(angezeigt.indexOf('fa')).toBeLessThan(angezeigt.indexOf(preis.id));
    // Vor `fa` (= `fa` rutscht unter den Kasten) steht der Kasten noch vor dem Preis – erlaubt, wie angezeigt.
    expect(
      darf({ formular: verdreht }, 'kasten', { bereich: 'anmeldung', vorId: 'fa' }),
    ).toBeNull();
    // Dasselbe schreibt `kastenSetzen`, ohne zu verweigern.
    expect(kastenStelle(kastenSetzen(verdreht, 'fa'))).toBe('fa');
  });

  it('die Stelle von Preis und Datenschutz unter dem Kasten wird nicht gespeichert (kastenMarkenKnapp)', () => {
    const fo = formular();
    const standard = fo.anmeldung.find((f) => f.typ === 'price')!.id;
    const vorher = kastenSetzen(fo, 'tel');
    expect(vorher.anmeldung.some((f) => f.unterKasten)).toBe(true);
    // Zurück an die ältere Stelle: keine Marke bleibt, der Code ist wie bei älteren Einstellungen.
    const zurueck = kastenSetzen(vorher, standard);
    expect(kastenStelle(zurueck)).toBe(standard);
    expect(zurueck.anmeldung.some((f) => f.unterKasten)).toBe(false);
  });

  it('einordnen: nurErste bleibt bei Personenfragen, geht bei der Anmeldung', () => {
    const fo = formular();
    const mit: Formular = {
      ...fo,
      person: fo.person.map((f) => (f.id === 'birth' ? { ...f, nurErste: true as const } : f)),
    };
    const inPerson = einordnen(mit, 'birth', 'person', 'pname');
    expect(inPerson.person.find((f) => f.id === 'birth')?.nurErste).toBe(true);
    // In die Anmeldung darf das Geburtsdatum nicht (BEREICH_FEST); eine eigene Personenfrage schon.
    const eigene: Formular = {
      ...mit,
      person: [...mit.person, { ...bausteinFeld('text', 'fp'), nurErste: true as const }],
    };
    const hinaus = einordnen(eigene, 'fp', 'anmeldung', 'note');
    expect(bereichVon(hinaus, 'fp')).toBe('anmeldung');
    expect(hinaus.anmeldung.find((f) => f.id === 'fp')).not.toHaveProperty('nurErste');
  });
});
