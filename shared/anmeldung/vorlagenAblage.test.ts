import { beforeEach, describe, expect, it } from 'vitest';
import { ANMELDUNGEN_RECHTE, FalschesCt } from '../ct/gruppenart.testutil';
import { EINSTELLUNGEN_SCHLUESSEL, einstellungenEntpacken, einstellungenPacken } from './formular';
import { neueEinstellungen } from './vorlagen';
import { STANDARD_BEZAHLUNG } from './bezahlung';
import {
  ABZUG,
  VORLAGEN_KATEGORIE,
  VORLAGEN_NICHT_EINGERICHTET,
  VorlageZuGross,
  alsVorlage,
  darfVorlageEntfernen,
  loeschKategorienAus,
  vorlageEntfernen,
  vorlageAusWert,
  type VorlagenPlaetze,
  vorlageSpeichern,
  vorlageWert,
  vorlagenAblageSichern,
  vorlagenBeschreibung,
  vorlagenLesen,
} from './vorlagenAblage';

/**
 * Die Ablage der eigenen Vorlagen (A5) gegen ein nachgestelltes ChurchTools (`FalschesCt`, wie bei der Nachweis-Ablage).
 * Die Nummern der Rechte kommen aus den Definitionen der Attrappe, nicht abgeschrieben.
 */
const recht = (key: string) => ANMELDUNGEN_RECHTE.find((r) => r.key === key)!.authId;
const SEHEN = recht('view');
const VIER = [
  recht('view custom category'),
  recht('view custom data'),
  recht('create custom data'),
  recht('edit custom data'),
].sort();
const MODUL = 13;
const HEUTE = '2026-12-11';
const V = VORLAGEN_NICHT_EINGERICHTET;

let ct: FalschesCt;
beforeEach(() => {
  ct = new FalschesCt();
});

/** Eine Veranstaltung mit allem, was `alsVorlage` zurücksetzen oder behalten muss. */
function veranstaltung() {
  const e = neueEinstellungen('freizeit');
  e.termin = {
    beginn: '2026-11-20T10:00',
    ende: '2026-11-22T12:00',
    ort: 'Haus',
    terminId: 77,
    kalenderId: 3,
  };
  e.ctFelder = { tel: 603, note: 606, birth: 5 };
  e.terminVerschoben = {
    vorher: { beginn: '2026-11-19T10:00', ende: null, ort: 'Alt' },
    am: '2026-11-01',
  };
  e.kontakt = 'jemand@example.org';
  e.preiseGeaendert = '2026-10-17';
  e.kopieVon = 42;
  e.leitung = [5, 7];
  e.nachweisLage = { arten: new Map() };
  e.preis = {
    ...e.preis,
    grundpreis: {
      art: 'auswahl',
      betragCent: 0,
      gilt: 'person',
      auswahlName: 'Zimmer',
      optionen: [
        { name: 'Einzel', preisCent: 9000, kontingent: 10, belegt: 4, personenJe: 1 },
        { name: 'Doppel', preisCent: 7000, kontingent: 0, belegt: 9, personenJe: 2 },
      ],
    },
    alter: [{ von: 0, bis: 12, art: 'prozent', wert: 50 }],
  };
  e.bezahlung = {
    ...STANDARD_BEZAHLUNG,
    kontoinhaber: 'ECG',
    iban: 'DE89370400440532013000',
    zweck: 'Freizeit [Nachname]',
  };
  e.erinnerungTage = [7];
  e.teamMail = { an: true, text: 'Hallo', ohne: ['note'] };
  e.loeschfristMonate = 6;
  e.plaetze = { zeigen: 'immer', knappUnter: 3 };
  e.ersterSchritt = 'Start';
  e.druck = { spalten: ['name'], sortierung: 'alter' };
  e.nachweise = [{ artGruppeId: 9, fuer: 'alle' }];
  return e;
}

/** Eine Veranstaltung, die sich nicht in einen Wert packen lässt: viele Fragen mit Text, der sich nicht packen lässt. */
function riesig() {
  const e = veranstaltung();
  let zahl = 12345;
  const zufall = (n: number) =>
    Array.from({ length: n }, () => {
      zahl = (zahl * 1103515245 + 12345) % 2147483648;
      return (zahl % 36).toString(36);
    }).join('');
  e.formular = {
    ...e.formular,
    anmeldung: [
      ...e.formular.anmeldung,
      ...Array.from({ length: 40 }, (_, i) => ({
        id: `x${i}`,
        art: 'eigen' as const,
        typ: 'text' as const,
        frage: zufall(200),
        hilfe: zufall(400),
        zustand: 'freiwillig' as const,
        antworten: [],
      })),
    ],
  };
  return e;
}

