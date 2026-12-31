import { describe, expect, it } from 'vitest';
import {
  EINSTELLUNGEN_KENNUNG,
  einstellungenAlsText,
  type OeffentlicheEinstellungen,
  type TerminAngabe,
} from './formular';
import {
  anmeldestand,
  abgelaufen,
  aufmerksamkeit,
  belegungAus,
  einteilen,
  istAnmeldungArt,
  istVeranstaltung,
  LOGO_KENNUNG,
  phaseVon,
  veranstaltungAus,
  verborgeneUntergruppen,
  type Veranstaltung,
  type VeranstaltungDetails,
  type VeranstaltungRoh,
} from './uebersicht';
import { anmeldungenAus, listenZahlen } from './liste';
import { STICHTAG, ctSeite, e as eListe, mitglieder, stand as standListe } from './liste.testdaten';
import { neueEinstellungen } from './vorlagen';

/**
 * Übersicht der Veranstaltungen (A2, #480). Die Beschreibungen entstehen mit `einstellungenAlsText` –
 * demselben Erzeuger, mit dem die Erweiterung sie später schreibt –, nicht als handgeschriebener Text.
 */
const HEUTE = '2026-10-12';
const JETZT = new Date('2026-10-12T10:00:00Z');

function einstellungen(termin: TerminAngabe | null): OeffentlicheEinstellungen {
  return { ...neueEinstellungen('einfach'), termin, ctFelder: { bezahlt: 67 } };
}

const termin = (beginn: string, ende: string | null = null): TerminAngabe => ({
  beginn,
  ende,
  ort: 'Gemeindehaus',
  terminId: null,
});

function roh(
  id: number,
  name: string,
  t: TerminAngabe | null,
  extra: Partial<VeranstaltungRoh> = {},
): VeranstaltungRoh {
  return {
    id,
    name,
    gruppeId: 9,
    statusId: 1,
    beschreibung: einstellungenAlsText(einstellungen(t)),
    ...extra,
  };
}

const OFFEN: VeranstaltungDetails = {
  maxPlaetze: 30,
  anmeldungAb: '2026-10-01T00:00:00Z',
  anmeldungBis: '2026-11-07T23:00:00Z',
  warteliste: true,
};

function v(
  r: VeranstaltungRoh,
  belegung: Veranstaltung['belegung'] = null,
  d = OFFEN,
): Veranstaltung {
  const x = veranstaltungAus(r, d, belegung, HEUTE, JETZT);
  if (!x) throw new Error('keine Veranstaltung');
  return x;
}

describe('istAnmeldungArt – die eine Namensregel der Gruppenart', () => {
  it('ohne Rand-Leerzeichen, Groß/Klein egal; anderes oder kein Text: nein', () => {
    expect(istAnmeldungArt('Anmeldung')).toBe(true);
    expect(istAnmeldungArt('  ANMELDUNG ')).toBe(true);
    expect(istAnmeldungArt('Anmeldungen')).toBe(false);
    expect(istAnmeldungArt(5)).toBe(false);
    expect(istAnmeldungArt(null)).toBe(false);
  });
});

describe('istVeranstaltung', () => {
  it('nur Untergruppen mit unserer Kennung', () => {
    expect(istVeranstaltung({ beschreibung: EINSTELLUNGEN_KENNUNG + '{}' })).toBe(true);
    expect(istVeranstaltung({ beschreibung: 'Wir proben donnerstags.' })).toBe(false);
    expect(istVeranstaltung({ beschreibung: '' })).toBe(false);
  });
  it('Logo-Gruppen derselben Art sind keine Veranstaltung (eigenes Logo, 14.10.2026)', () => {
    const logo = { beschreibung: `${LOGO_KENNUNG} Bitte nicht löschen.`, typId: 5 };
    expect(istVeranstaltung(logo, 5)).toBe(false);
    expect(istVeranstaltung({ ...logo, beschreibung: '' }, 5)).toBe(true);
  });
});

