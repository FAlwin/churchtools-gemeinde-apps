import { describe, expect, it } from 'vitest';
import { liveListe, liveStandAus, type LivePunkt, type LiveStand } from './liveAgenda';
import { LETZTE_MINUTE_SEK, liveSicht, type LiveEingabe } from './liveSicht';
import {
  laeufeAus,
  wechselAus,
  wechselBeiKlick,
  wirksamerStand,
  zusammenfuehren,
  type Wechsel,
} from './liveVerlauf';
import type { CtAgendaItem } from './typen';

const EVENT = 216;
const ZONE = 'Europe/Berlin';
const TAG = '2027-03-07';
/** 10:00 Uhr in Berlin. */
const T0 = Date.parse('2027-03-07T09:00:00Z');
const MIN = 60_000;

/** Vorlauf „Ankommen“ (09:50, 10 Min) und vier Punkte à 5 Minuten ab 10:00 – wie `liveListe` sie aus ChurchTools macht. */
const ITEMS: CtAgendaItem[] = [
  {
    id: 99,
    title: 'Ankommen',
    type: 'text',
    duration: 600,
    isBeforeEvent: true,
    startTimes: { [String(EVENT)]: new Date(T0 - 10 * MIN).toISOString() },
  },
  ...['A', 'B', 'C', 'D'].map((titel, i) => ({
    id: 100 + i,
    title: titel,
    type: 'text' as const,
    duration: 300,
    startTimes: { [String(EVENT)]: new Date(T0 + i * 5 * MIN).toISOString() },
  })),
];
const liste: LivePunkt[] = liveListe(ITEMS, EVENT);
const ENDE = liste.length + 1;

function standVon(stelle: number | null, zeit: number | null, zusatz = 0): LiveStand {
  return liveStandAus({
    pos_id: stelle === null ? null : String(stelle),
    switchdate: zeit === null ? null : new Date(zeit).toISOString(),
    addseconds: String(zusatz),
    currentTime: zeit ?? T0,
  }) as LiveStand;
}

const eingabe = (e: Partial<LiveEingabe>): LiveEingabe => ({
  liste,
  stand: null,
  verlauf: [],
  betriebsart: 'klicken',
  jetzt: T0,
  versatz: 0,
  tag: TAG,
  zeitzone: ZONE,
  ...e,
});

/**
 * Klicks wie am Mischpult – über `wechselBeiKlick`, samt Ausgleich in der Zusatzzeit (wie die Live-Ansicht schreibt), damit der
 * Verlauf aus den Erzeugern stammt, nicht aus Literalen.
 */
function klicks(folge: readonly [stelle: number, nachSek: number][]) {
  let verlauf: Wechsel[] = [];
  let stand: LiveStand | null = null;
  let t = T0;
  for (const [ziel, nach] of folge) {
    t += nach * 1000;
    const neu = standVon(ziel, t);
    const wirksam = wirksamerStand(stand, laeufeAus(verlauf).laeufe);
    const k = wechselBeiKlick(verlauf, liste, stand, wirksam?.zusatzSek ?? 0, neu);
    const f = k.fortsetzung;
    const neue = f
      ? k.neue.map((w) =>
          w.zeit === t && w.stelle === ziel ? { ...w, ausgleich: f.ausgleich } : w,
        )
      : k.neue;
    verlauf = zusammenfuehren(verlauf, neue);
    stand = f ? standVon(ziel, t, f.ausgleich) : neu;
  }
  return { verlauf, stand: stand as LiveStand, zeit: t };
}