describe('alsVorlage – der Abzug', () => {
  it('Zurückgesetztes ist weg: Termin, Feldnummern, „verschoben“, Kontakt, Preisstand, Nachweis-Lage, Kopie', () => {
    const a = alsVorlage(veranstaltung());
    expect(a.termin).toBeNull();
    expect(a.ctFelder).toEqual({});
    expect(a.terminVerschoben).toBeUndefined();
    expect(a.kontakt).toBe('');
    expect(a.preiseGeaendert).toBeNull();
    expect(a.nachweisLage).toBeUndefined();
    expect(a.kopieVon).toBeUndefined();
    expect(a.bezahlung.zweck).toBe(STANDARD_BEZAHLUNG.zweck);
  });

  it('Belegung steht auf 0, das Kontingent bleibt; die Veranstaltung selbst bleibt unberührt', () => {
    const e = veranstaltung();
    const a = alsVorlage(e);
    expect(a.preis.grundpreis.optionen.map((o) => o.belegt)).toEqual([0, 0]);
    expect(a.preis.grundpreis.optionen.map((o) => o.kontingent)).toEqual([10, 0]);
    expect(e.preis.grundpreis.optionen.map((o) => o.belegt)).toEqual([4, 9]);
    expect(e.termin).not.toBeNull();
  });

  it('Behaltenes bleibt: Preise, Formular, Gestaltung, Teilnehmende, Plätze, Fristen, Mails, Konto, Ansichten, Nachweise', () => {
    const e = veranstaltung();
    const a = alsVorlage(e);
    expect(a.preis.alter).toEqual(e.preis.alter);
    expect(a.preis.grundpreis.optionen.map((o) => o.preisCent)).toEqual([9000, 7000]);
    expect(a.formular).toEqual(e.formular);
    expect(a.gestaltung).toEqual(e.gestaltung);
    expect(a.wer).toBe(e.wer);
    expect(a.plaetze).toEqual(e.plaetze);
    expect(a.loeschfristMonate).toBe(6);
    expect(a.erinnerungTage).toEqual([7]);
    expect(a.teamMail).toEqual(e.teamMail);
    expect(a.ersterSchritt).toBe('Start');
    expect(a.bezahlung.iban).toBe('DE89370400440532013000');
    expect(a.bezahlung.kontoinhaber).toBe('ECG');
    expect(a.druck).toEqual(e.druck);
    expect(a.nachweise).toEqual(e.nachweise);
  });

  it('der Abzug übersteht Packen und Lesen (gültige Einstellungen)', () => {
    const a = alsVorlage(veranstaltung());
    expect(einstellungenEntpacken(einstellungenPacken(a))).toEqual(a);
  });

  it('Vollständigkeit: über JEDES Feld der Einstellungen ist in ABZUG entschieden (Schema + Laufzeitfeld)', () => {
    // `nachweisLage` steht nicht im Schema (nur zur Laufzeit), muss aber auch entschieden sein.
    expect(Object.keys(ABZUG).sort()).toEqual([...EINSTELLUNGEN_SCHLUESSEL, 'nachweisLage'].sort());
  });

  it('Ehrlichkeit der Tabelle: was ABZUG „weg“ oder „zurueck“ nennt, ist im Abzug auch nicht mehr der Ausgangswert', () => {
    const e = veranstaltung();
    const a = alsVorlage(e) as unknown as Record<string, unknown>;
    const roh = e as unknown as Record<string, unknown>;
    for (const [feld, art] of Object.entries(ABZUG)) {
      if (art === 'bleibt') expect(a[feld], feld).toEqual(roh[feld]);
      if (art === 'weg') expect(a[feld], feld).toBeUndefined();
      if (art === 'zurueck') expect(a[feld], feld).not.toEqual(roh[feld]);
      if (art === 'ohneZaehler') expect(a[feld], feld).not.toEqual(roh[feld]);
    }
  });
});