describe('phaseVon', () => {
  it('Entwurf (Status 2) ist Entwurf – auch wenn das Datum vorbei ist', () => {
    expect(phaseVon(2, termin('2026-01-01T10:00'), HEUTE)).toBe('entwurf');
  });
  it('aktiv: vorbei erst, wenn der LETZTE Tag vor heute liegt', () => {
    expect(phaseVon(1, termin('2026-10-11T18:00'), HEUTE)).toBe('vorbei');
    expect(phaseVon(1, termin('2026-10-12T18:00'), HEUTE)).toBe('anstehend');
    // Freizeit: begonnen, aber noch nicht zu Ende
    expect(phaseVon(1, termin('2026-10-10T15:00', '2026-10-13T11:00'), HEUTE)).toBe('anstehend');
  });
  it('aktiv ohne Datum bleibt sichtbar (anstehend); beendete Status gelten als vorbei', () => {
    expect(phaseVon(1, null, HEUTE)).toBe('anstehend');
    expect(phaseVon(3, termin('2027-01-01T10:00'), HEUTE)).toBe('vorbei');
  });
});

describe('anmeldestand – die Zweige einzeln', () => {
  const b = (aktiv: number) => ({ aktiv, wartend: 0, unbezahlt: null });
  it('offen', () => expect(anmeldestand(OFFEN, b(3), JETZT)).toBe('offen'));
  it('voll, sobald alle Plätze belegt sind – auch vor dem Anmeldeschluss', () => {
    expect(anmeldestand(OFFEN, b(30), JETZT)).toBe('voll');
  });
  it('ohne Platzgrenze oder ohne gelesene Mitglieder nie voll', () => {
    expect(anmeldestand({ ...OFFEN, maxPlaetze: null }, b(500), JETZT)).toBe('offen');
    expect(anmeldestand(OFFEN, null, JETZT)).toBe('offen');
  });
  it('geschlossen nach dem Anmeldeschluss', () => {
    expect(anmeldestand({ ...OFFEN, anmeldungBis: '2026-10-11T22:00:00Z' }, b(3), JETZT)).toBe(
      'geschlossen',
    );
  });
  it('bald: Beginn in der Zukunft oder gar keiner (dann nimmt ChurchTools nichts an)', () => {
    expect(anmeldestand({ ...OFFEN, anmeldungAb: '2026-10-20T00:00:00Z' }, b(0), JETZT)).toBe(
      'bald',
    );
    expect(anmeldestand({ ...OFFEN, anmeldungAb: null }, b(0), JETZT)).toBe('bald');
  });
});