describe('liveSicht – Restzeit, Farbe und Zeitkonto', () => {
  it('läuft: Restzeit aus dem Stand, Zeitkonto, Titel über den Aufrufer', () => {
    const s = liveSicht(
      eingabe({
        stand: standVon(2, T0),
        jetzt: T0 + 2 * MIN,
        titel: (p) => `»${p.title}«`,
      }),
    );
    expect(s.lage.art).toBe('laeuft');
    expect(s.jetztTitel).toBe('»A«');
    expect(s.rest).toEqual({ sek: 180, dauer: 300 });
    expect(s.ueber).toBe(false);
    expect(s.letzteMinute).toBe(false);
    expect(s.konto).toBe(0);
    // Ende laut Plan 10:20, im Plan → voraussichtlich ebenso.
    expect(s.prognose).toEqual({ ende: T0 + 20 * MIN, plan: T0 + 20 * MIN, konto: 0 });
  });

  it('letzte Minute: bei genau 60 s schon, bei 61 s noch nicht, bei 0 s noch – ab −1 s überzogen', () => {
    const bei = (restSek: number) =>
      liveSicht(eingabe({ stand: standVon(2, T0), jetzt: T0 + (300 - restSek) * 1000 }));
    expect(LETZTE_MINUTE_SEK).toBe(60);
    expect(bei(61)).toMatchObject({ letzteMinute: false, ueber: false });
    expect(bei(60)).toMatchObject({ letzteMinute: true, ueber: false });
    expect(bei(0)).toMatchObject({ letzteMinute: true, ueber: false });
    expect(bei(-1)).toMatchObject({ letzteMinute: false, ueber: true });
  });

  it('gerechnet wird in der Uhr von ChurchTools: der Versatz des Geräts wird abgezogen', () => {
    const s = liveSicht(
      eingabe({ stand: standVon(2, T0), jetzt: T0 + 2 * MIN + 5_000, versatz: 5_000 }),
    );
    expect(s.jetzt).toBe(T0 + 2 * MIN);
    expect(s.rest?.sek).toBe(180);
  });

  it('nach Plan: Restzeit aus der Uhr (Vorlauf läuft bis Beginn von selbst)', () => {
    const s = liveSicht(eingabe({ betriebsart: 'bis-beginn', jetzt: T0 - 4 * MIN }));
    expect(s.lage.art).toBe('nach-plan');
    expect(s.jetztTitel).toBe('Ankommen');
    expect(s.rest).toEqual({ sek: 240, dauer: 600 });
  });

  it('Ende: kein „Jetzt“, kein „Ende voraussichtlich“, kein „Weiter“-Titel', () => {
    const s = liveSicht(eingabe({ stand: standVon(ENDE, T0 + 18 * MIN), jetzt: T0 + 30 * MIN }));
    expect(s.lage.art).toBe('ende');
    expect(s.jetztTitel).toBe('Ablauf vorbei');
    expect(s.jetztPunkt).toBeNull();
    expect(s.prognose).toBeNull();
    expect(s.weiterTitel).toBe('');
    // 10:20 geplant, 10:18 fertig.
    expect(s.konto).toBe(120);
  });

  it('laut Plan vorbei und noch nicht begonnen', () => {
    expect(liveSicht(eingabe({ betriebsart: 'immer-uhr', jetzt: T0 + 60 * MIN })).jetztTitel).toBe(
      'Laut Plan vorbei',
    );
    expect(liveSicht(eingabe({ jetzt: T0 - 30 * MIN })).jetztTitel).toBe('Noch nicht begonnen');
  });
});

describe('liveSicht – Fehlklick: gerechnet mit dem wirksamen Stand', () => {
  // A ab 10:00, nach 4 Min weiter auf B, nach 10 s zurück auf A (Fehlklick): A läuft mit seiner alten Zeit weiter.
  const { verlauf, stand, zeit } = klicks([
    [2, 0],
    [3, 240],
    [2, 10],
  ]);

  it('Restzeit und Zeitkonto zählen ab dem ersten Beginn, nicht ab dem Zurück', () => {
    const s = liveSicht(eingabe({ stand, verlauf, jetzt: zeit }));
    expect(s.wirksam?.seit).toBe(T0);
    // 4:10 gelaufen → 0:50 übrig. (Die Restzeit stimmt auch roh – CT trägt den Ausgleich in der Zusatzzeit.)
    expect(s.rest?.sek).toBe(50);
    expect(s.letzteMinute).toBe(true);
    // Das Zeitkonto rechnet ab dem Beginn: im Plan. Mit dem rohen Stand (Beginn = Zurück) stünden −4:10 Rückstand da.
    expect(s.konto).toBe(0);
  });

  it('„Weiter“ geht vom rohen Stand aus (dorthin schreibt ein Klick) und nennt den Titel', () => {
    const s = liveSicht(eingabe({ stand, verlauf, jetzt: zeit }));
    expect(s.weiter).toBe(3);
    expect(s.weiterPunkt).toBe(liste[2]);
    expect(s.weiterTitel).toBe('B');
    expect(s.zurueck).toBe(1);
    expect(s.zurueckTitel).toBe('Ankommen');
  });
});