describe('vorlagenBeschreibung', () => {
  it('Teilnehmende aus dem Baustein, „Preise nach Alter“ nur mit Altersstaffel', () => {
    const e = neueEinstellungen('freizeit');
    e.preis.alter = [{ von: 0, bis: 12, art: 'frei', wert: 0 }];
    expect(vorlagenBeschreibung(e, 'Lobpreisteam')).toBe(
      'Von Lobpreisteam gespeichert · mehrere Personen, Preise nach Alter',
    );
    expect(vorlagenBeschreibung(neueEinstellungen('einfach'), 'Familienkreis')).toBe(
      'Von Familienkreis gespeichert · mehrere Personen',
    );
    expect(vorlagenBeschreibung(neueEinstellungen('kinder'), 'Kids')).toBe(
      'Von Kids gespeichert · Kinder',
    );
    expect(vorlagenBeschreibung(neueEinstellungen('leer'), 'Technik')).toBe(
      'Von Technik gespeichert · eine Person',
    );
  });
  it('ohne Gruppe: „Gespeichert · …“', () => {
    expect(vorlagenBeschreibung(neueEinstellungen('leer'), ' ')).toBe('Gespeichert · eine Person');
  });
});

describe('Wert: hin und zurück, kaputt, zu groß', () => {
  const neu = (name = 'Freizeit') => ({
    name,
    gruppe: 'Lobpreisteam',
    heute: HEUTE,
    einstellungen: veranstaltung(),
  });

  it('der Wert enthält Name, Beschreibung, Gruppe, Datum und den gepackten Abzug – nicht die Veranstaltung', () => {
    const v = vorlageAusWert({ id: 1, dataCategoryId: 1, value: vorlageWert(neu()) })!;
    expect(v).toMatchObject({
      wertId: 1,
      name: 'Freizeit',
      gruppe: 'Lobpreisteam',
      gespeichert: HEUTE,
      beschreibung: vorlagenBeschreibung(alsVorlage(veranstaltung()), 'Lobpreisteam'),
    });
    expect(v.einstellungen).toEqual(alsVorlage(veranstaltung()));
  });

  it('Fremdes, Kaputtes und Unvollständiges zählt nicht', () => {
    const gut = vorlageWert(neu());
    const roh = JSON.parse(gut) as Record<string, unknown>;
    const w = (value: string) => ({ id: 1, dataCategoryId: 1, value });
    expect(vorlageAusWert(w('kein json'))).toBeNull();
    expect(vorlageAusWert(w(JSON.stringify({ ...roh, art: 'nachweis-stand' })))).toBeNull();
    expect(vorlageAusWert(w(JSON.stringify({ ...roh, fassung: 2 })))).toBeNull();
    expect(vorlageAusWert(w(JSON.stringify({ ...roh, name: '  ' })))).toBeNull();
    expect(vorlageAusWert(w(JSON.stringify({ ...roh, gespeichert: 'gestern' })))).toBeNull();
    expect(vorlageAusWert(w(JSON.stringify({ ...roh, einstellungen: 'AAAA' })))).toBeNull();
    expect(vorlageAusWert(w(JSON.stringify({ ...roh, einstellungen: 5 })))).toBeNull();
  });

  it('zu groß: VorlageZuGross mit klarer Meldung – nie gekürzt', () => {
    const wirft = () => vorlageWert({ ...neu(), einstellungen: riesig() });
    expect(wirft).toThrow(VorlageZuGross);
    expect(wirft).toThrow(/höchstens 10000/);
  });
});