describe('belegungAus', () => {
  const m = (status: string, rolle?: number) => ({
    groupMemberStatus: status,
    groupTypeRoleId: rolle,
  });
  const offenLaut = (roh: ReturnType<typeof mitglieder>) =>
    listenZahlen(eListe(), anmeldungenAus(eListe(), standListe(roh), STICHTAG)).offen;

  it('zählt aktive und wartende, ohne Leitung (#623); ohne Einstellungen keine Zahlungen (null)', () => {
    expect(
      belegungAus(
        [m('active'), m('active'), m('waiting'), m('requested'), m('active', 35)],
        undefined,
        new Set([35]),
      ),
    ).toEqual({ aktiv: 2, wartend: 1, angefragt: 1, unbezahlt: null });
  });

  it('beendete Mitgliedschaften zählen nicht mit – ihr Status bleibt „active“ bzw. „waiting“', () => {
    const beendet = (status: string) => ({ ...m(status), memberEndDate: '2026-12-01' });
    expect(
      belegungAus(
        [m('active'), beendet('active'), m('waiting'), beendet('waiting')],
        undefined,
        new Set(),
      ),
    ).toEqual({ aktiv: 1, wartend: 1, unbezahlt: null });
  });

  it('offene Zahlungen: dieselbe Zahl wie Liste und Kennzahlen – gegen die Daten, aus denen die Liste rechnet', () => {
    const faelle = {
      familieOffen: mitglieder('AAAAAA', [true, true], 10),
      bezahlt: mitglieder('AAAAAA', [true, true], 10, { bezahlt: true }),
      alleWarten: mitglieder('AAAAAA', [false, false], 10),
      zweiAnmeldungen: [
        ...mitglieder('AAAAAA', [true, false], 10),
        ...mitglieder('BBBBBB', [true, true], 20),
      ],
    };
    // Der Vergleich muss auch etwas zählen – sonst wäre er bei 0 = 0 wertlos.
    expect(offenLaut(faelle.familieOffen)).toBe(1);
    expect(offenLaut(faelle.zweiAnmeldungen)).toBe(2);
    for (const [fall, roh] of Object.entries(faelle))
      expect([fall, belegungAus(roh, eListe(), new Set(), STICHTAG).unbezahlt]).toEqual([
        fall,
        offenLaut(roh),
      ]);
  });

  it('ohne Betrag (z. B. von Hand ohne Betrag) ist nichts offen – vorher zählte jede Person ohne Haken', () => {
    const betrag = eListe().ctFelder.betrag;
    const ohne = mitglieder('AAAAAA', [true, true], 10).map((x) => ({
      ...x,
      fields: x.fields?.filter((f) => Number(f.id) !== betrag),
    }));
    expect(belegungAus(ohne, eListe(), new Set(), STICHTAG)).toMatchObject({
      aktiv: 2,
      unbezahlt: 0,
    });
  });

  it('eine Anmeldung der Leitung zählt nicht mit (#623) – auch nicht, wenn dort ein Betrag offen steht', () => {
    const leitung = mitglieder('AAAAAA', [true], 10).map((x) => ({ ...x, groupTypeRoleId: 35 }));
    const roh = [...leitung, ...mitglieder('BBBBBB', [true], 20)];
    expect(belegungAus(roh, eListe(), new Set([35]), STICHTAG)).toMatchObject({
      aktiv: 1,
      unbezahlt: 1,
    });
  });

  it('ohne Anmeldeformular (E120): dieselbe Regel wie die Nachprüfung – fehlt, wenn es keine gibt', () => {
    const formular = mitglieder('AAAAAA', [true], 10);
    expect(belegungAus(formular, eListe(), new Set(), STICHTAG)).not.toHaveProperty('ohneFormular');
    expect(
      belegungAus([...formular, ctSeite(30), ctSeite(31)], eListe(), new Set(), STICHTAG),
    ).toMatchObject({ aktiv: 3, ohneFormular: 2 });
    // Auch ohne Feld „bezahlt“ – das Zählen hängt nicht an den Zahlungen.
    const e = eListe();
    const { bezahlt: _b, ...ohneBezahlt } = e.ctFelder;
    e.ctFelder = ohneBezahlt;
    expect(belegungAus([ctSeite(30)], e, new Set(), STICHTAG)).toEqual({
      aktiv: 1,
      wartend: 0,
      unbezahlt: null,
      ohneFormular: 1,
    });
  });

  it('ohne Feld „bezahlt“ gibt es nichts zu zahlen (null, nicht 0)', () => {
    const e = eListe();
    const { bezahlt, ...ohneBezahlt } = e.ctFelder;
    expect(bezahlt).toBeDefined();
    e.ctFelder = ohneBezahlt;
    expect(belegungAus(mitglieder('AAAAAA', [true], 10), e, new Set()).unbezahlt).toBeNull();
  });
});

describe('veranstaltungAus', () => {
  it('fremde oder kaputte Beschreibung → null', () => {
    expect(
      veranstaltungAus(roh(1, 'X', null, { beschreibung: 'Probe' }), OFFEN, null, HEUTE, JETZT),
    ).toBeNull();
    expect(
      veranstaltungAus(
        roh(1, 'X', null, { beschreibung: EINSTELLUNGEN_KENNUNG + '{kaputt' }),
        OFFEN,
        null,
        HEUTE,
        JETZT,
      ),
    ).toBeNull();
  });
  it('setzt Tag, Preis und Stand – Stand nur, solange sie ansteht', () => {
    const a = v(roh(1, 'Gemeindeessen', termin('2026-11-15T12:00')), {
      aktiv: 3,
      wartend: 0,
      unbezahlt: 0,
    });
    expect(a).toMatchObject({
      tag: '2026-11-15',
      preis: 'kostenlos',
      phase: 'anstehend',
      anmeldung: 'offen',
    });
    expect(v(roh(2, 'Alt', termin('2026-09-01T12:00'))).anmeldung).toBeNull();
    expect(v(roh(3, 'Plan', null, { statusId: 2 })).anmeldung).toBeNull();
  });
});