describe('liveSicht – „Weiter“ und „Danach“ bei „bis Beginn“', () => {
  it('nach Plan am Vorlauf: „Weiter“ geht vom gezeigten Punkt aus, nicht vom Anfang', () => {
    const s = liveSicht(eingabe({ betriebsart: 'bis-beginn', jetzt: T0 - 4 * MIN }));
    expect(s.weiter).toBe(2);
    expect(s.weiterTitel).toBe('A');
    expect(s.dann).toBe(liste[1]);
  });

  it('ohne Stand bei „klicken“: „Weiter“ startet beim ersten Punkt', () => {
    const s = liveSicht(eingabe({ jetzt: T0 - 4 * MIN }));
    expect(s.weiter).toBe(1);
    expect(s.weiterTitel).toBe('Ankommen');
    expect(s.zurueckTitel).toBe('Noch nicht gestartet');
  });

  it('am letzten Punkt heißt das Ziel „Ende“', () => {
    expect(
      liveSicht(eingabe({ stand: standVon(ENDE - 1, T0 + 15 * MIN), jetzt: T0 + 16 * MIN }))
        .weiterTitel,
    ).toBe('Ende');
    expect(
      liveSicht(eingabe({ stand: standVon(ENDE - 1, T0 + 15 * MIN), jetzt: T0 + 16 * MIN }))
        .weiterPunkt,
    ).toBeNull();
  });
});

describe('liveSicht – Termintag und Beginn', () => {
  it('vor dem Termintag: Start gesperrt; am Termintag (0:00 Uhr in der Gemeinde) nicht mehr', () => {
    // 2027-03-06 23:59 Berlin = 22:59Z.
    const vorher = liveSicht(eingabe({ jetzt: Date.parse('2027-03-06T22:59:00Z') }));
    expect(vorher).toMatchObject({ vorTermintag: true, startGesperrt: true, laeuftInCt: false });
    const am = liveSicht(eingabe({ jetzt: Date.parse('2027-03-06T23:00:00Z') }));
    expect(am).toMatchObject({ vorTermintag: false, startGesperrt: false });
  });

  it('läuft Live schon: nichts gesperrt, aber ein Start vor dem Termintag ist ein „alter Start“', () => {
    const alt = Date.parse('2027-03-04T18:00:00Z');
    const s = liveSicht(eingabe({ stand: standVon(2, alt), jetzt: T0 }));
    expect(s).toMatchObject({ laeuftInCt: true, startGesperrt: false, altStart: alt });
    expect(liveSicht(eingabe({ stand: standVon(2, T0), jetzt: T0 })).altStart).toBeNull();
    // Schon vor dem Termintag gestartet und noch davor: „Starten“ braucht es nicht – also auch nichts zu sperren.
    const davor = liveSicht(eingabe({ stand: standVon(2, alt), jetzt: alt + MIN }));
    expect(davor).toMatchObject({ vorTermintag: true, laeuftInCt: true, startGesperrt: false });
  });

  it('ein Lauf vor dem Termintag zählt nicht (nicht gemessen)', () => {
    const vorher = Date.parse('2027-03-05T10:00:00Z');
    const verlauf = [wechselAus(liste, 2, vorher), wechselAus(liste, 3, vorher + 10 * MIN)];
    const s = liveSicht(eingabe({ verlauf, stand: standVon(3, vorher + 10 * MIN), jetzt: T0 }));
    expect(s.laeufe[0].nichtGemessen).toBe('vorTermin');
  });

  it('bis zum Beginn: Sekunden bis zum ersten Punkt nach dem Vorlauf', () => {
    expect(liveSicht(eingabe({ jetzt: T0 - 12 * MIN - 30_000 })).bisBeginnSek).toBe(750);
    expect(liveSicht(eingabe({ jetzt: T0 + MIN })).bisBeginnSek).toBe(-60);
  });
});