describe('vorlagenLesen – drei Ausgänge', () => {
  const KAT = 100;
  const eintrag = (id: number, name: string, tag: string) => ({
    id,
    dataCategoryId: KAT,
    value: vorlageWert({ name, gruppe: 'G', heute: tag, einstellungen: veranstaltung() }),
  });

  it('gelesen: neueste zuerst; Kaputtes und Fremdes wird übersprungen', async () => {
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
    ct.werte = [
      eintrag(1, 'Alt', '2026-01-01'),
      { id: 2, dataCategoryId: KAT, value: 'kaputt' },
      eintrag(3, 'Neu', '2026-12-01'),
      { id: 4, dataCategoryId: KAT, value: JSON.stringify({ art: 'fremd', fassung: 1 }) },
    ];
    const r = await vorlagenLesen(ct.modulPort, MODUL);
    expect(r.art === 'gelesen' && r.vorlagen.map((v) => v.name)).toEqual(['Neu', 'Alt']);
  });

  it('gelesen und leer: Kategorie fehlt oder ist leer', async () => {
    expect(await vorlagenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', vorlagen: [] });
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
    expect(await vorlagenLesen(ct.modulPort, MODUL)).toEqual({ art: 'gelesen', vorlagen: [] });
  });

  it('nicht lesbar: kein Recht an den Werten (403)', async () => {
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
    ct.werteLesenScheitert = 403;
    expect(await vorlagenLesen(ct.modulPort, MODUL)).toEqual({ art: 'nichtLesbar' });
  });

  it('Netzfehler / 5xx: wirft – ist nicht „keine Vorlagen“', async () => {
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
    ct.werteLesenScheitert = 503;
    await expect(vorlagenLesen(ct.modulPort, MODUL)).rejects.toMatchObject({ status: 503 });
  });
});

describe('vorlageSpeichern', () => {
  const KAT = 100;
  const speichern = (name = 'Freizeit', e = veranstaltung()) =>
    vorlageSpeichern(
      ct.modulPort,
      MODUL,
      { name, gruppe: 'Lobpreisteam', heute: HEUTE, einstellungen: e },
      V,
    );
  beforeEach(() => {
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
  });

  it('neu: ein Wert, nachgelesen, „neu“', async () => {
    expect(await speichern()).toBe('neu');
    expect(ct.werte).toHaveLength(1);
    expect(ct.schreibende('POST')).toHaveLength(1);
    const r = await vorlagenLesen(ct.modulPort, MODUL);
    expect(r.art === 'gelesen' && r.vorlagen.map((v) => v.name)).toEqual(['Freizeit']);
  });

  it('gleicher Name: ersetzt (PUT auf denselben Wert, kein zweiter), „ersetzt“', async () => {
    await speichern();
    const id = ct.werte[0].id;
    const geaendert = veranstaltung();
    geaendert.loeschfristMonate = 12;
    expect(await speichern('Freizeit', geaendert)).toBe('ersetzt');
    expect(ct.werte).toHaveLength(1);
    expect(ct.schreibende('PUT').map((a) => a.pfad.split('/').pop())).toEqual([String(id)]);
    const r = await vorlagenLesen(ct.modulPort, MODUL);
    expect(r.art === 'gelesen' && r.vorlagen[0].einstellungen.loeschfristMonate).toBe(12);
  });

  it('anderer Name: zweite Vorlage daneben', async () => {
    await speichern('A');
    await speichern('B');
    expect(ct.werte).toHaveLength(2);
  });

  it('zwei Werte mit gleichem Namen (gleichzeitig angelegt): der älteste wird ersetzt', async () => {
    const text = vorlageWert({
      name: 'Freizeit',
      gruppe: 'G',
      heute: HEUTE,
      einstellungen: veranstaltung(),
    });
    ct.werte = [
      { id: 900, dataCategoryId: KAT, value: text },
      { id: 800, dataCategoryId: KAT, value: text },
    ];
    const geaendert = veranstaltung();
    geaendert.loeschfristMonate = 9;
    expect(await speichern('Freizeit', geaendert)).toBe('ersetzt');
    expect(ct.schreibende('PUT').map((a) => a.pfad.split('/').pop())).toEqual(['800']);
  });

  it('„Erfolg“, der nichts übernimmt: nachgelesen → Fehler 502', async () => {
    ct.ignoriere = ['/customdatavalues'];
    await expect(speichern()).rejects.toMatchObject({ status: 502 });
    expect(ct.werte).toEqual([]);
  });

  it('zu groß: VorlageZuGross, bevor gelesen oder geschrieben wird', async () => {
    await expect(speichern('Freizeit', riesig())).rejects.toBeInstanceOf(VorlageZuGross);
    expect(ct.aufrufe).toEqual([]);
  });

  it('keine Kategorie (nicht eingerichtet oder nicht zu sehen): 403 mit der Meldung – kein Versuch, sie anzulegen', async () => {
    ct.kategorien = [];
    await expect(speichern()).rejects.toMatchObject({ status: 403, message: V });
    expect(ct.aufrufe).toEqual([]);
  });

  it('Lesen scheitert (503): wirft, bevor geschrieben wird – kein zweiter Wert', async () => {
    ct.werteLesenScheitert = 503;
    await expect(speichern()).rejects.toMatchObject({ status: 503 });
    expect(ct.aufrufe).toEqual([]);
  });
});

describe('vorlagenAblageSichern (Admin)', () => {
  const sichern = () => vorlagenAblageSichern(ct.port, ct.modulPort, V);
  const an = (z: string) => ct.rechteAn.get(z) ?? [];
  const nur = (l: { authId: number; dataId: number | null }[], k: number) =>
    l
      .filter((r) => r.dataId === k)
      .map((r) => r.authId)
      .sort();

  it('legt die Kategorie an; jeder Träger von „Anmeldungen sehen“ bekommt genau die vier Rechte', async () => {
    for (const z of ['status:2', 'group_role:91', 'person:1'])
      ct.rechteAn.set(z, [{ authId: SEHEN, dataId: null }]);
    ct.rollen = [{ id: 70, groupTypeId: 11, isLeader: true }];
    ct.rechte.set(70, [{ authId: SEHEN, dataId: null }]);
    const { kategorie } = await sichern();
    const k = ct.kategorien.find((x) => x.shorty === VORLAGEN_KATEGORIE.kuerzel)!;
    expect(k.id).toBe(kategorie);
    expect(k.name).toBe('Vorlagen für Veranstaltungen');
    for (const z of ['status:2', 'group_role:91', 'person:1'])
      expect(nur(an(z), kategorie), z).toEqual(VIER);
    expect(nur(ct.rechte.get(70) ?? [], kategorie)).toEqual(VIER);
    // Löschen bekommt niemand.
    expect(ct.schreibende('DELETE')).toEqual([]);
    expect(VIER).not.toContain(recht('delete custom data'));
  });

  it('nur ergänzen: zweiter Lauf schreibt nichts, fremde Rechte bleiben; neuer Träger wird nachgezogen', async () => {
    ct.rechteAn.set('person:1', [
      { authId: SEHEN, dataId: null },
      { authId: 99, dataId: 5 },
    ]);
    await sichern();
    ct.aufrufe = [];
    await sichern();
    expect(ct.aufrufe).toEqual([]);
    ct.rechteAn.set('person:2', [{ authId: SEHEN, dataId: null }]);
    const { kategorie } = await sichern();
    expect(nur(an('person:2'), kategorie)).toEqual(VIER);
    expect(an('person:1')).toContainEqual({ authId: 99, dataId: 5 });
  });

  it('Kategorie gibt es schon: keine zweite', async () => {
    await sichern();
    await sichern();
    expect(ct.kategorien.filter((k) => k.shorty === VORLAGEN_KATEGORIE.kuerzel)).toHaveLength(1);
  });

  it('ein Recht wird geschluckt: nichtUebernommen (nachgelesen)', async () => {
    ct.rechteAn.set('person:1', [{ authId: SEHEN, dataId: null }]);
    ct.ignoriere = ['PUT /permissions/person/1'];
    await expect(sichern()).rejects.toMatchObject({ art: 'nichtUebernommen' });
  });

  it('Träger nicht lesbar: „unlesbar“, kein Recht geschrieben', async () => {
    ct.summaryKaputt = true;
    await expect(sichern()).rejects.toMatchObject({ art: 'unlesbar' });
    expect(ct.schreibende('PUT').filter((a) => a.pfad.startsWith('/permissions'))).toEqual([]);
  });
});

describe('von: wer die Vorlage gespeichert hat (A5b)', () => {
  const KAT = 100;
  const neu = (von?: number | null) => ({
    name: 'Freizeit',
    gruppe: 'Lobpreisteam',
    heute: HEUTE,
    einstellungen: veranstaltung(),
    ...(von === undefined ? {} : { von }),
  });
  const lesen = (value: string) => vorlageAusWert({ id: 1, dataCategoryId: KAT, value })!;

  it('wird mit der Vorlage geschrieben und wieder gelesen', () => {
    expect(lesen(vorlageWert(neu(42))).von).toBe(42);
  });

  it('ohne Angabe oder unbekannt: kein Feld im Wert, gelesen als null', () => {
    for (const von of [undefined, null]) {
      const wert = vorlageWert(neu(von));
      expect(JSON.parse(wert)).not.toHaveProperty('von');
      expect(lesen(wert).von).toBeNull();
    }
  });

  it('ein Wert von vor A5b (ohne Feld) bleibt lesbar – wird nicht verworfen', () => {
    const roh = JSON.parse(vorlageWert(neu(42))) as Record<string, unknown>;
    delete roh.von;
    const v = lesen(JSON.stringify(roh));
    expect(v).toMatchObject({ name: 'Freizeit', von: null });
  });

  it('Unsinn im Feld macht die Vorlage nicht unlesbar, nur ohne Ersteller', () => {
    const roh = JSON.parse(vorlageWert(neu(42))) as Record<string, unknown>;
    for (const von of ['42', -1, 1.5, null, {}]) {
      expect(lesen(JSON.stringify({ ...roh, von })).von).toBeNull();
    }
  });

  it('Ersetzen einer gleichnamigen Vorlage setzt von auf die ersetzende Person', async () => {
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
    await vorlageSpeichern(ct.modulPort, MODUL, neu(1), V);
    expect(await vorlageSpeichern(ct.modulPort, MODUL, neu(2), V)).toBe('ersetzt');
    const r = await vorlagenLesen(ct.modulPort, MODUL);
    expect(r.art === 'gelesen' && r.vorlagen.map((v) => v.von)).toEqual([2]);
  });
});

describe('darfVorlageEntfernen / loeschKategorienAus (A5b)', () => {
  it('Ersteller darf; Fremde nicht; Löschrecht an der Kategorie darf immer', () => {
    expect(darfVorlageEntfernen({ von: 5 }, 5, false)).toBe(true);
    expect(darfVorlageEntfernen({ von: 5 }, 6, false)).toBe(false);
    expect(darfVorlageEntfernen({ von: 5 }, 6, true)).toBe(true);
  });

  it('ich unbekannt oder Vorlage ohne Ersteller: zählt nie als Ersteller (null ≠ null)', () => {
    expect(darfVorlageEntfernen({ von: 5 }, null, false)).toBe(false);
    expect(darfVorlageEntfernen({ von: null }, null, false)).toBe(false);
    expect(darfVorlageEntfernen({ von: null }, 5, false)).toBe(false);
    expect(darfVorlageEntfernen({ von: null }, null, true)).toBe(true);
  });

  it('die Kategorien aus /permissions/global → anmeldungen[„delete custom data“]; fehlt es: keine', () => {
    expect(loeschKategorienAus({ anmeldungen: { 'delete custom data': [54, 55] } })).toEqual([
      54, 55,
    ]);
    expect(loeschKategorienAus({ anmeldungen: { 'delete custom data': [54, 'x'] } })).toEqual([54]);
    expect(loeschKategorienAus({ anmeldungen: { 'view custom data': [54] } })).toEqual([]);
    expect(loeschKategorienAus({ churchcore: {} })).toEqual([]);
    expect(loeschKategorienAus(null)).toEqual([]);
  });
});

describe('vorlageEntfernen (A5b)', () => {
  const KAT = 100;
  const eintrag = (id: number, name: string) => ({
    id,
    dataCategoryId: KAT,
    value: vorlageWert({ name, gruppe: 'G', heute: HEUTE, einstellungen: veranstaltung() }),
  });
  beforeEach(() => {
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
    ct.werte = [eintrag(1, 'Eins'), eintrag(2, 'Zwei')];
  });
  const namen = async () => {
    const r = await vorlagenLesen(ct.modulPort, MODUL);
    return r.art === 'gelesen' ? r.vorlagen.map((v) => v.name) : null;
  };

  it('204: nur dieser Wert ist weg, nachgelesen steht die andere noch da', async () => {
    await vorlageEntfernen(ct.modulPort, MODUL, 1);
    expect(ct.schreibende('DELETE')).toHaveLength(1);
    expect(await namen()).toEqual(['Zwei']);
  });

  it('404 (schon weg) ist Erfolg', async () => {
    await vorlageEntfernen(ct.modulPort, MODUL, 1);
    await expect(vorlageEntfernen(ct.modulPort, MODUL, 1)).resolves.toBeUndefined();
    expect(await namen()).toEqual(['Zwei']);
  });

  it('keine Kategorie mehr: nichts zu entfernen, kein Fehler, kein Schreibaufruf', async () => {
    ct.kategorien = [];
    await expect(vorlageEntfernen(ct.modulPort, MODUL, 1)).resolves.toBeUndefined();
    expect(ct.schreibende('DELETE')).toHaveLength(0);
  });

  it('500, 403 und Netzfehler werfen – die Vorlage bleibt', async () => {
    for (const status of [500, 403, undefined]) {
      const p = {
        ...ct.modulPort,
        schreibe: () =>
          Promise.reject(
            Object.assign(new Error('kaputt'), status === undefined ? {} : { status }),
          ),
      };
      await expect(vorlageEntfernen(p, MODUL, 1)).rejects.toThrow('kaputt');
    }
    expect(await namen()).toEqual(['Eins', 'Zwei']);
  });
});

describe('plaetze: Plätze und Warteliste der Quelle (A5c)', () => {
  const KAT = 100;
  const neu = (plaetze?: VorlagenPlaetze | null) => ({
    name: 'Freizeit',
    gruppe: 'Lobpreisteam',
    heute: HEUTE,
    einstellungen: veranstaltung(),
    ...(plaetze === undefined ? {} : { plaetze }),
  });
  const lesen = (value: string) => vorlageAusWert({ id: 1, dataCategoryId: KAT, value })!;
  // `neu` nimmt absichtlich auch Unsinn entgegen (Prüfung der Lese-/Schreibregel) – daher der Umweg über `never`.
  const wert = (p?: unknown) => vorlageWert(neu(p as VorlagenPlaetze | null | undefined));

  it('Zahl und Warteliste werden mit der Vorlage geschrieben und wieder gelesen', () => {
    expect(lesen(wert({ max: 30, warteliste: true })).plaetze).toEqual({
      max: 30,
      warteliste: true,
    });
  });

  it('„unbegrenzt“ (null) ist eine Angabe – nicht „keine Angabe“', () => {
    const v = lesen(wert({ max: null, warteliste: false }));
    expect(v.plaetze).toEqual({ max: null, warteliste: false });
    expect(JSON.parse(wert({ max: null, warteliste: false }))).toHaveProperty('plaetze');
  });

  it('ohne Angabe: kein Feld im Wert, gelesen als null', () => {
    for (const p of [undefined, null]) {
      const w = wert(p);
      expect(JSON.parse(w)).not.toHaveProperty('plaetze');
      expect(lesen(w).plaetze).toBeNull();
    }
  });

  it('ein Wert von vor A5c (ohne Feld) bleibt lesbar – keine Angabe', () => {
    const roh = JSON.parse(wert({ max: 30, warteliste: true })) as Record<string, unknown>;
    delete roh.plaetze;
    expect(lesen(JSON.stringify(roh))).toMatchObject({ name: 'Freizeit', plaetze: null });
  });

  it('ungültig (negativ, 0, keine ganze Zahl, Text, Warteliste kein Ja/Nein, kein Objekt) → keine Angabe, Vorlage bleibt lesbar', () => {
    const roh = JSON.parse(wert({ max: 30, warteliste: true })) as Record<string, unknown>;
    for (const p of [
      { max: -5, warteliste: true },
      { max: 0, warteliste: true },
      { max: 2.5, warteliste: true },
      { max: '30', warteliste: true },
      { max: 30, warteliste: 'ja' },
      { max: 30 },
      { warteliste: true },
      '30',
      7,
      [],
    ])
      expect(lesen(JSON.stringify({ ...roh, plaetze: p })), JSON.stringify(p)).toMatchObject({
        name: 'Freizeit',
        plaetze: null,
      });
  });

  it('beim Speichern wird Ungültiges nicht geschrieben', () => {
    expect(JSON.parse(wert({ max: -1, warteliste: true }))).not.toHaveProperty('plaetze');
  });

  it('der Anmeldezeitraum kommt nie mit', () => {
    const w = wert({
      max: 30,
      warteliste: true,
      ab: '2026-10-20T00:00:00Z',
      bis: '2026-11-01T00:00:00Z',
    });
    expect(JSON.parse(w).plaetze).toEqual({ max: 30, warteliste: true });
  });

  it('Ersetzen einer gleichnamigen Vorlage setzt die neuen Plätze', async () => {
    ct.kategorien = [{ id: KAT, shorty: VORLAGEN_KATEGORIE.kuerzel, name: 'x' }];
    await vorlageSpeichern(ct.modulPort, MODUL, neu({ max: 30, warteliste: true }), V);
    expect(
      await vorlageSpeichern(ct.modulPort, MODUL, neu({ max: null, warteliste: false }), V),
    ).toBe('ersetzt');
    const r = await vorlagenLesen(ct.modulPort, MODUL);
    expect(r.art === 'gelesen' && r.vorlagen.map((v) => v.plaetze)).toEqual([
      { max: null, warteliste: false },
    ]);
  });
});