describe('einteilen', () => {
  it('anstehend und Entwürfe früheste zuerst (ohne Datum zuletzt), vorbei neueste zuerst', () => {
    const liste = [
      v(roh(1, 'Dezember', termin('2026-12-01T10:00'))),
      v(roh(2, 'Ohne Datum', null)),
      v(roh(3, 'November', termin('2026-11-01T10:00'))),
      v(roh(4, 'August', termin('2026-08-01T10:00'))),
      v(roh(5, 'September', termin('2026-09-01T10:00'))),
      v(roh(6, 'Entwurf B', termin('2027-02-01T10:00'), { statusId: 2 })),
      v(roh(7, 'Entwurf A', null, { statusId: 2 })),
    ];
    const e = einteilen(liste);
    expect(e.anstehend.map((x) => x.name)).toEqual(['November', 'Dezember', 'Ohne Datum']);
    expect(e.vorbei.map((x) => x.name)).toEqual(['September', 'August']);
    expect(e.entwuerfe.map((x) => x.name)).toEqual(['Entwurf B', 'Entwurf A']);
  });
});

describe('aufmerksamkeit', () => {
  const LEITUNG = new Set([9]);
  it('Entwurf: Freigabe – freigeben darf nur die Leitung der Gruppe', () => {
    const e = v(roh(1, 'Plan', null, { statusId: 2, gruppeId: 9 }));
    const f = v(roh(2, 'Plan 2', null, { statusId: 2, gruppeId: 7 }));
    expect(aufmerksamkeit([e, f], [], LEITUNG)).toEqual([
      { art: 'freigabe', v: e, darfFreigeben: true },
      { art: 'freigabe', v: f, darfFreigeben: false },
    ]);
  });
  it('H3: offene Anfragen für alle, die die Veranstaltung sehen – mit dem Tag der ältesten', () => {
    const anfragen = { n: 3, seit: '2026-10-10' };
    const a = v(roh(1, 'A', termin('2026-11-01T10:00')), {
      aktiv: 5,
      wartend: 0,
      angefragt: 4,
      anfragen,
      unbezahlt: null,
    });
    expect(aufmerksamkeit([a], [], new Set())).toEqual([{ art: 'anfragen', v: a, ...anfragen }]);
  });
  it('Platz frei, aber jemand wartet → nachrücken; voll mit Warteliste → nichts', () => {
    const frei = v(roh(1, 'A', termin('2026-11-01T10:00')), {
      aktiv: 28,
      wartend: 3,
      unbezahlt: null,
    });
    const voll = v(roh(2, 'B', termin('2026-11-02T10:00')), {
      aktiv: 30,
      wartend: 3,
      unbezahlt: null,
    });
    expect(aufmerksamkeit([frei, voll], [], LEITUNG)).toEqual([
      { art: 'nachruecken', v: frei, frei: 2, wartend: 3 },
    ]);
  });
  it('ohne Platzgrenze: wer wartet, kann nachrücken – dieselbe Regel wie Kachel und Warteliste', () => {
    const offen = v(
      roh(1, 'A', termin('2026-11-01T10:00')),
      { aktiv: 40, wartend: 2, unbezahlt: null },
      { ...OFFEN, maxPlaetze: null },
    );
    const leer = v(
      roh(2, 'B', termin('2026-11-02T10:00')),
      { aktiv: 40, wartend: 0, unbezahlt: null },
      { ...OFFEN, maxPlaetze: null },
    );
    expect(aufmerksamkeit([offen, leer], [], LEITUNG)).toEqual([
      { art: 'nachruecken', v: offen, frei: null, wartend: 2 },
    ]);
  });
  it('offene Zahlungen nur für die Leitung und nur, solange es ansteht', () => {
    const offen = v(roh(1, 'A', termin('2026-11-01T10:00')), {
      aktiv: 5,
      wartend: 0,
      unbezahlt: 2,
    });
    const andere = v(roh(2, 'B', termin('2026-11-01T10:00'), { gruppeId: 7 }), {
      aktiv: 5,
      wartend: 0,
      unbezahlt: 2,
    });
    const alt = v(roh(3, 'C', termin('2026-09-01T10:00')), { aktiv: 5, wartend: 2, unbezahlt: 2 });
    expect(aufmerksamkeit([offen, andere, alt], [], LEITUNG)).toEqual([
      { art: 'zahlungen', v: offen, offen: 2 },
    ]);
  });
  it('ohne Anmeldeformular (E120): für alle, die die Veranstaltung sehen, nur solange sie ansteht', () => {
    const b = { aktiv: 5, wartend: 0, unbezahlt: null, ohneFormular: 2 };
    const eigene = v(roh(1, 'A', termin('2026-11-01T10:00')), b);
    const fremde = v(roh(2, 'B', termin('2026-11-01T10:00'), { gruppeId: 7 }), b);
    const alt = v(roh(3, 'C', termin('2026-09-01T10:00')), b);
    const keine = v(roh(4, 'D', termin('2026-11-01T10:00')), {
      aktiv: 5,
      wartend: 0,
      unbezahlt: null,
    });
    expect(aufmerksamkeit([eigene, fremde, alt, keine], [], LEITUNG)).toEqual([
      { art: 'ohneFormular', v: eigene, n: 2 },
      { art: 'ohneFormular', v: fremde, n: 2 },
    ]);
  });
  describe('N3d: Personen ohne gültigen Nachweis (E25)', () => {
    const veranst = (id: number, gruppeId = 9) =>
      v(roh(id, `V${id}`, termin('2026-11-01T10:00'), { gruppeId }), {
        aktiv: 5,
        wartend: 0,
        unbezahlt: null,
      });
    it('nur für die Leitung der Gruppe – für alle anderen wäre es Lärm', () => {
      const meine = veranst(1);
      const fremde = veranst(2, 7);
      const h = aufmerksamkeit(
        [meine, fremde],
        [],
        LEITUNG,
        HEUTE,
        new Set(),
        new Map(),
        new Map([
          [1, 3],
          [2, 4],
        ]),
      );
      expect(h).toEqual([{ art: 'nachweise', v: meine, n: 3 }]);
    });
    it('nur wo es Personen gibt (0 und fehlender Eintrag: kein Hinweis)', () => {
      const a = veranst(1);
      const b = veranst(2);
      expect(
        aufmerksamkeit([a, b], [], LEITUNG, HEUTE, new Set(), new Map(), new Map([[1, 0]])),
      ).toEqual([]);
    });
    it('Vergangenes und Entwürfe bekommen keinen Hinweis, auch wenn eine Zahl dasteht', () => {
      const alt = v(roh(3, 'Alt', termin('2026-09-01T10:00')), {
        aktiv: 5,
        wartend: 0,
        unbezahlt: null,
      });
      const entwurf = v(roh(4, 'Plan', null, { statusId: 2, gruppeId: 9 }));
      const h = aufmerksamkeit(
        [alt, entwurf],
        [],
        LEITUNG,
        HEUTE,
        new Set(),
        new Map(),
        new Map([
          [3, 2],
          [4, 2],
        ]),
      );
      expect(h.map((x) => x.art)).toEqual(['freigabe']);
    });
  });
  it('unlesbare Einstellungen stehen ganz oben', () => {
    const e = v(roh(1, 'Plan', null, { statusId: 2 }));
    const h = aufmerksamkeit([e], [{ id: 5, name: 'Kaputt', gruppeId: 9 }], LEITUNG);
    expect(h[0]).toEqual({ art: 'kaputt', id: 5, name: 'Kaputt', gruppeId: 9 });
  });
});