describe('liveSicht – tatsächlicher und voraussichtlicher Beginn je Punkt', () => {
  const ID = { ankommen: 99, a: 100, b: 101, c: 102, d: 103 };
  /** „10:07“ als Zeitpunkt, gerechnet ab 10:00. */
  const um = (min: number, sek = 0) => T0 + min * MIN + sek * 1000;
  /** Klicks, dann die Sicht `spaeter` Sekunden nach dem letzten. */
  const nach = (
    folge: readonly [stelle: number, nachSek: number][],
    spaeter = 0,
    e: Partial<LiveEingabe> = {},
  ) => {
    const k = klicks(folge);
    return liveSicht(
      eingabe({ stand: k.stand, verlauf: k.verlauf, jetzt: k.zeit + spaeter * 1000, ...e }),
    );
  };
  const tat = (ms: number, richtung = 'spaeter') => ({ art: 'tatsaechlich', ms, richtung });
  const voraus = (ms: number, richtung = 'spaeter') => ({ art: 'voraussichtlich', ms, richtung });

  it('im Plan: keine zweite Zeit', () => {
    const s = nach([
      [1, -600],
      [2, 600],
      [3, 300],
    ]);
    expect([...s.beginne]).toEqual([]);
  });

  it('Rückstand: erledigt und laufend tatsächlich, kommende voraussichtlich', () => {
    // Ankommen pünktlich, A 3 Minuten zu spät, B nach weiteren 7 Minuten (10:10 statt 10:05).
    const s = nach([
      [1, -600],
      [2, 780],
      [3, 420],
    ]);
    expect(s.beginne.get(ID.ankommen)).toBeUndefined();
    expect(s.beginne.get(ID.a)).toEqual(tat(um(3)));
    expect(s.beginne.get(ID.b)).toEqual(tat(um(10)));
    expect(s.beginne.get(ID.c)).toEqual(voraus(um(15)));
    expect(s.beginne.get(ID.d)).toEqual(voraus(um(20)));
  });

  it('Überziehen: die Voraussicht wandert mit', () => {
    const folge: [number, number][] = [
      [1, -600],
      [2, 600],
    ];
    expect(nach(folge, 7 * 60).beginne.get(ID.b)).toEqual(voraus(um(7)));
    expect(nach(folge, 9 * 60).beginne.get(ID.b)).toEqual(voraus(um(9)));
  });

  it('nach dem Beginn darf es früher werden', () => {
    const s = nach([
      [1, -600],
      [2, 600],
      [3, 180],
    ]);
    expect(s.beginne.get(ID.b)).toEqual(tat(um(3), 'frueher'));
    expect(s.beginne.get(ID.c)).toEqual(voraus(um(8), 'frueher'));
    expect(s.prognose?.ende).toBe(um(18));
  });

  it('Vorsprung im Vorlauf zieht ab Beginn nichts vor – auch „Ende“ nicht', () => {
    // Ankommen (09:50–10:00) schon um 09:45 gestartet: 5 Minuten voraus.
    const s = nach([[1, -900]]);
    expect(s.konto).toBe(300);
    expect(s.beginne.get(ID.ankommen)).toEqual(tat(um(-15), 'frueher'));
    for (const id of [ID.a, ID.b, ID.c, ID.d]) expect(s.beginne.get(id)).toBeUndefined();
    expect(s.prognose).toEqual({ ende: um(20), plan: um(20), konto: 0 });
  });

  it('Rückstand im Vorlauf schiebt den Beginn nach hinten', () => {
    const s = nach([[1, -240]]);
    expect(s.beginne.get(ID.a)).toEqual(voraus(um(6)));
    expect(s.beginne.get(ID.d)).toEqual(voraus(um(21)));
    expect(s.prognose?.ende).toBe(um(26));
  });

  it('im Vorlauf dürfen kommende Vorlauf-Punkte früher werden, die ab Beginn nicht', () => {
    const zwei = liveListe(
      [
        { ...ITEMS[0], id: 98, duration: 300 },
        {
          ...ITEMS[0],
          duration: 300,
          startTimes: { [String(EVENT)]: new Date(um(-5)).toISOString() },
        },
        ...ITEMS.slice(1),
      ],
      EVENT,
    );
    const s = liveSicht(eingabe({ liste: zwei, stand: standVon(1, um(-12)), jetzt: um(-12) }));
    expect(s.beginne.get(99)).toEqual(voraus(um(-7), 'frueher'));
    expect(s.beginne.get(ID.a)).toBeUndefined();
  });

  it('das Ende passt zum voraussichtlichen Beginn des letzten Punkts', () => {
    for (const s of [
      nach([[1, -240]]),
      nach([
        [1, -600],
        [2, 780],
      ]),
      nach([
        [2, 0],
        [3, 180],
      ]),
    ]) {
      expect(s.prognose?.ende).toBe((s.beginne.get(ID.d)?.ms as number) + 5 * MIN);
    }
  });

  it('erst ab einer Minute: 59 Sekunden sind nichts, 60 eine zweite Zeit', () => {
    const knapp = nach([[2, 59]]);
    expect(knapp.beginne.get(ID.a)).toBeUndefined();
    expect(knapp.beginne.get(ID.b)).toBeUndefined();
    const voll = nach([[2, 60]]);
    expect(voll.beginne.get(ID.a)).toEqual(tat(um(1)));
    expect(voll.beginne.get(ID.b)).toEqual(voraus(um(6)));
  });

  it('nur durchgeklickt: nichts erfinden; der spätere echte Lauf zählt', () => {
    const durch = nach([
      [1, -600],
      [2, 720],
      [3, 10],
      [4, 300],
    ]);
    expect(durch.beginne.get(ID.a)).toBeUndefined();
    // A durchgeklickt, 2 Minuten auf B, dann zurück und A richtig: Der Beginn ist der des echten Laufs.
    const zurueck = nach([
      [1, -600],
      [2, 720],
      [3, 10],
      [2, 120],
    ]);
    expect(zurueck.beginne.get(ID.a)).toEqual(tat(um(4, 10)));
  });

  it('„Zurück“: ein schon gelaufener, jetzt kommender Punkt bekommt die Voraussicht', () => {
    const s = nach([
      [2, 0],
      [3, 300],
      [2, 120],
    ]);
    expect(s.beginne.get(ID.b)?.art).toBe('voraussichtlich');
    expect(s.beginne.get(ID.a)).toBeUndefined();
  });

  it('überlang: der Beginn war ein Klick und bleibt', () => {
    const s = nach([
      [2, 240],
      [3, 4 * 3600],
    ]);
    expect(s.laeufe[0].nichtGemessen).toBe('ueberlang');
    expect(s.beginne.get(ID.a)).toEqual(tat(um(4)));
  });

  it('laufender Punkt ohne Lauf im Verlauf: ab `seit`; erledigte ohne Lauf bleiben leer', () => {
    const s = liveSicht(eingabe({ stand: standVon(3, um(8)), jetzt: um(9) }));
    expect(s.beginne.get(ID.b)).toEqual(tat(um(8)));
    expect(s.beginne.get(ID.a)).toBeUndefined();
    expect(s.beginne.get(ID.c)).toEqual(voraus(um(13)));
  });

  it('am Ende: die erledigten tatsächlich, keine Voraussicht', () => {
    const s = nach([
      [2, 180],
      [ENDE, 1200],
    ]);
    expect([...s.beginne]).toEqual([[ID.a, tat(um(3))]]);
  });

  it('nicht gestartet: keine zweite Zeit, auch wenn die Uhr schon Rückstand zählt', () => {
    const s = liveSicht(eingabe({ betriebsart: 'bis-beginn', jetzt: um(7) }));
    expect(s.konto).toBeLessThan(0);
    expect(s.beginne.size).toBe(0);
    // Ebenso nach „Zurücksetzen“ in ChurchTools (Stelle 0).
    expect(
      liveSicht(eingabe({ betriebsart: 'bis-beginn', stand: standVon(0, um(6)), jetzt: um(7) }))
        .beginne.size,
    ).toBe(0);
  });

  it('vor dem Termintag gestartet: weder Beginn noch Voraussicht', () => {
    const alt = T0 - 3 * 24 * 60 * MIN;
    const s = liveSicht(
      eingabe({ verlauf: [wechselAus(liste, 3, alt)], stand: standVon(3, alt), jetzt: um(9) }),
    );
    expect(s.beginne.size).toBe(0);
    // Ohne Verlauf ebenso – `seit` liegt vor dem Termintag.
    expect(liveSicht(eingabe({ stand: standVon(3, alt), jetzt: um(9) })).beginne.size).toBe(0);
  });

  it('weggelassene Punkte bekommen nichts', () => {
    const weg = liveListe(
      ITEMS.map((i) => (i.id === ID.c ? { ...i, startTimes: { [String(EVENT)]: null } } : i)),
      EVENT,
    );
    const s = liveSicht(eingabe({ liste: weg, stand: standVon(2, um(4)), jetzt: um(4) }));
    expect(s.beginne.has(ID.c)).toBe(false);
    expect(s.beginne.has(ID.d)).toBe(true);
  });
});