describe('verborgeneUntergruppen', () => {
  it('zählt, was laut Hierarchie da ist, aber nicht sichtbar', () => {
    expect(verborgeneUntergruppen([40, 41], [])).toBe(2);
    expect(verborgeneUntergruppen([40, 41], [40, 41])).toBe(0);
    expect(verborgeneUntergruppen([], [])).toBe(0);
  });
});

describe('Abgelaufen: endgültig löschen (A9-4, D3/D4/D6)', () => {
  const LEITUNG = new Set([9]);
  // Termin 01.06.2026, Frist 3 Monate → Löschdatum 01.09.2026; HEUTE 12.10.2026.
  const juni = (belegung: Veranstaltung['belegung'], gruppeId = 9) =>
    v(roh(5, 'Sommerfest', termin('2026-06-01T10:00'), { gruppeId }), belegung);
  const leer = { aktiv: 0, wartend: 0, unbezahlt: null };

  it('Löschdatum erreicht und keine Anmeldungen mehr → Hinweis; `darf` nur, wer löschen kann', () => {
    const x = juni(leer);
    expect(abgelaufen(x, HEUTE)).toBe('2026-09-01');
    expect(aufmerksamkeit([x], [], LEITUNG, HEUTE, new Set([5]))).toEqual([
      { art: 'endgueltig', v: x, seit: '2026-09-01', darf: true },
    ]);
    expect(aufmerksamkeit([x], [], LEITUNG, HEUTE)).toEqual([
      { art: 'endgueltig', v: x, seit: '2026-09-01', darf: false },
    ]);
  });

  it('D6: auch ohne Leitung in der Gruppe (anders als offene Zahlungen)', () => {
    const x = juni(leer, 7);
    expect(aufmerksamkeit([x], [], LEITUNG, HEUTE).map((h) => h.art)).toEqual(['endgueltig']);
  });

  it('noch Anmeldungen da (ChurchTools hat noch nicht gelöscht), Datum noch nicht erreicht oder Belegung unbekannt → nichts', () => {
    expect(abgelaufen(juni({ aktiv: 1, wartend: 0, unbezahlt: null }), HEUTE)).toBeNull();
    expect(abgelaufen(juni({ aktiv: 0, wartend: 2, unbezahlt: null }), HEUTE)).toBeNull();
    expect(abgelaufen(juni(leer), '2026-08-31')).toBeNull();
    expect(abgelaufen(juni(null), HEUTE)).toBeNull();
    // Anstehend (Termin kommt noch) ist nie abgelaufen.
    expect(abgelaufen(v(roh(6, 'Herbst', termin('2026-11-01T10:00')), leer), HEUTE)).toBeNull();
  });
});

describe('Ohne Abläufe: einrichten (A9-5, F1/F3)', () => {
  const LEITUNG = new Set([9]);
  const leer = { aktiv: 0, wartend: 0, unbezahlt: null };

  it('freigegeben ohne Abläufe → Hinweis für alle, `darf` je Veranstaltung; Nachrücken bleibt daneben', () => {
    const x = v(roh(6, 'Herbst', termin('2026-11-01T10:00'), { gruppeId: 7 }), {
      aktiv: 30,
      wartend: 2,
      unbezahlt: null,
    });
    const einrichten = new Map([[6, false]]);
    expect(aufmerksamkeit([x], [], LEITUNG, HEUTE, new Set(), einrichten)).toEqual([
      { art: 'einrichten', v: x, darf: false },
    ]);
    const y = v(roh(6, 'Herbst', termin('2026-11-01T10:00')), {
      aktiv: 1,
      wartend: 2,
      unbezahlt: null,
    });
    expect(
      aufmerksamkeit([y], [], LEITUNG, HEUTE, new Set(), new Map([[6, true]])).map((h) => h.art),
    ).toEqual(['einrichten', 'nachruecken']);
  });

  it('abgelaufen geht vor – dort ist nichts mehr einzurichten; Entwürfe richtet das Freigeben ein', () => {
    const juni = v(roh(5, 'Sommerfest', termin('2026-06-01T10:00')), leer);
    expect(
      aufmerksamkeit([juni], [], LEITUNG, HEUTE, new Set(), new Map([[5, true]])).map((h) => h.art),
    ).toEqual(['endgueltig']);
    const entwurf = v(roh(7, 'Plan', termin('2026-12-01T10:00'), { statusId: 2 }));
    expect(
      aufmerksamkeit([entwurf], [], LEITUNG, HEUTE, new Set(), new Map([[7, true]])).map(
        (h) => h.art,
      ),
    ).toEqual(['freigabe']);
  });
});
